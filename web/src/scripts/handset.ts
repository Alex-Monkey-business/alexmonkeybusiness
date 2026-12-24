// An old mobile, held close: on a phone the film plays on its screen. Painted in
// the blue of the boom box. The orange key is a real button, laid out in CSS;
// the number keys are only scenery and run out of the picture.
const ink = '#0a1550', beige = '#d9c8ab';

export function paintHandset(ctx: CanvasRenderingContext2D, w: number, h: number, safe: number[]) {
  const top = safe[0] + 34, side = Math.max(6, safe[3], safe[1]);
  const numbers = h - safe[2] > 700;
  const deck = (numbers ? 160 : 104) + safe[2];
  const glass = { x: side + 20, y: top + 54, w: w - (side + 20) * 2, h: 0 };
  glass.h = h - deck - glass.y;

  const shape = (x: number, y: number, gw: number, gh: number, r: number | number[]) => {
    ctx.beginPath();
    ctx.roundRect(x, y, gw, gh, r);
  };
  const down = (y0: number, y1: number, ...stops: string[]) => {
    const fill = ctx.createLinearGradient(0, y0, 0, y1);
    stops.forEach((color, i) => fill.addColorStop(i / (stops.length - 1), color));
    return fill;
  };

  ctx.fillStyle = '#061435';
  ctx.fillRect(0, 0, w, h);

  // The aerial, a short stub behind the right shoulder.
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#040b2c';
  shape(w - side - 74, safe[0] + 5, 30, 60, [13, 13, 0, 0]);
  const aerial = ctx.createLinearGradient(w - side - 74, 0, w - side - 44, 0);
  aerial.addColorStop(0, '#3a4a86');
  aerial.addColorStop(.35, '#26336b');
  aerial.addColorStop(1, '#121b48');
  ctx.fillStyle = aerial;
  ctx.fill();
  ctx.stroke();

  // The body, wider than it is held, so its lower end is out of sight.
  const body = [side, top, w - side * 2, h - top + 60] as const;
  shape(...body, [42, 42, 0, 0]);
  ctx.fillStyle = down(top, h, '#2f5be6', '#1b40c9', '#1736b4', '#122b98');
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Fine grain, as in the painting.
  let seed = 11;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0, n = w * h / 260; i < n; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(150, 180, 255, .07)' : 'rgba(5, 12, 70, .09)';
    ctx.fillRect(random() * w, random() * h, 1 + random() * 2.5, 1 + random());
  }
  const edge = ctx.createLinearGradient(side, 0, w - side, 0);
  edge.addColorStop(0, 'rgba(4, 12, 70, .5)');
  edge.addColorStop(.05, 'rgba(4, 12, 70, 0)');
  edge.addColorStop(.94, 'rgba(4, 12, 70, 0)');
  edge.addColorStop(1, 'rgba(4, 12, 70, .55)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, top, w, h);
  ctx.restore();
  shape(...body, [42, 42, 0, 0]);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  ctx.stroke();
  // Light along the shoulder.
  ctx.beginPath();
  ctx.moveTo(side + 8, top + 50);
  ctx.quadraticCurveTo(side + 9, top + 8, side + 48, top + 8);
  ctx.lineTo(w - side - 96, top + 8);
  ctx.lineCap = 'round';
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = 'rgba(190, 210, 255, .75)';
  ctx.stroke();

  // Earpiece.
  for (let i = -2; i <= 2; i++) {
    const tall = 14 - Math.abs(i) * 2;
    shape(w / 2 + i * 13 - 3, top + 23 - tall / 2, 6, tall, 3);
    ctx.fillStyle = '#070d33';
    ctx.fill();
  }

  // The dark surround, with a beige trim like the speakers on the boom box.
  const around = (d: number, r: number) => shape(glass.x - d, glass.y - d, glass.w + d * 2, glass.h + d * 2, r);
  around(13, 27);
  ctx.fillStyle = down(glass.y, glass.y + glass.h, '#efe2c8', beige, '#b09c7c');
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = ink;
  ctx.stroke();
  around(9.5, 23);
  ctx.fillStyle = '#0b0c1c';
  ctx.fill();

  if (numbers) {
    const key = Math.min(96, (w - side * 2 - 76) / 3), y = h - safe[2] - 47;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    [-1, 0, 1].forEach(i => {
      const x = w / 2 + i * (key + 18) - key / 2, drop = Math.abs(i) * -5;
      shape(x, y + drop + 4, key, 64, 24);
      ctx.fillStyle = '#081a6b';
      ctx.fill();
      shape(x, y + drop, key, 64, 24);
      ctx.fillStyle = down(y, y + 64, '#fdf0d6', '#e6d5b6', '#cdb994');
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = ink;
      ctx.stroke();
      ctx.fillStyle = '#1a2358';
      ctx.font = '700 21px Archivo, system-ui, sans-serif';
      ctx.fillText(String(i + 2), x + key / 2, y + drop + 25);
    });
  }

  // The screen itself is left open. A thin shade and a streak of sky lie on it.
  shape(glass.x, glass.y, glass.w, glass.h, 13);
  ctx.save();
  ctx.clip();
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(6, 8, 28, .5)';
  ctx.lineWidth = 5;
  shape(glass.x, glass.y, glass.w, glass.h, 13);
  ctx.stroke();
  const sky = ctx.createLinearGradient(glass.x, glass.y, glass.x + glass.w * .7, glass.y + glass.w * .7);
  sky.addColorStop(0, 'rgba(255, 246, 226, .16)');
  sky.addColorStop(.42, 'rgba(255, 246, 226, .05)');
  sky.addColorStop(.43, 'rgba(255, 246, 226, 0)');
  ctx.fillStyle = sky;
  ctx.fillRect(glass.x, glass.y, glass.w, glass.h);
  ctx.restore();
  return { glass, key: glass.y + glass.h + 24 };
}
