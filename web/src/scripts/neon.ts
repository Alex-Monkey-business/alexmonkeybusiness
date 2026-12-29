import type { Painting } from './warp';

// The sign that asks you to start the music: a neon tube on the wall under the counter.
// It blinks on when it is needed, goes out when the song starts, and then it is gone.
// Painted once, in three pictures side by side: the glass, the light in it, and what
// falls on the wall. Measured in the hut's own pixels.
const size = { width: 330, height: 190, across: 792, down: 456 };
/** The letters themselves, which is what you press. */
export const letters = { width: 280, height: 120 };
/** The middle of it. Between two of the brackets, or on a narrow screen in the gap
    between the dancers. */
export const wall = { wide: [768, 798], narrow: [884, 806] };

// When it is lit and when it is not, in seconds: three tries, and never a strobe.
const tries = [[.12, .2], [.55, .72]], steady = 1.05, dark = .16, gone = .9;

export function createNeon(ctx: CanvasRenderingContext2D, request: () => void, still: () => boolean) {
  const hint = document.querySelector<HTMLElement>('.sound-hint')!;
  let sign: Painting | undefined, asked = false, on = false, since = -1e6;

  async function load() {
    if (asked) return;
    asked = true;
    const image = new Image();
    image.fetchPriority = 'low';
    image.src = `/assets/fri/${document.documentElement.lang === 'en' ? 'neon-en' : 'neon'}.webp?v=1`;
    try {
      await image.decode();
    } catch {
      // The plain words stand in for it.
      return;
    }
    sign = image;
    since = performance.now();
    hint.classList.add('neon');
    request();
  }
  const past = () => (performance.now() - since) / 1000;
  function light(t: number) {
    if (!on) return t < .06 || (t > .1 && t < dark) ? .7 : 0;
    if (still() || t > steady) return 1;
    return tries.some(([from, to]) => t > from && t < to) ? .75 : 0;
  }

  return {
    load,
    get stands() { return !!sign; },
    get moving() { return !!sign && !still() && past() < (on ? steady : gone) + .1; },
    /** `lit` is whether it should be. The pen is in the hut's own pixels. */
    draw(lit: boolean, narrow: boolean) {
      if (!sign) return;
      if (lit !== on) {
        on = lit;
        since = performance.now();
      }
      const t = past(), shown = on ? Math.min(1, t / .1) : still() ? 0 : 1 - Math.max(0, Math.min(1, (t - .3) / (gone - .3)));
      if (shown <= 0) return;
      const [x, y] = wall[narrow ? 'narrow' : 'wide'], { width, height, across, down } = size, bright = light(t);
      const piece = (i: number, alpha: number) => {
        ctx.globalAlpha = alpha;
        ctx.drawImage(sign!, i * across, 0, across, down, x - width / 2, y - height / 2, width, height);
      };
      ctx.save();
      if (bright) {
        ctx.globalCompositeOperation = 'lighter';
        piece(2, .8 * bright);
        ctx.globalCompositeOperation = 'source-over';
      }
      piece(0, shown);
      if (bright) piece(1, bright);
      ctx.restore();
    },
  };
}
