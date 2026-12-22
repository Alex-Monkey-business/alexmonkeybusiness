// The man from the desk, laid out in the air. Unlike the other rider he is
// jointed: hips, knees, back, neck and arms each open and close on their own.
// Cut from the paintings, facing right, in coordinates around the hip.
type Painting = HTMLCanvasElement | HTMLImageElement;

const keys = ['torso', 'nod', 'thigh', 'shin', 'ski', 'cross', 'near', 'nearFore', 'nearPole', 'far', 'farFore', 'farPole'] as const;
export type Pose = Record<(typeof keys)[number], number>;
const pose = (...values: number[]) => Object.fromEntries(keys.map((key, i) => [key, values[i]])) as Pose;

// Traced from film of a real one, seen from the side. Degrees turned from
// standing, the way the flip goes, so a whole turn ends on 360. The head and
// arms are measured from the torso, everything else from the horizon. He
// drifts off the lip in an open bow with his heels behind him, folds at the
// knees upside down, then swings his legs under him late.
const film: [number, Pose][] = [
  // sec     torso nod thigh shin  ski cross  near fore pole  far fore pole
  [3.6, pose(57,   5,  70,   42,  48,   8,  -10,  10,  10,  -5,  10,   5)],
  [3.8, pose(90,  10, 100,   43,  50,  12,  -19,  -5,  -5, -10,   0,  -8)],
  [4.2, pose(114, 15, 120,   51,  57,  16,  -20,  -5,   3,  -5,   5,  25)],
  [4.8, pose(135, 20, 143,   69,  73,  19,  -28, -15,  14,  15,  30,  70)],
  [5.2, pose(153, 25, 162,   80,  86,  19,  -34, -18,  22,  22,  35, 112)],
  [5.6, pose(167, 28, 182,   91, 102,  15,  -44,  -5,  36,  26,  32, 145)],
  [6,   pose(180, 30, 200,  108, 122,  13,  -50,  20,  50,  28,  26, 166)],
  [6.4, pose(195, 32, 225,  138, 150,   7,  -50,  48,  69,  34,  34, 181)],
  [6.8, pose(208, 34, 250,  166, 178,   4,  -45,  66,  95,  40,  40, 195)],
  [7.2, pose(229, 34, 282,  193, 203,   3,  -36,  76, 130,  40,  45, 213)],
  [7.5, pose(248, 30, 310,  213, 223,   3,  -14,  80, 165,  42,  47, 235)],
  [7.9, pose(262, 28, 333,  240, 248,   4,   28,  82, 205,  48,  52, 262)],
  [8.25, pose(271, 24, 343,  262, 269,   3,   48,  70, 236,  46,  52, 290)],
  [8.4, pose(283, 18, 357,  285, 290,   2,   40,  54, 256,  46,  56, 315)],
  [8.55, pose(303, 10, 369,  319, 325,   2,    8,  28, 276,  50,  68, 345)],
  [9,   pose(334,  2, 376,  348, 359,   3,  -38,  -8, 296,  58,  88, 380)],
];
// Give the drift off the lip a little more of the scroll than it had on film.
const trick = film.map(([at, p]) => [((at - 3.6) / 5.4) ** .85, p] as const);
const crouch = pose(320, 12, 425, 336, 360, 3, -66, -26, 284, 69, 103, 393);

/** Where his body is at `u` of the flight, one smooth curve through the poses. */
export function flight(u: number): Pose {
  let i = 0;
  while (i < trick.length - 2 && u > trick[i + 1][0]) i++;
  const [t0, a] = trick[i], [t1, b] = trick[i + 1];
  const span = t1 - t0, s = Math.max(0, Math.min(1, (u - t0) / span));
  const slope = (j: number, key: keyof Pose) => {
    const from = Math.max(0, j - 1), to = Math.min(trick.length - 1, j + 1);
    return (trick[to][1][key] - trick[from][1][key]) / (trick[to][0] - trick[from][0]);
  };
  const out = {} as Pose;
  for (const key of keys) {
    out[key] = (1 + 2 * s) * (1 - s) ** 2 * a[key] + s * s * (3 - 2 * s) * b[key]
      + span * s * (1 - s) * ((1 - s) * slope(i, key) - s * slope(i + 1, key));
  }
  return out;
}

/** Absorb the landing: 0 as he touches down, 1 with his knees at his chest. */
export function absorb(amount: number): Pose {
  const from = trick[trick.length - 1][1], out = {} as Pose;
  for (const key of keys) out[key] = from[key] + (crouch[key] - from[key]) * amount;
  return out;
}

const rad = Math.PI / 180;

// His centre of mass, seen from the hip, in the direction he is facing.
function weight(p: Pose): [number, number] {
  return [-33 * Math.sin(p.torso * rad) + 27 * Math.sin(p.thigh * rad) + 14 * Math.sin(p.shin * rad),
    -33 * Math.cos(p.torso * rad) + 27 * Math.cos(p.thigh * rad) + 14 * Math.cos(p.shin * rad)];
}

/** From his weight down to the snow, as a share of his size. */
export function stance(p: Pose) {
  return (88 * Math.cos(p.thigh * rad) + 88 * Math.cos(p.shin * rad) + 42 - weight(p)[1]) / 400;
}

export function createBackflip(ctx: CanvasRenderingContext2D, rider: Painting, desk: Painting) {
  const layer = document.createElement('canvas');
  layer.width = layer.height = 1200;
  const c = layer.getContext('2d')!;
  c.scale(1.5, 1.5);
  c.translate(400, 400);
  const ink = '#101428', light = '#fff2cd';
  const rust = '#a4380c', orange = '#f45310';
  const paths = new Map<string, Path2D>();
  function path(d: string) {
    if (!paths.has(d)) paths.set(d, new Path2D(d));
    return paths.get(d)!;
  }
  function paint(color: string, d: string) {
    c.fillStyle = color;
    c.fill(path(d));
  }
  // Register each painted piece on its joint in the 1536 × 1024 source.
  function piece(x: number, y: number, angle: number, scale: number, mask: string) {
    c.save();
    c.rotate(angle);
    c.scale(scale, scale);
    c.translate(-x, -y);
    c.clip(path(mask));
    c.drawImage(rider, 0, 0);
    c.restore();
  }
  // His own trousers, from under the desk. He sits facing left, so mirror them.
  function trouser(x: number, y: number, angle: number, along: number, across: number, mask: string, shade: number) {
    c.save();
    c.scale(across, along);
    c.rotate(angle);
    c.scale(-1, 1);
    c.translate(-x, -y);
    c.clip(path(mask));
    c.drawImage(desk, 0, 0, 1536, 1024);
    // Bring the red of the desk painting towards the orange of the jacket.
    c.fillStyle = 'rgba(255, 148, 40, .17)';
    c.fillRect(200, 450, 1000, 450);
    if (shade) {
      c.fillStyle = `rgba(40, 8, 30, ${shade})`;
      c.fillRect(200, 450, 1000, 450);
    }
    c.restore();
  }
  function joint(x: number, y: number, a: number) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
  }

  // Cut the base colour and grain from his painted ski. The side view needs a
  // separate rocker profile and a visible sidewall.
  const base = document.createElement('canvas');
  base.width = 900;
  base.height = 48;
  const surface = base.getContext('2d')!;
  surface.translate(450, 24);
  surface.rotate(.485);
  surface.drawImage(rider, -748, -648);

  function boot() {
    // Raised twin tips and slight camber under the boot.
    paint(ink, 'M-177 15Q-175 10-165 14C-142 24-102 22-42 21H66C152 24 166 19 195 7Q212 1 214 12C214 36 174 44 90 41Q16 38-111 42Q-180 43-177 15');
    paint(light, 'M-175 16Q-173 12-166 16C-142 25-95 23-42 23H66C151 26 174 19 196 9Q209 4 212 12Q171 31 107 28L-110 28Q-153 28-175 16');
    const sole = 'M-176 18C-150 30-94 26-30 25H65C160 29 179 20 199 12Q214 6 213 17C210 36 175 43 100 40Q20 37-111 41Q-178 42-176 18';
    c.save();
    c.clip(path(sole));
    c.drawImage(base, -178, 0, 394, 46);
    paint('#15182a66', 'M-177 16Q-164 41-111 38Q10 34 112 37Q198 41 214 15L216 48H-178Z');
    c.restore();

    // Keep the shell, sole and both binding pieces registered to the edge.
    paint(ink, 'M-39 22L-36 17L-39 7Q-42 1-34 2L-24 6L-21 12L-17 8L-15-23L17-20L14-5Q14 2 31 5Q41 6 40 14L47 11Q54 11 57 21L60 23H-40Z');
    paint('#b070cf', 'M-13-20L14-19L10-5Q11 4 31 8L37 13L-14 13Z');
    paint('#7d3a9c', 'M-13-14H5L1 1L7 11L-13 12ZM-37 5L-28 8L-22 18L-32 17Z');
    paint(light, 'M-14 15H39V17H-14ZM12 2L30 7L33 9L15 6ZM-37 4L-28 5L-26 8L-35 7Z');
    paint(ink, 'M-11-6L15-9L14-5L-11-2ZM4 12L13 0L17 3L10 13ZM17 13L25 5L29 6L23 13Z');
    paint('#82776f', 'M-34 19L-23 18L-19 21H-34ZM39 19L45 13Q51 13 53 20ZM-13 19H33L31 21H-12Z');
    paint(light, 'M43 15L46 13L51 15L47 16ZM-29 10L-26 14H-30ZM5 7L11 9L10 11L4 10Z');
  }

  const thighCut = 'M690 640Q672 590 700 560Q750 524 850 512L905 540L1010 572L1090 590L1135 640L1120 712L1000 708L900 702Q868 712 852 738L795 760Q765 770 740 745Q705 705 690 640Z';
  const shinCut = 'M550 557L512 553L475 572L435 604L378 618L352 663L302 686L290 716L277 738L286 752L322 768L372 786L400 770L450 742L510 712L550 684Z';
  function leg(far: boolean, thigh: number, shin: number, ski: number) {
    const shade = far ? .42 : 0;
    joint(far ? 12 : -6, far ? -8 : 4, thigh);
    joint(0, 88, shin - thigh);
    joint(0, 88, ski - shin);
    boot();
    c.restore();
    trouser(505, 612, .83, .385, .5, shinCut, shade);
    c.restore();
    trouser(1040, 630, 1.64, .31, .31, thighCut, shade);
    c.restore();
  }

  function coat(nod: number, tuck: number) {
    joint(-47, -69, 0);
    piece(548, 123, -1.04, .226, 'M350 239Q322 113 460 77L587 11Q674-22 721 75L682 123L576 141L447 200Z');
    c.restore();
    // The knees cover the bottom of the jacket in the source painting.
    c.save();
    c.scale(1.21, 1);
    // The shell hangs lower at the back and bunches above the lifted knee.
    // Quantize the moving hem so the path cache stays bounded on repeated scrolls.
    const front = 11 - Math.round(68 * tuck) / 4;
    const jacket = `M-42 6Q-47-9-39-25L-42-32Q-37-39-37-43Q-42-83-24-106L18-111Q43-90 35-46Q42-34 36-21L40-13Q42 ${front-2} 34 ${front+1}C22 ${front + 6} 6 21-20 19Q-44 17-42 6Z`;
    c.save();
    c.translate(1,4);
    paint('#121529aa', jacket);
    c.restore();
    paint(rust, jacket);
    c.clip(path(jacket));
    paint(orange, 'M-30 0L-23-17L-31-10L-21-36L-31-60L-19-102L25-99L28-48L13-34L31-38L18-22L28-11L-7-2Z');
    piece(475, 340, -1.04, .35, 'M427 426L462 253L601 140Q690 105 746 161L821 286L769 298Q592 319 529 385L475 448Z');
    paint(rust, 'M-46-10Q-23-4 0-9L45-18V23H-46Z');
    paint('#bc390b', `M-44-26Q-25-8 1-16L16-22L38-41L30-23L42-26L43 ${front}Q13 ${front+7} 0 17Q-24 23-44 10Z`);
    paint('#ed500d', `M-41-24Q-34-16-11-13L-24-12Q-7-4 18-17L34-29L20-13L39-20Q31-10 18-8L37-11L38 ${front-3}Q17 ${front+1} 6 10L-8 12Q-22 19-38 10L-43 3L-29 5Q-41-5-41-24`);
    paint('#ff7920','M-33-13Q-6-2 10-12L-3-3L-17 1L-6 5Q-22 5-33-13M15 0L30-7L24-1Z');
    paint('#942e10','M-39-17Q-32-5-28 4L-17 10L-25 1L-26-11ZM-9-6L21-28L17-21L-6-4Z');
    paint('#682411',`M31-26Q28-15 32-10L31 ${front+2}L29 ${front+2}Q31-13 28-16Z`);
    c.restore();
    paint(ink, 'M-14-101L-10-132L22-128L26-101Z');
    joint(8, -132, nod);
    piece(914, 197, -.22, .275, 'M839 139L853 103L840 85L836 39L865 11L958 10L947 81L1024 137V268L969 265L933 296L859 263L823 210L820 159Z');
    c.restore();
    joint(-2, -103, -.4);
    piece(789, 229, 0, .257, 'M690 117Q724 23 792 42L845 104L823 150L829 204L843 238L890 288L827 329L787 243L767 183Z');
    c.restore();
  }

  function arm(far: boolean, upper: number, fore: number, pole: number) {
    joint(far ? 15 : -10, -86, upper);
    c.save();
    c.scale(1.22, 1.05);
    piece(551, 235, -1.1, .25, 'M297 287Q339 238 425 203L588 168Q648 197 599 278L452 339L342 382L287 354Z');
    c.restore();
    joint(0, 56, fore - upper);
    c.save();
    c.scale(1.2, 1.05);
    piece(345, 328, .28, .32, 'M274 319Q318 246 393 295L434 395L427 431L345 472Q265 428 274 319');
    c.restore();
    joint(0, 54, pole - fore);
    paint(ink, 'M-2-10H2L1 172L0 182L-2 172ZM-12 162L-5 159H7L12 163L5 166H-6Z');
    paint('#ad9684', 'M-2 12H-1V158H-2ZM-10 162L-5 160H6L11 163Z');
    piece(396, 481, -1, .23, 'M334 461Q352 393 426 426L470 459L450 527L377 560L341 529Z');
    c.restore();
    c.restore();
    c.restore();
  }

  /** Draw him `size` wide with his weight at x, y. */
  return (p: Pose, x: number, y: number, size: number) => {
    // The pieces face right and are mirrored on the way out, so turn them back.
    const lean = -p.torso * rad;
    const reach = (far: boolean, upper: number, fore: number, pole: number) =>
      arm(far, -upper * rad, -fore * rad, -pole * rad - lean);
    c.clearRect(-400, -400, 800, 800);
    joint(0, 0, lean);
    reach(true, p.far, p.farFore, p.farPole);
    c.restore();
    leg(true, -(p.thigh + p.cross * .3) * rad, -(p.shin + p.cross) * rad, -(p.ski + p.cross * 1.2) * rad);
    leg(false, -p.thigh * rad, -p.shin * rad, -p.ski * rad);
    joint(0, 0, lean);
    coat(-p.nod * rad, Math.max(0, Math.min(1, (p.thigh - p.torso) / 75)));
    reach(false, p.near, p.nearFore, p.nearPole);
    c.restore();

    // Turn about his centre of mass, so opening up doesn't bend the flight.
    const [cx, cy] = weight(p);
    const scale = size / 400;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(-scale, scale);
    ctx.drawImage(layer, -400 - cx, -400 - cy, 800, 800);
    ctx.restore();
  };
}
