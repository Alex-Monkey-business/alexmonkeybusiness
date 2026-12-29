// The time of day. The paintings are made in the middle of the day; in the
// evening and at night each one is painted over once, on the graphics card, and
// the scene then uses that copy. Nothing extra has to be done per frame.
import { cast, sequence } from './powder';
import { createWarp, type Painting } from './warp';

/** The bulbs along the eaves of the hut, in the painting's own pixels. */
export const bulbs = [[414, 473], [559, 456], [718, 440], [848, 424], [947, 399], [1047, 434], [1165, 450], [1289, 472]];

export type Hour = 'day' | 'evening' | 'night';
type Stops = [number, string][];
export type Kind = keyof typeof kinds;
// Whoever turns over in the air has no side that is always up, so no edge of light: 5.5.
const kinds = { mountain: 0, face: .05, ridge: .25, trees: 1, desk: 2, fingers: 3, skis: 4, rider: 4.7, figure: 5, hut: 5.2, crowd: 5.3, host: 5.4, airborne: 5.5, box: 6, paper: 7 };

interface Mood {
  sky: Stops; ground: Stops; lit: Stops; shade: Stops; branch: Stops; glow: Stops;
  /** Powder in the air, the shadow side of anyone in the open, and the cable. */
  cloud: string; dusk: string; cable: string;
}
const moods: Record<Exclude<Hour, 'day'>, Mood> = {
  evening: {
    sky: [[0, '#04209c'], [.5, '#0a33bd'], [.78, '#3a56cc'], [.93, '#e08a72'], [1, '#ff9a5a']],
    ground: [[0, '#152377'], [.4, '#3f5cc0'], [.8, '#9dadea'], [1, '#cfd6f8']],
    lit: [[0, '#5e1140'], [.35, '#c23a1e'], [.65, '#ff6a2c'], [.88, '#ff9a55'], [1, '#ffc07c']],
    shade: [[0, '#0d1560'], [.35, '#2440ac'], [.75, '#6f86dc'], [1, '#a9b8f2']],
    branch: [[0, '#241a60'], [.5, '#cc6a58'], [1, '#ffbd88']],
    glow: [[0, '#7a2a3a'], [.7, '#ff9c62'], [1, '#ffd3a0']],
    cloud: '#ffdcd0', dusk: 'rgba(52, 18, 110, .16)', cable: '#101c52',
  },
  night: {
    sky: [[0, '#030c4a'], [.5, '#06188a'], [1, '#1436c0']],
    ground: [[0, '#0a1a70'], [.4, '#2c49b4'], [.8, '#6f8be2'], [1, '#a3b7f6']],
    lit: [[0, '#0a1a6e'], [.45, '#3f5cc4'], [.8, '#93a9f0'], [1, '#d5dffc']],
    shade: [[0, '#040c46'], [.4, '#10268a'], [.8, '#3350bb'], [1, '#5d78dc']],
    branch: [[0, '#0a1a70'], [.4, '#2c49b4'], [.8, '#6f8be2'], [1, '#a3b7f6']],
    glow: [[0, '#0a1a70'], [1, '#a3b7f6']],
    cloud: '#98b0ff', dusk: 'rgba(6, 12, 66, .42)', cable: '#1b2d7e',
  },
};
const rows = ['ground', 'lit', 'shade', 'branch', 'glow'] as const;

const paint = `
uniform float kind, night;
const vec2 bulbs[8] = vec2[8](${bulbs.map(([x, y]) => `vec2(${x}, ${y})`).join(', ')});
vec3 ramp(float row, float l) {
  return textureLod(two, vec2((clamp(l, 0., 1.) * 255. + .5) / 256., (row * 4. + 2.) / 20.), 0.).rgb;
}
vec4 at(vec2 p, float blur) {
  vec4 c = textureLod(one, p, blur);
  return vec4(c.rgb / max(c.a, .004), c.a);
}
float light(vec3 c) { return dot(c, vec3(.3, .59, .11)); }
float range(vec3 c) { return max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b)); }
float bell(float x) { return exp(-x * x); }
// Light that catches the edges facing (x, y).
float rim(vec2 step) {
  vec2 s = step / vec2(textureSize(one, 0));
  return textureLod(one, uv, 1.).a * (1. - (textureLod(one, uv + s * .55, 1.5).a + textureLod(one, uv + s, 1.5).a + textureLod(one, uv + s * 1.45, 1.5).a) / 3.);
}
void main() {
  vec4 here = at(uv, 0.);
  vec3 c = here.rgb, o;
  float l = light(c), r = range(c);
  if (kind > 6.5) {
    // Only the grain of the paper, to lay over a new sky.
    float grain = l / max(light(at(uv, 5.).rgb), .02) - 1.;
    color = vec4(vec3(step(0., grain)), 1) * min(.25, abs(grain) * (grain > 0. ? .06 : .2));
    return;
  }
  if (kind < .5) {
    // The face of the mountain is also painted on its own, larger.
    vec2 p = kind > .01 && kind < .1 ? vec2(430, 110) + uv * vec2(700, 600) : uv * vec2(1672, 941);
    float sun = min(1., 1.1 * smoothstep(-.06, .16, c.r - c.b) * smoothstep(.25, .6, l));
    if (night < .5) sun *= .12 + .88 * (1. - smoothstep(405., 560., p.y));
    vec3 snow = ramp(0., l);
    float glow = bell((p.x - 775.) / 366.) * bell((p.y - 897. - .06 * (p.x - 775.)) / 71.) * smoothstep(.5, .85, l) * .85;
    snow = mix(snow, ramp(4., l), glow * (1. - night));
    float field = smoothstep(-6., 6., p.y - mix(812., 744., smoothstep(0., 660., p.x)) + 104. * smoothstep(660., 1672., p.x));
    o = mix(mix(ramp(2., l), ramp(1., l), sun), snow, field);
    // Along the ridge, the last of the old sky goes with the rest of it.
    float old = smoothstep(.42, .55, c.b - c.r) * smoothstep(.36, .48, dot(at(uv, 4.).rgb, vec3(-1, 0, 1)));
    if (kind > .1) here.a *= 1. - old;
  } else if (kind < 1.5) {
    o = night > .5 ? c * vec3(.20, .34, .72) : c * vec3(.60, .52, .85) + vec3(.03, 0, .07) * l;
    float snow = smoothstep(.45, .7, l) * smoothstep(.55, .25, r);
    float low = max(night, smoothstep(.3, .5, uv.y));
    float glow = bell((uv.x - .233) / .295) * bell((uv.y - 1.14) / .2) * .85 * smoothstep(.5, .85, l) * (1. - night);
    o = mix(o, mix(ramp(3., l), mix(ramp(0., l), ramp(4., l), glow), low), max(snow, smoothstep(.925, .945, uv.y)));
  } else {
    vec2 size = vec2(1536, 1024), p = uv * size;
    // The fingers lie on a sheet of their own, four pieces side by side.
    if (kind > 2.5 && kind < 3.5) p = vec2(730. + mod(uv.x * 360., 90.), 360. + uv.y * 70.);
    bool seated = kind < 3.5;
    if (night < .5) {
      o = c * vec3(1, .85, .78) + vec3(.02, 0, .05);
      if (kind < 5.5 && (kind < 2.5 || kind > 3.5)) o += .55 * rim(vec2(0, 9)) * vec3(1, .6, .31) * (.4 + l);
    } else {
      o = pow(c, vec3(1.12)) * vec3(.58, .47, .64) + vec3(0, .01, .07) * (.3 + l);
      if (kind < 5.5 && (kind < 2.5 || kind > 3.5)) o += .28 * rim(vec2(-.4, 6)) * vec3(.68, .75, 1) * (.3 + l);
      if (seated) {
        // The screen is the lamp now.
        float reach = pow(bell(length((p - vec2(700, 300)) / vec2(1.15, 1)) / 430.), .35);
        float front = max(smoothstep(735., 860., p.x) * smoothstep(480., 430., p.y), smoothstep(620., 900., p.x)) * smoothstep(700., 520., p.y);
        o += front * smoothstep(1500., 700., p.x) * bell((p.y - 300.) / 420.) * reach * c * vec3(.25, .42, .75);
        if (kind < 2.5) o += rim(vec2(.15, 11)) * bell((p.x - 1000.) / 420.) * smoothstep(620., 420., p.y) * smoothstep(740., 800., p.x)
          * vec3(.56, .75, 1) * 1.25 * (.35 + .65 * l);
        o += bell(length((p - vec2(1212, 190)) / vec2(52, 85))) * smoothstep(.12, .5, l) * vec3(.5, .7, 1) * .42;
        o += bell(length((p - vec2(800, 400)) / vec2(85, 55))) * l * vec3(.55, .72, 1) * .4;
      }
      if (kind > 5.5) o += bell((uv.x * 840. - 437.) / 390.) * bell((uv.y * 600. - 183.) / 150.) * c * vec3(1, .69, .38) * .55;
    }
    if (kind > 5.1 && kind < 5.5) {
      // The lamps in the hut are lit whatever the hour, and he stands in them.
      // The dancers only catch some of it.
      if (kind > 5.25) {
        o = mix(o, c, kind > 5.35 ? .72 : .34);
        if (kind < 5.35) {
          // Warm from the hatch on the side that faces it, and the blue of the
          // evening on the other. The wider pictures stand to the left of it.
          float side = fract(uv.x * 9.) < .5287 ? 1. : -1., px = float(textureSize(one, 0).x) / 3915.;
          // Bare skin is light already, and only gets warmer.
          float skin = smoothstep(.12, .26, c.r - c.b) * smoothstep(.36, .5, l);
          o += rim(vec2(7. * side, -2) * px) * mix(vec3(1, .5, .16) * (.1 + .85 * l), vec3(.2, .05, -.06), skin);
          o += rim(vec2(-5. * side, -2) * px) * vec3(.14, .3, .8) * (.1 + .4 * l) * (1. - .7 * skin);
        }
      }
      else {
        vec3 wide = at(uv, 2.).rgb;
        float white = smoothstep(.62, .45, range(wide)) * smoothstep(.5, .62, light(wide)) * smoothstep(.62, .5, r) * smoothstep(.36, .5, l);
        o = mix(o, ramp(0., l), white);
        float inside = step(545., p.x) * step(p.x, 1252.) * step(478., p.y) * step(p.y, 812.);
        float lamp = smoothstep(.3, .55, c.r - c.b) * smoothstep(.45, .7, c.r);
        // White hot in the middle, so they go by where they hang.
        float bulb = 0.;
        for (int i = 0; i < 8; i++) bulb = max(bulb, smoothstep(24., 15., distance(p, bulbs[i])));
        bulb *= smoothstep(.5, .7, l);
        o = mix(o, c, max(lamp * mix(.75, 1., inside), bulb));
      }
    }
    if (kind > 4.6 && kind < 4.8) {
      // Somebody in the open, with the snow he throws up. That is lit like the
      // mountain behind it, and at night it catches more of the moon than what
      // lies still. In the evening his suit has to stand off a glowing slope.
      vec3 suit = night > .5 ? c * vec3(.86, .66, .8) + vec3(0, .01, .05) : c * vec3(.92, .52, .52);
      float sun = smoothstep(-.06, .16, c.r - c.b) * smoothstep(.25, .6, l);
      vec3 snow = mix(ramp(2., l), ramp(1., l), sun);
      if (night > .5) snow = mix(snow, ramp(1., 1.), smoothstep(.55, .95, l) * .3) + .02 * smoothstep(.7, .95, l);
      // In the air it catches the last sun a little better than the slope.
      else snow = mix(snow, ramp(1., .88) + vec3(0, .08, .09), sun * smoothstep(.76, .94, l));
      float gear = smoothstep(.36, .28, l) * smoothstep(.17, .1, r);
      // His skis are dark, and catch a little of the sky.
      snow = mix(snow, c * (night > .5 ? vec3(.8, .9, 1.45) : vec3(.78, .66, .85)), gear);
      o = mix(snow, suit, smoothstep(.34, .46, c.r - c.b));
    }
    // What lies in the snow is snow.
    if (kind < 2.5 || (kind > 3.5 && kind < 4.5)) {
      vec3 wide = at(uv, 2.).rgb;
      float white = smoothstep(.5, .38, range(wide)) * smoothstep(.34, .46, light(wide)) * smoothstep(.5, .4, r) * smoothstep(.3, .42, l);
      white *= 1. - smoothstep(.03, .07, min(wide.r - wide.g, wide.b - wide.g - .05));
      white *= kind < 2.5 ? smoothstep(790., 810., p.y) : smoothstep(.745, .765, uv.y);
      vec3 snow = ramp(0., l);
      if (kind < 2.5) snow += night * .55 * bell((p.x - 640.) / 520.) * bell((p.y - 930.) / 150.) * smoothstep(.3, .8, l) * vec3(.26, .40, .7);
      if (kind > 3.5) snow = mix(snow, ramp(4., l), (1. - night) * mix(.62, .3, uv.x) * smoothstep(.45, .8, l));
      o = mix(o, snow, white);
    }
    if (kind < 2.5) {
      // The glass keeps its own colours.
      vec2 q = abs(p - vec2(600, 204)) - vec2(72, 62);
      float glass = 1. - smoothstep(22., 27., length(max(q, 0.)) + min(max(q.x, q.y), 0.));
      o = mix(o, night > .5 ? c * 1.12 + .03 : c, glass);
    }
  }
  color = vec4(clamp(o, 0., 1.) * here.a, here.a);
}`;

const hex = (color: string) => [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));

const field = sequence(8);
// Where the stars are, in screens from the summit. There are more of them than
// the opening shows, for the camera to turn towards.
const stars = Array.from({ length: 640 }, () => ({
  x: field() * 2.7 - 1.15, y: field() ** 1.25 * 1.05 - .5, r: .55 + 1.25 * field() ** 3, glow: .35 + .65 * field(), own: field() * 6.3,
}));

export function createLight() {
  const root = document.documentElement;
  const warp = createWarp(paint);
  let hour: Hour = 'day', mood: Mood | undefined, ramps: HTMLCanvasElement, grain: HTMLCanvasElement;

  function copy(from: CanvasImageSource, width: number, height: number, sx = 0, sy = 0, sw = 0, sh = 0) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const c = canvas.getContext('2d')!;
    if (sw) c.drawImage(from, sx, sy, sw, sh, 0, 0, width, height);
    else c.drawImage(from, 0, 0, width, height);
    return canvas;
  }
  function drawn(painting: Painting, kind: Kind) {
    const width = 'naturalWidth' in painting ? painting.naturalWidth : painting.width;
    const height = 'naturalHeight' in painting ? painting.naturalHeight : painting.height;
    const done = warp([painting, ramps], width, height, { kind: kinds[kind], night: hour === 'night' ? 1 : 0 });
    return done && copy(done, width, height);
  }
  /** Whether this machine can paint in another light at all. */
  const able = () => !!warp([copy(document.createElement('canvas'), 1, 1)], 1, 1, {});

  /** Turn it. Without a graphics card there is only daylight. */
  function set(next: Hour, poster: Painting) {
    hour = next;
    mood = next === 'day' ? undefined : moods[next];
    if (mood) {
      ramps = document.createElement('canvas');
      ramps.width = 256;
      ramps.height = 20;
      const c = ramps.getContext('2d')!;
      rows.forEach((row, i) => {
        const band = c.createLinearGradient(0, 0, 256, 0);
        for (const [at, color] of mood![row]) band.addColorStop(at, color);
        c.fillStyle = band;
        c.fillRect(0, i * 4, 256, 4);
      });
      const sheet = drawn(copy(poster, 500, 500, 4, 4, 500, 500), 'paper');
      if (sheet) grain = sheet;
      else {
        hour = 'day';
        mood = undefined;
      }
    }
    root.dataset.light = hour;
    cast(mood?.cloud, snow);
    for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name=theme-color]')) {
      meta.dataset.day ??= meta.content;
      meta.content = !mood ? meta.dataset.day : meta.media.includes('portrait') ? snow(meta.dataset.day) : mood.sky[0][1];
    }
    return hour === next;
  }

  /** What a colour picked from the snow in daylight looks like now. */
  function snow(color: string) {
    if (!mood) return color;
    const [r, g, b] = hex(color), l = (.3 * r + .59 * g + .11 * b) / 255;
    const i = Math.max(1, mood.ground.findIndex(([at]) => at >= l)), [from, a] = mood.ground[i - 1], [to, z] = mood.ground[i];
    const low = hex(a), high = hex(z), t = (l - from) / (to - from);
    return `rgb(${low.map((n, k) => Math.round(n + (high[k] - n) * t)).join(', ')})`;
  }

  /** The painting in this light. */
  const on = (painting: Painting, kind: Kind) => mood ? drawn(painting, kind) ?? painting : painting;

  /** What the monitor shows: the sun on its way down, or the moon. Painted
      over the pixel sun in the desk's 1536 × 1024 coordinates. */
  function glass(desk: Painting) {
    if (!mood) return;
    const canvas = desk as HTMLCanvasElement, c = canvas.getContext('2d')!, unit = canvas.width / 1536;
    c.save();
    c.scale(unit, unit);
    c.drawImage(canvas, 588 * unit, 124 * unit, 46 * unit, 46 * unit, 637.5, 137.5, 46, 46);
    c.translate(640.5, 140.5);
    c.scale(5, 5);
    c.fillStyle = hour === 'night' ? '#fff4de' : '#ff7028';
    c.fill(new Path2D(hour === 'night' ? 'M3 0h2v1H4v1H3v3h1v1h1v1h2v1H2V7H1V6H0V2h1V1h2ZM7 6h1v1H7Z' : 'M2 2h4v1h1v1h1v2H0V4h1V3h1Z'));
    c.restore();
  }

  /** A new sky, `over` pixels past every edge, down to the horizon at `floor` of
      the height. Gives up if the painted one will do. */
  function sky(ctx: CanvasRenderingContext2D, w: number, h: number, over = 0, floor = .72) {
    if (!mood) return false;
    const fall = ctx.createLinearGradient(0, 0, 0, h * floor);
    for (const [at, color] of mood.sky) fall.addColorStop(at, color);
    ctx.fillStyle = fall;
    ctx.fillRect(-over, -over, w + 2 * over, h + 2 * over);
    ctx.drawImage(grain, -over, -over, w + 2 * over, h + 2 * over);
    return true;
  }

  /** Stars and a moon, which stay put behind the summit when the camera turns. */
  function heavens(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, moonX: number, moonY: number, whole = 0) {
    if (hour !== 'night') return;
    const t = performance.now() / 1000, unit = Math.max(.8, Math.min(1.5, Math.sqrt(w * h) / 1100));
    ctx.save();
    ctx.fillStyle = '#fff1cf';
    for (const star of stars) {
      const px = x + star.x * w, py = y + star.y * h;
      if (px < -.4 * w || px > 1.4 * w || py < -.4 * h) continue;
      ctx.globalAlpha = star.glow * (.86 + .14 * Math.sin(t * .8 + star.own));
      ctx.beginPath();
      ctx.arc(px, py, star.r * unit, 0, 7);
      ctx.fill();
    }
    const r = 21 * unit, mx = x + moonX;
    // `whole` keeps it from being cut by the top of the picture.
    const my = y + moonY + whole * Math.max(0, r * 1.7 - y - moonY);
    const halo = ctx.createRadialGradient(mx, my, r * .9, mx, my, r * 9);
    for (const [at, alpha] of [[0, .27], [.12, .17], [.3, .075], [.6, .02], [1, 0]]) halo.addColorStop(at, `rgba(143, 169, 255, ${alpha})`);
    ctx.globalAlpha = 1;
    ctx.fillStyle = halo;
    ctx.fillRect(mx - r * 9, my - r * 9, r * 18, r * 18);
    ctx.fillStyle = '#fff0cc';
    ctx.beginPath();
    ctx.arc(mx, my, r, 0, 7);
    ctx.fill();
    ctx.fillStyle = 'rgba(150, 128, 92, .16)';
    for (const [ox, oy, size] of [[.3, -.25, .36], [-.36, .3, .26], [.2, .45, .15], [-.3, -.38, .13]]) {
      ctx.beginPath();
      ctx.arc(mx + ox * r, my + oy * r, size * r, 0, 7);
      ctx.fill();
    }
    ctx.restore();
  }

  /** The air around the monitor, in desk coordinates. */
  function screen(ctx: CanvasRenderingContext2D, strength: number) {
    if (hour !== 'night' || strength <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = strength;
    ctx.translate(602, 204);
    const glow = ctx.createRadialGradient(0, 0, 70, 0, 0, 190);
    glow.addColorStop(0, 'rgba(34, 66, 140, .5)');
    glow.addColorStop(.45, 'rgba(34, 66, 140, .2)');
    glow.addColorStop(1, 'rgba(34, 66, 140, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.rect(-190, -190, 380, 380);
    ctx.roundRect(-97, -88, 194, 175, 24);
    ctx.fill('evenodd');
    ctx.restore();
  }

  return {
    able, set, on, glass, sky, heavens, screen, snow,
    get hour() { return hour; },
    get cable() { return mood?.cable ?? '#142246'; },
    get dusk() { return mood?.dusk; },
  };
}
