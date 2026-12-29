// The hut as something to have on a television. Pressing the record player fills the
// screen with it, and pressing anywhere goes back. At its own address, /dj, it is all
// there is: the first press starts the song and fills the screen, the next ones stop
// and start the song.

/** The camera goes slowly out to the whole hut with the lasers over it, and in again. */
const round = 150;
/** How near we are, `time` seconds into it, where 1 is as near as the page itself goes. */
export function shot(time: number, narrow: boolean) {
  const [near, far] = narrow ? [1, .8] : [1.12, .74];
  return near + (far - near) * (.5 - .5 * Math.cos(time / round * Math.PI * 2));
}

interface Music { start(): void; toggle(): void }
interface Stage { request(): void; box: Music; enter(): void; leave(): void }

export function createShow({ request, box, enter, leave }: Stage) {
  const page: HTMLElement & { requestFullscreen?: Element['requestFullscreen'] } = document.documentElement, main = document.querySelector('main')!;
  const button = document.querySelector<HTMLButtonElement>('.to-show')!;
  const { open, close } = button.dataset, only = main.hasAttribute('data-show');
  let on = only, near = only ? 1 : 0, time = 0;

  // Not on an iPhone, which has it only for films. There it fills the window.
  const fill = () => page.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});

  // Around the camera at the top of a phone too. Only here: the page itself has words
  // up there, and keeps clear of it.
  const view = document.querySelector<HTMLMetaElement>('meta[name=viewport]')!, inside = view.content;

  // Nobody touches a television, so it must be told to stay awake.
  let lock: WakeLockSentinel | undefined;
  async function wake() {
    if (!on || document.hidden || (lock && !lock.released)) return;
    try {
      const got = await navigator.wakeLock?.request('screen');
      if (on) lock = got;
      else void got?.release();
    } catch { /* Low on battery, or it doesn't have one. */ }
  }
  document.addEventListener('visibilitychange', wake);

  // The pointer goes away when it lies still.
  let resting = 0;
  function stir() {
    main.classList.remove('resting');
    clearTimeout(resting);
    if (on) resting = window.setTimeout(() => main.classList.add('resting'), 2000);
  }
  addEventListener('pointermove', stir, { passive: true });

  function set(next: boolean) {
    on = next;
    view.content = on ? `${inside}, viewport-fit=cover` : inside;
    main.classList.toggle('show', on);
    page.classList.toggle('held', on);
    if (!only) button.ariaLabel = (on ? close : open)!;
    if (on) {
      // All of the screen is the button now.
      button.style.width = button.style.height = button.style.transform = '';
      void wake();
    } else {
      void lock?.release();
      lock = undefined;
    }
    stir();
    request();
  }
  function begin() {
    if (on) return;
    // Before anything that takes time, while the press still counts as one.
    void fill();
    box.start();
    time = 0;
    set(true);
    enter();
  }
  function end() {
    if (on && !only) {
      set(false);
      leave();
    }
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  }

  function press() {
    if (!only) return on ? end() : begin();
    if (page.requestFullscreen && !document.fullscreenElement) {
      void fill();
      box.start();
    } else box.toggle();
  }
  button.addEventListener('click', press);
  // Escape, or the back button on a phone, takes the screen away without a word to us.
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement) end();
  });
  addEventListener('keydown', event => { if (event.key === 'Escape') end(); });

  if (only) {
    set(true);
    // So that OK on the remote is a press.
    button.hidden = false;
    button.focus({ preventScroll: true });
    addEventListener('keydown', event => {
      if (event.key === 'Enter' && document.activeElement !== button) press();
    });
  }

  return {
    button, only, begin,
    get on() { return on; },
    /** 0 on the page, 1 when it fills the screen. */
    get near() { return near * near * (3 - 2 * near); },
    /** Seconds into the camera's round. */
    get time() { return time; },
    /** Moves the camera on. Says whether it is on its way in or out. */
    step(seconds: number, still: boolean) {
      const to = on ? 1 : 0;
      if (on && !still) time += seconds;
      near = still ? to : near + Math.max(-seconds / 1.6, Math.min(seconds / 2.4, to - near));
      return near !== to;
    },
  };
}
