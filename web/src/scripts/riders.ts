import type { Painting } from './warp';

// Freeriders on the far face, small enough for the mountain to be big. They
// come over the ridge one after the other and turn down the clean snow.
// Everything is in the poster's 1672 × 941 coordinates and a function of
// scroll, so it is fixed to the mountain and climbs back up in reverse.

// Between the bands of rock. `start` and `end` are in screens scrolled after
// the powder has closed over the lens.
interface Line { line: [number, number][]; start: number; end: number; outfit: number; wave: number; wide: number; own: number; tall: number }
const lines: Line[] = [
  { line: [[907, 305], [894, 313], [880, 321], [856, 335], [826, 347], [797, 361], [776, 379], [758, 399], [738, 419], [705, 439], [670, 458], [636, 477], [598, 495], [560, 512]],
    start: .1, end: 3.3, outfit: 0, wave: 27, wide: 3.6, own: 0, tall: 8.6 },
  { line: [[822, 333], [806, 343], [788, 353], [770, 368], [752, 382], [735, 393], [718, 403], [701, 418], [684, 434], [660, 451], [630, 466], [596, 480], [560, 494]],
    start: 1, end: 3.7, outfit: 2, wave: 21, wide: 2.6, own: 2.4, tall: 7.6 },
  { line: [[893, 407], [880, 415], [862, 422], [836, 429], [805, 434], [770, 445], [735, 456], [700, 468], [662, 482], [620, 497], [570, 514]],
    start: .55, end: 3.5, outfit: 1, wave: 31, wide: 4.2, own: 4.1, tall: 9.6 },
];
// The trees and the hut have the picture to themselves from here.
const leave = 2.35, left = 2.8;

// The sheet: one row for every outfit, one picture for every way his skis can
// point, from across to the right, by straight down, to across to the left.
const cell = 96, foot = [48, 64], tall = 40;
const ways = [.85, .81, .84, 1.16, 1.49, 1.8, 2.1, 2.3, 2.43, 2.45, 2.54, 2.69, 2.77, 2.87];
const tufts = 6;

const TAU = Math.PI * 2;
// Pressed snow is in the shade, and shade is blue whatever the light is.
const groove = [['#6177cf', 1.5, .12], ['#5a70cc', .5, .42]] as const;
const clamp = (n: number) => Math.max(0, Math.min(1, n));

interface Step { x: number; y: number; at: number; push: number; way: number }
const step = 1.5;

/** The line with the turns in it, one point for every `step` along it. */
function trace({ line, wave, wide, own }: Line) {
  const steps: Step[] = [];
  let at = 0;
  for (let i = 0; i < line.length - 1; i++) {
    const [a, b, c, d] = [line[Math.max(0, i - 1)], line[i], line[i + 1], line[Math.min(line.length - 1, i + 2)]];
    const long = Math.hypot(c[0] - b[0], c[1] - b[1]), count = Math.max(1, Math.round(long / step));
    for (let k = 0; k < count; k++) {
      const t = k / count, on = (j: 0 | 1) =>
        .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
      // No two turns are quite alike.
      const far = at + long * t, phase = far / wave * TAU + own + .6 * Math.sin(far / wave * 1.7 + own);
      // The contours of the slope are level in the picture, so he swings along them.
      steps.push({ x: on(0) - wide * clamp(far / 20) * Math.sin(phase), y: on(1), at: far, push: Math.sin(phase), way: 0 });
    }
    at += long;
  }
  steps.forEach((s, i) => {
    const a = steps[Math.max(0, i - 2)], b = steps[Math.min(steps.length - 1, i + 2)];
    s.way = Math.atan2(b.y - a.y, b.x - a.x);
  });
  return { steps, long: at };
}

export function createRiders(ctx: CanvasRenderingContext2D, ready: () => void) {
  const runs = lines.map(line => ({ ...line, ...trace(line) }));
  let painting: HTMLImageElement | undefined, lit: Painting | undefined, asked = false, missed = false;
  let relit = (picture: Painting, _kind: 'rider') => picture;

  async function load() {
    asked = true;
    const image = new Image();
    image.fetchPriority = 'low';
    image.src = '/assets/fri/kjorere.webp?2';
    try { await image.decode(); } catch { return; }
    painting = image;
    ready();
  }

  /** Loose snow off the edges, most of it where he leans on them. */
  function powder(run: typeof runs[number], far: number, size: number, fade: number) {
    const puff = (x: number, y: number, age: number, wide: number, strength: number, tuft: number) => {
      if (age <= 0 || age >= 1) return;
      const d = size * wide * (.3 + 1.1 * (1 - (1 - age) ** 2));
      ctx.globalAlpha = fade * strength * Math.min(1, age * 9) * (1 - age) ** 1.2;
      ctx.drawImage(lit!, tuft * 64, cell * 3 + 2, 60, 60, x - d / 2, y - d * .68, d, d * .82);
    };
    for (let i = Math.max(0, Math.floor((far - 34) / step)); i < run.steps.length && run.steps[i].at < far; i++) {
      const s = run.steps[i], push = Math.abs(s.push);
      puff(s.x + size * .1, s.y, (far - s.at) / (18 + 15 * push), .45 + .75 * push, .4 + .6 * push, (i * 5 + run.outfit) % tufts);
    }
  }

  /** Thin and soft, and softest where it is oldest and where he is now. */
  function track(run: typeof runs[number], far: number, near: number, fade: number) {
    const count = Math.min(run.steps.length, Math.floor(far / step)), piece = 4;
    for (const [color, wide, alpha] of groove) {
      ctx.strokeStyle = color;
      ctx.lineWidth = wide * near;
      for (let i = 0; i < count - 1; i += piece) {
        ctx.globalAlpha = fade * alpha * clamp((i + 2) / 14) * clamp((count - i) / 9) * (.45 + .55 * clamp(1 - (count - i) / 170));
        ctx.beginPath();
        for (let k = i; k <= Math.min(count - 1, i + piece); k++) ctx.lineTo(run.steps[k].x, run.steps[k].y);
        ctx.stroke();
      }
    }
  }

  return {
    relight(light: typeof relit) {
      relit = light;
      lit = undefined;
    },
    /** `out` is how far they have come, in screens scrolled. The canvas must
        be in the poster's coordinates, with `scale` pixels to each. */
    draw(out: number, scale: number) {
      // Fetched on the way there, not by those who stay at the desk.
      if (!asked && out > -4) void load();
      if (out <= 0 || out >= left) return void (missed = false);
      // An empty mountain is fine. Nobody turns up in the middle of a run.
      if (!painting) missed = true;
      if (missed) return;
      lit ??= relit(painting!, 'rider');
      const near = Math.max(1, Math.min(1.35, 1.5 / scale)), fade = 1 - clamp((out - leave) / (left - leave));
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.imageSmoothingQuality = 'high';
      const gone = runs.map(run => {
        const t = (out - run.start) / (run.end - run.start), away = .06;
        // He tips over the edge and is soon up to speed.
        return run.long * (t <= 0 ? 0 : t < away ? t * t / (2 * away) : t - away / 2);
      });
      runs.forEach((run, i) => { if (gone[i] > 0) track(run, gone[i], near, fade); });
      runs.forEach((run, i) => {
        const far = gone[i], size = run.tall * near * (1 + .2 * clamp(far / run.long));
        if (far <= 0) return;
        powder(run, far, size, fade);
        if (far >= run.long - step) return;
        const n = Math.min(run.steps.length - 2, Math.floor(far / step)), a = run.steps[n], b = run.steps[n + 1];
        const t = clamp((far - a.at) / (b.at - a.at)), x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, way = a.way + (b.way - a.way) * t;
        let best = 0;
        ways.forEach((w, k) => { if (Math.abs(w - way) < Math.abs(ways[best] - way)) best = k; });
        const unit = size / tall, seen = fade * clamp(far / 5);
        ctx.globalAlpha = .5 * seen;
        ctx.fillStyle = '#6a80d2';
        ctx.beginPath();
        ctx.ellipse(x + size * .42, y + size * .05, size * .46, size * .085, .16, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = seen;
        ctx.drawImage(lit!, best * cell, run.outfit * cell, cell, cell, x - foot[0] * unit, y - foot[1] * unit, cell * unit, cell * unit);
      });
      ctx.restore();
    },
  };
}
