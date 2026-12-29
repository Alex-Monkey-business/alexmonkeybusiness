import { bulbs, type Hour } from './light';
import type { Painting } from './warp';

// The hut before the party: the lights are out, except for the lamp over his decks.
// It is one more painting, made from the hut as it looks in the light it is in, and
// it lies over the hut for as long as it is quiet. Then the bulbs come on, one by one.
/** What is left of the walls, and of the hatch and the windows. By day the walls keep
    what the sun gives them. */
const walls: Record<Hour, string> = { day: '#c9c2d2', evening: '#5a5490', night: '#4a4a86' };
const rooms: Record<Hour, string> = { day: '#5f4460', evening: '#6e5276', night: '#644e74' };
// Everything under the snow on the roof, down to the snow on the ground.
const under = 'M0 590L60 552 190 494 394 448 573 384 766 339 940 290 1008 292 1192 380 1360 446 1520 540 1500 620V868H0Z';
const hatch = 'M580 500H1190V712H580Z', panes = 'M396 558H499V694H396ZM1271 565H1355V680H1271Z';
const glass = 34;

export function createBlackout(ctx: CanvasRenderingContext2D) {
  let made: HTMLCanvasElement | undefined, from: Painting | undefined;

  function layer() {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [1536, 1024];
    return [canvas, canvas.getContext('2d')!] as const;
  }
  /** Fill `shape` with no hard edge. The shape itself is out of the picture, and only
      its shadow falls in it, since Safari has no other way to blur. */
  function soft(c: CanvasRenderingContext2D, shape: string, color: string, blur: number) {
    c.save();
    c.shadowColor = color;
    c.shadowBlur = blur;
    c.shadowOffsetX = 3000;
    c.translate(-3000, 0);
    c.fill(new Path2D(shape));
    c.restore();
  }
  function paint(hut: Painting, hour: Hour) {
    const [canvas, c] = layer(), [veil, v] = layer();
    soft(v, under, walls[hour], 14);
    soft(v, hatch, rooms[hour], 10);
    soft(v, panes, rooms[hour], 8);
    // The lamp hangs over the decks.
    v.globalCompositeOperation = 'destination-out';
    v.translate(883, 678);
    v.scale(205, 150);
    const lamp = v.createRadialGradient(0, 0, 0, 0, 0, 1);
    for (const [at, alpha] of [[0, 1], [.4, .85], [.72, .32], [1, 0]]) lamp.addColorStop(at, `rgba(0, 0, 0, ${alpha})`);
    v.fillStyle = lamp;
    v.fillRect(-1, -1, 2, 2);

    c.drawImage(hut, 0, 0);
    // What the bulbs gave the wall goes with them.
    c.globalCompositeOperation = 'source-atop';
    for (const [x, y] of bulbs) {
      const spot = c.createRadialGradient(x, y, 8, x, y, glass);
      spot.addColorStop(0, 'rgba(52, 26, 30, .96)');
      spot.addColorStop(.5, 'rgba(52, 26, 30, .8)');
      spot.addColorStop(1, 'rgba(52, 26, 30, 0)');
      c.fillStyle = spot;
      c.fillRect(x - glass, y - glass, glass * 2, glass * 2);
    }
    c.globalCompositeOperation = 'multiply';
    c.drawImage(veil, 0, 0);
    c.globalCompositeOperation = 'source-over';
    for (const [x, y] of bulbs) {
      const bulb = c.createRadialGradient(x - 4, y - 5, 1, x, y, 12);
      const [shine, body, edge] = hour === 'day' ? ['#e9dfd2', '#9a8a86', '#4d3f48'] : ['#a79fc0', '#5d5278', '#2a2142'];
      bulb.addColorStop(0, shine);
      bulb.addColorStop(.4, body);
      bulb.addColorStop(1, edge);
      c.fillStyle = bulb;
      c.beginPath();
      c.arc(x, y, 11, 0, Math.PI * 2);
      c.fill();
    }
    c.globalCompositeOperation = 'destination-in';
    c.drawImage(hut, 0, 0);
    veil.width = veil.height = 1;
    return canvas;
  }

  return {
    forget() { made = from = undefined; },
    /** Over the hut, `out` as dark as it gets. `lit` is how far each bulb has come. */
    draw(hut: Painting, hour: Hour, out: number, lit: (bulb: number) => number) {
      if (from !== hut || !made) [made, from] = [paint(hut, hour), hut];
      const whole = ctx.globalAlpha;
      ctx.globalAlpha = whole * out;
      ctx.drawImage(made, 0, 0);
      for (const [i, [x, y]] of bulbs.entries()) {
        const on = lit(i);
        if (!on) continue;
        ctx.save();
        ctx.globalAlpha = whole * on;
        ctx.beginPath();
        ctx.arc(x, y, 15, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(hut, x - 16, y - 16, 32, 32, x - 16, y - 16, 32, 32);
        ctx.restore();
      }
      ctx.globalAlpha = whole;
    },
  };
}
