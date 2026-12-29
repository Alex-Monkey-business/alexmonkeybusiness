// The weather, on its own small layer: loose snow drifting over the slope and
// a banner cloud off the summit. The painted scene underneath stays idle.
import { cloudlet, sequence } from './powder';

export interface Weather { drift: number; banner: number; pan: number; x: number; y: number; size: number }

/** Snow blown off the summit. Same wind as the coffee: right to left, in slow
    gusts. `size` is how far it gets, `strength` how much of it there is.
    `ridge` lets it come loose down along the edge too, not just at the top. */
export function banner(ctx: CanvasRenderingContext2D, peakX: number, peakY: number, size: number, strength: number, t: number, ridge = 0) {
  ctx.save();
  for (let i = 0; i < 26; i++) {
    const age = ((i / 26 + t * .042) % 1);
    const born = t - age * 23;
    const loose = ridge * ((i * .618) % 1) ** 1.5;
    const gust = Math.sin(born * .7) + .5 * Math.sin(born * 1.9 + 1);
    const x = peakX + size * (.02 - .8 * loose) - size * .62 * age * (.92 + .08 * Math.sin(t * .3));
    const y = peakY + size * loose - size * (.05 * age - .012 + .02 * age * gust);
    const d = size * (.1 + .3 * age);
    ctx.globalAlpha = strength * .3 * (1 - 3 * loose) * Math.min(1, age * 12) * (1 - age) ** 1.3;
    ctx.drawImage(cloudlet(i), x - d * .8, y - d * .5, d * 1.6, d);
  }
  ctx.restore();
}

export function createAir(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  const now: Weather = { drift: 0, banner: 0, pan: 0, x: 0, y: 0, size: 0 };
  if (!ctx) return { set() {}, resize() {} };
  const puff = document.createElement('canvas');
  puff.width = puff.height = 64;
  const brush = puff.getContext('2d')!;
  function mix() {
    const falloff = brush.createRadialGradient(32, 32, 0, 32, 32, 32);
    falloff.addColorStop(0, '#fffaf0');
    falloff.addColorStop(.4, 'rgba(250,247,243,.5)');
    falloff.addColorStop(1, 'rgba(233,236,250,0)');
    brush.fillStyle = falloff;
    brush.fillRect(0, 0, 64, 64);
  }
  mix();
  // A phone may empty it while you are in another app.
  puff.addEventListener('contextrestored', mix);

  const random = sequence(4478);
  const flecks = Array.from({ length: 46 }, () => {
    const near = random() ** 2;
    return { x: random(), y: .34 + .66 * random() ** .7, near, speed: .06 + near * .2, wave: random() * 6.3 };
  });
  let w = 0, h = 0, ratio = 1, frame = 0, last = 0, drawnPan = 0;
  const interval = 1000 / 30;

  function draw(ms: number) {
    frame = requestAnimationFrame(draw);
    // Keep up with the camera while it swings; the weather alone can idle.
    if (ms - last < interval && now.pan === drawnPan) return;
    drawnPan = now.pan;
    last = ms - (ms - last) % interval;
    const t = ms / 1000;
    // Every time, for a phone may have started the canvas over behind our back.
    ctx!.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx!.clearRect(0, 0, w, h);
    if (now.banner > 0) banner(ctx!, now.x, now.y, now.size, now.banner, t);
    if (now.drift > 0) {
      const unit = Math.min(w, h) / 900;
      for (const f of flecks) {
        const x = (((f.x - t * f.speed - now.pan * (.9 + 1.6 * f.near)) % 1.1) + 1.1) % 1.1 - .05;
        const y = f.y + .012 * Math.sin(t * .9 + f.wave) + .02 * x;
        const d = Math.max(2, (3 + 6.5 * f.near) * unit);
        ctx!.globalAlpha = now.drift * (.24 + .5 * f.near) * Math.min(1, x * 12 + .6);
        ctx!.drawImage(puff, x * w, y * h, d * 2, d);
      }
    }
    ctx!.globalAlpha = 1;
  }
  return {
    set(next: Weather) {
      Object.assign(now, next);
      const alive = now.drift > 0 || now.banner > 0;
      if (alive && !frame) frame = requestAnimationFrame(draw);
      if (!alive && frame) {
        cancelAnimationFrame(frame);
        frame = 0;
        ctx!.clearRect(0, 0, w, h);
      }
    },
    resize(width: number, height: number) {
      ratio = Math.min(devicePixelRatio, 1.5);
      w = width;
      h = height;
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    },
  };
}
