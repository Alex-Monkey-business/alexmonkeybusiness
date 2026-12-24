import type { Painting } from './warp';

// Two of his fingers, cut loose from the painting. He types a few words now and
// then, and taps along when the boom box plays. The sheet holds the keys under
// each finger and the fingers themselves, in the desk's own pixels.
const place = [730, 360], size = [90, 70];
const fingers = [
  { x: 793, y: 411, lift: 7 },
  { x: 802, y: 392, lift: 5 },
];

export function createTyping(ctx: CanvasRenderingContext2D) {
  let sheet: Painting;
  const plain = new Image();
  let paint = (painting: Painting) => painting;
  plain.src = '/assets/fri/fingers.webp';
  let ready = false;
  plain.decode().then(() => {
    sheet = paint(plain);
    ready = true;
  }).catch(() => {});
  let strokes: { finger: number; at: number; lift: number }[] = [];
  let next = performance.now() + 2500;

  /** A few quick keys, then a long think. */
  function words(now: number) {
    strokes = [];
    let at = now;
    for (let i = 3 + Math.floor(Math.random() * 5); i--;) {
      strokes.push({ finger: Math.random() < .58 ? 0 : 1, at, lift: .6 + Math.random() * .4 });
      at += 170 + Math.random() * 150 + (Math.random() < .2 ? 260 : 0);
    }
    next = at + 3500 + Math.random() * 5500;
  }
  // Up slowly, down on the key a little faster.
  const stroke = (s: number) => s <= 0 || s >= 1 ? 0 : Math.sin(Math.PI * s ** 1.35);

  const piece = (i: number) => ctx.drawImage(sheet, i * size[0], 0, size[0], size[1], place[0], place[1], size[0], size[1]);

  /** On top of the painted desk, in desk coordinates. */
  const draw = (beat: number | null, tired: boolean) => {
    if (!ready) return;
    const now = performance.now(), up = [0, 0];
    if (beat === null) {
      if (now > next && !tired) words(now);
      for (const s of strokes) up[s.finger] = Math.max(up[s.finger], s.lift * stroke((now - s.at) / 240));
    } else {
      // The tip meets the key on the beat, one finger at a time.
      up[Math.floor(beat) % 2] = .8 * stroke((beat % 1 - .5) / .5);
      strokes = [];
      next = now + 2500;
    }
    if (up[0] + up[1] < .02) return;
    ctx.save();
    up.forEach((n, i) => {
      ctx.globalAlpha = Math.min(1, n * fingers[i].lift / 1.5);
      if (n) piece(i);
    });
    ctx.globalAlpha = 1;
    // The nearer finger last. It lies over the other one.
    for (const i of [1, 0]) {
      if (i && !up[i]) continue;
      const { x, y, lift } = fingers[i];
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(up[i] * lift * Math.PI / 180);
      ctx.translate(-x, -y);
      piece(2 + i);
      ctx.restore();
    }
    ctx.restore();
  };
  /** Paint his fingers over in another light. */
  draw.relight = (next: typeof paint) => {
    paint = next;
    if (ready) sheet = paint(plain);
  };
  return draw;
}
