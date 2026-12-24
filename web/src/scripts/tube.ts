import { paintHandset } from './handset';

// The old monitor from the desk, close up: the film plays behind its glass.
// On a phone held upright an old mobile takes its place.
// Colours are picked from the painting. Only the frame is drawn, the middle
// stays clear.
const sand = '#dfae86', light = '#f6d6b2', shade = '#a8724d', deep = '#7d4f36', rim = '#15100e';

export function createTube(canvas: HTMLCanvasElement, glass: HTMLElement) {
  const box = canvas.parentElement!;
  const ctx = canvas.getContext('2d')!;

  // Rounded corners, and every side bulges a little.
  function bulge(x: number, y: number, w: number, h: number, r: number, out: number) {
    const X = x + w, Y = y + h;
    ctx.moveTo(x + r, y);
    ctx.quadraticCurveTo(x + w / 2, y - out, X - r, y);
    ctx.quadraticCurveTo(X, y, X, y + r);
    ctx.quadraticCurveTo(X + out, y + h / 2, X, Y - r);
    ctx.quadraticCurveTo(X, Y, X - r, Y);
    ctx.quadraticCurveTo(x + w / 2, Y + out, x + r, Y);
    ctx.quadraticCurveTo(x, Y, x, Y - r);
    ctx.quadraticCurveTo(x - out, y + h / 2, x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function draw() {
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(2, devicePixelRatio);
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    // A notch or a home bar eats into the casing, never into the film.
    const pad = getComputedStyle(box);
    const safe = [pad.paddingTop, pad.paddingRight, pad.paddingBottom, pad.paddingLeft].map(parseFloat);
    const cinema = box.parentElement!, phone = w <= 600 && h > w * 1.25;
    cinema.classList.toggle('phone', phone);
    if (phone) {
      const { glass: view, key } = paintHandset(ctx, w, h, safe);
      Object.assign(glass.style, { top: view.y + 'px', left: view.x + 'px', width: view.w + 'px', height: view.h + 'px' });
      cinema.style.setProperty('--glass-middle', view.y + view.h / 2 + 'px');
      cinema.style.setProperty('--key-top', key + 'px');
      return;
    }
    const small = Math.min(w, h);
    const casing = Math.max(9, Math.min(46, small * .04)), black = Math.max(4, casing * .34);
    let [top, right, bottom, left] = safe.map(inset => Math.max(casing, inset + casing * .5) + black);
    // On a very wide screen the casing takes the sides, so the film keeps its
    // sky and its skis.
    const spare = Math.max(0, w - left - right - (h - top - bottom) * 2.05) / 2;
    left += spare;
    right += spare;
    const gw = w - left - right, gh = h - top - bottom;
    const r = Math.min(gw, gh) * .085, out = Math.min(casing * .3, small * .012);
    Object.assign(glass.style, { top: top - out + 'px', left: left - out + 'px', width: gw + out * 2 + 'px', height: gh + out * 2 + 'px' });
    cinema.style.setProperty('--glass-top', top + 'px');
    cinema.style.setProperty('--glass-right', right + 'px');
    cinema.style.setProperty('--glass-middle', top + gh / 2 + 'px');

    // The casing, with the short scratchy strokes the desk is painted with.
    ctx.fillStyle = sand;
    ctx.fillRect(0, 0, w, h);
    let seed = 7;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    ctx.lineWidth = .8;
    for (let i = 0, n = (w + h) * casing / 70; i < n; i++) {
      const along = random() * 2 * (w + h), d = random() * casing * 1.1;
      const [x, y] = along < w ? [along, d] : along < 2 * w ? [along - w, h - d]
        : along < 2 * w + h ? [d, along - 2 * w] : [w - d, along - 2 * w - h];
      const a = random() * 6.28, l = 5 + random() * 9;
      ctx.strokeStyle = i % 3 ? 'rgba(255, 233, 205, .3)' : 'rgba(140, 88, 56, .2)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + Math.cos(a + .6) * l * .6, y + Math.sin(a + .6) * l * .6, x + Math.cos(a) * l, y + Math.sin(a) * l);
      ctx.stroke();
    }
    ctx.lineWidth = Math.max(1.5, casing * .1);
    ctx.strokeStyle = light;
    ctx.beginPath();
    ctx.moveTo(0, ctx.lineWidth / 2);
    ctx.lineTo(w, ctx.lineWidth / 2);
    ctx.stroke();

    // The step down to the glass: shade under the top edge, light on the sill.
    const lip = casing * .42, o = [left - black - lip, top - black - lip, w - right + black + lip, h - bottom + black + lip];
    const i = [left - black / 2, top - black / 2, w - right + black / 2, h - bottom + black / 2];
    const side = (color: string, ...p: number[]) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let k = 0; k < p.length; k += 2) ctx.lineTo(p[k], p[k + 1]);
      ctx.fill();
    };
    side(deep, o[0], o[1], o[2], o[1], i[2], i[1], i[0], i[1]);
    side(shade, o[0], o[1], i[0], i[1], i[0], i[3], o[0], o[3]);
    side('#c18a63', o[2], o[1], i[2], i[1], i[2], i[3], o[2], o[3]);
    side(light, o[0], o[3], i[0], i[3], i[2], i[3], o[2], o[3]);

    ctx.fillStyle = rim;
    ctx.beginPath();
    bulge(left - black, top - black, gw + black * 2, gh + black * 2, r * .8, out);
    ctx.fill();

    // Open the glass, then let its edge fall into the dark and catch the sky.
    ctx.save();
    ctx.beginPath();
    bulge(left, top, gw, gh, r, out);
    ctx.clip();
    ctx.clearRect(0, 0, w, h);
    ctx.shadowColor = 'rgba(8, 10, 30, .55)';
    ctx.shadowBlur = small * .035 * ratio;
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(8, 10, 30, .8)';
    ctx.beginPath();
    bulge(left, top, gw, gh, r, out);
    ctx.stroke();
    ctx.shadowColor = 'transparent';
    const shine = ctx.createRadialGradient(left + gw * .12, top + gh * .06, 0, left + gw * .12, top + gh * .06, small * .55);
    shine.addColorStop(0, 'rgba(255, 246, 226, .17)');
    shine.addColorStop(.5, 'rgba(255, 246, 226, .05)');
    shine.addColorStop(1, 'rgba(255, 246, 226, 0)');
    ctx.fillStyle = shine;
    ctx.fillRect(left - out, top - out, gw + out * 2, gh + out * 2);
    ctx.restore();
  }

  new ResizeObserver(draw).observe(box);
}
