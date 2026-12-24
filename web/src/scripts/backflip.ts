// The man from the desk, laid out in the air. Unlike the other rider he is
// jointed: hips, knees, back, neck and arms each open and close on their own.
// Cut from the paintings, facing right, in coordinates around the hip.
type Painting = HTMLCanvasElement | HTMLImageElement;

const keys = ['torso', 'bend', 'nod', 'thigh', 'shin', 'ski', 'cross', 'near', 'nearFore', 'nearPole', 'far', 'farFore', 'farPole'] as const;
export type Pose = Record<(typeof keys)[number], number>;

// Traced from film by scripts/trace-flip.py, which explains the columns.
// Control points of one smooth curve through the flight and the landing.
const motion = [
  [43, -1, 2, 61, 37, 39, 1, -10, 23, 13, 4, 20, 12],
  [76, 17, 6, 88, 39, 45, 6, -15, 1, -2, -12, -1, -9],
  [107, 27, 10, 115, 48, 54, 11, -19, -9, 0, -9, 3, 13],
  [134, 28, 16, 141, 66, 70, 13, -26, -12, 12, 10, 23, 67],
  [158, 17, 22, 169, 85, 91, 13, -39, -5, 28, 23, 32, 127],
  [179, -2, 26, 198, 108, 119, 9, -49, 19, 48, 29, 29, 166],
  [194, -15, 26, 226, 138, 150, 6, -49, 47, 70, 34, 32, 184],
  [210, -21, 25, 254, 168, 180, 4, -43, 66, 97, 38, 39, 196],
  [231, -24, 24, 284, 194, 205, 3, -29, 77, 131, 40, 44, 214],
  [252, -25, 22, 315, 221, 231, 3, 2, 82, 176, 44, 49, 241],
  [270, -25, 19, 340, 255, 263, 3, 35, 73, 225, 46, 53, 281],
  [289, -22, 14, 357, 290, 295, 3, 39, 49, 258, 47, 59, 320],
  [309, -17, 9, 366, 317, 324, 3, 13, 25, 275, 50, 69, 348],
  [333, -11, 4, 381, 348, 358, 3, -27, -2, 291, 58, 87, 378],
  [341, -11, 3, 388, 358, 370, 3, -44, -12, 298, 63, 95, 391],
  [333, -13, 5, 386, 349, 360, 3, -39, -7, 294, 63, 92, 387],
  [329, -14, 6, 384, 343, 354, 3, -37, -4, 291, 62, 90, 384],
  [331, -14, 6, 385, 344, 355, 3, -41, -6, 292, 62, 91, 386],
  [333, -14, 6, 386, 346, 357, 3, -44, -7, 293, 62, 93, 387],
  [333, -14, 6, 385, 345, 357, 3, -43, -6, 292, 62, 92, 386],
  [328, -15, 7, 384, 342, 353, 3, -37, -4, 291, 62, 89, 384],
];
const perFlight = 12;

/** His body at `u`: 0 off the lip, 1 at touchdown, and on as he rides away. */
export function move(u: number): Pose {
  const at = Math.max(0, u * perFlight), i = Math.min(motion.length - 4, Math.floor(at)), s = Math.min(1, at - i);
  const w = [(1 - s) ** 3, 3 * s ** 3 - 6 * s * s + 4, -3 * s ** 3 + 3 * s * s + 3 * s + 1, s ** 3];
  const out = {} as Pose;
  keys.forEach((key, k) => out[key] = w.reduce((sum, weight, n) => sum + weight * motion[i + n][k], 0) / 6);
  return out;
}

const rad = Math.PI / 180;

// Folded over his skis, with the snow up to his knees.
const folded: Partial<Pose> = { torso: 316, bend: -36, thigh: 432, shin: 331 };
const thrown: Partial<Pose> = { nod: 20, near: -66, nearFore: -34, nearPole: 276, far: 50, farFore: 74, farPole: 372 };

const smooth = (n: number) => { n = Math.max(0, Math.min(1, n)); return n * n * (3 - 2 * n); };
/** How fast he comes down on the snow, in his own sizes per flight. */
export const impact = 3.1;
const depth = .25, under = depth * Math.PI / 2 / impact, bottom = .175;

/** How deep his skis are, `e` flights after touchdown. The powder takes them
    at the speed he fell with, slows them, and floats them up again. */
export function sink(e: number) {
  if (e <= 0) return 0;
  return e < under ? depth * Math.sin(e / under * Math.PI / 2) : depth - .17 * smooth((e - under) / .16);
}

/** How far his legs have given. They start as the skis meet resistance, stop
    him, and let him up. */
export function give(e: number) {
  return smooth(e / bottom) - .62 * smooth((e - bottom) / .15);
}

/** His body `e` flights after touchdown, on snow that falls away `slope`
    degrees. Head and arms arrive after the legs. */
export function land(e: number, slope: number): Pose {
  const pose = move(1 + e), legs = give(e), arms = (give(e - .012) + give(e - .022) + give(e - .032)) / 3;
  for (const [to, by] of [[folded, legs], [thrown, arms]] as const) {
    for (const key of Object.keys(to) as (keyof Pose)[]) pose[key] += (to[key]! - pose[key]) * by;
  }
  // Tips up, so they plane out of the snow ahead of him.
  pose.ski += (362 - slope + 40 * sink(e) - pose.ski) * smooth(e / .12);
  return pose;
}

// His centre of mass, seen from the hip, in the direction he is facing.
function weight(p: Pose): [number, number] {
  return [-33 * Math.sin(p.torso * rad) + 27 * Math.sin(p.thigh * rad) + 14 * Math.sin(p.shin * rad),
    -33 * Math.cos(p.torso * rad) + 27 * Math.cos(p.thigh * rad) + 14 * Math.cos(p.shin * rad)];
}

/** From his weight down to the snow, as a share of his size. */
export function stance(p: Pose) {
  return (88 * Math.cos(p.thigh * rad) + 88 * Math.cos(p.shin * rad) + 42 - weight(p)[1]) / 400;
}

export function createBackflip(ctx: CanvasRenderingContext2D, rider: Painting, desk: Painting, dusk?: string) {
  const layer = document.createElement('canvas');
  layer.width = layer.height = 1200;
  const body = layer.getContext('2d')!;
  body.scale(1.5, 1.5);
  body.translate(400, 400);
  // The jacket is painted flat here, then bent along his spine.
  const cloth = document.createElement('canvas');
  cloth.width = cloth.height = 420;
  const flat = cloth.getContext('2d')!;
  flat.scale(1.5, 1.5);
  flat.translate(140, 200);
  let c = body;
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

  function trunk(tuck: number) {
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
  }

  function head(nod: number) {
    paint(ink, 'M-14-101L-10-132L22-128L26-101Z');
    joint(8, -132, nod);
    piece(914, 197, -.22, .275, 'M839 139L853 103L840 85L836 39L865 11L958 10L947 81L1024 137V268L969 265L933 296L859 263L823 210L820 159Z');
    c.restore();
  }

  function hood() {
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
    const bend = -p.bend * rad, base = -p.torso * rad - bend / 2;
    // Walk up the spine, turning a little at every step.
    const spine: [number, number, number][] = [[0, 0, base]];
    for (let i = 1; i <= 64; i++) {
      const [px, py] = spine[i - 1], a = base + bend * Math.min(1, i / 52);
      spine.push([px + 2 * Math.sin(a), py - 2 * Math.cos(a), a]);
    }
    /** Move to a height above the hip, in the jacket's own coordinates. */
    const onSpine = (height: number, draw: (a: number) => void) => {
      const [px, py, a] = spine[height / 2];
      joint(px, py, a);
      c.translate(0, height);
      draw(a);
      c.restore();
    };
    const reach = (far: boolean, upper: number, fore: number, pole: number) =>
      onSpine(86, a => arm(far, -upper * rad, -fore * rad, -pole * rad - a));

    c = flat;
    c.clearRect(-140, -200, 280, 280);
    trunk(Math.max(0, Math.min(1, (p.thigh - p.torso) / 75)));
    c = body;

    c.clearRect(-400, -400, 800, 800);
    reach(true, p.far, p.farFore, p.farPole);
    leg(true, -(p.thigh + p.cross * .3) * rad, -(p.shin + p.cross) * rad, -(p.ski + p.cross * 1.2) * rad);
    leg(false, -p.thigh * rad, -p.shin * rad, -p.ski * rad);
    joint(0, 0, base);
    c.drawImage(cloth, 0, 297, 420, 123, -140, -2, 280, 82);
    c.restore();
    for (let height = 0; height < 128; height += 4) {
      const [px, py, a] = spine[height / 2];
      joint(px, py, a);
      // Overlap the strips so the outside of the bend stays closed.
      c.drawImage(cloth, 0, (200 - height - 6) * 1.5, 420, 12, -140, -6, 280, 8);
      c.restore();
    }
    onSpine(104, () => head(-p.nod * rad));
    onSpine(104, hood);
    reach(false, p.near, p.nearFore, p.nearPole);

    if (dusk) {
      c.save();
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = dusk;
      c.fillRect(-400, -400, 800, 800);
      c.restore();
    }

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
