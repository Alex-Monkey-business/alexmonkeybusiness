import type { Hour, Kind } from './light';
import type { Painting } from './warp';

// The sign to the hut, where the wood opens, and an owl in one of the trees. Both
// are painted once for each light. In the scene they are only two or three pictures
// to put down, and none at all when they are out of sight.
type Pen = CanvasRenderingContext2D;

/** In the sign's own 840 × 1200 pixels: where the post meets the snow, and the board. */
const foot = [377, 1172];
export const board = { x: 420 - foot[0], y: 213 - foot[1], width: 810, height: 200, lean: .03 };
// The owl and the twigs in front of it, in the 2172 × 724 pixels of the wood. On an
// upright screen another tree is in the picture. `sharp` is pixels to each of those.
const perches = { wide: [350, 336], narrow: [1604, 556] };
const patch = { width: 120, height: 130, up: 104, sharp: 2 }, tall = 88;

function layer(width: number, height: number) {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [width, height];
  return [canvas, canvas.getContext('2d')!] as const;
}

export function createSignpost(ctx: Pen, ready: () => void) {
  let plain: HTMLImageElement[] | undefined, asked = false, came = 0;
  let sign: Painting | undefined, shade: HTMLCanvasElement | undefined, owls: Record<string, HTMLCanvasElement> = {};
  let light: { on: (painting: Painting, kind: Kind) => Painting; shadow: string; wood: Painting; hour: Hour } | undefined;

  /** Small, and not needed for the opening, so it comes after that. */
  async function load(english: boolean) {
    if (asked) return;
    asked = true;
    try {
      plain = await Promise.all([english ? 'sign-en' : 'sign', 'owl'].map(async name => {
        const image = new Image();
        image.fetchPriority = 'low';
        image.src = `/assets/fri/${name}.webp?v=1`;
        await image.decode();
        return image;
      }));
    } catch {
      asked = false;
      return;
    }
    paint();
    came = performance.now();
    ready();
  }

  function owl(bird: Painting, [x, y]: number[]) {
    const { width, height, up, sharp } = patch, { wood, hour } = light!, [canvas, c] = layer(width * sharp, height * sharp);
    c.scale(sharp, sharp);
    c.translate(width / 2, up);
    c.save();
    c.scale(tall / 200, tall / 200);
    c.drawImage(bird, -60, -198);
    if (hour === 'day') {
      // It sits in the shade of the tree.
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = 'rgba(16, 26, 34, .34)';
      c.fillRect(-60, -198, 120, 200);
    }
    // Awake only at night.
    if (hour === 'night') for (const side of [-1, 1]) {
      c.fillStyle = '#e79a1c';
      c.beginPath();
      c.arc(side * 18, -151, 12.5, 0, 7);
      c.fill();
      c.fillStyle = '#0a0c2c';
      c.beginPath();
      c.arc(side * 18, -151, 6, 0, 7);
      c.fill();
      c.beginPath();
      c.moveTo(side * 3, -159);
      c.lineTo(side * 33, -171);
      c.lineTo(side * 25, -157);
      c.fill();
    }
    c.restore();
    // The tree again, over its feet.
    c.beginPath();
    c.moveTo(-24, 20);
    for (let i = -24; i <= 24; i += 4) c.lineTo(i, -tall * (.13 + .09 * Math.sin(i * 1.7)));
    c.lineTo(24, 20);
    c.clip();
    c.drawImage(wood, -x, -y, 2172, 724);
    return canvas;
  }

  function paint() {
    if (!plain || !light) return;
    const { on, shadow } = light, [post, bird] = plain;
    sign = post;
    if (light.hour !== 'day') {
      // The snow at its foot takes the light of the ground, not of the wood.
      const [both, d] = layer(840, 1200), snow = 1116;
      d.drawImage(on(post, 'figure'), 0, 0, 840, snow, 0, 0, 840, snow);
      d.drawImage(on(post, 'skis'), 0, snow, 840, 1200 - snow, 0, snow, 840, 1200 - snow);
      sign = both;
    }
    // Small, so that it is soft when it is laid out on the snow.
    const [flat, c] = layer(210, 300);
    c.filter = 'blur(1.5px)';
    c.drawImage(post, 0, 0, 210, 300);
    c.filter = 'none';
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = shadow;
    c.fillRect(0, 0, 210, 300);
    c.clearRect(0, 282, 210, 18);
    shade = flat;
    const lit = on(bird, 'trees');
    owls = { wide: owl(lit, perches.wide), narrow: owl(lit, perches.narrow) };
  }

  return {
    load,
    relight(next: NonNullable<typeof light>) {
      light = next;
      paint();
    },
    get stands() { return !!sign; },
    get arriving() { return !!sign && performance.now() - came < 400; },
    /** The sign with its foot at `x`, `y`. `nudge` is how far it points, 0 to 1. */
    draw(x: number, y: number, unit: number, nudge: number, still: boolean) {
      if (!sign || !shade || x - 380 * unit > ctx.canvas.width) return;
      ctx.save();
      ctx.globalAlpha *= still ? 1 : Math.min(1, (performance.now() - came) / 350);
      ctx.translate(x, y);
      ctx.scale(unit, unit);
      const alpha = ctx.globalAlpha;
      ctx.save();
      // The sun, and later the moon, is on the left.
      ctx.globalAlpha = alpha * (light!.hour === 'day' ? .55 : .3);
      ctx.transform(1, 0, -.7, -.13, 0, 0);
      ctx.drawImage(shade, -foot[0], -foot[1], 840, 1200);
      ctx.restore();
      ctx.rotate(.014 * nudge);
      ctx.drawImage(sign, -foot[0], -foot[1], 840, 1200);
      ctx.restore();
    },
    /** The owl, in a wood that was drawn from `left`, `top` at this scale. */
    perch(left: number, top: number, scale: number, narrow: boolean) {
      const side = narrow ? 'narrow' : 'wide', painting = owls[side];
      if (!painting) return;
      const [x, y] = perches[side];
      ctx.drawImage(painting, left + (x - patch.width / 2) * scale, top + (y - patch.up) * scale, patch.width * scale, patch.height * scale);
    },
  };
}
