import { impact, give, sink, move, land, stance } from './backflip';
import { createLate } from './late';
import type { Painting } from './warp';

// The man from the desk, painted in every picture of his backflip. Each picture is
// turned back until his skis are level, so the scroll alone decides how far round
// he is: the angle picks the picture, and turns it by exactly as much.
const across = 5, cell = [684, 500], middle = [350, 262];
const turned = [0, 6.1, 13.7, 22.3, 32.1, 43.3, 55.4, 68.1, 81.4, 95.1, 109, 123.3, 138.2, 153.1, 168.1, 183.1, 198.2, 212.9, 227.3, 241.2,
  254.8, 268.3, 281.5, 294.4, 306.9, 318.7, 329.5, 339.2, 347.6, 354.1, 357.8];
const rows = Math.ceil(turned.length / across);
// One pixel of a picture, and from his weight down to his skis, in his own size.
const pixel = 1.08 / 668, sole = 200 * pixel;

type Pose = ReturnType<typeof move>;
type Puppet = (pose: Pose, x: number, y: number, size: number) => void;

export function createFlip(ctx: CanvasRenderingContext2D, ready: () => void, puppet: () => Puppet) {
  const sheet = createLate(ctx, ready, 'backflip', 'airborne');
  // He is not swapped for the other in the middle of the air.
  let shown: Painting | undefined, drawn = -1e6;

  function picture(k: number, alpha: number) {
    const wide = shown!.width / across, high = shown!.height / rows;
    ctx.globalAlpha = alpha;
    ctx.drawImage(shown!, k % across * wide, Math.floor(k / across) * high, wide, high, -middle[0], -middle[1], cell[0], cell[1]);
  }
  /** With his weight at x, y. `down` is how far his legs have given. */
  function draw(pose: Pose, x: number, y: number, size: number, down = 0) {
    const now = performance.now(), next = sheet.painting;
    if (!next || !shown || now - drawn > 250) shown = next;
    else if (shown.width < 2) shown = next;
    drawn = now;
    if (!shown) return puppet()(pose, x, y, size);
    const angle = Math.max(0, pose.ski), at = Math.min(angle, turned[turned.length - 1]);
    const k = Math.max(0, turned.findLastIndex(t => t <= at)), rest = k + 1 < turned.length ? (at - turned[k]) / (turned[k + 1] - turned[k]) : 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle * Math.PI / 180);
    ctx.scale(size * pixel, size * pixel);
    // His knees take the landing, and his skis stay where they are.
    ctx.translate(0, 200);
    ctx.scale(1 + .03 * down, 1 - .1 * down);
    ctx.translate(0, -200);
    picture(k, 1);
    if (rest > .02) picture(k + 1, rest);
    ctx.restore();
  }

  return {
    load: sheet.load,
    relight: sheet.relight,
    draw,
    /** From his weight down to the snow, as a share of his size. */
    stance: (pose: Pose) => shown ? sole : stance(pose),
  };
}
export { impact, give, sink, move, land };
