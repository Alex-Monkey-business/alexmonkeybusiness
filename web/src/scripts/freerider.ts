import film from '../data/freerider.json';
import { createDrift } from './drift';
import { createLate } from './late';

// Once the man from the desk has ridden away, one freerider comes over the
// ridge. He turns down the sunlit face, spins all the way round off an edge and
// runs out towards us. Each picture of him knows its place on the mountain, and
// the snow stands still from one to the next, so he never slides on his skis.
// Everything is in the poster's 1672 × 941 coordinates and a function of
// scroll, so he climbs back up in reverse.

type Picture = number[]; // number, then x, y, w, h in the sheet and on the mountain
interface Film { hero: Picture[]; wake: Picture[]; path: number[][]; wide: number }
const { hero, wake, path, wide }: Film = film;
// How far they have come when he is at which picture: the turns, the jump, the run.
const beats = [[.32, 0], [1.34, 52], [1.68, 90], [1.98, 112]];
const lip = 52, landed = 90, last = 112;
/** When he is out of the picture, in screens scrolled. By then he has run on
    behind the rise in front of us. */
export const away = 2.4;
// In the air the scroll lingers, so the spin can be seen: this many screens more,
// with a soft way in before the lip and a soft way out once he has landed.
export const linger = 1.34;
const [slower, faster, soft] = [1.24, 1.64, .14];
const eased = (t: number) => t <= 0 ? 0 : t < 1 ? t ** 3 - t ** 4 / 2 : t - .5;
/** How far he has come after `scrolled` screens, when every picture gets `easy`
    times its scroll and the ones in the air get more. */
export function progress(scrolled: number, easy: number) {
  const spent = (out: number) => out * easy + linger * soft * (eased((out - slower) / soft) - eased((out - faster) / soft)) / (faster - slower);
  let low = 0, high = away;
  for (let i = 0; i < 22; i++) {
    const middle = (low + high) / 2;
    if (spent(middle) < scrolled) low = middle; else high = middle;
  }
  return (low + high) / 2;
}
// The film was laid out larger. Drawn in towards the place where he comes over
// the ridge, everything keeps its shape, its pace and its distance to the snow.
const [ridgeX, ridgeY] = [905, 276], size = .75;
// Pressed snow is in the shade, and shade is blue whatever the light is.
const groove = [['#6177cf', 2, .1], ['#5a70cc', .7, .2]] as const;
const clamp = (n: number) => Math.max(0, Math.min(1, n));

function picture(out: number) {
  const next = beats.findIndex(([when]) => when >= out), i = next < 0 ? beats.length - 1 : Math.max(1, next), [a, b] = [beats[i - 1], beats[i]];
  return a[1] + (b[1] - a[1]) * clamp((out - a[0]) / (b[0] - a[0]));
}
// Past the last picture he keeps his course and his speed.
const course = path[path.length - 1].map((at, i) => (at - path[path.length - 6][i]) / 5);
// In that picture the snow in the air is above this line, and he is below it.
const snowEnds = 526;
const latest = (pictures: Picture[], n: number) => pictures.findLast(([own]) => own <= n);

/** Where he is on the snow, in the poster's coordinates. In the air that is the
    straight line from the lip to where he lands. */
function ground(out: number) {
  const n = picture(out), after = path.length - (last - landed), on = Math.max(0, out - beats[3][0]) * (last - landed) / (beats[3][0] - beats[2][0]);
  const point = (i: number) => path[Math.max(0, Math.min(path.length - 1, i))], low = Math.floor(n);
  const between = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t);
  const [x, y] = n <= lip ? between(point(low), point(Math.min(lip, low + 1)), n - low)
    : n < landed ? between(point(lip), point(after), (n - lip) / (landed - lip))
    : between(point(after + low - landed), point(after + low - landed + 1), n - low);
  return [ridgeX + (x + course[0] * on - ridgeX) * size, ridgeY + (y + course[1] * on - ridgeY) * size];
}
/** Where a calm camera points to have him in the picture: it does not mind the
    single turns, and is under way before he is. */
export function followed(out: number) {
  const steps = 12, reach = .34, sum = [0, 0];
  let all = 0;
  for (let i = -steps; i <= steps; i++) {
    const weight = 1 + Math.cos(Math.PI * i / (steps + 1)), [x, y] = ground(out + reach * i / steps);
    sum[0] += x * weight;
    sum[1] += y * weight;
    all += weight;
  }
  return sum.map(v => v / all);
}

export function createFreerider(ctx: CanvasRenderingContext2D, ready: () => void) {
  const unit = hero[0][3] / hero[0][7], drift = createDrift(wide, unit), ways = new Image();
  /** Over to the graphics card before he comes, and not while he is on his way. */
  const hand = () => { if (sheets.painting) drift.take(sheets.painting, ways); };
  const sheets = createLate(ctx, () => { hand(); ready(); }, 'freerider', 'rider', 3);
  const density = () => ctx.canvas.width / Math.max(1, ctx.canvas.clientWidth);
  // A machine that can't keep up does better with the pictures as they are.
  let slow = 0, drawn = 0, was = -1;
  return {
    load() {
      if (!ways.src) {
        ways.onload = hand;
        ways.src = '/assets/fri/freerider-ways.webp?1';
      }
      sheets.load();
    },
    relight: sheets.relight,
    get arriving() { return sheets.arriving; },
    /** `out` is how far he has come, in screens scrolled. The canvas must be in
        the poster's coordinates, with `scale` pixels to each. */
    draw(out: number, scale: number) {
      const sheet = sheets.painting;
      if (!sheet || out <= 0) return;
      const n = picture(out), on = Math.max(0, out - beats[3][0]) * (last - landed) / (beats[3][0] - beats[2][0]), k = sheet.width / wide, seen = sheets.seen;
      const near = Math.max(1, Math.min(1.25, 1.75 / scale)) / size;
      ctx.save();
      ctx.imageSmoothingQuality = 'high';
      ctx.lineJoin = 'round';
      ctx.translate(ridgeX, ridgeY);
      ctx.scale(size, size);
      ctx.translate(-ridgeX, -ridgeY);
      // The wind has filled his tracks by the time he is down at the hut.
      const filled = 1 - clamp((out - beats[2][0]) / (away - .35 - beats[2][0]));
      /** A line pressed into the snow, thin enough to belong to the distance. */
      const pressed = (points: number[][]) => {
        if (!filled) return;
        for (const [color, broad, alpha] of groove) {
          ctx.strokeStyle = color;
          ctx.lineWidth = broad * near;
          ctx.globalAlpha = alpha * seen * filled;
          ctx.beginPath();
          for (const [x, y] of points) ctx.lineTo(x, y);
          ctx.stroke();
        }
      };
      const place = ([, x, y, w, h, left, top, broad, high]: Picture, alpha = 1) => {
        if (alpha <= 0) return;
        ctx.globalAlpha = Math.min(1, alpha) * seen;
        ctx.drawImage(sheet, x * k, y * k, w * k, h * k, left, top, broad, high);
      };
      // The first marks are where he came over the ridge.
      const ground = path.length - (last - landed);
      pressed([[905, 276], [891, 284], ...path.slice(0, Math.min(lip, Math.floor(n)) + 1)]);
      const run = path.slice(ground - 1, ground + Math.floor(n) - landed), [endX, endY] = path[path.length - 1];
      if (on) run.push([endX + course[0] * on, endY + course[1] * on]);
      if (n > landed) pressed(run);
      // What he threw up off the edge hangs there for a while.
      const thrown = n >= lip + 2 && (latest(wake, n) ?? wake[0]);
      if (thrown) place(thrown, 1 - (n - 56) / 14);
      const now = latest(hero, n)!, own = hero.indexOf(now), next = hero[own + 1], time = performance.now();
      if (out !== was && time - drawn < 250) slow = Math.max(0, slow + (time - drawn > 42 ? 1 : -1));
      [drawn, was] = [time, out];
      const share = next ? (n - now[0]) / (next[0] - now[0]) : 0;
      // On the way to the next one, unless he is there already.
      const moved = !on && slow < 12 && share > .02 && drift.take(sheet, ways) && drift.between(own, now, next, share, Math.min(1, scale * size * density() / unit));
      if (moved) {
        ctx.globalAlpha = seen;
        ctx.drawImage(moved.canvas, 0, 0, moved.w, moved.h, moved.left, moved.top, moved.width, moved.height);
      } else if (!on) place(now);
      else {
        // He goes on, and the snow he threw up stays where it is and thins out.
        const [, x, y, w, h, left, top, broad, high] = now, above = (snowEnds - top) / high;
        place([0, x, y, w, h * above, left, top, broad, high * above], 1 - (out - beats[3][0]) / .3);
        ctx.translate(course[0] * on, course[1] * on);
        place([0, x, y + h * above, w, h * (1 - above), left, snowEnds, broad, high * (1 - above)], (away - out) / .1);
      }
      ctx.restore();
    },
  };
}
