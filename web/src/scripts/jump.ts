import film from '../data/jump.json';
import type { Painting } from './warp';

// On the way down to the hut somebody comes in from the left, close to us,
// uses the rise as a kicker and turns all the way round over the roof. He lands
// beside the hut and is out of the picture before the camera has come to rest.
// The film of him runs at its own even pace, and scroll only decides how far
// it has come. Where he is, and how big, is worked out here.

// Pictures of him, his shadow on the rise, the snow round him on the ground and
// the snow he leaves behind. `places` has left, top, w, h from his boots, in his
// heights. The sheets, a large and a small, have x, y, w, h of the same pictures.
type Rect = number[];
interface Sheet { pictures: Rect[]; shades: Rect[]; snow: (Rect | 0)[]; wake: Rect; }
const places = film.places as Sheet, middles = film.middles;
const lip = film.lip, land = film.land, last = places.pictures.length - 1;
// How far down the way to the hut the film starts, and its pictures to all of it.
const start = .022, pace = 121;

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

/** The top of the rise in front, as snow() draws it: across, then down from the
    ridge, in parts of the picture. Goes on past the left edge. */
function crest(t: number) {
  const u = 1 - t, b = 3 * u * u * t, c = 3 * u * t * t, d = t ** 3;
  return [.18 * b + .32 * c + .44 * d, .032 * u ** 3 - .032 * b - .016 * c + .008 * d];
}

export interface Place {
  w: number; h: number;
  /** How far the rise has gone by under the camera. */
  over: number;
  /** The hut: the middle of its floor, and its scale. */
  x: number; y: number; unit: number;
}

export function createJump(ctx: CanvasRenderingContext2D, ready: () => void) {
  let sheet = film.large as Sheet, lit: Painting | undefined, asked = false, missed = false, turned = 0, tries = 0;
  let relit = (picture: Painting, _kind: 'jumper') => picture;

  /** When there is nothing else to do. Safari has no such thing, so it waits a little. */
  const idle = () => new Promise<void>(go => 'requestIdleCallback' in window ? requestIdleCallback(() => go(), { timeout: 1500 }) : setTimeout(go, 60));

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
      const answer = await fetch(`/assets/fri/hopp${small ? '-small' : ''}.webp?5`, { priority: 'low' });
      image = await createImageBitmap(await answer.blob());
    } catch {
      // The net may be back in a while.
      if (turn === turned && ++tries < 4) setTimeout(() => { if (turn === turned) asked = false; }, 4000);
      return;
    }
    await idle();
    if (turn !== turned) {
      image.close();
      return;
    }
    const plain = document.createElement('canvas');
    plain.width = image.width;
    plain.height = image.height;
    plain.getContext('2d')!.drawImage(image, 0, 0);
    image.close();
    warm(plain);
    await idle();
    if (turn !== turned) return;
    const done = relit(plain, 'jumper');
    if (done !== plain) {
      // The graphics card holds on to the last thing it painted. Make that a dot.
      plain.width = plain.height = 1;
      const dot = document.createElement('canvas');
      dot.width = dot.height = 1;
      relit(dot, 'jumper');
      await idle();
      if (turn !== turned) return;
      warm(done);
    }
    sheet = (small ? film.small : film.large) as Sheet;
    lit = done;
    ready();
  }
  /** Drawn once out of sight, so the first time in sight is like all the others. */
  function warm(painting: Painting) {
    ctx.drawImage(painting, 0, 0, 1, 1, -9, -9, 1, 1);
  }

  function place([x, y, w, h]: Rect, [left, top, wide, high]: Rect, atX: number, atY: number, size: number, alpha = 1) {
    if (alpha <= 0) return;
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(lit!, x, y, w, h, atX + left * size, atY + top * size, wide * size, high * size);
  }

  function draw(v: number, { w, h, over, x, y, unit }: Place) {
    const at = (v - start) * pace;
    if (at < 0 || at > last) return void (missed = false);
    // If the painting comes while he should be out there, he waits for next time.
    if (!lit) missed = true;
    if (missed) return;

    const near = 1 + 1.1 * over;
    const rise = (across: number, down: number) => [w * (.5 + (across - .5) * near), h * (.6 + .85 * over + (.013 + down) * near)];
    // Closer than the hut when he sets off, right beside it when he lands.
    const tall = w < h, big = Math.min(h * .19, w * (tall ? .23 : .34)) * near / 1.36, small = (tall ? 420 : 435) * unit;
    const [edge, drop] = crest(.5), [lipX, lipY] = rise(edge, drop - .3 * big / h / near);
    const downX = x + (tall ? 995 : 1038) * unit, downY = y + 205 * unit;
    const n = Math.floor(at);
    const figure = (atX: number, atY: number, size: number) => {
      const snow = sheet.snow[n];
      // Small trees go by where he lands. His shadow and the snow he throws up
      // wait until those are behind him.
      if (snow) place(snow, places.snow[n] as Rect, atX, atY, size, (n < land ? 1 : ease(land + 1.4, land + 4.4, at)) * (1 - ease(last - 10, last, at)));
      place(sheet.pictures[n], places.pictures[n], atX, atY, size);
    };
    ctx.save();
    ctx.imageSmoothingQuality = 'high';

    // What he threw up on the rise stays there and goes by with it.
    if (n >= lip) place(sheet.wake, places.wake, lipX, lipY, big, 1 - ease(lip + 6, lip + 26, at));

    if (n < lip) {
      // In along the top of the rise, at the speed he will have in the air.
      const left = 1 - at / lip, long = edge + (.95 * big / w) / near + .5 / near - .5 + .1;
      const across = edge - long * (.62 * left + .38 * left * left);
      let from = -.45, to = .5;
      for (let i = 0; i < 18; i++) {
        const t = (from + to) / 2;
        if (crest(t)[0] < across) from = t;
        else to = t;
      }
      const [bootX, bootY] = rise(across, crest(to)[1] - .3 * big / h / near);
      figure(bootX, bootY, big);
    } else if (n < land) {
      // Measured with every picture of him, from a small phone to a wide screen:
      // body, skis and poles are never in front of the hatch or the dancers. So he
      // goes up steeply, is small early, and is past the hut before he comes down.
      const t = (at - lip) / (land - lip), size = 1 / mix(1 / big, 1 / small, t ** (tall ? .6 : .94)), [midX, midY] = middles[n];
      const [offX, offY] = middles[lip], [onX, onY] = middles[land];
      const fromX = lipX + offX * big, fromY = lipY + offY * big, toX = downX + onX * small, toY = downY + onY * small;
      // On a phone the hut is right in front of him, so there he pops off the lip.
      const up = t ** (tall ? 1 : 1.37);
      const bodyX = mix(fromX, toX, mix(t, ease(0, 1, t), .88)), bodyY = mix(fromY, toY, t) - .6 * h * 4 * up * (1 - up) - (tall ? 1.1 * h * t * (1 - t) ** 6 : 0);
      // His shadow, down and to the right, on the rise he leaves. The next snow it
      // could lie on is where he lands, and there it is part of his own pictures.
      const shade = sheet.shades[n - lip];
      if (shade) place(shade, places.shades[n - lip], bodyX + .17 * size, lipY + .78 * big, size, .75 * (1 - ease(.02, .13, t)));
      place(sheet.pictures[n], places.pictures[n], bodyX - midX * size, bodyY - midY * size, size);
    } else {
      // Down past the hut and out to the right, closer all the time.
      const k = (at - land) / (last - land), away = w * 1.04 + 1.6 * small - downX, gone = away * (.5 * k + .5 * k * k);
      figure(downX + gone, downY + gone * .4, small * (1 + .4 * k));
    }
    ctx.restore();
  }

  return {
    load, draw,
    /** How much of the sky is his at `v`, from 0 to 1. */
    airborne(v: number) {
      const at = (v - start) * pace;
      return !lit || missed ? 0 : ease(lip - 5, lip + 2, at) * (1 - ease(land - 6, land + 2, at));
    },
    relight(light: typeof relit) {
      relit = light;
      if (asked) void prepare();
    },
  };
}
