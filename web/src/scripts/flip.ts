import film from '../data/backflip.json';
import { impact, give, sink, move, land, stance } from './backflip';
import { createLate } from './late';
import { createMorph, type Leg } from './morph';
import type { Painting } from './warp';

// The man from the desk, painted in every picture of his backflip. He comes off the
// lip laid out in a long bow, is at his full length upside down, and gathers himself
// for the snow. In the pictures his skis always lie level: the scroll alone decides
// how far round he is, and how far he has come from one picture to the next.
const { ski, wide, at, cells } = film;
// One pixel of the sheet, in his own size, and from his weight down to his skis as he lands.
const pixel = 1.08 / ski, sole = -cells[cells.length - 1][7] - 26;

// The far ski on its own way through the air: when, how much higher than the near one and
// how far ahead of it, in pixels of the sheet, and how much its tip points up, in degrees.
const apart = [
  [0, 26, 26, 0], [.2, 38, 66, -4], [.4, 54, 88, -6], [.55, 60, 72, -3], [.7, 56, 42, 4], [.84, 30, 38, 1], [1, 21, 32, 0],
];
function parted(time: number) {
  let i = 0;
  while (i < apart.length - 2 && apart[i + 1][0] <= time) i++;
  const [a, b] = [apart[i], apart[i + 1]], before = apart[Math.max(0, i - 1)], after = apart[Math.min(apart.length - 1, i + 2)];
  const span = b[0] - a[0], t = (time - a[0]) / span;
  return [1, 2, 3].map(n => {
    // Through every one of them without a stop.
    const from = (b[n] - before[n]) / (b[0] - before[0]) * span, to = (after[n] - a[n]) / (after[0] - a[0]) * span;
    return (2 * t ** 3 - 3 * t * t + 1) * a[n] + (t ** 3 - 2 * t * t + t) * from + (3 * t * t - 2 * t ** 3) * b[n] + (t ** 3 - t * t) * to;
  });
}
/** What takes the near leg to the far one, round the hip: turned, and drawn in so the foot
    comes where it should. The foot of the near one is at 40, -28. */
function far(time: number, hip: number[]) {
  const [up, ahead, tip] = parted(time), turn = tip * Math.PI / 180, cos = Math.cos(turn), sin = Math.sin(turn);
  const x = 40 - hip[0], y = -28 - hip[1], long = Math.hypot(x, y);
  const left = [x - ahead - (cos * x - sin * y), y - up - (sin * x + cos * y)].map(n => n / long);
  return [cos + left[0] * x / long, sin + left[1] * x / long, -sin + left[0] * y / long, cos + left[1] * y / long] as Leg;
}

type Pose = ReturnType<typeof move>;
type Puppet = (pose: Pose, x: number, y: number, size: number) => void;

export function createFlip(ctx: CanvasRenderingContext2D, ready: () => void, puppet: () => Puppet) {
  const morph = createMorph(wide), ways = new Image();
  const sheet = createLate(ctx, () => { hand(); ready(); }, 'backflip', 'airborne', 5);
  /** Over to the graphics card before he jumps, and again if a phone took it away. */
  function hand() {
    const painting = sheet.painting;
    return !!painting && ways.complete && ways.naturalWidth > 0 && morph.take(painting, ways);
  }
  // He is not swapped for the other in the middle of the air.
  let shown: Painting | undefined, drawn = -1e6;
  // How many times on end the last picture was slow to come while he moved, and where he was.
  let slow = 0, was = -1;

  const density = () => ctx.canvas.width / Math.max(1, ctx.canvas.clientWidth);

  /** `u` is how far he has come in the flight, with his weight at x, y, and `down` how
      far his legs have given. */
  function draw(u: number, pose: Pose, x: number, y: number, size: number, down = 0) {
    const now = performance.now(), next = sheet.painting;
    if (!next || !shown || now - drawn > 250) shown = next;
    // A machine that can't keep up does better with the pictures as they are.
    const gap = now - drawn;
    if (slow < 12 && u !== was && gap < 250) slow = Math.max(0, slow + (gap > 42 ? 1 : -1));
    was = u;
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
    // As many pixels as he gets on the screen, in steps, so a phone paints no more than it shows.
    const fine = Math.min(1, Math.ceil(size * pixel * density() * 8) / 8);
    const hip: [number, number] = [between(8), between(9)], leg = far(time, hip), [a, b, c, d] = leg, all = a * d - b * c;
    const on = slow < 12 && shown === next && hand() && morph.between(k, cells[k], cells[k + 1], rest, fine, [d / all, -b / all, -c / all, a / all], hip);
    if (on) ctx.drawImage(on.canvas, 0, 0, on.across, on.down, on.left, on.top, on.width, on.height);
    else {
      // Without a graphics card, the nearest picture, whole.
      const [left, top, w, h, dx, dy] = cells[rest < .5 ? k : k + 1];
      const whole = () => ctx.drawImage(shown!, left * scale, top * scale, w * scale, h * scale, dx, dy, w, h);
      ctx.save();
      ctx.translate(hip[0], hip[1]);
      ctx.transform(...leg, 0, 0);
      ctx.translate(-hip[0], -hip[1]);
      // From the hip down, and the ski.
      const away = Math.atan2(-28 - hip[1], 40 - hip[0]), nx = -Math.sin(away) * 56, ny = Math.cos(away) * 56;
      ctx.beginPath();
      ctx.moveTo(hip[0] - nx, hip[1] - ny);
      ctx.lineTo(hip[0] + nx, hip[1] + ny);
      for (const [px, py] of [[-46, -76], [-276, -76], [-276, 20], [290, 20], [290, -76], [122, -76]]) ctx.lineTo(px, py);
      ctx.clip();
      whole();
      ctx.restore();
      whole();
    }
    ctx.restore();
  }

  return {
    load() {
      if (!ways.src) {
        ways.onload = () => { hand(); ready(); };
        ways.src = '/assets/fri/backflip-ways.webp?2';
      }
      sheet.load();
    },
    relight: sheet.relight,
    draw,
    /** From his weight down to the snow, as a share of his size. */
    stance: (pose: Pose) => shown ? sole * pixel : stance(pose),
  };
}
export { impact, give, sink, move, land };
