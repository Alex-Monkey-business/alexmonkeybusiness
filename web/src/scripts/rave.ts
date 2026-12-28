import rhythm from '../data/beat.json';
import { sequence } from './powder';
import type { Hour } from './light';
import type { Painting } from './warp';

// The light show behind the hut: a fan of thin beams from one lamp behind the
// roof, violet haze between the trees and a few pink lamps at their feet.
// Everything is painted once and then only moved and blended. Where the beams
// point is worked out from where the song is, so it is the same however you
// got there.
type Pen = CanvasRenderingContext2D;

const TAU = Math.PI * 2;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (n: number) => { n = clamp(n); return n * n * (3 - 2 * n); };

// The hut is measured in its own 1536 × 1024 pixels, from the doorstep. The
// lamp stands behind the left slope of the roof, just below the edge of the snow. On
// an upright screen that end of the hut is out of the picture, so it moves in.
const step = [768, 905];
const lamps = { wide: [188, 400], narrow: [574, 288] } as const;

// Which way the beams point, in degrees from straight right. `rest` is where
// they gather in the quiet parts: four bundles, and the first in each stays on.
const fans = {
  wide: {
    open: [171, 165, 158, 149, 137, 121, 102, 82, 63, 47.5, 37, 29.5],
    rest: [156, 156, 156, 156, 121, 121, 121, 84, 84, 84, 52, 52], sweep: 6,
  },
  narrow: {
    open: [97, 88, 79.5, 71.5, 64, 57.5, 52, 47, 42.5, 38.5, 35, 32],
    rest: [92, 92, 92, 76, 76, 76, 60, 60, 60, 45, 45, 45], sweep: 3,
  },
};
const random = sequence(307);
const beams = fans.wide.open.map((_, i) => ({ look: i % 3, own: random() * TAU, bright: .74 + .26 * random(), late: random() }));

// The first beat of a bar is two beats into the file.
const bars = Math.ceil(rhythm.bass.length / 30 * rhythm.bpm / 240) + 1;
const bar = (beat: number) => (beat - 2) / 4;
// How much bass there is up to each bar line, so an average is one subtraction.
const sum = [0];
for (let n = 0; n < bars; n++) {
  const from = Math.floor((n * 4 + 2) * 1800 / rhythm.bpm), to = Math.floor((n * 4 + 6) * 1800 / rhythm.bpm);
  let loud = 0;
  for (let i = from; i < to; i++) loud = Math.max(loud, parseInt(rhythm.bass[i] ?? '0', 36) / 35);
  sum.push(sum[n] + smooth((loud - .25) / .5));
}
const heard = (b: number) => {
  b = Math.max(0, Math.min(bars, b));
  const n = Math.min(bars - 1, Math.floor(b));
  return mix(sum[n], sum[n + 1], b - n);
};
/** How far the fan has opened. It takes a bar and a half either way, most of it
    right away. */
const opened = (b: number) => 1 - (1 - clamp((heard(b) - heard(b - 1.5)) / 1.5)) ** 1.7;

function canvas(width: number, height: number) {
  const made = document.createElement('canvas');
  made.width = width;
  made.height = height;
  return made;
}

// Painted at about the size it is shown, so the grain stays as fine as the paper's.
const long = 1200, thick = 44;
/** One beam, left to right: a pale turquoise core in a blue edge, drawn with a
    dry brush, thin at the lamp and gone at the far end. */
function stroke(seed: number) {
  const next = sequence(seed), made = canvas(long, thick), c = made.getContext('2d')!;
  const image = c.createImageData(long, thick), lattice = Float32Array.from({ length: 4096 }, next);
  const noise = (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j);
    const at = (a: number, b: number) => lattice[(b & 31) * 128 + (a & 127)];
    return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v);
  };
  for (let y = 0; y < thick; y++) for (let x = 0; x < long; x++) {
    const far = x / long, half = 1.3 + 15.5 * far, i = (y * long + x) * 4;
    const rough = (noise(x / 11, y / 3 + 9) - .5) * (.9 + 8 * far) + (next() - .5) * (.5 + 4 * far);
    const away = Math.abs(y + .5 - thick / 2) + rough;
    const body = clamp(half - away + .5), core = clamp(half * mix(.72, .46, far) - away + .5);
    // Bristles run along the beam, and leave more bare paper the further out it gets.
    const dry = mix(1, smooth((.55 * noise(x / 46, y / 1.7) + .45 * noise(x / 210, 40)) * 3.4 - 1.05), Math.min(1, .25 + far * 2.2));
    const fade = 1.2 * (1 - far) ** 1.15 * (.4 + .6 * smooth((1 - far) * 4));
    const pale = core * (1 - far) ** 2.5;
    image.data[i] = mix(10, 170, pale) + 40 * core;
    image.data[i + 1] = mix(66, 255, Math.min(1, core * .9 + pale * .1));
    image.data[i + 2] = mix(255, 214, core);
    image.data[i + 3] = 255 * body * mix(.5, 1, core) * Math.min(1, 1.5 * fade) * mix(.4, 1, dry) * (.78 + .22 * next());
  }
  c.putImageData(image, 0, 0);
  return made;
}

/** A bank of haze, in colours that make violet when they are added to the blue of
    the sky: soft dabs in a wide, flat heap, denser along the ground. */
function bank(seed: number, colors: string[]) {
  const next = sequence(seed), made = canvas(512, 256), c = made.getContext('2d')!;
  for (let i = 0; i < 46; i++) {
    const x = 256 + 400 * (next() + next() - 1) * .55, y = 196 - 150 * next() ** 1.5, r = 26 + 50 * next();
    const dab = c.createRadialGradient(0, 0, 0, 0, 0, r), color = colors[i % colors.length];
    for (const [at, alpha] of [[0, .34], [.45, .19], [1, 0]]) dab.addColorStop(at, `rgba(${color}, ${alpha})`);
    c.save();
    c.translate(x, y);
    c.scale(1.7, .8);
    c.fillStyle = dab;
    c.fillRect(-r, -r, 2 * r, 2 * r);
    c.restore();
  }
  // No edge may show, whatever the dabs did.
  c.globalCompositeOperation = 'destination-in';
  c.translate(256, 128);
  c.scale(256, 128);
  const edge = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  for (const [at, alpha] of [[0, 1], [.3, .92], [.6, .5], [.85, .1], [1, 0]]) edge.addColorStop(at, `rgba(0, 0, 0, ${alpha})`);
  c.fillStyle = edge;
  c.fillRect(-1, -1, 2, 2);
  return made;
}

/** A wide, faint cone, standing on its tip at the bottom. */
function shaft() {
  const made = canvas(128, 256), c = made.getContext('2d')!;
  const image = c.createImageData(128, 256), next = sequence(77);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 128; x++) {
    const far = 1 - y / 256, across = Math.abs(x - 63.5) / (4 + 58 * far), i = (y * 128 + x) * 4;
    image.data[i] = mix(40, 84, far);
    image.data[i + 1] = mix(120, 60, far);
    image.data[i + 2] = 255;
    image.data[i + 3] = 255 * smooth(1.05 - across) * (1 - far) ** 1.4 * smooth(far * 9) * (.9 + .1 * next());
  }
  c.putImageData(image, 0, 0);
  return made;
}

function glow(size: number, stops: [number, string][]) {
  const made = canvas(size, size), c = made.getContext('2d')!, r = size / 2;
  const fill = c.createRadialGradient(r, r, 0, r, r, r);
  for (const [at, color] of stops) fill.addColorStop(at, color);
  c.fillStyle = fill;
  c.fillRect(0, 0, size, size);
  return made;
}

/** What `painting` sends back of a coloured light: the snow a lot, dark
    needles and wood next to nothing. `mask` leaves only what the lamp reaches. */
function lit(painting: Painting, width: number, height: number, color: string, mask: (c: Pen) => void) {
  const made = canvas(width, height), c = made.getContext('2d')!;
  c.drawImage(painting, 0, 0);
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = color;
  c.fillRect(0, 0, width, height);
  const reach = canvas(width, height), m = reach.getContext('2d')!;
  m.drawImage(painting, 0, 0);
  mask(m);
  c.globalCompositeOperation = 'destination-in';
  c.drawImage(reach, 0, 0);
  return made;
}

// At the foot of the trees, in the wood's own 2172 × 724 pixels.
const points = [[452, 668, 1], [548, 652, .7], [1652, 662, .8], [1764, 672, 1], [1938, 668, .75]];

export interface Place {
  /** The doorstep on the screen, and the size of one hut pixel there. */
  x: number; y: number; unit: number;
  w: number; h: number; narrow: boolean;
  /** 0 as the hut comes into view, 1 when you stand in front of it. */
  near: number;
  /** The mountain, which the beams pass behind. */
  land: Path2D; view: DOMMatrix2DInit;
}
interface Music { beat: number | null; on: boolean }

export function createRave(ctx: Pen, still: () => boolean) {
  let art: { strokes: HTMLCanvasElement[]; violet: HTMLCanvasElement; blue: HTMLCanvasElement; cone: HTMLCanvasElement; lamp: HTMLCanvasElement; pink: HTMLCanvasElement } | undefined;
  let hour: Hour = 'day', wood: Painting | undefined, woods: HTMLCanvasElement | undefined;
  let roof: HTMLCanvasElement | undefined, roofOf: Painting | undefined, roofNarrow = false;
  let place: Place, level = 0, beat = 0, last = 0, damp = 0;
  // The sky without the mountain, kept for as long as the camera stands still.
  let clear: Path2D, clearAt = '';
  // Worked out once per frame, in `sky`.
  let force = 0, swell = 0, open = 0, tint = 0;

  /** The paintings have changed colour. `trees` is the wood the hut stands in. */
  function relight(next: Hour, trees: Painting) {
    hour = next;
    wood = trees;
    woods = roof = roofOf = undefined;
  }
  function prepare() {
    art ??= {
      strokes: [5, 19, 42].map(stroke),
      violet: bank(12, ['168, 34, 140', '190, 40, 130', '126, 36, 170']),
      blue: bank(31, ['30, 84, 255', '52, 60, 255', '24, 120, 240']),
      cone: shaft(),
      lamp: glow(128, [[0, '#f2fffb'], [.07, '#d8fff8'], [.12, 'rgba(90, 225, 240, .55)'], [.26, 'rgba(50, 130, 250, .2)'], [.58, 'rgba(80, 66, 240, .06)'], [1, 'rgba(70, 70, 255, 0)']]),
      pink: glow(64, [[0, '#ffc9ea'], [.17, '#ff86d2'], [.25, 'rgba(240, 60, 180, .5)'], [.55, 'rgba(210, 40, 190, .13)'], [1, 'rgba(235, 40, 200, 0)']]),
    };
    // The side of each tree that faces the hut.
    woods ??= wood && lit(wood, 2172, 724, '#9a3cff', c => {
      c.globalCompositeOperation = 'destination-out';
      c.globalAlpha = .62;
      for (const [from, to, side] of [[0, 1120, -1], [1120, 2172, 1]]) {
        c.save();
        c.beginPath();
        c.rect(from, 0, to - from, 724);
        c.clip();
        c.drawImage(wood!, side * 7, 5);
        c.restore();
      }
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'destination-in';
      const reach = c.createLinearGradient(0, 0, 2172, 0);
      for (const [at, alpha] of [[0, .12], [.2, .75], [.34, 1], [.5, 1], [.72, .7], [.86, .4], [1, .08]]) reach.addColorStop(at, `rgba(0, 0, 0, ${alpha})`);
      c.fillStyle = reach;
      c.fillRect(0, 0, 2172, 724);
      const low = c.createLinearGradient(0, 150, 0, 724);
      low.addColorStop(0, 'rgba(0, 0, 0, .3)');
      low.addColorStop(.7, '#000');
      c.fillStyle = low;
      c.fillRect(0, 0, 2172, 724);
    });
  }

  /** Where the song is, and how bright the show is because of it. */
  function follow({ beat: now, on }: Music) {
    const time = performance.now(), away = time - last > 300, dt = Math.min(.05, (time - last) / 1000);
    last = time;
    if (still()) {
      // One picture of it, for as long as the music plays.
      [level, open, swell, tint] = [on ? .6 : 0, .45, .5, .3];
      return;
    }
    // Nobody saw it for a while, so there is nothing to fade from.
    if (away) {
      if (now === null) level = 0;
      else beat = now;
    }
    // After a jump in the song it fades out, moves over and comes back.
    const lost = now !== null && Math.abs(now - beat) > 1;
    if (now !== null && (!lost || level < .02)) beat = now;
    level = clamp(level + (now !== null && !lost ? dt / 1.1 : -dt / (lost ? .35 : 1)));
    const b = bar(beat);
    open = opened(b);
    swell = open * (.5 + .5 * Math.cos(TAU * (beat - .12)));
    tint = .5 - .5 * Math.cos(TAU * b / 16);
  }

  const lamp = () => {
    const [x, y] = lamps[place.narrow ? 'narrow' : 'wide'];
    return [place.x + (x - step[0]) * place.unit, place.y + (y - step[1]) * place.unit];
  };
  /** How far it is from (x, y) to the edge of the picture. */
  const room = (x: number, y: number, cos: number, sin: number) =>
    Math.min(cos > 0 ? (place.w - x) / cos : cos < 0 ? -x / cos : 1e6, sin < 0 ? -y / sin : 1e6);

  function fan(x: number, y: number, share: number) {
    const { unit, h, narrow } = place, { open: wide, rest, sweep } = fans[narrow ? 'narrow' : 'wide'];
    const b = still() ? 0 : bar(beat), middle = (beams.length - 1) / 2;
    // Slowly over four bars when it is quiet, over two when it isn't, and it
    // always turns on a bar line. Every other phrase the fan breathes instead.
    const swing = sweep * mix(1.5 * Math.cos(TAU * b / 8), Math.cos(TAU * b / 4), open);
    const phrase = ((b / 8) % 2 + 2) % 2, breathe = smooth((phrase - 1) * 8 + .5) * (1 - smooth((phrase - 2) * 8 + .5)) + (1 - smooth(phrase * 8 + .5));
    const reach = 1500 * unit + .1 * h;
    for (const [i, { look, own, bright, late }] of beams.entries()) {
      const part = smooth(open * 1.5 - .5 * late), first = i === 0 || rest[i] !== rest[i - 1];
      const alpha = force * share * bright * (first ? mix(.8, 1, part) : part) * (.86 + .14 * swell);
      if (alpha < .01) continue;
      const turn = swing * mix(1, (middle - i) / middle, breathe * open) + .8 * Math.sin(b * .7 + own);
      const angle = (mix(rest[i], wide[i], part) + turn) * Math.PI / 180, cos = Math.cos(angle), sin = -Math.sin(angle);
      const length = Math.min(reach, room(x, y, cos, sin) * .97);
      if (length < 20) continue;
      const tall = Math.max(4, Math.min(reach, length * 1.25) * .0225);
      ctx.save();
      ctx.transform(cos, sin, -sin, cos, x, y);
      // Two brushes that trade places, as snow drifts through the light.
      const drift = .5 + .5 * Math.sin(b * 1.7 + own);
      ctx.globalAlpha = alpha * mix(.5, 1, drift);
      ctx.drawImage(art!.strokes[look], 0, -tall / 2, length, tall);
      ctx.globalAlpha = alpha * mix(1, .5, drift);
      ctx.drawImage(art!.strokes[(look + 1) % 3], 0, -tall / 2, length, tall);
      ctx.restore();
    }
  }

  /** The cones and the beams, `share` as bright as they come. */
  function shine(x: number, y: number, share: number) {
    const b = still() ? 0 : bar(beat);
    for (const [i, angle] of (place.narrow ? [8, 30] : [-52, -12, 34]).entries()) {
      const turn = (angle + 5 * Math.sin(b * .39 + i * 2)) * Math.PI / 180, tall = Math.min(950 * place.unit + .1 * place.h, room(x, y, Math.sin(turn), -Math.cos(turn)));
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(turn);
      ctx.globalAlpha = force * share * (.1 + .08 * open);
      ctx.drawImage(art!.cone, -tall * .2, -tall, tall * .4, tall);
      ctx.restore();
    }
    fan(x, y, share);
  }

  /** The beams and the haze behind the wood. Goes right after the sky and the
      mountain, before the trees and the hut. */
  function sky(at: Place, music: Music) {
    place = at;
    follow(music);
    force = hour === 'day' ? 0 : level * smooth((at.near - .04) / .22) * (hour === 'night' ? 1 : .8) * (1 - .75 * damp);
    if (force < .01) return;
    prepare();
    const { w, h, unit, narrow, y: floor } = at, [x, y] = lamp();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // Haze that lies along the horizon, far wider than the hut.
    const across = Math.max(w * .9, 1900 * unit), tall = 760 * unit + h * .14, low = floor - 300 * unit;
    const air = force * (hour === 'night' ? 1 : .85) * (.55 + .3 * open + .15 * swell);
    for (const [bank, share, off] of [[art!.violet, 1.45 - .4 * tint, -.12], [art!.blue, .1 + .3 * tint, .1]] as const) {
      ctx.globalAlpha = air * share;
      ctx.drawImage(bank, x + across * (off - (narrow ? .3 : .42)), low - tall * .62, across, tall);
    }
    ctx.save();
    const { a, e, f } = at.view, spot = [w, h, a, e, f].join();
    if (spot !== clearAt) {
      clearAt = spot;
      clear = new Path2D();
      clear.rect(0, 0, w, h);
      clear.addPath(at.land, at.view);
    }
    ctx.clip(clear, 'evenodd');
    shine(x, y, 1);
    ctx.restore();
    // From far off the lamp itself is in front of the mountain. There the beams
    // cross it, thin as breath, so that they still hang together.
    const faint = mix(.42, .13, smooth(at.near * 1.1 - .1));
    if (narrow || at.near < .8) {
      ctx.save();
      ctx.transform(a!, 0, 0, at.view.d!, e!, f!);
      ctx.clip(at.land);
      ctx.transform(1 / a!, 0, 0, 1 / at.view.d!, -e! / a!, -f! / at.view.d!);
      shine(x, y, faint * (narrow ? 1 : smooth((.8 - at.near) * 5)));
      ctx.restore();
    }
    const size = (120 + 40 * open + 10 * swell) * unit;
    ctx.globalAlpha = force * (.8 + .2 * open);
    ctx.drawImage(art!.lamp, x - size, y - size, size * 2, size * 2);
    ctx.restore();
  }

  /** What the wood right behind the hut catches of it. Takes what the wood
      itself was painted with, and goes on top of it, before the hut. */
  function trees(left: number, top: number, width: number) {
    if (force < .01 || !woods) return;
    const scale = width / 2172, { unit } = place;
    // On an upright screen the hut ends up covering all of it.
    if (place.x - 340 * unit < 0 && place.x + 480 * unit > place.w) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = force * (.8 + .2 * open + .15 * swell);
    ctx.drawImage(woods, left, top, width, width / 3);
    // Haze in between, down on the snow.
    const across = 1150 * unit, [x] = lamp();
    ctx.globalAlpha = force * (.27 + .1 * open + .05 * swell);
    ctx.drawImage(art!.violet, x - across * .62, place.y - 480 * unit, across, 470 * unit);
    ctx.drawImage(art!.violet, place.x + 380 * unit, place.y - 420 * unit, across * .8, 390 * unit);
    for (const [px, py, size] of points) {
      const r = 27 * size * scale * (1 + .08 * swell);
      ctx.globalAlpha = force * (.7 + .3 * open);
      ctx.drawImage(art!.pink, left + px * scale - r, top + py * scale - r, r * 2, r * 2);
    }
    ctx.restore();
  }

  /** The edge of the snow on the roof, lit from behind. Goes on top of the hut. */
  function rim(hut: Painting | undefined) {
    if (force < .01 || !hut) return;
    const { narrow, unit } = place;
    if (roofOf !== hut || roofNarrow !== narrow) {
      const [x, y] = lamps[narrow ? 'narrow' : 'wide'];
      roof = lit(hut, 1536, 620, '#6f7cff', c => {
        c.globalCompositeOperation = 'destination-out';
        for (const [down, alpha] of [[7, .35], [15, .5], [28, .7], [46, 1]]) {
          c.globalAlpha = alpha;
          c.drawImage(hut, 0, down);
        }
        c.globalAlpha = 1;
        c.globalCompositeOperation = 'destination-in';
        const reach = c.createRadialGradient(x, y, 0, x, y, 720);
        for (const [at, alpha] of [[0, 1], [.25, .75], [.6, .3], [1, 0]]) reach.addColorStop(at, `rgba(0, 0, 0, ${alpha})`);
        c.fillStyle = reach;
        c.fillRect(0, 0, 1536, 620);
      });
      [roofOf, roofNarrow] = [hut, narrow];
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = force * (.8 + .2 * open + .14 * swell);
    ctx.drawImage(roof!, place.x - step[0] * unit, place.y - step[1] * unit, 1536 * unit, 620 * unit);
    ctx.restore();
  }

  return {
    relight, sky, trees, rim,
    /** Hold the light back, 0 to 1, while somebody passes in front of it. */
    dim(amount: number) { damp = clamp(amount); },
  };
}
