import type { Painting } from './warp';
import { sequence } from './powder';

// SKETCH. The hut at the end of the run, drawn with plain shapes to try out the
// place, the camera and the light. A painting takes over once those are right.
// Everything is measured from the middle of the doorstep, 1400 units across.
const left = 760, tall = 800, wide = left * 2;

type Pen = CanvasRenderingContext2D;
function shape(c: Pen, color: string, points: number[]) {
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.closePath();
  c.fill();
}

function hut(c: Pen) {
  const random = sequence(12);
  // Timber, one log at a time.
  shape(c, '#55301f', [-560, 0, -560, -380, 0, -640, 560, -380, 560, 0]);
  c.save();
  c.clip();
  for (let y = 0; y > -640; y -= 30) {
    c.fillStyle = ['#7d4527', '#744024', '#87502d', '#6a391f'][Math.floor(random() * 4)];
    c.fillRect(-560, y - 27, 1120, 22);
    c.fillStyle = 'rgba(255, 205, 140, .16)';
    c.fillRect(-560, y - 27, 1120, 4);
  }
  c.fillStyle = 'rgba(16, 20, 70, .42)';
  c.beginPath();
  c.moveTo(-700, -330); c.lineTo(0, -655); c.lineTo(700, -330); c.lineTo(700, -260); c.lineTo(0, -560); c.lineTo(-700, -260);
  c.fill();
  c.restore();
  // The roof, and a winter's worth of snow on it.
  shape(c, '#3a1f1a', [-690, -318, 0, -642, 690, -318, 690, -286, 0, -606, -690, -286]);
  c.fillStyle = '#8f9fe0';
  c.beginPath();
  c.moveTo(-712, -316);
  c.bezierCurveTo(-720, -372, -690, -384, -640, -406);
  c.bezierCurveTo(-420, -512, -190, -640, 0, -716);
  c.bezierCurveTo(190, -640, 420, -512, 640, -406);
  c.bezierCurveTo(690, -384, 720, -372, 712, -316);
  c.bezierCurveTo(600, -350, 330, -500, 0, -640);
  c.bezierCurveTo(-330, -500, -600, -350, -712, -316);
  c.fill();
  c.fillStyle = '#fff1dc';
  c.beginPath();
  c.moveTo(-706, -344);
  c.bezierCurveTo(-716, -376, -690, -388, -640, -408);
  c.bezierCurveTo(-420, -516, -190, -646, 0, -722);
  c.bezierCurveTo(190, -646, 420, -516, 640, -408);
  c.bezierCurveTo(690, -388, 716, -376, 706, -344);
  c.bezierCurveTo(600, -392, 330, -540, 0, -672);
  c.bezierCurveTo(-330, -540, -600, -392, -706, -344);
  c.fill();
  // Frames around the light.
  c.fillStyle = '#f3dcb6';
  c.fillRect(-312, -352, 624, 352);
  for (const x of [-490, 368]) c.fillRect(x, -262, 122, 142);
  c.beginPath();
  c.arc(0, -480, 54, 0, 7);
  c.fill();
}

/** The lamps are lit whatever the hour, so they are never regraded. */
function lamps(c: Pen, evening: boolean) {
  const warm = c.createRadialGradient(0, -170, 30, 0, -170, 380);
  for (const [at, color] of [[0, '#ffe3a1'], [.45, '#ffb45a'], [1, '#ee6a22']] as const) warm.addColorStop(at, color);
  c.fillStyle = warm;
  c.fillRect(-296, -336, 592, 336);
  c.fillStyle = '#ffbd63';
  for (const x of [-480, 378]) c.fillRect(x, -252, 102, 122);
  c.beginPath();
  c.arc(0, -480, 43, 0, 7);
  c.fill();
  c.fillStyle = '#55301f';
  for (const x of [-433, 425]) c.fillRect(x, -252, 8, 122);
  for (const x of [-480, 378]) c.fillRect(x, -195, 102, 8);
  c.fillRect(-4, -523, 8, 86);
  c.fillRect(-43, -484, 86, 8);
  // Beams inside, to give the room some depth.
  c.fillStyle = 'rgba(150, 62, 18, .4)';
  c.fillRect(-296, -336, 592, 20);
  for (const x of [-206, 190]) c.fillRect(x, -336, 16, 336);
  // A string of bulbs under the eaves.
  c.strokeStyle = '#1a1c3c';
  c.lineWidth = 3;
  for (const side of [-1, 1]) {
    c.beginPath();
    c.moveTo(0, -590);
    c.quadraticCurveTo(side * 330, -370, side * 690, -286);
    c.stroke();
    for (let i = 1; i < 9; i++) {
      const t = i / 9, x = side * (2 * t * (1 - t) * 330 + t * t * 690), y = -590 * (1 - t) ** 2 - 740 * t * (1 - t) - 286 * t * t + 11;
      if (evening) {
        const glow = c.createRadialGradient(x, y, 2, x, y, 40);
        glow.addColorStop(0, 'rgba(255, 170, 70, .6)');
        glow.addColorStop(1, 'rgba(255, 150, 50, 0)');
        c.fillStyle = glow;
        c.fillRect(x - 40, y - 40, 80, 80);
      }
      c.fillStyle = i % 2 ? '#ffd98c' : '#ff7a2c';
      c.beginPath();
      c.arc(x, y, 8, 0, 7);
      c.fill();
    }
  }
}

/** Somebody from behind, feet at 0, about 235 tall. */
function guest(c: Pen, jacket: string, shade: string, hat: string, arm = false) {
  shape(c, '#1b2150', [-36, 0, -33, -96, 33, -96, 38, 0, 8, 0, 2, -58, -6, 0]);
  c.fillStyle = jacket;
  c.beginPath();
  c.moveTo(-46, -84);
  c.bezierCurveTo(-60, -150, -52, -182, -18, -190);
  c.lineTo(18, -190);
  c.bezierCurveTo(52, -182, 60, -150, 46, -84);
  c.fill();
  c.fillStyle = shade;
  c.beginPath();
  c.moveTo(12, -190); c.bezierCurveTo(52, -184, 60, -150, 46, -84); c.lineTo(20, -84);
  c.fill();
  c.strokeStyle = jacket;
  c.lineWidth = 24;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(42, -166);
  if (arm) c.quadraticCurveTo(84, -190, 74, -262); else c.quadraticCurveTo(66, -130, 56, -96);
  c.moveTo(-42, -166); c.quadraticCurveTo(-66, -130, -56, -96);
  c.stroke();
  c.fillStyle = '#7a4a36';
  c.fillRect(-11, -204, 22, 18);
  c.fillStyle = hat;
  c.beginPath();
  c.ellipse(0, -222, 25, 29, 0, 0, 7);
  c.fill();
  c.beginPath();
  c.arc(0, -255, 11, 0, 7);
  c.fill();
}

/** A stand-in behind the decks, seen from the front, cut off by the table. */
function host(c: Pen) {
  c.fillStyle = '#1c43bd';
  c.beginPath();
  c.moveTo(-62, 0);
  c.bezierCurveTo(-78, -86, -66, -118, -22, -126);
  c.lineTo(22, -126);
  c.bezierCurveTo(66, -118, 78, -86, 62, 0);
  c.fill();
  c.strokeStyle = '#1c43bd';
  c.lineWidth = 27;
  c.lineCap = c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(-54, -98); c.lineTo(-98, -46); c.lineTo(-82, -6);
  c.moveTo(54, -98); c.lineTo(98, -46); c.lineTo(82, -6);
  c.stroke();
  c.fillStyle = '#fff1dc';
  c.fillRect(-3, -122, 6, 122);
  c.fillStyle = '#c98660';
  c.fillRect(-12, -142, 24, 22);
  c.beginPath();
  c.ellipse(0, -162, 27, 33, 0, 0, 7);
  c.fill();
  c.fillStyle = '#f4b41c';
  c.beginPath();
  c.moveTo(-29, -166); c.bezierCurveTo(-32, -212, 32, -212, 29, -166);
  c.fill();
  c.fillStyle = '#14173a';
  c.beginPath();
  c.roundRect(-24, -166, 48, 13, 5);
  c.fill();
  c.strokeStyle = '#14173a';
  c.lineWidth = 7;
  c.beginPath();
  c.arc(0, -168, 34, Math.PI * 1.04, Math.PI * 1.96);
  c.stroke();
  for (const x of [-42, 28]) {
    c.beginPath();
    c.roundRect(x, -176, 14, 30, 6);
    c.fill();
  }
}

function table(c: Pen) {
  shape(c, '#e23a1e', [-206, -124, 206, -124, 216, -108, -216, -108]);
  c.fillStyle = '#b92613';
  c.fillRect(-210, -108, 420, 108);
  c.fillStyle = '#1a1c3c';
  c.fillRect(-26, -132, 52, 9);
  for (const x of [-116, 116]) {
    c.fillStyle = '#1a1c3c';
    c.fillRect(x - 66, -134, 132, 11);
    c.beginPath();
    c.ellipse(x, -136, 48, 8, 0, 0, 7);
    c.fill();
    c.fillStyle = '#ff7a2c';
    c.beginPath();
    c.ellipse(x, -137, 14, 2.6, 0, 0, 7);
    c.fill();
  }
  c.fillStyle = '#fff4dc';
  c.font = 'italic 900 66px "Archivo Variable", sans-serif';
  c.textAlign = 'center';
  c.letterSpacing = '-4px';
  c.fillText('Afterski', -4, -32);
}

export function createAfterski(ctx: Pen) {
  const cone = new Image();
  cone.src = '/assets/fri/boom-cone.webp';
  cone.decode().catch(() => {});
  let house: Painting, glow: HTMLCanvasElement, people: Painting[] = [], decks: Painting, dj: Painting;

  function sheet(width: number, height: number, draw: (c: Pen) => void) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const c = canvas.getContext('2d')!;
    c.translate(width / 2, height - 10);
    draw(c);
    return canvas;
  }
  function relight(paint: (painting: Painting) => Painting, evening: boolean) {
    house = paint(sheet(wide, tall, hut));
    glow = sheet(wide, tall, c => lamps(c, evening));
    decks = paint(sheet(480, 180, table));
    dj = paint(sheet(300, 260, host));
    people = ([['#f0561d', '#c23a10', '#fff1dc', true], ['#f4b41c', '#cf8a0c', '#e23a1e'], ['#7d4bb0', '#5c3090', '#f4b41c'], ['#fff1dc', '#c5c8ee', '#f0561d', true]] as const)
      .map(([a, b, d, arm]) => paint(sheet(260, 300, c => guest(c, a, b, d, arm))));
  }
  const put = (what: Painting, width: number, height: number, x: number, y: number, size = 1, turn = 0) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.scale(size, size);
    ctx.drawImage(what, -width / 2, 10 - height, width, height);
    ctx.restore();
  };

  /** The whole party, standing at `x`, `y`. The beat is null in silence. */
  function draw(x: number, y: number, scale: number, beat: number | null, skis: Painting, shade: string) {
    const nod = (late: number) => beat === null ? 0 : .5 + .5 * Math.cos(2 * Math.PI * (beat - late));
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    put(house, wide, tall, 0, 0);
    put(glow, wide, tall, 0, 0);
    // Light spilling out over the snow.
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.scale(1, .2);
    const spill = ctx.createRadialGradient(0, 100, 60, 0, 100, 640);
    spill.addColorStop(0, 'rgba(255, 140, 40, .95)');
    spill.addColorStop(1, 'rgba(255, 140, 40, 0)');
    ctx.fillStyle = spill;
    ctx.beginPath();
    ctx.arc(0, 100, 640, 0, 7);
    ctx.fill();
    ctx.restore();
    ctx.drawImage(skis, -668, -300, 113, 340);
    put(dj, 300, 260, 0, -96 + 5 * nod(.05), 1.12, .02 * (nod(.05) - .5));
    put(decks, 480, 180, 0, 14, 1.12);
    for (const side of [-1, 1]) {
      const left = side * 322 - 62;
      ctx.fillStyle = '#10246f';
      ctx.fillRect(left, -258, 124, 274);
      ctx.fillStyle = '#1c43bd';
      ctx.fillRect(left, -258, 124, 8);
      const push = 1 + .03 * nod(0);
      for (const [cy, r] of [[-200, 36], [-88, 54]]) if (cone.complete) ctx.drawImage(cone, left + 62 - r * push, cy - r * push, 2 * r * push, 2 * r * push);
    }
    const spots = [[-500, 58, 1, .1], [-318, 100, 1.1, .02], [330, 94, 1.08, .14], [505, 52, .98, .07]];
    spots.forEach(([px, py, size, late], i) => {
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.ellipse(px + 6, py, 62 * size, 9 * size, 0, 0, 7);
      ctx.fill();
      put(people[i], 260, 300, px, py + 5 * nod(late), size, (i % 2 ? 1 : -1) * .025 * (nod(late) - .5));
    });
    ctx.restore();
  }
  return { relight, draw };
}
