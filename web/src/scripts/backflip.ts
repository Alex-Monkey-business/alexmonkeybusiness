// A side-on pass. Draw in hip coordinates, then project the pose about its
// moving centre of mass so pulling the skis in doesn't move the flight path.
export function createBackflip(ctx: CanvasRenderingContext2D, grain: HTMLCanvasElement, skier: CanvasImageSource) {
  const layer = document.createElement('canvas');
  layer.width = layer.height = 960;
  const c = layer.getContext('2d')!;
  c.scale(1.5, 1.5);
  c.translate(320, 320);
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

  // Reuse the original poster's wool, goggles, pack, sleeves and trousers.
  // Shift only saturated warm fabric, leaving the cream stripes untouched.
  const cloth = document.createElement('canvas');
  cloth.width = 1024;
  cloth.height = 700;
  const brush = cloth.getContext('2d')!;
  brush.drawImage(skier, 0, 0);
  const pixels = brush.getImageData(0, 0, cloth.width, cloth.height);
  const rgba = pixels.data;
  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
    if (!rgba[i + 3] || r - b < 45 || r <= g) continue;
    if (g < r * .43) {
      rgba[i + 1] = g + .49 * (r - g);
    } else {
      rgba[i + 1] = g - .53 * (g - b) * Math.min(1, (r - b - 45) / 85);
    }
  }
  brush.putImageData(pixels, 0, 0);

  // Register each painted piece on its joint in the 1536 × 1024 source.
  function piece(x: number, y: number, angle: number, scale: number, mask: string) {
    c.save();
    c.rotate(angle);
    c.scale(scale, scale);
    c.translate(-x, -y);
    c.clip(path(mask));
    c.drawImage(cloth, 0, 0);
    c.restore();
  }
  function joint(x: number, y: number, a: number) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
  }

  // Cut the base colour and grain from the first skier's orange ski.
  // The side view needs a separate rocker profile and a visible sidewall.
  const base = document.createElement('canvas');
  base.width = 900;
  base.height = 48;
  const surface = base.getContext('2d')!;
  surface.translate(450, 24);
  surface.rotate(.485);
  surface.drawImage(skier, -748, -648);

  function boot() {
    // Raised twin tips and slight camber under the boot.
    paint(ink, 'M-177 15Q-175 10-165 14C-142 24-102 22-42 21H66C152 24 166 19 195 7Q212 1 214 12C214 36 174 44 90 41Q16 38-111 42Q-180 43-177 15');
    paint(light, 'M-175 16Q-173 12-166 16C-142 25-95 23-42 23H66C151 26 174 19 196 9Q209 4 212 12Q171 31 107 28L-110 28Q-153 28-175 16');
    const sole = 'M-176 18C-150 30-94 26-30 25H65C160 29 179 20 199 12Q214 6 213 17C210 36 175 43 100 40Q20 37-111 41Q-178 42-176 18';
    c.save();
    c.clip(path(sole));
    c.drawImage(base, -178, 0, 394, 46);
    paint('#a3251257', 'M-177 16Q-164 41-111 38Q10 34 112 37Q198 41 214 15L216 48H-178Z');
    c.restore();

    // Keep the shell, sole and both binding pieces registered to the edge.
    paint(ink, 'M-39 22L-36 17L-39 7Q-42 1-34 2L-24 6L-21 12L-17 8L-15-23L17-20L14-5Q14 2 31 5Q41 6 40 14L47 11Q54 11 57 21L60 23H-40Z');
    paint('#b6a795', 'M-13-20L14-19L10-5Q11 4 31 8L37 13L-14 13Z');
    paint('#565162', 'M-13-14H5L1 1L7 11L-13 12ZM-37 5L-28 8L-22 18L-32 17Z');
    paint(light, 'M-14 15H39V17H-14ZM12 2L30 7L33 9L15 6ZM-37 4L-28 5L-26 8L-35 7Z');
    paint(ink, 'M-11-6L15-9L14-5L-11-2ZM4 12L13 0L17 3L10 13ZM17 13L25 5L29 6L23 13Z');
    paint('#82776f', 'M-34 19L-23 18L-19 21H-34ZM39 19L45 13Q51 13 53 20ZM-13 19H33L31 21H-12Z');
    paint(light, 'M43 15L46 13L51 15L47 16ZM-29 10L-26 14H-30ZM5 7L11 9L10 11L4 10Z');
  }

  function leg(far: boolean, thigh: number, shin: number, ski: number) {
    // Offset the two hips in the oblique view. Widen the fabric locally
    // so the joint centres and the length of each leg stay fixed.
    joint(far ? 19 : -13, far ? -13 : 8, thigh);
    // Broad, low-contrast folds follow each joint. Keep the printed
    // fabric underneath, with less light on the leg behind the rider.
    const fabric = far ? '#1b2031' : '#303144';
    const fold = far ? '#2c2d40' : '#494554';
    const shade = far ? '#101629' : '#202338';
    const thighShape = 'M-34-1Q-34-25-10-26Q21-27 29-10Q39 19 33 43L36 51Q33 68 29 84C23 101-8 111-24 90L-30 75Q-33 63-31 55Q-38 32-34-1';
    paint(fabric, thighShape);
    c.save();
    c.clip(path(thighShape));
    c.globalAlpha = .095;
    c.scale(1.32, 1.04);
    piece(539, 560, 2.42, .26, 'M466 483Q494 417 591 378Q804 223 832 369L817 420L596 604Q460 674 466 483');
    c.restore();
    paint(shade, 'M-34-3Q-32 19-15 25L-25 24Q-25 49-10 70L-22 65L-20 87Q-32 75-31 55Q-38 31-34-3');
    paint(fold, far
      ? 'M4 1Q27 8 32 36Q25 24 21 24L27 44Q12 9 4 1'
      : 'M-3 0Q28 6 32 36L21 17Q14 8-3 0M30 41Q33 64 23 76L25 61L10 65Q24 59 30 41');
    if (!far) {
      // The side pocket stays with the thigh, above the moving knee.
      paint(shade, 'M-19 28Q-6 31 11 26L15 54Q3 62-15 59Z');
      paint('#38394b', 'M-18 29Q-5 33 10 28L12 54Q-2 59-14 57Z');
      paint(shade, 'M-19 29L11 26L12 35Q-1 43-18 39Z');
      paint(fold, 'M-19 27Q-3 30 11 25L11 33Q-6 39-18 36Z');
    }
    joint(0, 81, shin - thigh);
    paint(fabric, 'M-25-5Q-10-24 16-24Q32-24 32-5L29 16Q36 34 30 47L32 58L23 70Q0 76-27 68L-33 56L-30 44Q-38 24-25-5');
    paint(shade, 'M-27 0Q-21 16-6 17L-20 18Q-26 39-9 45L-24 42L-15 54L-30 56L-30 44Q-37 21-27 0');
    paint(fold, far
      ? 'M4-18Q29-21 30-4Q23-13 4-18M27 6Q21 16 2 22Q21 21 27 6'
      : 'M-1-18Q29-29 30-7L27 9Q19-14-1-18M29 17Q24 31 6 35Q22 34 28 27L21 43Q36 30 29 17');
    paint(shade, 'M-29 41Q-15 52 15 45Q-12 54-29 41');
    joint(0, 77, ski - shin);
    boot();
    c.restore();
    paint(ink, 'M-30 52Q-18 60 3 57L29 51Q33 60 25 71Q5 79-22 74Q-33 71-30 52');
    paint(fabric, 'M-31 52Q-10 58 30 49L26 62Q8 68-19 65L1 70Q-31 71-31 52');
    paint(fold, 'M-9 56Q14 56 27 49Q21 57-9 56');
    c.restore();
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
    paint(ink, 'M-2-10H2L1 205L0 215L-2 205ZM-12 195L-5 192H7L12 196L5 199H-6Z');
    paint('#ad9684', 'M-2 12H-1V191H-2ZM-10 195L-5 193H6L11 196Z');
    piece(396, 481, -1, .23, 'M334 461Q352 393 426 426L470 459L450 527L377 560L341 529Z');
    c.restore();
    c.restore();
    c.restore();
  }

  const texture = c.createPattern(grain, 'repeat')!;
  return (u: number, w: number, h: number) => {
    // Linger on the inversion while keeping flight and spin on one clock.
    u += .034 * Math.sin(2 * Math.PI * u);
    const phase = u * Math.PI * 2;
    // Open the hips on take-off, fold at the knees first, then bring the
    // thighs forward as the skis come back under the rider.
    const arc = Math.sin(u * Math.PI) ** 2;
    const reach = Math.sin(phase);
    const landing = Math.exp(-(((u - .72) / .145) ** 2));
    const lean = .21 - .38 * arc - .22 * reach + .15 * landing;
    const thigh = -.32 - .08 * arc + .19 * reach - .38 * landing;
    const shin = .29 + .89 * arc + .11 * reach;
    const ski = shin - .25 - .12 * landing;
    const pole = 1.16 + 1.17 * arc + .14 * reach + .35 * landing;
    c.clearRect(-320, -320, 640, 640);
    joint(0, 0, lean);
    arm(true, -.85 + .94 * arc + .23 * reach - .38 * landing, -1.55 + 1.04 * arc - .58 * landing, pole - lean - .32);
    c.restore();
    leg(true, thigh - .19, shin - .04, ski - .035 - .09 * arc);
    paint(ink, 'M-42-13Q-12-41 42-26L41 15Q21 40-32 32Z');
    leg(false, thigh, shin, ski);
    joint(0, 0, lean);
    coat(-.08 - .18 * reach + .24 * arc, arc + .7 * landing);
    arm(false, .88 - .44 * arc + .18 * reach, -.19 - .25 * arc + .28 * reach - .45 * landing, pole - lean);
    c.restore();

    c.save();
    c.globalCompositeOperation = 'source-atop';
    c.globalAlpha = .09;
    c.fillStyle = texture;
    c.fillRect(-320, -320, 640, 640);
    c.restore();

    // Track the rider through the middle of the arc, letting the off-screen
    // approach and exit fall away quickly on narrow viewports.
    const span = Math.min(w * .57, h * .4);
    const tracking = Math.min(.16, .09 * h / w);
    const x = w * (1 - u) + span * (.78 * (1 - 2 * u) ** 5 - .08 * arc - tracking * reach);
    const height = Math.max(h * .26, span * .9);
    const y = h * .87 - (h * .87 - height) * 4 * u * (1 - u);
    const scale = span / 368;
    const cx = 33 * Math.sin(lean) - 27 * Math.sin(thigh) - 14 * Math.sin(shin);
    const cy = -33 * Math.cos(lean) + 27 * Math.cos(thigh) + 14 * Math.cos(shin);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(-scale, scale);
    ctx.rotate(-phase + .12 * reach + .24 * (u - .5) - .26 * landing);
    ctx.drawImage(layer, -320 - cx, -320 - cy, 640, 640);
    ctx.restore();
  };
}
