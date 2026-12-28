import film from '../data/freerider.json';
import type { Painting } from './warp';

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
// The film was laid out larger. Drawn in towards the place where he comes over
// the ridge, everything keeps its shape, its pace and its distance to the snow.
const [ridgeX, ridgeY] = [905, 276], size = .75;
// Pressed snow is in the shade, and shade is blue whatever the light is.
const groove = [['#6177cf', 2, .13], ['#5a70cc', .7, .48]] as const;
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

export function createFreerider(ctx: CanvasRenderingContext2D, ready: () => void) {
  let lit: Painting | undefined, asked = false, turned = 0, tries = 0, came = 0;
  let relit = (painting: Painting, _kind: 'rider') => painting;

  /** When there is nothing else to do. Safari has no such thing, so it waits a little. */
  const idle = () => new Promise<void>(go => 'requestIdleCallback' in window ? requestIdleCallback(() => go(), { timeout: 1500 }) : setTimeout(go, 60));
  /** Drawn once out of sight, so the first time in sight is like all the others. */
  const warm = (painting: Painting) => ctx.drawImage(painting, 0, 0, 1, 1, -9, -9, 1, 1);

  function load() {
    if (asked) return;
    asked = true;
    void prepare();
  }

  /** Fetches the sheet and has it painted and in place before he is needed. It
      is big, so only the one in use is kept: in another light it is read again. */
  async function prepare() {
    const turn = ++turned, small = ctx.canvas.width < 1300;
    lit = undefined;
    let image: ImageBitmap;
    try {
      // Unpacked off the main thread, so the scroll never waits for it.
      const answer = await fetch(`/assets/fri/freerider${small ? '-small' : ''}.webp?1`);
      image = await createImageBitmap(await answer.blob());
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
    if (turn !== turned) return image.close();
    const plain = document.createElement('canvas');
    plain.width = image.width;
    plain.height = image.height;
    plain.getContext('2d')!.drawImage(image, 0, 0);
    image.close();
    warm(plain);
    await idle();
    if (turn !== turned) return;
    const done = relit(plain, 'rider');
    if (done !== plain) {
      // The graphics card holds on to the last thing it painted. Make that a dot.
      plain.width = plain.height = 1;
      const dot = document.createElement('canvas');
      dot.width = dot.height = 1;
      relit(dot, 'rider');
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
    /** If he came late he fades in, and that takes a few pictures. */
    get arriving() { return !!lit && performance.now() - came < 400; },
    /** `out` is how far he has come, in screens scrolled. The canvas must be in
        the poster's coordinates, with `scale` pixels to each. */
    draw(out: number, scale: number) {
      if (!lit || out <= 0) return;
      const sheet = lit, n = picture(out), on = Math.max(0, out - beats[3][0]) * (last - landed) / (beats[3][0] - beats[2][0]), k = sheet.width / wide, seen = clamp((performance.now() - came) / 350);
      const near = Math.max(1, Math.min(1.25, 1.75 / scale)) / size;
      ctx.save();
      ctx.imageSmoothingQuality = 'high';
      ctx.lineJoin = 'round';
      ctx.translate(ridgeX, ridgeY);
      ctx.scale(size, size);
      ctx.translate(-ridgeX, -ridgeY);
      /** A line pressed into the snow, thin enough to belong to the distance. */
      const pressed = (points: number[][]) => {
        for (const [color, broad, alpha] of groove) {
          ctx.strokeStyle = color;
          ctx.lineWidth = broad * near;
          ctx.globalAlpha = alpha * seen;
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
      const thrown = n > lip && latest(wake, n);
      if (thrown) place(thrown, 1 - (n - 62) / 20);
      const now = latest(hero, n)!;
      if (!on) place(now);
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
