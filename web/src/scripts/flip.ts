import film from '../data/backflip.json';
import { impact, give, sink, move, land, stance } from './backflip';
import { createLate } from './late';
import { createMorph, type Leg } from './morph';
import type { Painting } from './warp';

// The man from the desk, painted in every picture of his backflip. He comes off the
// lip laid out in a long bow, is at his full length upside down, and gathers himself
// for the snow. In the pictures his skis always lie level: the scroll alone decides
// how far round he is, and how far he has come from one picture to the next.
const { ski, wide, cells, board } = film;
// One pixel of the sheet, in his own size, and from his weight down to his skis as he lands.
const pixel = 1.08 / ski, sole = -cells[cells.length - 1][7] - 18;

// The far ski on its own way through the air: when, how much higher than the near one and
// how far ahead of it, in pixels of the sheet, and how much its tip points up, in degrees.
const apart = [
  [0, 24, 26, 0], [.2, 38, 34, 4], [.42, 32, 46, -29], [.56, 32, 48, -32], [.74, 42, 46, -8], [.88, 28, 38, 2], [1, 21, 32, 0],
];
// Which picture he has come to at each time. He leaves the lip tall and calm, folds at the
// hip on his way round and floats there upside down, opens up as he sees the snow, and
// gathers himself for it.
const course = [[0, 0], [.2, 4.6], [.42, 8.2], [.56, 8], [.74, 4.2], [.88, 8], [1, 13]];

// How each ski springs, near and far, and how much of their faces we see: most of it upside
// down, and little of it on the snow.
const spring = [
  [0, -.34, -.26, .5, .5], [.2, .2, .34, .68, .62], [.42, -.16, -.3, .92, .72], [.56, .16, .26, .95, .78],
  [.74, -.16, -.24, .74, .64], [.89, .14, .08, .5, .48], [1, .1, .1, .42, .4],
];
// How far round he is. Nothing turns him in the air but himself: he goes round faster while he
// is folded up, and slower as he opens and looks for the snow.
const turns = [[0, 45.5], [.083, 53], [.167, 67], [.25, 88], [.333, 117], [.417, 152], [.5, 191], [.583, 229], [.667, 262],
  [.75, 289], [.833, 312], [.917, 333.5], [1, 354.3]];
/** The slope of his skis at `u` of the flight, in degrees. */
export const round = (u: number) => through(turns, Math.max(0, Math.min(1, u)))[0];
/** Through every one of `points` without a stop. */
function through(points: number[][], time: number) {
  let i = 0;
  while (i < points.length - 2 && points[i + 1][0] <= time) i++;
  const [a, b] = [points[i], points[i + 1]], before = points[Math.max(0, i - 1)], after = points[Math.min(points.length - 1, i + 2)];
  const span = b[0] - a[0], t = (time - a[0]) / span;
  return a.slice(1).map((_, m) => {
    const n = m + 1;
    const from = (b[n] - before[n]) / (b[0] - before[0]) * span, to = (after[n] - a[n]) / (after[0] - a[0]) * span;
    return (2 * t ** 3 - 3 * t * t + 1) * a[n] + (t ** 3 - 2 * t * t + t) * from + (3 * t * t - 2 * t ** 3) * b[n] + (t ** 3 - t * t) * to;
  });
}
/** What takes the near leg to the far one, round the hip: turned, and drawn in so the foot
    comes where it should. The foot of the near one is at 40, -28. */
function far(time: number, hip: number[]) {
  const [up, ahead, tip] = through(apart, time), turn = tip * Math.PI / 180, cos = Math.cos(turn), sin = Math.sin(turn);
  const x = 40 - hip[0], y = -28 - hip[1], long = Math.hypot(x, y);
  const left = [x - ahead - (cos * x - sin * y), y - up - (sin * x + cos * y)].map(n => n / long);
  return [cos + left[0] * x / long, sin + left[1] * x / long, -sin + left[0] * y / long, cos + left[1] * y / long] as Leg;
}

type Pose = ReturnType<typeof move>;
type Puppet = (pose: Pose, x: number, y: number, size: number) => void;

export function createFlip(ctx: CanvasRenderingContext2D, ready: () => void, puppet: () => Puppet) {
  const morph = createMorph(wide), ways = new Image();
  let warm: Painting | undefined;
  const sheet = createLate(ctx, () => { hand(); ready(); }, 'backflip', 'airborne', 9);
  /** Over to the graphics card before he jumps, and again if a phone took it away. */
  function hand() {
    const painting = sheet.painting;
    if (!painting || !ways.complete || !ways.naturalWidth || !morph.take(painting, ways)) return false;
    if (warm !== painting) {
      warm = painting;
      // Once out of sight, so his first picture in the air is as quick as the rest.
      const on = morph.between(0, cells[0], cells[1], .5, 1, [1, 0, 0, 1], [0, -250], { near: [0, 1], far: [0, 1], sole: [-30, 0], board });
      if (on) ctx.drawImage(on.canvas, 0, 0, 1, 1, -9, -9, 1, 1);
    }
    return true;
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
    const time = Math.max(0, Math.min(1, u)), last = cells.length - 1;
    const picture = Math.max(0, Math.min(last, through(course, time)[0])), k = Math.min(last - 1, Math.floor(picture));
    const rest = picture - k, scale = shown.width / wide;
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
    const sole: [number, number] = [between(10), between(11)];
    let [nearGive, farGive, nearFace, farFace] = through(spring, time);
    // The snow bends them from below.
    nearGive += .5 * down;
    farGive += .5 * down;
    const on = slow < 12 && shown === next && hand() && morph.between(k, cells[k], cells[k + 1], rest, fine, [d / all, -b / all, -c / all, a / all], hip, { near: [nearGive, nearFace], far: [farGive, farFace], sole, board });
    if (on) ctx.drawImage(on.canvas, 0, 0, on.across, on.down, on.left, on.top, on.width, on.height);
    else {
      // Without a graphics card, the nearest picture, whole.
      const [left, top, w, h, dx, dy] = cells[rest < .5 ? k : k + 1];
      const plank = (give: number, face: number) => {
        const [left, top, w, h] = board, steps = 32;
        for (let i = 0; i < steps; i++) {
          const s = (i + .5) / steps * 2 - 1, end = Math.max(0, Math.abs(s) - .35) / .65, tip = s < 0 ? 26 : 14, x = 18 + s * 283;
          const high = tip * end * end + give * 32 * s * s, steep = (3.08 * tip * end * Math.sign(s) + give * 64 * s) / 283;
          ctx.save();
          // Each piece leans the way the ski does there, so they make one line.
          ctx.transform(1, sole[1] - steep, 0, 1, x, sole[0] + sole[1] * (x - 38) - high + h * face * .16);
          const tall = h * face * Math.sqrt(1 + steep * steep);
          ctx.drawImage(shown!, (left + i * w / steps) * scale, top * scale, w / steps * scale, h * scale, -283 / steps - .3, -tall / 2, 566 / steps + .6, tall);
          ctx.restore();
        }
      };
      const whole = () => ctx.drawImage(shown!, left * scale, top * scale, w * scale, h * scale, dx, dy, w, h);
      ctx.save();
      ctx.translate(hip[0], hip[1]);
      ctx.transform(...leg, 0, 0);
      ctx.translate(-hip[0], -hip[1]);
      // From the hip down, and the ski.
      const away = Math.atan2(-28 - hip[1], 40 - hip[0]), nx = -Math.sin(away) * 56, ny = Math.cos(away) * 56;
      plank(farGive, farFace);
      ctx.beginPath();
      ctx.moveTo(hip[0] - nx, hip[1] - ny);
      ctx.lineTo(hip[0] + nx, hip[1] + ny);
      for (const [px, py] of [[-46, -76], [-60, 10], [140, 10], [122, -76]]) ctx.lineTo(px, py);
      ctx.clip();
      whole();
      ctx.restore();
      plank(nearGive, nearFace);
      whole();
    }
    ctx.restore();
  }

  return {
    load() {
      if (!ways.src) {
        ways.onload = () => { hand(); ready(); };
        ways.src = '/assets/fri/backflip-ways.webp?4';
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
