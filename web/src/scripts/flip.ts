import film from '../data/backflip.json';
import { impact, give, sink, move, land, stance } from './backflip';
import { createLate } from './late';
import type { Painting } from './warp';

// The man from the desk, painted in every picture of his backflip. He comes off the
// lip laid out in a long bow, is at his full length upside down, and gathers himself
// for the snow. In the pictures his skis always lie level: the scroll alone decides
// how far round he is, and which picture he has come to.
const { ski, wide, at, cells } = film;
// One pixel of the sheet, in his own size, and from his weight down to his skis as he lands.
const pixel = 1.08 / ski, sole = -cells[cells.length - 1][7];

type Pose = ReturnType<typeof move>;
type Puppet = (pose: Pose, x: number, y: number, size: number) => void;

export function createFlip(ctx: CanvasRenderingContext2D, ready: () => void, puppet: () => Puppet) {
  const sheet = createLate(ctx, ready, 'backflip', 'airborne', 3);
  // He is not swapped for the other in the middle of the air.
  let shown: Painting | undefined, drawn = -1e6;

  /** `u` is how far he has come in the flight, with his weight at x, y, and `down` how
      far his legs have given. */
  function draw(u: number, pose: Pose, x: number, y: number, size: number, down = 0) {
    const now = performance.now(), next = sheet.painting;
    if (!next || !shown || now - drawn > 250) shown = next;
    drawn = now;
    if (!shown) return puppet()(pose, x, y, size);
    const time = Math.max(at[0], Math.min(at[at.length - 1], .02 + .95 * u)), last = at.length - 2;
    let k = 0;
    while (k < last && at[k + 1] <= time) k++;
    const rest = (time - at[k]) / (at[k + 1] - at[k]), scale = shown.width / wide;
    const between = (i: number) => cells[k][i] + (cells[k + 1][i] - cells[k][i]) * rest;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(pose.ski * Math.PI / 180);
    ctx.scale(size * pixel, size * pixel);
    // From here on his skis are at 0. His knees take the landing.
    ctx.translate(-between(6), -between(7));
    ctx.scale(1 + .03 * down, 1 - .1 * down);
    // The nearest picture, whole. Two at once would show him twice when the scroll stops.
    const [left, top, w, h, dx, dy] = cells[rest < .5 ? k : k + 1];
    ctx.drawImage(shown, left * scale, top * scale, w * scale, h * scale, dx, dy, w, h);
    ctx.restore();
  }

  return {
    load: sheet.load,
    relight: sheet.relight,
    draw,
    /** From his weight down to the snow, as a share of his size. */
    stance: (pose: Pose) => shown ? sole * pixel : stance(pose),
  };
}
export { impact, give, sink, move, land };
