import { createWarp, type Painting } from './warp';

// One light wind for the whole picture, from the right, the way the steam from
// the cup is carried. What stands in the snow is held still at its foot.
const gust = `
uniform float time, amount, shake;
float gust(float x) { return .5 + .32 * sin(time * .43 + x * 3.1) + .18 * sin(time * .19 + x * 1.7 + 2.); }`;

const trees = `${gust}
void main() {
  float up = clamp((.92 - uv.y) / .9, 0., 1.), g = gust(uv.x);
  float bend = g * (.62 + .38 * sin(time * 1.25 + uv.x * 9.));
  float needles = sin(time * 2.1 + uv.x * 71. + uv.y * 38.) * sin(time * 1.3 - uv.x * 29. + uv.y * 57.);
  vec2 from = uv;
  from.x += amount * (.0068 * pow(up, 1.6) * bend + .0006 * sqrt(up) * g * needles);
  from.x += shake * .0016 * sqrt(up) * sin(time * 31. + uv.x * 60. + uv.y * 9.);
  from.y += amount * .0013 * sqrt(up) * g * needles;
  color = texture(one, from);
}`;

// Two poles and two skis in one painting, 724 × 2172. Each gives on its own.
const skis = `${gust}
void main() {
  vec2 p = uv * vec2(724, 2172);
  float g = gust(.6), ski = smoothstep(243., 253., p.x);
  float own = mix(step(134., p.x) * 1.9, 3.4 + step(433., p.x) * .8, step(.5, ski));
  float up = clamp((mix(1770., 1680., ski) - p.y) / mix(1160., 1650., ski), 0., 1.);
  float give = up * up * g * (.45 + .55 * sin(time * mix(2.3, 1.7, step(.5, ski)) + own));
  float x = mix(11., 9., ski) * give;
  // The straps hang free from the grips.
  float strap = smoothstep(655., 790., p.y) * step(p.y, 800.) * (1. - smoothstep(52., 58., p.x))
    + smoothstep(705., 850., p.y) * step(p.y, 875.) * smoothstep(209., 215., p.x) * (1. - ski);
  x += 9. * strap * (.3 + g) * sin(time * 2.6 + own);
  float tremble = 7. * shake * up * sin(time * 41. + own * 2.);
  color = texture(one, uv + vec2((amount * x + tremble) / 724., 0));
}`;

export function createWind() {
  const forest = createWarp(trees), planted = createWarp(skis);
  const blow = (warp: ReturnType<typeof createWarp>, painting: Painting, strength: number, shake: number, width: number, height: number) =>
    strength > 0 && warp([painting], width, height, { time: performance.now() / 1000 % 6000, amount: strength, shake }) || painting;
  return {
    /** The trees as they stand right now, `width` pixels across. */
    trees(painting: Painting, strength: number, shake: number, width: number) {
      width = Math.min(2172, width);
      return blow(forest, painting, strength, shake, width, width / 3);
    },
    skis: (painting: Painting, strength: number, shake: number, width: number) =>
      blow(planted, painting, strength, shake, Math.min(724, width), Math.min(724, width) * 3),
  };
}
