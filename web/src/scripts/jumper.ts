import { createPuppet, follow, type Piece, type Point } from './puppet';
import { inside, jacket, legs, pole } from './rider';
import type { Painting } from './warp';

// The first skier, from the one painting there is of him, with joints. He comes off the lip
// tall, pulls his skis up under him, hangs there, and reaches for the snow again. The skis
// spring, the arms balance, and what is loose on him comes a little after.
// Everything is in the painting's own 1536 × 1024 pixels.

// The skis are laid flat on the sheet: this is where they lie in the painting.
const lean = -26.83 * Math.PI / 180, lay = [[Math.cos(lean), -Math.sin(lean)], [340.54, -720.41]];
const flat = ([x, y]: Point): Point => [lay[0][0] * x - lay[0][1] * y + lay[1][0], lay[0][1] * x + lay[0][0] * y + lay[1][1]];
const back = ([x, y]: Point): Point => {
  const dx = x - lay[1][0], dy = y - lay[1][1];
  return [lay[0][0] * dx + lay[0][1] * dy, -lay[0][1] * dx + lay[0][0] * dy];
};
/** The top edge of the near ski, over the far one. */
const edge = 'M60 300V262L74 252L90 247L165 244H390L465 245H615L690 244L765 243L840 241L915 239L990 236L1065 232L1140 227' +
  'L1215 220L1290 212L1365 201L1440 190L1470 188L1500 190L1520 196L1560 230V360H60Z';

const sheet = { width: 1600, height: 1230 };
const pieces = {
  far: { x: 0, y: 0, width: 1570, height: 215, across: 26, down: 2 },
  near: { x: 0, y: 220, width: 1570, height: 180, across: 26, down: 2 },
  body: { x: 0, y: 405, width: 930, height: 650, across: 20, down: 16 },
  legs: { x: 940, y: 405, width: 560, height: 440, across: 14, down: 12 },
  lining: { x: 940, y: 850, width: 580, height: 370, across: 8, down: 6 },
  pole: { x: 0, y: 1070, width: 420, height: 60, across: 1, down: 1 },
} satisfies Record<string, Piece>;
// Where the corner of each belongs in the painting, and for the skis on the flat.
const at = { far: [0, 38], near: [0, 178], body: [250, 0], legs: [435, 300], lining: [430, 250] } as const;
// The near pole, from the glove down to its point.
const stick = { from: [352, 527] as Point, to: [34, 756] as Point };

// His joints as he is painted.
const hip: Point = [530, 470], knee: Point = [790, 345], foot: Point = [735, 640];
const [thigh, shin] = [Math.hypot(knee[0] - hip[0], knee[1] - hip[1]), Math.hypot(foot[0] - knee[0], foot[1] - knee[1])];
const chest: Point = [660, 300], neck: Point = [800, 235], crown: Point = [905, 100], bobble: Point = [893, 50];
const shoulder: Point = [590, 240], elbow: Point = [320, 350], hand: Point = [400, 490];
const reach: Point = [905, 330], bow: Point = [975, 385], glove: Point = [1110, 335];
const pack: Point = [520, 80], hem: Point = [425, 600];

const spin = ([x, y]: Point, [ox, oy]: Point, degrees: number): Point => {
  const cos = Math.cos(degrees * Math.PI / 180), sin = Math.sin(degrees * Math.PI / 180);
  return [ox + (x - ox) * cos - (y - oy) * sin, oy + (x - ox) * sin + (y - oy) * cos];
};
const plus = ([x, y]: Point, [a, b]: Point, k = 1): Point => [x + a * k, y + b * k];

// The jump: when, how far his legs are out, how far his feet are behind him then, the
// slope of his skis, how far apart the skis are, how much they give, and how far his
// back, his head and his arms have turned from the painting. Degrees and pixels.
const jump = [
  [0, 1, 40, -15, 0, .9, -16, 6, 20, -16, -14, -10],
  [.2, 1, 40, -17, 1, -.9, -16, 8, 16, -14, -34, -18],
  [.33, .72, 26, -23, 3, .7, -9, 5, 2, -4, -26, -10],
  [.46, .12, 0, -27, 4.6, -.4, 2, -3, -8, 6, 0, 4],
  [.56, 0, 0, -23, 3, -.3, 6, -7, -5, 8, 8, 8],
  [.67, .28, 6, -11, -1.4, .2, 3, -5, 6, 2, -8, -2],
  [.8, .85, 28, 5, -2.8, .45, -7, 1, 18, -10, -30, -14],
  [.9, 1, 34, 11, -2, .1, -11, 4, 22, -14, -38, -16],
  [1, 1, 34, 14, -1, .2, -12, 5, 22, -14, -38, -16],
];
/** Through every row without a stop. */
function pose(time: number) {
  const t = Math.max(0, Math.min(1, time));
  let i = 0;
  while (i < jump.length - 2 && jump[i + 1][0] <= t) i++;
  const a = jump[i], b = jump[i + 1], before = jump[Math.max(0, i - 1)], after = jump[Math.min(jump.length - 1, i + 2)];
  const span = b[0] - a[0], s = (t - a[0]) / span;
  return a.map((v, n) => {
    const m = (b[n] - before[n]) / (b[0] - before[0]) * span, k = (after[n] - v) / (after[0] - a[0]) * span;
    return (2 * s ** 3 - 3 * s * s + 1) * v + (s ** 3 - 2 * s * s + s) * m + (3 * s * s - 2 * s ** 3) * b[n] + (s ** 3 - s * s) * k;
  });
}

export function createJumper(ctx: CanvasRenderingContext2D) {
  const puppet = createPuppet();
  let painted: HTMLCanvasElement | undefined, size = 1;

  /** Cut him up. Only when he looks another way than last time. */
  function cut(painting: Painting, coat: (lining: Painting) => Painting) {
    // A phone shows him smaller, and needs less of him.
    size = ctx.canvas.width < 1300 ? .75 : 1;
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [sheet.width * size, sheet.height * size];
    const c = canvas.getContext('2d')!;
    c.imageSmoothingQuality = 'high';
    const on = (piece: Piece, draw: () => void) => {
      c.save();
      c.scale(size, size);
      c.beginPath();
      c.rect(piece.x, piece.y, piece.width, piece.height);
      c.clip();
      c.translate(piece.x, piece.y);
      draw();
      c.restore();
    };
    const lie = ([dx, dy]: readonly [number, number]) => {
      c.translate(-dx, -dy);
      c.transform(lay[0][0], lay[0][1], -lay[0][1], lay[0][0], lay[1][0], lay[1][1]);
      c.drawImage(painting, 0, 0, 1536, 1024);
    };
    on(pieces.near, () => {
      c.translate(-at.near[0], -at.near[1]);
      c.clip(new Path2D(edge));
      c.translate(at.near[0], at.near[1]);
      lie(at.near);
    });
    on(pieces.far, () => {
      c.translate(-at.far[0], -at.far[1]);
      // Only the ski, and not the legs behind it.
      c.clip(new Path2D('M-10 170L30 166L200 163L560 160L800 153L980 142L1080 132L1200 112L1330 72L1420 48L1490 40L1550 60L1580 110L1550 170L1480 187' +
        'L1440 189L1365 200L1290 211L1215 219L1140 226L1065 231L990 235L915 238L840 240L765 242L615 244L165 243L90 246L60 250L-10 240Z'));
      c.translate(at.far[0], at.far[1]);
      lie(at.far);
    });
    on(pieces.body, () => {
      c.translate(-at.body[0], -at.body[1]);
      c.clip(jacket, 'evenodd');
      c.drawImage(painting, 0, 0, 1536, 1024);
    });
    on(pieces.legs, () => {
      c.translate(-at.legs[0], -at.legs[1]);
      c.clip(legs);
      // Above the skis.
      c.clip(new Path2D('M0 0H1536V120L1172 331L1080 402L1005 451L519 723L0 1000Z'));
      c.drawImage(painting, 0, 0, 1536, 1024);
    });
    const under = coat(inside(painting));
    on(pieces.lining, () => c.drawImage(under, 0, 0, 580, 370));
    on(pieces.pole, () => {
      const [x, y] = stick.from, turn = Math.atan2(stick.to[1] - y, stick.to[0] - x);
      c.translate(10, 30);
      c.rotate(-turn);
      c.translate(-x, -y);
      c.clip(pole);
      c.drawImage(painting, 0, 0, 1536, 1024);
    });
    painted = canvas;
  }

  /** Hands him over before he jumps. */
  const ready = () => !!painted && puppet.take(painted);

  /** Him at `u` of the jump, in the painting's coordinates, or false where it can't be done.
      `pixels` is how many of the screen's go to one of the painting's. */
  function draw(u: number, pixels: number) {
    if (!painted || !puppet.take(painted)) return false;
    const [, out, behind, slope, apart, give, lift, look, swing, fold, raise, bend] = pose(u);
    // What is loose on him is still where he was a moment ago.
    const late = pose(u - .05), lag = Math.max(-1, Math.min(1, (late[1] - out) * 1.6));
    const turn = slope + 26.83, along = slope * Math.PI / 180;
    const axis: Point = [Math.cos(along), Math.sin(along)], down: Point = [-axis[1], axis[0]];
    // His skis go out from under him, and the rest of him up as far: his weight stays on its way.
    const long = out * 185, up = .42 * long;
    let ankle = plus(plus(plus(foot, down, long), axis, -behind), [0, -up]);
    const seat = plus(hip, [-.12 * long, -up]);
    const far = Math.min(thigh + shin - 4, Math.hypot(ankle[0] - seat[0], ankle[1] - seat[1])), to = Math.atan2(ankle[1] - seat[1], ankle[0] - seat[0]);
    const open = Math.acos(Math.max(-1, Math.min(1, (thigh ** 2 + far ** 2 - shin ** 2) / (2 * thigh * far))));
    const kneeAt: Point = [seat[0] + thigh * Math.cos(to - open), seat[1] + thigh * Math.sin(to - open)];

    const back_ = (p: Point) => plus(spin(p, hip, lift), [seat[0] - hip[0], seat[1] - hip[1]]);
    const neckAt = back_(neck), head = (p: Point) => plus(spin(p, neck, lift + look), [neckAt[0] - neck[0], neckAt[1] - neck[1]]);
    const arm = (p: Point, from: Point, by: number) => { const s = back_(from); return plus(spin(p, from, lift + by), [s[0] - from[0], s[1] - from[1]]); };
    const elbowAt = arm(elbow, shoulder, swing), handAt = plus(spin(hand, elbow, lift + swing + fold), [elbowAt[0] - elbow[0], elbowAt[1] - elbow[1]]);
    const bowAt = arm(bow, reach, raise), gloveAt = plus(spin(glove, bow, lift + raise + bend), [bowAt[0] - bow[0], bowAt[1] - bow[1]]);
    const joints = [hip, chest, shoulder, neck, crown, bobble, elbow, hand, reach, bow, glove, pack, hem];
    const there = [back_(hip), back_(chest), back_(shoulder), neckAt, head(crown), plus(head(bobble), [-10 * lag, 26 * lag]), elbowAt, handAt, back_(reach), bowAt, gloveAt,
      plus(back_(pack), [6 * lag, 30 * lag]), plus(back_(hem), [-16 * lag, 26 * lag])];
    const body = (p: Point) => follow(p, joints, there);

    // On the flat, measured from under his foot: the ends give more than the middle.
    const middle = flat(foot), half = 780;
    const ski = (p: Point, by: number) => {
      const s = (p[0] - middle[0]) / half, spring = give * 30 * s * s;
      const [x, y] = back([p[0], p[1] - spring]);
      return plus(spin([x, y], foot, turn + by), [ankle[0] - foot[0], ankle[1] - foot[1]]);
    };
    const soles = ([[540, 722], [735, 624], [905, 535], [975, 480]] as Point[]).map(p => [p, ski(flat(p), -apart * .5)] as const);
    const kneeMoved: Point = [kneeAt[0] - knee[0], kneeAt[1] - knee[1]];
    const bones: Point[] = [hip, [460, 560], knee, [700, 390], [930, 410], ...soles.map(([p]) => p)];
    const bonesAt: Point[] = [seat, plus([460, 560], [seat[0] - hip[0], seat[1] - hip[1] + .25 * long]), kneeAt,
      plus([700, 390], kneeMoved, .75), plus([930, 410], kneeMoved, .92), ...soles.map(([, p]) => p)];
    const leg = (p: Point) => follow(p, bones, bonesAt);

    // Room for him however he stands.
    const box = { x: -120, y: -170, width: 1720, height: 1330 }, scale = Math.min(1, pixels);
    const moved = (p: Point): Point => [p[0] - box.x, p[1] - box.y];
    const { canvas, w, h } = puppet.begin(box.width, box.height, scale, sheet.width, sheet.height);
    const poleFrom = (grip: Point, turned: number) => (x: number, y: number) => {
      const [dx, dy] = [stick.to[0] - stick.from[0], stick.to[1] - stick.from[1]], a = Math.atan2(dy, dx) + turned * Math.PI / 180;
      return moved([grip[0] + (x - 10) * Math.cos(a) - (y - 30) * Math.sin(a), grip[1] + (x - 10) * Math.sin(a) + (y - 30) * Math.cos(a)]);
    };
    puppet.draw(pieces.pole, poleFrom(plus(gloveAt, [-34, 40]), -8 + lift + .5 * (raise + bend)));
    puppet.draw(pieces.pole, poleFrom(plus(handAt, [stick.from[0] - hand[0], stick.from[1] - hand[1]]), lift + swing + fold));
    puppet.draw(pieces.lining, (x, y) => moved(body([x + at.lining[0], y + at.lining[1]])));
    puppet.draw(pieces.body, (x, y) => moved(body([x + at.body[0], y + at.body[1]])));
    puppet.draw(pieces.legs, (x, y) => moved(leg([x + at.legs[0], y + at.legs[1]])));
    puppet.draw(pieces.far, (x, y) => moved(ski([x + at.far[0], y + at.far[1]], -apart * .5)));
    puppet.draw(pieces.near, (x, y) => moved(ski([x + at.near[0], y + at.near[1]], apart * .5)));
    ctx.drawImage(canvas, 0, 0, w, h, box.x, box.y, box.width, box.height);
    return true;
  }
  /** Where the tails of his skis are at `u`, in the painting's coordinates. */
  function tails(u: number) {
    const [, out, behind, slope] = pose(u), along = slope * Math.PI / 180, long = out * 185;
    return [foot[0] - Math.sin(along) * long - Math.cos(along) * (behind + 560), foot[1] + Math.cos(along) * long * .58 - Math.sin(along) * (behind + 560)] as const;
  }
  return { cut, ready, draw, tails };
}
