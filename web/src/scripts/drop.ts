import { cloudlet, sequence } from './powder';

// When the bass comes in, the mountain hears it too. Snow lets go of the
// branches, and if the song has been quiet for a while, a slide runs down the
// face of the Matterhorn. It happens once, and then it is over.

// The laden branches, in the forest painting (1448 × 483).
const branches = [[75, 178], [100, 262], [180, 310], [235, 238], [45, 235], [225, 358], [135, 200], [320, 278], [295, 365], [375, 385],
  [1375, 122], [1370, 220], [1385, 332], [1250, 350], [1325, 305], [1160, 352], [1240, 255], [1310, 410], [1060, 402]];
// Down the sunlit face, in the poster (1672 × 941).
const path = [[894, 236], [812, 392], [520, 622]];
const running = 3.6;

/** The shaded side of a cloud, to set it off from snow in the sun. */
const shades: HTMLCanvasElement[] = [];
function shade(i: number) {
  i %= 4;
  if (shades[i]) return shades[i];
  const art = cloudlet(i), canvas = document.createElement('canvas');
  canvas.width = canvas.height = art.width;
  const c = canvas.getContext('2d')!;
  c.drawImage(art, 0, 0);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = '#5068c4';
  c.fillRect(0, 0, art.width, art.width);
  return shades[i] = canvas;
}

export function createDrop(ctx: CanvasRenderingContext2D) {
  const random = sequence(477);
  // Each branch lets go of a thin veil of powder, mostly specks.
  const veils = branches.map(([x, y], i) => ({ x, y, wait: random() * .5, life: 1.7 + random() * .7, own: i % 3 === 0 }));
  const specks = veils.flatMap(v => Array.from({ length: 34 }, () => ({
    v, x: v.x + (random() + random() - 1) * 46, y: v.y + (random() - .5) * 16, wait: v.wait + random() * .55,
    far: 40 + random() * 95, life: .8 + random() * 1.1, size: .7 + random() ** 2 * 1.9, drift: random() * 16,
  })));
  const slide = Array.from({ length: 120 }, (_, i) => {
    const way = i / 119;
    return { way, born: running * way ** .58, side: (random() - .5) * (12 + 62 * way), size: 20 + 36 * way + 22 * random(),
      life: 1.9 + 1.7 * random(), turn: random() * 6.3 };
  });
  let at = -1e6, force = 0;
  const age = () => (performance.now() - at) / 1000;

  return {
    /** The clouds are gone from the graphics card, and so are their shades. */
    forget() { shades.length = 0; },
    hit(strength: number) {
      at = performance.now();
      force = strength;
    },
    /** How hard the ground is shaking, 0 to 1. */
    get shake() { return force * Math.exp(-age() * 2.1); },
    /** Snow off the branches. The forest is `width` wide with its corner at (x, y). */
    trees(x: number, y: number, width: number, strength: number, flake: string) {
      const t = age();
      if (t > 3) return;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(width / 1448, width / 1448);
      for (const [i, v] of veils.entries()) {
        const a = (t - v.wait) / v.life;
        // The small one only shakes the odd branch.
        if (a <= 0 || a >= 1 || (force < 1 && !v.own)) continue;
        const wide = 54 + 30 * a, high = 40 + 95 * a;
        ctx.globalAlpha = strength * .42 * Math.min(1, a * 6) * (1 - a) ** 1.3;
        ctx.drawImage(cloudlet(i), v.x - wide / 2 - 8 * a, v.y - 16 + 26 * a, wide, high);
      }
      ctx.fillStyle = flake;
      for (const p of specks) {
        const a = (t - p.wait) / p.life;
        if (a <= 0 || a >= 1 || (force < 1 && !p.v.own)) continue;
        ctx.globalAlpha = strength * Math.min(1, a * 9, (1 - a) * 2.2) * .6;
        ctx.fillRect(p.x - p.drift * a, p.y + p.far * a ** 1.5, p.size, p.size * 1.5);
      }
      ctx.restore();
    },
    /** The slide. The canvas must be in the poster's coordinates. */
    slide(strength: number) {
      const t = age();
      if (force < 1 || t > running + 4) return;
      ctx.save();
      for (const dark of [true, false]) for (const [i, p] of slide.entries()) {
        const a = (t - .05 - p.born) / p.life;
        if (a <= 0 || a >= 1) continue;
        const s = p.way, u = 1 - s, out = 1 - (1 - a) ** 2.2;
        const x = u * u * path[0][0] + 2 * u * s * path[1][0] + s * s * path[2][0] - 24 * out * (.3 + s) + p.side * .35;
        const y = u * u * path[0][1] + 2 * u * s * path[1][1] + s * s * path[2][1] + p.side * .8 + 10 * out;
        const d = p.size * (.5 + 1.25 * out);
        ctx.globalAlpha = strength * Math.min(1, a * 9) * (1 - a) ** (dark ? 1.5 : .8) * (dark ? .55 : 1);
        ctx.translate(x + (dark ? d * .1 : 0), y + (dark ? d * .2 : 0));
        ctx.rotate(p.turn + a * .6);
        ctx.drawImage(dark ? shade(i) : cloudlet(i), -d / 2, -d / 2, d, d);
        ctx.rotate(-p.turn - a * .6);
        ctx.translate(-x - (dark ? d * .1 : 0), -y - (dark ? d * .2 : 0));
      }
      ctx.restore();
    },
  };
}
