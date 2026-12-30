// Powder as the poster would paint it: dry and grainy, breaking up into specks
// at the edges, cream in the light and lilac in the shade. Everything is a function of scroll,
// so the cloud folds back into the snow when you reverse.
const TAU = Math.PI * 2;

/** The same numbers every visit, so the landing is composed, not random. */
export function sequence(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (n: number) => { n = Math.max(0, Math.min(1, n)); return n * n * (3 - 2 * n); };

function dust(seed: number) {
  const size = 256, random = sequence(seed);
  const lattice = Float32Array.from({ length: 64 * 64 }, random);
  const noise = (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j);
    const at = (a: number, b: number) => lattice[(b & 63) * 64 + (a & 63)];
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
  const cloud = (x: number, y: number) => {
    let sum = 0, gain = .5, scale = 1 / 50;
    for (let o = 0; o < 4; o++) {
      sum += gain * noise(x * scale + o * 13, y * scale + o * 7);
      gain *= .55;
      scale *= 2.1;
    }
    return sum;
  };
  const field = new Float32Array(size * size);
  for (let i = 0; i < field.length; i++) field[i] = cloud(i % size, i / size | 0);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d')!;
  const image = c.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const away = Math.hypot(x - size / 2, y - size / 2) / (size / 2);
      if (away >= 1) continue;
      const here = field[y * size + x];
      const lee = field[Math.max(0, y - 7) * size + Math.max(0, x - 6)];
      const body = smooth((here * 1.9 + (1 - away) * 1.5 - 1.42) / .95) * smooth((1 - away) * 5);
      // Specks thrown clear of the body, the way a dry brush leaves paint.
      const speck = random() < body * 1.25 ? 1 : 0;
      const lit = Math.max(0, Math.min(1, .66 + (here - lee) * 1.9 - (y / size - .5) * .5 + (random() - .5) * .2));
      image.data[i] = 194 + 61 * lit;
      image.data[i + 1] = 191 + 51 * lit;
      image.data[i + 2] = 228 - 15 * lit;
      image.data[i + 3] = 255 * body * (.5 + .5 * speck);
    }
  }
  c.putImageData(image, 0, 0);
  return canvas;
}

// Mix each cloud once, in a quiet moment after the first paint.
const seeds = [11, 23, 37, 58];
const mixed: HTMLCanvasElement[] = [];
let tinted: HTMLCanvasElement[] = [], tint: string | undefined, tone = (color: string) => color;
export function cloudlet(i: number) {
  i %= seeds.length;
  const cloud = mixed[i] ??= dust(seeds[i]);
  if (!tint || tinted[i]) return tinted[i] ?? cloud;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = cloud.width;
  const c = canvas.getContext('2d')!;
  c.drawImage(cloud, 0, 0);
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = tint;
  c.fillRect(0, 0, canvas.width, canvas.width);
  // The clouds are mixed for the sun. Without it the cream has to go blue again.
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = '#000314';
  c.fillRect(0, 0, canvas.width, canvas.width);
  c.globalCompositeOperation = 'destination-in';
  c.drawImage(cloud, 0, 0);
  return tinted[i] = canvas;
}
/** The light on it: a colour for the clouds, and what becomes of a colour in the snow. */
export function cast(cloud: string | undefined, snow: (color: string) => string) {
  tint = cloud;
  tone = snow;
  tinted = [];
}
/** The phone has emptied the graphics card, and the clouds went with it. */
export function forget() {
  mixed.length = 0;
  tinted = [];
}
export function prepare(i = 0) {
  if (i >= seeds.length) return;
  setTimeout(() => { cloudlet(i); prepare(i + 1); }, 120);
}

export function createPowder(ctx: CanvasRenderingContext2D) {
  const random = sequence(2013);
  // The burst leaves the skis in a low fan, most of it back up the track.
  const puffs = Array.from({ length: 76 }, (_, i) => {
    const dx = (random() - .36) * (.35 + random());
    return {
      art: i, front: i % 5 < 3,
      birth: random() ** 1.7 * .3, turn: random() * TAU, spin: (random() - .5) * 1.5,
      dx, dy: -(random() ** .8) * (.1 + .3 * Math.exp(-(((dx - .06) / .34) ** 2))),
      size: .18 + random() * .27, life: .5 + random() * .24,
    };
  });
  const flecks = Array.from({ length: 130 }, () => ({
    birth: random() * .12, angle: -.12 - random() * 2.6, speed: .3 + random() * .95, size: .6 + random() * random() * 3.4,
  }));

  /** q: 0 at touchdown, 1 when the air is clear. (x, y) follows the skis. */
  function burst(q: number, front: boolean, w: number, h: number, at: (q: number) => readonly [number, number, ...number[]]) {
    if (q <= 0 || q >= 1) return;
    const reach = Math.min(w * 1.1, h * 1.25);
    ctx.save();
    for (const p of puffs) {
      if (p.front !== front) continue;
      const age = (q - p.birth) / p.life;
      if (age <= 0 || age >= 1) continue;
      const [x, y] = at(p.birth);
      const out = 1 - (1 - age) ** 2.6;
      const size = reach * p.size * (.22 + 1.5 * out);
      ctx.globalAlpha = Math.min(1, age * 9) * Math.min(1, (1 - age) * 1.9) ** 1.4;
      ctx.translate(x + p.dx * reach * out, y + p.dy * reach * out * (1 - .5 * age * age) - size * .13);
      ctx.rotate(p.turn * .12 + p.spin * age * .5);
      ctx.drawImage(cloudlet(p.art), -size / 2, -size / 2, size, size);
      ctx.rotate(-p.turn * .12 - p.spin * age * .5);
      ctx.translate(-x - p.dx * reach * out, -y - p.dy * reach * out * (1 - .5 * age * age) + size * .13);
    }
    if (front) {
      ctx.fillStyle = tone('#fff8ea');
      for (const f of flecks) {
        const age = (q - f.birth) / .42;
        if (age <= 0 || age >= 1) continue;
        const [x, y] = at(f.birth);
        const d = reach * f.speed * age;
        ctx.globalAlpha = Math.min(1, (1 - age) * 2);
        ctx.beginPath();
        ctx.arc(x + Math.cos(f.angle) * d, y + Math.sin(f.angle) * d + reach * .85 * age * age, f.size * reach / 900, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /** The bow wave along the skis, from tip to tail. Travels with the rider,
      and banks up against his shins as deep as he has sunk. */
  function wake(q: number, x: number, y: number, size: number, deep: number, low = false) {
    const force = Math.min(1, q * 45);
    ctx.save();
    for (let i = 0; i < 34; i++) {
      const along = i / 33;
      const flutter = Math.sin(q * 95 + i * 2.4), roll = q * 40 + i;
      const bank = (low ? 3.4 : 5) * deep * Math.exp(-(((along - .42) / .2) ** 2));
      const lift = .03 - .05 * along * force + .012 * flutter - (i % 3 ? -.012 : .1) * bank;
      const d = size * (.13 + .15 * along + .035 * flutter + .07 * bank) * (.45 + .55 * force);
      ctx.globalAlpha = Math.min(1, force * (.72 + .2 * flutter + .3 * bank));
      ctx.translate(x + size * (along * 1.08 - .5), y + size * lift);
      ctx.rotate(Math.sin(roll) * .6);
      ctx.drawImage(cloudlet(i), -d / 2, -d / 2, d, d);
      ctx.rotate(-Math.sin(roll) * .6);
      ctx.translate(-x - size * (along * 1.08 - .5), -y - size * lift);
    }
    ctx.restore();
  }

  /** Snow his shins plough up while he is deep in it. It climbs in front of
      his knees, breaks, and falls back along the skis. */
  function spray(q: number, size: number, deep: number, high = 1.2) {
    const force = smooth(deep / .2);
    if (!force) return;
    ctx.save();
    for (let i = 0; i < 28; i++) {
      const age = (q * 8 + i * .618) % 1, own = .65 + .35 * Math.sin(i * 5.3);
      const d = size * (.16 + .2 * age) * (.4 + .6 * force);
      const x = size * (-.27 + .07 * Math.sin(i * 3.1) + (.1 + .42 * own) * age), y = -size * force * own * high * age * (1 - age) + size * .02;
      ctx.globalAlpha = force * Math.min(1, age * 8) * Math.min(1, (1 - age) * 1.7);
      ctx.translate(x, y);
      ctx.rotate(i + age);
      ctx.drawImage(cloudlet(i), -d / 2, -d / 2, d, d);
      ctx.rotate(-i - age);
      ctx.translate(-x, -y);
    }
    ctx.restore();
  }

  /** Settling powder that closes over the lens and thins out. */
  function veil(amount: number, w: number, h: number, drift: number) {
    if (amount <= 0) return;
    const size = Math.max(w, h) * .78;
    ctx.save();
    ctx.globalAlpha = Math.min(1, amount * 1.05) ** 2.2;
    const haze = ctx.createLinearGradient(0, 0, 0, h);
    haze.addColorStop(0, tone('#dfe2f6'));
    haze.addColorStop(.55, tone('#fbf2e6'));
    haze.addColorStop(1, tone('#fdeedb'));
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 12; i++) {
      const col = i % 4, row = i / 4 | 0;
      // Fill from the snow upwards; the sky is the first thing to clear.
      const own = smooth(amount * 1.8 - (2 - row) * .3 - ((i * 3) % 4) / 4 * .3);
      if (!own) continue;
      ctx.globalAlpha = own * .9;
      const x = w * (col * .32 + (row % 2) * .1 - .04) - (drift - .4) * w * (.22 + (i % 3) * .1);
      const y = h * (row * .4 + .1) + (drift - .4) * h * .12 * (i % 4);
      ctx.translate(x, y);
      ctx.rotate(i * 1.3 + drift * .25);
      ctx.drawImage(cloudlet(i * 3), -size / 2, -size / 2, size, size);
      ctx.rotate(-i * 1.3 - drift * .25);
      ctx.translate(-x, -y);
    }
    ctx.restore();
  }
  const loose = Array.from({ length: 230 }, (_, i) => ({ way: (i + random()) / 230, side: random() - .5, far: random(), own: random(), puff: i % 2 === 0 }));
  /** What is left on his skis comes off them in the air: `from` and `to` are when, and `at`
      where his skis were then, as it looks now. `blow` is the way it is swept, -1 or 1. */
  function shed(u: number, from: number, to: number, size: number, blow: number, at: (born: number) => readonly [number, number]) {
    if (u <= from || u > to + .4) return;
    ctx.save();
    ctx.fillStyle = tone('#fff3dd');
    for (const [i, p] of loose.entries()) {
      // Most of it at once, and then less and less.
      const born = from + (to - from) * p.way ** 1.7, life = (.16 + .2 * p.own) * (p.puff ? 1.15 : 1), age = (u - born) / life;
      if (age <= 0 || age >= 1) continue;
      const [x, y] = at(born), thin = 1 - .55 * p.way, out = 1 - (1 - age) ** 2;
      const px = x + size * (.1 * p.side + blow * (.1 + .24 * p.far) * out), py = y + size * (.05 * p.side - .03 * out + (p.puff ? .16 : .5) * age * age);
      if (p.puff) {
        // So many and so thin that they are one veil.
        const d = size * (.07 + .34 * out) * (.6 + .7 * p.own);
        ctx.globalAlpha = .34 * thin * Math.min(1, age * 5) * (1 - age) ** 1.5;
        ctx.drawImage(cloudlet(i >> 1), px - d / 2, py - d * .4, d, d * .8);
      } else {
        const d = size * (.0014 + .0046 * p.own ** 4) * (1 - .3 * age);
        ctx.globalAlpha = Math.min(1, age * 9, (1 - age) * 2.5);
        ctx.beginPath();
        ctx.ellipse(px, py, d * 1.3, d, i, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }
  return { burst, spray, veil, wake, shed };
}
