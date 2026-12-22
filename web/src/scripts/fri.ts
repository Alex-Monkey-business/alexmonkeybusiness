import { coffeeSteam } from './coffeeSteam';
import { createAir } from './air';
import { createBackflip, give, land, move, stance } from './backflip';
import { createPowder, prepare, sequence } from './powder';
import { createRider } from './rider';

// A scroll-controlled camera in two spaces. The second view first occupies
// just the glass of the CRT, then fills the viewport as we approach it.
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
// Where each act ends, in screen heights scrolled. The flip gets its own
// stretch, and the landing gets the rest of the page.
const secondJump = .82;
const pace = 4.25;
const takeOff = pace * (.29 + .71 * secondJump);
const flight = 2.8;
const touchDown = takeOff + flight;
const runOut = 1.7;
function ease(from: number, to: number, value: number) {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
}

export async function start() {
  const main = document.querySelector('main')!;
  const stage = main.querySelector<HTMLElement>('.stage')!;
  const controls = main.querySelector<HTMLElement>('.controls')!;
  const canvas = main.querySelector('canvas')!;
  const ctx = canvas.getContext('2d', { alpha: false })!;
  if (!ctx) return;
  const air = createAir(main.querySelector<HTMLCanvasElement>('.air')!);
  const title = main.querySelector('h1')!;
  const details = stage.querySelector<HTMLElement>('.desk-details')!;
  const play = controls.querySelector<HTMLButtonElement>('.play-film')!;
  const film = controls.querySelector<HTMLDialogElement>('#ski-film')!;
  const steam = coffeeSteam(details.querySelector<HTMLCanvasElement>('.steam')!);
  const cue = main.querySelector<HTMLElement>('.cue')!;
  const footer = main.querySelector('footer')!;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const touch = matchMedia('(pointer: coarse)');
  const load = async (name: string, preview = false) => {
    const image = new Image();
    image.fetchPriority = preview ? 'auto' : 'low';
    image.src = `/assets/fri/${preview ? 'preview/' : ''}${name}.webp`;
    await image.decode();
    return image;
  };
  // Both resolutions use the same camera and hit areas. The ridge and skier
  // masks are in original pixel coordinates, so normalize those two previews.
  const names = ['summit', 'freeride', 'forest', 'chair', 'skier', 'skis', 'rider'];
  const preview = await Promise.all(names.map(name => load(name, true).catch(() => load(name))));
  function originalSize(image: HTMLImageElement, width: number, height: number) {
    const copy = document.createElement('canvas');
    copy.width = width;
    copy.height = height;
    copy.getContext('2d')!.drawImage(image, 0, 0, width, height);
    return copy;
  }
  let mountain: HTMLCanvasElement | HTMLImageElement = originalSize(preview[0], 1672, 941);
  let skier: HTMLCanvasElement | HTMLImageElement = originalSize(preview[4], 1536, 1024);
  let rider: HTMLCanvasElement | HTMLImageElement = originalSize(preview[6], 1536, 1024);
  let [, desk, trees, chair, , skis] = preview;
  main.classList.add('ready');

  let peakX = 0, peakY = 0, panned = 0;
  let w = 0, h = 0, length = 0, portrait = false, openingHeight = 0;
  let position = 0, mouseX = 0, mouseY = 0, dx = 0, dy = 0;
  let frame = 0, last = 0;
  // The chair hangs from the cable: scrolling pushes it, then it swings out.
  let sway = 0, swing = 0, chairShown = false;

  // Keep the opening poster's paper texture outside the monitor.
  const backdrop = document.createElement('canvas');
  backdrop.width = 1672;
  backdrop.height = 941;
  const layer = backdrop.getContext('2d')!;
  const feather = layer.createLinearGradient(0, 0, 0, 148);
  feather.addColorStop(0, '#000');
  feather.addColorStop(1, '#0000');
  function prepareBackdrop() {
    layer.globalCompositeOperation = 'source-over';
    layer.drawImage(mountain, 0, 0);
    layer.globalCompositeOperation = 'destination-out';
    layer.fillStyle = feather;
    layer.fillRect(0, 0, backdrop.width, 148);
  }
  prepareBackdrop();

  // Follow the painted ridge in the 1672 × 941 poster.
  const ridge = new Path2D(
    'M0 618L20 615 63 595 106 595 143 589 218 564 241 566 285 547 302 546 322 550 ' +
    '360 567 420 556 448 535 484 531 521 520 540 486 558 464 580 451 601 431 ' +
    '648 413 684 393 708 371 740 331 761 302 774 267 806 251 818 240 825 201 ' +
    '840 173 858 154 867 153 889 163 922 185 967 233 991 272 1011 312 1021 346 ' +
    '1041 357 1062 381 1092 378 1141 413 1180 427 1223 449 1288 486 1350 474 ' +
    '1370 476 1416 459 1464 484 1503 493 1554 476 1588 458 1601 465 1625 453 ' +
    '1672 475V941H0Z'
  );

  function landscape(peakX: number, peakY: number, zoom: number) {
    const width = Math.max(w * 1.12, h * 1.26, peakX / .517, (w - peakX) / .483) * zoom;
    const left = peakX - width * .517;
    const height = Math.max((h - peakY) / .834, Math.min(h * 1.24, width * .56));
    const top = peakY - height * .166;
    ctx.drawImage(mountain, 4, 4, 500, 500, 0, 0, w, h);
    ctx.drawImage(backdrop, left, top, width, height);
  }

  function summit(peakX: number, peakY: number, zoom: number) {
    // Keep the cobalt paper fixed behind the moving ridge. Only sample
    // clear sky from the upper left corner of the original illustration.
    ctx.fillStyle = '#052fb0';
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.globalAlpha = .38;
    ctx.drawImage(mountain, 4, 4, 500, 500, 0, 0, w, h);
    ctx.restore();

    // Zoom uniformly around the summit. Leave room at both sides for the
    // camera to turn without changing scale as it moves across the piste.
    const scale = Math.max(w * 1.18, h * 1.26) * zoom / backdrop.width;
    ctx.save();
    ctx.translate(peakX, peakY);
    ctx.scale(scale, scale);
    ctx.translate(-864, -156);
    if (peakX + (backdrop.width - 864) * scale < w * 1.1) {
      // Looking past the edge of the painting: the range runs on. It is the
      // same peaks turned round, drawn out and falling away so it won't show.
      ctx.save();
      ctx.translate(backdrop.width - 1, 0);
      ctx.transform(-1.7, -.2, 0, 1, 0, 0);
      ctx.translate(-backdrop.width, 0);
      ctx.clip(ridge);
      ctx.drawImage(mountain, 0, 0);
      ctx.restore();
    }
    ctx.clip(ridge);
    ctx.drawImage(mountain, 0, 0);
    ctx.restore();
  }

  // Carry the snowfield at the foot of the painting over the rocky
  // foreground. The tracks sweep sideways as the route turns.
  function snow(ridge: number, offset: number, zoom: number, margin = 0) {
    const width = Math.max(w, h * 1.55) * zoom;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-margin, ridge + .032 * h);
    ctx.bezierCurveTo(.18 * w, ridge - .032 * h, .32 * w, ridge - .016 * h, .44 * w, ridge + .008 * h);
    ctx.bezierCurveTo(.62 * w, ridge + .044 * h, .76 * w, ridge - .038 * h, w + margin, ridge - .045 * h);
    ctx.lineTo(w + margin, h);
    ctx.lineTo(-margin, h);
    ctx.clip();
    const left = (w - width) / 2 + offset, top = ridge - h * .05, height = h * 1.05 - ridge;
    ctx.drawImage(mountain, 420, 782, 1240, 159, left, top, width, height);
    if (margin && left + width < w + margin) {
      ctx.translate((left + width) * 2 - 1, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(mountain, 420, 782, 1240, 159, left, top, width, height);
    }
    ctx.restore();
  }

  function forest(x: number, floor: number, width: number) {
    const height = width / 3;
    ctx.drawImage(trees, x - width * .52, floor - height * .97, width, height);
  }

  function lift(x: number, y: number, size: number, slope: number, margin = 0) {
    ctx.beginPath();
    ctx.moveTo(-margin, y - (x + margin) * slope);
    ctx.lineTo(w + margin, y + (w + margin - x) * slope);
    ctx.strokeStyle = '#142246';
    ctx.lineWidth = Math.max(1, size * .012);
    ctx.stroke();
    chairShown = true;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(sway);
    ctx.drawImage(chair, -size / 2, -size * .036, size, size * 1.5);
    ctx.restore();
  }

  function office(t: number) {
    const width = portrait ? Math.min(w * .92, h * .73) : Math.min(w * .53, h * 1.02);
    const height = width / 1.5;
    const left = portrait ? (w - width) / 2 + width * .03 : w * .98 - width;
    const top = openingHeight * (portrait ? .893 : .959) - height;
    // Pixel coordinates of the blue glass in the original 1536 × 1024 art.
    const glass = width / 1536;
    const zoom = Math.pow(Math.max(w / (glass * 180), h / (glass * 158)), t);
    const pan = ease(0, .71, t);
    const x = mix(left + glass * 602 - dx * 14, w / 2, pan);
    const y = mix(top + glass * 204 - dy * 10, h / 2, pan);
    const unit = glass * zoom;
    landscape(w * (portrait ? .76 : .554) - dx * 2, openingHeight * (portrait ? .356 : .197), 1 + .16 * t);
    const span = Math.min(w, h * 1.86);
    lift(w * (portrait ? .87 : .726) + span * t * .38 - dx * 4,
      h * (portrait ? .13 : .04) + t * h * .09, span * (portrait ? .17 : .085) * (1 + t), .72);
    snow(openingHeight * .76, -w * .08, 1.22);
    forest(w * .51 - dx * 6, openingHeight * (.811 + .1 * t), Math.max(w * 1.22, openingHeight * 1.25) * (1 + .55 * t));

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(unit, unit);
    ctx.translate(-602, -204);
    ctx.drawImage(desk, 0, 0, 1536, 1024);
    // The buried tails sit 82% of the way down the cutout. Keep the poles
    // clear of the lettering on desktop and inside the frame on mobile.
    const skiHeight = portrait ? Math.min(1190, h * .449 / glass) : 1140;
    const skiWidth = skiHeight * (portrait ? .322 : .383);
    ctx.translate(portrait ? 86 : 14, 932);
    ctx.rotate(portrait ? .015 : .074);
    ctx.drawImage(skis, -skiWidth / 2, -skiHeight * .82, skiWidth, skiHeight);
    ctx.restore();
    return { x, y, unit };
  }

  const first = createRider(ctx, () => skier);
  let second: ReturnType<typeof createBackflip> | undefined;
  const powder = createPowder(ctx);

  function jump(u: number) {
    // Project one constant-speed pass and a gravity arc through the same
    // depth. The skier accelerates towards the camera without an exit kick.
    const depth = 1 - .62 * u;
    const travel = .38 * u / depth;
    const span = Math.min(w, h) * .52;
    const x = mix(-.64 * span, w + .7 * span / .38, travel);
    const y = h * (mix(.8, .88, travel) - 1.16 * u * (1 - u) / depth);
    const scale = span / (1536 * depth);
    const tuck = ease(.1, .48, u);
    const release = ease(.56, .88, u);
    const pitch = .37 * (1 - tuck) + .55 * release;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.translate(-768, -512);
    ctx.translate(768, 460);
    ctx.rotate(-.075 + .135 * tuck + .05 * release);
    ctx.translate(-768, -460);
    // The pole swings behind the wrist with a slight delay.
    first(.27 - .26 * ease(.21, .58, u) - .33 * ease(.65, .98, u), pitch);
    ctx.restore();
  }

  // The man from the desk, on his own skis. He comes back across the mountain
  // the other way, turns over once and lands in the snow in front of us.
  const reach = () => portrait ? w * .74 : Math.min(w * .42, h * .62);
  const landing = (): [number, number] => portrait ? [w * .52, h * .71] : [w * .45, h * .77];
  // Gone from the picture this far into the run-out.
  const exit = .36;
  /** The line he rides out on after touchdown, and how steep it is. He leaves
      at the speed he landed with and picks up as he comes past us. */
  function line(q: number): [number, number, number] {
    const [x, y] = landing();
    const gone = q / exit, far = x + reach() * .75;
    const start = Math.min(.8, pass(1)[1] * exit * runOut / flight / far);
    const way = start * gone + (1 - start) * gone * gone;
    return [x - far * way, y + far * (.09 * way + .05 * way * way), Math.atan(.09 + .1 * way)];
  }

  /** Where the camera looks. It follows the first skier out to the right,
      picks up the second and swings back left with him, tipping up into the
      sky and leaning into the turn, and is still again when he lands. */
  function camera(t: number) {
    const u = clamp((t - secondJump) / (1 - secondJump));
    const right = u > 0 ? 1 - ease(.04, .97, u) : ease(.62, secondJump, t);
    const up = Math.sin(Math.PI * u) ** 2;
    return { right: right * (portrait ? .95 : .68), up: up * .2, lean: -.085 * Math.sin(Math.PI * u ** .85) ** 2 };
  }

  /** Across the picture at `u` of the flight, and how fast. The camera holds
      him just off the middle until it slows, and he carries on out of it. */
  function pass(u: number): [number, number] {
    const from = w + reach() * .46, hold = w * (portrait ? .57 : .59), away = hold - landing()[0];
    const rate = 11, late = Math.exp(-rate * u);
    return [hold + (from - hold) * late - away * u ** 4, (from - hold) * rate * late + away * 4 * u ** 3];
  }

  function flip(u: number, drop: number) {
    const size = reach(), ground = landing()[1];
    const [x] = pass(u);
    // Most of the height is the camera's: he only rises a little in the frame.
    // Then he drops out of it, fast enough that his legs have work to do.
    const met = ground - size * stance(move(1)), top = met - size * .33;
    const y = top + (h * .74 - top) * (1 - u) ** 2.2 + size * .33 * clamp((u - .79) / .21) ** 3;
    ctx.save();
    ctx.globalAlpha = .3 * ease(.6, 1, u);
    ctx.fillStyle = '#6f7fd0';
    ctx.beginPath();
    ctx.ellipse(x, ground + drop + size * .03, size * (.5 - .1 * u), size * .035, -.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    second ??= createBackflip(ctx, rider, desk);
    second(move(u), x, y, size * mix(.88, 1, u));
  }

  // Two grooves pressed into the painted snow, in the colours of the tracks
  // already there. They stay: the last thing on the page is where he went.
  function tracks(q: number) {
    const end = Math.min(q, exit);
    if (end <= 0) return;
    const size = reach(), steps = 40;
    const groove = (side: number, lift: number, thick: number, color: string, alpha: number) => {
      const top: [number, number][] = [], low: [number, number][] = [];
      for (let i = 0; i <= steps; i++) {
        const at = end * i / steps, near = 1 + at * 5;
        const [x, y] = line(at);
        const wide = size * thick * near * Math.min(1, i / 9 + .06, q < exit ? (steps - i) / 8 : 1) * (1 + .16 * Math.sin(i * 2.1 + side));
        const mid = y + size * (.004 + side * .034 + lift) * near;
        top.push([x + size * .12, mid - wide]);
        low.unshift([x + size * .12, mid + wide]);
      }
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      for (const [x, y] of [...top, ...low]) ctx.lineTo(x, y);
      ctx.closePath();
      ctx.fill();
    };
    ctx.save();
    for (const side of [0, 1]) {
      groove(side, .0068, .0036, '#fff4e2', .9);
      groove(side, 0, .0062, '#a3abe0', .85);
      groove(side, -.0018, .0034, '#6177cf', .8);
    }
    // Crumbs of snow thrown out along the edges, as in the painted tracks.
    const random = sequence(71);
    ctx.fillStyle = '#8f9bdc';
    for (let i = 0; i < 90; i++) {
      const at = random() * exit, side = random(), away = random() ** 2, r = .5 + random();
      if (at > end) continue;
      const [x, y] = line(at), near = 1 + at * 5;
      ctx.globalAlpha = .75 - .5 * away;
      ctx.beginPath();
      ctx.ellipse(x + size * .12, y + size * near * (side < .5 ? -.008 - .022 * away : .046 + .03 * away),
        size * .0021 * r * near, size * .0011 * r * near, -.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function ride(q: number) {
    const veil = ease(.17, .41, q) * (1 - ease(.45, .85, q));
    // Nothing behind a closed curtain needs painting.
    if (veil > .98) return powder.veil(veil, w, h, q);
    tracks(q);
    powder.burst(q, false, w, h, line);
    if (q < exit) {
      const size = reach() * (1 + .19 * q + 1.2 * q * q);
      const [x, y, slope] = line(q);
      const pose = land(q, 1 + q * runOut / flight, slope * 180 / Math.PI);
      second ??= createBackflip(ctx, rider, desk);
      ctx.save();
      ctx.save();
      // Whatever has sunk below the surface is out of sight.
      ctx.translate(x, y + size * .035);
      ctx.rotate(-slope);
      ctx.beginPath();
      ctx.rect(-w * 2, -h * 3, w * 4, h * 3);
      ctx.restore();
      ctx.clip();
      second(pose, x, y + size * (.075 * give(q) - stance(pose)), size);
      ctx.restore();
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-slope);
      powder.wake(q, 0, 0, size);
      ctx.restore();
    }
    powder.burst(q, true, w, h, line);
    powder.veil(veil, w, h, q);
  }

  function piste(t: number, aperture = 1, settled = 0) {
    // One continuous approach from the jump to the summit.
    const climb = ease(.55, 1, t);
    const rise = ease(.55, .8, t);
    const finish = ease(.73, 1, t);
    const headroom = mix(.5, mix(.315, .21, climb), aperture);
    const span = Math.min(w, h * 1.85);
    const bend = Math.sin(t * Math.PI * 2) * (1 - rise);
    const center = w / 2 + span * .065 * bend;
    const view = camera(t);
    const peak = center + w * (.075 * climb - view.right) - dx * 3;
    peakX = peak;
    peakY = h * (headroom + view.up);
    ctx.save();
    if (settled > 0 && settled < exit) {
      // The camera feels it too.
      const [x, y] = landing(), punch = 1 + .022 * give(settled) * (1 - ease(.08, exit, settled));
      ctx.translate(x, y);
      ctx.scale(punch, punch);
      ctx.translate(-x, -y);
    }
    if (view.lean) {
      // Come in just far enough that the corners stay covered.
      const turn = Math.abs(view.lean), cover = Math.cos(turn) + Math.sin(turn) * Math.max(w / h, h / w);
      ctx.translate(w / 2, h / 2);
      ctx.rotate(view.lean);
      ctx.scale(cover, cover);
      ctx.translate(-w / 2, -h / 2);
    }
    summit(peak, peakY, aperture * (1 + t * .16 + climb * .48));

    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(aperture, aperture);
    ctx.translate(-w / 2, -h / 2);
    const margin = (w / aperture - w) / 2;
    // Perspective along the run. A row leaves the view when even its
    // innermost trees have gone past the edges of the camera.
    const travel = t * 3.25;
    const liftScale = 1 / Math.max(.08, 1.64 - travel);
    if (travel < 1.64) {
      lift(w / 2 - span * .21 * liftScale - dx * 10,
        h * (.49 - .38 * liftScale), span * .17 * liftScale, -.52, margin);
    }

    // Slide the full snowfield past the camera so the tracks keep their
    // proportions as the last sliver of foreground leaves the frame.
    if (rise < 1) {
      ctx.save();
      ctx.translate(-view.right * w * 1.2, rise * .46 * h);
      snow(h * .69, span * (.11 * bend + .04), 1.35 + t * .2, margin + view.right * w * 1.3);
      ctx.restore();
    }
    // Bring the snowbank into view as the camera settles.
    const drop = ((1 - finish) * .46 + view.up * 1.2) * h;
    if (finish > 0) {
      ctx.save();
      ctx.translate(-view.right * w * 1.2, drop);
      snow(h * .613, span * (portrait ? 0 : .21), 1.55, view.right * w * 1.3);
      ctx.restore();
    }

    for (let row = 3; row >= 0 && rise < 1; row--) {
      const z = .86 + row * .71 - travel;
      if (z < .054) continue;
      const scale = 1 / z;
      const width = Math.max(w, h * 1.05) * 1.8 * scale;
      const x = w / 2 + (Math.sin(row * 2.5) * .025 - bend * .05) * span - view.right * w * 1.3 - dx * 9;
      forest(x, h * (.703 + .14 * scale) + rise * (h * .35 + width / 3), width);
    }

    if (t > .24 && t < secondJump) jump((t - .24) / (secondJump - .24));
    if (t > secondJump && t < 1) {
      flip((t - secondJump) / (1 - secondJump), drop);
    }
    if (t >= 1) ride(settled);
    ctx.restore();
    ctx.restore();
    panned = view.right;
  }

  function show(el: HTMLElement, opacity: number) {
    el.style.opacity = String(opacity);
    el.style.visibility = opacity > 0 ? 'visible' : 'hidden';
  }

  function paint(p: number) {
    const still = reduce.matches;
    const scrolled = p * length / openingHeight;
    const intro = still ? (p < .32 ? 0 : 1) : clamp(scrolled / pace / .415);
    const run = still ? (p < .69 ? .53 : 1) : scrolled < takeOff
      ? clamp((scrolled / pace - .29) / .71)
      : mix(secondJump, 1, clamp((scrolled - takeOff) / (touchDown - takeOff)));
    const settled = still ? (p < .69 ? 0 : 1)
      : clamp((scrolled - touchDown) / (length / openingHeight - touchDown));
    chairShown = false;
    const atDesk = intro < .48;
    steam(!still && intro < .25 && !film.open);
    play.hidden = !atDesk;
    details.classList.toggle('active', atDesk);
    details.classList.toggle('waiting', atDesk && intro < .15);
    if (intro < 1) {
      const { x, y, unit } = office(intro);
      if (atDesk) {
        // Use the whole glass as a target, even on a narrow phone.
        play.style.transform = `translate(${x}px,${y}px) translate(-50%, -50%)`;
        play.style.width = Math.max(44, 196 * unit) + 'px';
        play.style.height = Math.max(44, 176 * unit) + 'px';
        // Match the SVG crop to the monitor centre (602, 204). Fade back
        // to the original pixels before the view through the glass opens.
        details.style.transform = `translate(${x - 122 * unit}px, ${y - 204 * unit}px) scale(${unit})`;
        details.style.setProperty('--steam', String(1 - ease(.09, .25, intro)));
        details.style.setProperty('--play', String(1 - ease(.32, .39, intro)));
        details.style.setProperty('--alert', String(ease(.075, .15, intro) * (1 - ease(.39, .48, intro))));
      }
      if (intro > .48) {
        ctx.save();
        ctx.beginPath();
        // Follow the curved, slightly slanted glass, including the blue
        // pixels along its lower edge. Coordinates are in the desk artwork.
        ctx.translate(x, y);
        ctx.scale(unit, unit);
        ctx.moveTo(-98, -60);
        ctx.quadraticCurveTo(-98, -89, -66, -89);
        ctx.bezierCurveTo(-22, -90, 44, -86, 79, -79);
        ctx.quadraticCurveTo(96, -76, 96, -53);
        ctx.bezierCurveTo(99, -12, 101, 46, 97, 68);
        ctx.quadraticCurveTo(96, 82, 80, 83);
        ctx.bezierCurveTo(52, 87, -31, 92, -82, 88);
        ctx.quadraticCurveTo(-99, 86, -99, 68);
        ctx.closePath();
        ctx.clip();
        // In portrait, the glass fills the width long before its top and
        // bottom leave the screen. Keep approaching until it fills both.
        const scale = Math.min(1, Math.max(204 * unit / w, 184 * unit / h));
        const aperture = Math.min(1, 184 * unit / (h * scale));
        ctx.scale(1 / unit, 1 / unit);
        ctx.translate(-w * scale / 2, -h * scale / 2);
        ctx.scale(scale, scale);
        piste(run, portrait ? aperture : 1);
        if (intro < .76) {
          ctx.globalAlpha = 1 - ease(.48, .76, intro);
          const size = unit / scale;
          ctx.drawImage(desk, w / 2 - 602 * size, h / 2 - 204 * size, 1536 * size, 1024 * size);
        }
        ctx.restore();
      }
    } else {
      piste(run, 1, settled);
    }
    show(title, 1 - ease(.01, .38, intro));
    if (!still) title.style.transform = `translate(${-intro * w * .36 - dx * 10}px, ${-dy * 8}px) rotate(-5deg) scale(${1 + intro})`;
    else title.style.transform = '';
    show(cue, 1 - ease(0, .1, intro));
    // Keep the links in the tab order and the accessibility tree throughout.
    const arrived = ease(.7, .97, settled);
    footer.style.opacity = String(arrived);
    footer.style.pointerEvents = arrived > .5 ? 'auto' : 'none';
    const outside = still || film.open ? 0 : ease(.96, 1, intro);
    air.set({
      drift: outside * (1 - .75 * ease(0, .2, settled) + .75 * ease(.6, 1, settled)),
      banner: outside * ease(.62, 1, settled),
      pan: panned, x: peakX, y: peakY, size: Math.min(w * .5, h * .5),
    });
  }

  function tick(now: number) {
    frame = 0;
    const goal = clamp(scrollY / length);
    // A touch scroll already includes the browser's momentum. Filtering it
    // again causes the scene to drift after stopping or reversing a swipe.
    const blend = reduce.matches || touch.matches ? 1 : 1 - Math.exp(-Math.min(50, now - last) / 80);
    const elapsed = now - last, before = position;
    last = now;
    position = mix(position, goal, blend);
    dx = mix(dx, mouseX, blend);
    dy = mix(dy, mouseY, blend);
    // Push the hanging chair with the scroll and let it swing to rest.
    const step = Math.min(.032, elapsed / 1000);
    if (reduce.matches || !chairShown) sway = swing = 0;
    else {
      const push = Math.max(-.9, Math.min(.9, (position - before) * length / openingHeight / Math.max(.008, step) * .55));
      swing += (push - 7.2 * sway - 1.15 * swing) * step;
      sway += swing * step;
    }
    const moving = Math.abs(goal - position) > .0001 || Math.abs(sway) + Math.abs(swing) > .0012 ||
      Math.abs(mouseX - dx) + Math.abs(mouseY - dy) > .005;
    if (Math.abs(goal - position) <= .0001) position = goal;
    paint(position);
    if (moving) request();
  }
  function request() {
    if (!frame) frame = requestAnimationFrame(tick);
  }
  function resize() {
    const changed = w !== canvas.clientWidth || h !== canvas.clientHeight ||
      openingHeight !== stage.clientHeight;
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    length = Math.max(1, main.offsetHeight - controls.clientHeight);
    if (!changed) {
      request();
      return;
    }
    openingHeight = stage.clientHeight;
    portrait = w <= openingHeight;
    const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(3600000 / (w * h)));
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    air.resize(w, h);
    position = clamp(scrollY / length);
    paint(position);
  }
  addEventListener('scroll', request, { passive: true });
  // Tabbing to a contact link takes you to where it is.
  footer.addEventListener('focusin', () => {
    if (scrollY < length - 2) scrollTo({ top: length, behavior: 'instant' });
  });
  film.addEventListener('toggle', request);
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || reduce.matches) return;
    mouseX = e.clientX / w - .5;
    mouseY = e.clientY / h - .5;
    request();
  });
  reduce.addEventListener('change', () => {
    dx = dy = mouseX = mouseY = 0;
    resize();
  });
  const sizes = new ResizeObserver(resize);
  sizes.observe(stage);
  sizes.observe(controls);
  sizes.observe(canvas);
  addEventListener('resize', resize);
  resize();

  if (!reduce.matches) prepare();

  // Keep the scene interactive on slow connections, even if a detail fails.
  const full = await Promise.all(names.map((name, i) => load(name).catch(() => preview[i])));
  if (full[0].naturalWidth === backdrop.width) {
    mountain = full[0];
    prepareBackdrop();
  }
  if (full[4].naturalWidth === 1536) {
    skier = full[4];
  }
  if (full[6].naturalWidth === 1536) rider = full[6];
  [, desk, trees, chair, , skis] = full;
  // He is cut from both paintings, so cut him again from the sharp ones.
  second = undefined;
  request();
}
