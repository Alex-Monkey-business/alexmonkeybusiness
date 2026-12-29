import type { Kind } from './light';
import { lull } from './lull';
import type { Painting } from './warp';

const clamp = (n: number) => Math.max(0, Math.min(1, n));

/** A big painting that is only needed far down the page, in the light it is now. */
export function createLate(ctx: CanvasRenderingContext2D, ready: () => void, name: string, kind: Kind, version = 2) {
  let lit: Painting | undefined, asked = false, turned = 0, tries = 0, came = 0;
  let relit = (painting: Painting, _kind: Kind) => painting;

  /** When there is nothing else to do. Safari has no such thing, so it waits a little. */
  const idle = () => new Promise<void>(go => 'requestIdleCallback' in window ? requestIdleCallback(() => go(), { timeout: 1500 }) : setTimeout(go, 60));
  /** Drawn once out of sight, so the first time in sight is like all the others. */
  const warm = (painting: Painting) => ctx.drawImage(painting, 0, 0, 1, 1, -9, -9, 1, 1);

  function load() {
    if (asked) return;
    asked = true;
    void prepare();
  }

  /** Fetches the sheet and has it painted and in place before it is needed. It
      is big, so only the one in use is kept: in another light it is read again. */
  async function prepare() {
    const turn = ++turned, small = ctx.canvas.width < 1300;
    lit = undefined;
    let image: ImageBitmap;
    try {
      // Unpacked off the main thread, so the scroll never waits for it.
      const answer = await fetch(`/assets/fri/${name}${small ? '-small' : ''}.webp?${version}`);
      const file = await answer.blob();
      await lull();
      image = await createImageBitmap(file);
    } catch {
      // The net may be back in a while.
      if (turn === turned && ++tries < 4) setTimeout(() => {
        if (turn !== turned) return;
        asked = false;
        ready();
      }, 4000);
      return;
    }
    await idle();
    await lull();
    if (turn !== turned) return image.close();
    const plain = document.createElement('canvas');
    plain.width = image.width;
    plain.height = image.height;
    plain.getContext('2d')!.drawImage(image, 0, 0);
    image.close();
    warm(plain);
    await idle();
    await lull();
    if (turn !== turned) return;
    const done = relit(plain, kind);
    if (done !== plain) {
      // The graphics card holds on to the last thing it painted. Make that a dot.
      plain.width = plain.height = 1;
      const dot = document.createElement('canvas');
      dot.width = dot.height = 1;
      relit(dot, kind);
      await idle();
      if (turn !== turned) return;
      warm(done);
    }
    lit = done;
    came = performance.now();
    ready();
  }

  return {
    load,
    relight(light: typeof relit) {
      relit = light;
      if (asked) void prepare();
    },
    get painting() { return lit; },
    /** Coming late it fades in, and that takes a few pictures. */
    get arriving() { return !!lit && performance.now() - came < 400; },
    get seen() { return lit ? clamp((performance.now() - came) / 350) : 0; },
  };
}
