import { createAfterski, deck, target } from './afterski';
import { coffeeSteam } from './coffeeSteam';
import { banner, createAir } from './air';
import { createBoombox } from './boombox';
import { createBackflip } from './backflip';
import { createFlip, give, impact, land, move, round, sink } from './flip';
import { createDrop } from './drop';
import { createLight, type Hour, type Kind } from './light';
import { createPowder, forget, prepare, sequence } from './powder';
import { createRave } from './rave';
import { board, createSignpost } from './signpost';
import { createRider } from './rider';
import { createJumper } from './jumper';
import { createShow, shot } from './show';
import { createLate } from './late';
import { flying } from './lull';
import edge from '../data/crest.json';
import { away, createFreerider, followed, linger, progress } from './freerider';
import { createTyping } from './typing';
import type { Painting } from './warp';
import { createWind } from './wind';

// A scroll-controlled camera in two spaces. The second view first occupies
// just the glass of the CRT, then fills the viewport as we approach it.
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
// Where each act ends, in screen heights scrolled. The flip gets its own
// stretch, and after the landing come the mountain and the hut.
const secondJump = .82;
const pace = 4.25;
const takeOff = pace * (.29 + .71 * secondJump);
const flight = 2.8;
const touchDown = takeOff + flight;
const runOut = 2.4;
// We stay by the mountain until the freerider has come down it.
// He takes his time: every picture of him gets this much more scroll.
const easy = 1.4;
const watch = .92 + away * (easy - 1) + linger;
// He sets off when the powder in the air has thinned out.
const wait = .25;
// Out of the picture this many flights after touchdown, behind the powder.
const clear = .42;
const exit = clear * flight / runOut;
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
  // The paintings as they are, and as they look at this time of day.
  let plain: Painting[] = [...preview];
  plain[0] = originalSize(preview[0], 1672, 941);
  plain[4] = originalSize(preview[4], 1536, 1024);
  plain[6] = originalSize(preview[6], 1536, 1024);
  const kinds: (Kind | undefined)[] = ['mountain', 'desk', 'trees', 'figure', 'figure', 'skis', undefined];
  let mountain: Painting, desk: Painting, trees: Painting, chair: Painting, skier: Painting, skis: Painting;
  const light = createLight();
  main.classList.add('ready');

  // How far the freerider has come, in screens scrolled, and how far the camera
  // has moved in on him and out over the rise in front of us.
  let peakX = 0, peakY = 0, panned = 0, outing = 0, close = 0, dip = 0;
  let w = 0, h = 0, length = 0, portrait = false, openingHeight = 0;
  let position = 0, mouseX = 0, mouseY = 0, dx = 0, dy = 0;
  let frame = 0, last = 0, idle = false;
  // The wind dies down for good on a computer that can't keep up with it.
  let breath = 1, calm = 1, slow = 0, loaded = false;
  // The chair hangs from the cable: scrolling pushes it, then it swings out.
  let sway = 0, swing = 0, chairShown = false;

  const sheet = document.createElement('canvas');
  sheet.width = 256;
  sheet.height = 90;
  const paper = sheet.getContext('2d')!, noise = paper.createImageData(sheet.width, sheet.height);
  for (let i = 0; i < noise.data.length; i += 4) {
    noise.data[i] = noise.data[i + 1] = noise.data[i + 2] = Math.random() * 255;
    noise.data[i + 3] = 255;
  }
  let grain: CanvasPattern | null;
  function roughen() {
    paper.putImageData(noise, 0, 0);
    grain = ctx.createPattern(sheet, 'repeat');
  }
  roughen();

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
    layer.clearRect(0, 0, backdrop.width, backdrop.height);
    layer.drawImage(mountain, 0, 0);
    if (light.hour !== 'day') {
      // The sky is painted on its own, so only the land is left here.
      layer.globalCompositeOperation = 'destination-in';
      layer.fillStyle = '#000';
      layer.fill(ridge);
      return;
    }
    layer.globalCompositeOperation = 'destination-out';
    layer.fillStyle = feather;
    layer.fillRect(0, 0, backdrop.width, 148);
  }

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

  // Stone by stone, for when we are close to it. No old sky comes along.
  const crest = new Path2D(`M0 618L${edge.join(' ')} 1672 475V941H0Z`);

  function landscape(peakX: number, peakY: number, zoom: number) {
    const width = Math.max(w * 1.12, h * 1.26, peakX / .517, (w - peakX) / .483) * zoom;
    const left = peakX - width * .517;
    const height = Math.max((h - peakY) / .834, Math.min(h * 1.24, width * .56));
    const top = peakY - height * .166;
    if (light.sky(ctx, w, h)) {
      light.heavens(ctx, peakX, peakY, w, h, w * -.1, portrait ? h * -.26 : h * (h < 480 ? -.02 : -.082));
    } else ctx.drawImage(mountain, 4, 4, 500, 500, 0, 0, w, h);
    ctx.drawImage(backdrop, left, top, width, height);
    ctx.save();
    ctx.translate(left, top);
    ctx.scale(width / backdrop.width, height / backdrop.height);
    if (breath && !reduce.matches) drop.slide(breath);
    ctx.restore();
  }

  function summit(peakX: number, peakY: number, zoom: number, over = 0) {
    // Keep the cobalt paper fixed behind the moving ridge. Only sample
    // clear sky from the upper left corner of the original illustration.
    if (light.sky(ctx, w, h, over, .72 + .24 * close)) {
      light.heavens(ctx, peakX, peakY, w, h, w * (h < 480 ? -.13 : -.3), h * (h < 480 ? -.02 : -.09), 1 - close);
    } else {
      ctx.fillStyle = '#052fb0';
      ctx.fillRect(-over, -over, w + 2 * over, h + 2 * over);
      ctx.save();
      ctx.globalAlpha = .38;
      ctx.drawImage(mountain, 4, 4, 500, 500, -over, -over, w + 2 * over, h + 2 * over);
      ctx.restore();
    }

    // Zoom uniformly around the summit. Leave room at both sides for the
    // camera to turn without changing scale as it moves across the piste.
    const scale = Math.max(w * 1.18, h * 1.26) * zoom / backdrop.width;
    ctx.save();
    ctx.translate(peakX, peakY);
    ctx.scale(scale, scale);
    ctx.translate(-864, -156);
    if (peakX + (backdrop.width - 864) * scale < w * 1.1) {
      // Looking past the edge of the painting: the range runs on. It is the
      // same peaks turned round, drawn out and falling away so it won't tv.
      ctx.save();
      ctx.translate(backdrop.width - 1, 0);
      ctx.transform(-1.7, -.2, 0, 1, 0, 0);
      ctx.translate(-backdrop.width, 0);
      ctx.clip(ridge);
      ctx.drawImage(mountain, 0, 0);
      ctx.restore();
    }
    ctx.clip(outing > 0 ? crest : ridge);
    ctx.drawImage(mountain, 0, 0);
    // Close up, the face of it is painted with more care. The edges melt into the rest.
    if (outing > 0 && face.painting) {
      ctx.globalAlpha = face.seen * ease(-.1, .35, outing);
      ctx.drawImage(face.painting, 430, 110, 700, 600);
      ctx.globalAlpha = 1;
    }
    if (!reduce.matches) freerider.draw(outing, scale);
    // Keep fine paper grain visible as the painted brushstrokes get larger.
    const rough = ease(1.1, 1.75, zoom);
    if (rough && grain) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = .065 * rough;
      ctx.fillStyle = grain;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.restore();
  }

  // Carry the snowfield at the foot of the painting over the rocky
  // foreground. The tracks sweep sideways as the route turns.
  function snow(ridge: number, offset: number, zoom: number, margin = 0, below = 0) {
    const width = Math.max(w, h * 1.55) * zoom;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-margin, ridge + .032 * h);
    ctx.bezierCurveTo(.18 * w, ridge - .032 * h, .32 * w, ridge - .016 * h, .44 * w, ridge + .008 * h);
    ctx.bezierCurveTo(.62 * w, ridge + .044 * h, .76 * w, ridge - .038 * h, w + margin, ridge - .045 * h);
    ctx.lineTo(w + margin, h + below);
    ctx.lineTo(-margin, h + below);
    ctx.clip();
    const left = (w - width) / 2 + offset, top = ridge - h * .05, height = h * 1.05 + below - ridge;
    ctx.drawImage(mountain, 420, 782, 1240, 159, left, top, width, height);
    if (margin && left + width < w + margin) {
      ctx.translate((left + width) * 2 - 1, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(mountain, 420, 782, 1240, 159, left, top, width, height);
    }
    ctx.restore();
  }

  function forest(x: number, floor: number, width: number, breeze = 0, gust = breeze) {
    const height = width / 3;
    const left = x - width * .52, top = floor - height * .97;
    ctx.drawImage(wind.trees(trees, gust, breeze * drop.shake, width * canvas.width / w), left, top, width, height);
    if (breeze) drop.trees(left, top, width, breeze, light.snow('#fff6e6'));
  }

  function lift(x: number, y: number, size: number, slope: number, margin = 0) {
    ctx.beginPath();
    ctx.moveTo(-margin, y - (x + margin) * slope);
    ctx.lineTo(w + margin, y + (w + margin - x) * slope);
    ctx.strokeStyle = light.cable;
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
    calm += (box.calm - calm) * .06;
    const breeze = reduce.matches ? 0 : breath * (1 - ease(.06, .4, t));
    const gust = breeze * (.15 + .85 * calm);
    const peak = w * (portrait ? .76 : .554) - dx * 2, summit = openingHeight * (portrait ? .356 : .197);
    landscape(peak, summit, 1 + .16 * t);
    if (breeze) banner(ctx, peak, summit, Math.min(w * (portrait ? .36 : .54), h * .37) * (1 + .16 * t), .8 * gust + .5 * drop.shake * breeze, performance.now() / 1000, .06);
    const span = Math.min(w, h * 1.86);
    lift(w * (portrait ? .87 : .726) + span * t * .38 - dx * 4,
      h * (portrait ? .13 : .04) + t * h * .09, span * (portrait ? .17 : .085) * (1 + t), .72);
    snow(openingHeight * .76, -w * .08, 1.22);
    forest(w * .51 - dx * 6, openingHeight * (.811 + .1 * t), Math.max(w * 1.22, openingHeight * 1.25) * (1 + .55 * t), breeze, gust);

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(unit, unit);
    ctx.translate(-602, -204);
    box.draw(desk, slow > 20);
    if (!reduce.matches && t < .48) typing(box.beat, slow > 20);
    light.screen(ctx, 1 - ease(.05, .4, t));
    // The buried tails sit 82% of the way down the cutout. Keep the poles
    // clear of the lettering on desktop and inside the frame on mobile.
    const skiHeight = portrait ? Math.min(1190, h * .449 / glass) : 1140;
    const skiWidth = skiHeight * (portrait ? .322 : .383);
    ctx.translate(portrait ? 86 : 14, 932);
    ctx.rotate(portrait ? .015 : .074);
    ctx.drawImage(wind.skis(skis, gust, breeze * drop.shake, 724), -skiWidth / 2, -skiHeight * .82, skiWidth, skiHeight);
    ctx.restore();
    return { x, y, unit };
  }

  const drop = createDrop(ctx);
  const box = createBoombox(ctx, request, () => reduce.matches, force => {
    if (atHut) afterski.hit(force);
    if (!breath || !atDesk) return;
    drop.hit(force);
    swing += .3 * force;
  }, () => tv.begin());
  const typing = createTyping(ctx), wind = createWind();
  const afterski = createAfterski(ctx, request, () => reduce.matches);
  const rave = createRave(ctx, () => reduce.matches);
  const party = controls.querySelector<HTMLButtonElement>('.play-dj')!;
  let atDesk = false, atHut = false;
  let first: ReturnType<typeof createRider>;
  const jumper = createJumper(ctx), former = new URLSearchParams(location.search).has('for');
  let second: ReturnType<typeof createBackflip> | undefined;
  // Cut and jointed, until the painted one is here.
  const flipper = createFlip(ctx, request, () => second ??= createBackflip(ctx, plain[6], plain[1], light.dusk));
  const post = createSignpost(ctx, request), toHut = controls.querySelector<HTMLButtonElement>('.to-hut')!;
  const powder = createPowder(ctx), freerider = createFreerider(ctx, request), face = createLate(ctx, request, 'summit-near', 'face');

  // Turning the light fades from what was on the screen a moment ago.
  const earlier = document.createElement('canvas');
  let fading = 0;
  const grove = document.createElement('canvas');
  [grove.width, grove.height] = [2172, 724];
  let lit: Hour | undefined;
  function relight(hour: Hour) {
    light.set(hour, plain[0]);
    [mountain, desk, trees, chair, skier, skis] = plain.map((painting, i) => {
      const kind = kinds[i];
      return kind ? light.on(painting, kind) : painting;
    });
    if (light.hour !== 'day') {
      const inside = (mountain as HTMLCanvasElement).getContext('2d')!;
      inside.globalCompositeOperation = 'destination-out';
      inside.lineWidth = 12;
      inside.stroke(ridge);
      inside.globalCompositeOperation = 'destination-over';
      inside.drawImage(light.on(plain[0], 'ridge'), 0, 0);
    }
    // Down by the hut the wood stands on open snow, where the straight edge
    // under the painting would tv. There it melts into the snow instead.
    const melt = grove.getContext('2d')!, under = 708;
    melt.globalCompositeOperation = 'source-over';
    melt.clearRect(0, 0, grove.width, grove.height);
    melt.drawImage(trees, 0, 0, grove.width, grove.height);
    melt.globalCompositeOperation = 'destination-out';
    for (let x = 0; x < grove.width; x += 4) {
      const rise = 22 + 6 * Math.sin(x * .011) + 5 * Math.sin(x * .029 + 1) + 3 * Math.sin(x * .083);
      const fade = melt.createLinearGradient(0, under - rise, 0, under - 4);
      fade.addColorStop(0, 'rgba(0, 0, 0, 0)');
      fade.addColorStop(1, '#000');
      melt.fillStyle = fade;
      melt.fillRect(x, under - rise, 4, grove.height);
    }
    // The outermost trees are cut straight off by the frame. Give them twigs.
    melt.fillStyle = '#000';
    for (const [edge, inward] of [[14, 1], [2161, -1]]) {
      melt.beginPath();
      melt.moveTo(edge - inward * 20, 0);
      for (let y = 0, i = 0; y < grove.height; i++) {
        const tall = 13 + 9 * Math.abs(Math.sin(i * 2.3)), deep = 16 + 26 * Math.abs(Math.sin(i * 1.7 + 1));
        melt.lineTo(edge + inward * deep, y);
        melt.lineTo(edge + inward * deep * .55, y + tall * .45);
        melt.lineTo(edge + inward * 5 * Math.abs(Math.sin(i * 3.1)), y + tall * .85);
        y += tall;
      }
      melt.lineTo(edge - inward * 20, grove.height);
      melt.fill();
    }
    rave.relight(light.hour, grove);
    light.glass(desk);
    prepareBackdrop();
    typing.relight(sheet => light.on(sheet, 'fingers'));
    box.relight(part => light.on(part, 'box'), light.snow('#fff8ec'), light.hour === 'night' ? '#a99a9c' : '#f7e2bf');
    // The same light again, with sharper paintings, is nothing new to these two.
    if (lit !== light.hour) afterski.relight(light.on, light.snow('#fff6e6'), light.hour, light.snow('#5f73cc'), atHut);
    // Both riders are cut from the paintings, so they have to be cut again.
    first = createRider(ctx, skier, lining => light.on(lining, 'figure'));
    jumper.cut(skier, lining => light.on(lining, 'figure'));
    second = undefined;
    if (lit !== light.hour) {
      flipper.relight(light.on);
      freerider.relight(light.on);
      face.relight(light.on);
    }
    post.relight({ on: light.on, shadow: light.snow('#5f73cc'), wood: trees, hour: light.hour });
    lit = light.hour;
  }
  const hours: Hour[] = ['day', 'evening', 'night'];
  const following = () => hours[(hours.indexOf(light.hour) + 1) % hours.length];
  relight((document.documentElement.dataset.light ?? 'day') as Hour);
  const turn = controls.querySelector<HTMLButtonElement>('.turn-light')!;
  turn.ariaLabel = turn.dataset[following()]!;
  // It takes a graphics card, so without one there is nothing to turn.
  let turns = light.able();
  // The old picture lies over the new one meanwhile. With the DJ on the move under it, it
  // must be short, or there are two of him.
  let brisk = false;
  function turnTo(hour: Hour, soon = false) {
    brisk = soon;
    if (!reduce.matches) {
      earlier.width = canvas.width;
      earlier.height = canvas.height;
      earlier.getContext('2d')!.drawImage(canvas, 0, 0);
      fading = 1;
    }
    relight(hour);
    // The card can also go away along the way.
    turns = light.able();
    turn.ariaLabel = turn.dataset[following()]!;
    request();
  }
  turn.addEventListener('click', () => turnTo(following()));

  // The hut fills the whole screen, for a television. The record player is the way in,
  // and so is asking the DJ to play.
  let raised = 0, lifting = false, daylight = false;
  const tv = createShow({
    request, box,
    enter() {
      if (!tv.only) scrollTo({ top: length, behavior: 'instant' });
      // The lasers need the dark, so it is evening for as long as it lasts.
      daylight = turns && light.hour === 'day';
      if (daylight) turnTo('evening', true);
    },
    leave() {
      scrollTo({ top: length, behavior: 'instant' });
      if (daylight) turnTo('day', true);
      daylight = false;
    },
  });
  tv.button.addEventListener('pointerenter', event => { lifting = event.pointerType === 'mouse'; request(); });
  tv.button.addEventListener('pointerleave', () => { lifting = false; request(); });
  tv.button.addEventListener('focus', () => { lifting = tv.button.matches(':focus-visible'); request(); });
  tv.button.addEventListener('blur', () => { lifting = false; request(); });

  /** How the ground has moved in the picture since the camera set off, at `t` of the run. */
  const passed = (t: number): [number, number] => {
    const { pan, up } = camera(t, 0);
    return [-pan * w * 1.2, (ease(.55, .8, t) * .46 + up * 1.2) * h];
  };
  /** A shadow on the snow, with no edge to it. */
  function shade(x: number, y: number, wide: number, high: number, turn: number, alpha: number) {
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.scale(wide, high);
    const soft = ctx.createRadialGradient(0, 0, 0, 0, 0, 1), [r, g, b] = light.hour === 'day' ? [92, 108, 200] : light.hour === 'evening' ? [70, 62, 150] : [14, 24, 96];
    for (const [at, much] of [[0, 1], [.35, .82], [.65, .36], [.85, .08], [1, 0]]) soft.addColorStop(at, `rgba(${r}, ${g}, ${b}, ${much})`);
    ctx.fillStyle = soft;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }

  /** The first jump, seen from the side of the piste: where he is, how large, and how far he
      leans. One constant speed and a gravity arc through the same depth, so he comes
      nearer without an exit kick. */
  function arc(u: number) {
    const depth = 1 - .62 * u, travel = .38 * u / depth, span = Math.min(w, h) * .52;
    const tuck = ease(.1, .48, u), release = ease(.56, .88, u);
    return { x: mix(-.64 * span, w + .7 * span / .38, travel), y: h * (mix(.8, .88, travel) - 1.16 * u * (1 - u) / depth),
      scale: span / (1536 * depth), lean: -.075 + .135 * tuck + .05 * release, tuck, release };
  }
  const flown = (t: number) => (t - .24) / (secondJump - .24);
  /** His shadow runs along on the snow far below him, behind the trees. */
  function below(t: number) {
    const u = flown(t);
    if (former || u <= 0 || u >= 1) return;
    const { x, scale } = arc(u), wide = scale * 1536;
    shade(x + wide * .16, h * (.8 + .1 * u) + passed(t)[1], wide * .4, wide * .034, -.04, .5 * ease(.1, .3, u));
  }
  function jump(u: number) {
    const { x, y, scale, lean, tuck, release } = arc(u);
    if (!former) {
      const t = .24 + u * (secondJump - .24), now = passed(t);
      powder.shed(u, .02, .62, scale * 1536, -1, born => {
        const then = arc(born), before = passed(.24 + born * (secondJump - .24)), [tx, ty] = jumper.tails(born);
        return [then.x + (tx - 768) * then.scale + now[0] - before[0], then.y + (ty - 512) * then.scale + now[1] - before[1]];
      });
    }
    const pitch = .37 * (1 - tuck) + .55 * release;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.translate(-768, -512);
    if (!former && jumper.draw(u, scale * canvas.width / w)) return ctx.restore();
    ctx.translate(768, 460);
    ctx.rotate(lean);
    ctx.translate(-768, -460);
    // The pole swings behind the wrist with a slight delay.
    first(.27 - .26 * ease(.21, .58, u) - .33 * ease(.65, .98, u), pitch);
    ctx.restore();
  }

  // The man from the desk, on his own skis. He comes back across the mountain
  // the other way, turns over once and lands in the snow in front of us.
  const reach = () => portrait ? w * .74 : Math.min(w * .42, h * .62);
  const landing = (): [number, number] => portrait ? [w * .52, h * .71] : [w * .45, h * .77];
  // He keeps this speed over the snow all the way through, in sizes per flight.
  const speed = 8;
  const far = () => landing()[0] + reach() * .75;
  /** The line he rides out on, and how steep it is. `way` is 0 where he
      touches down and 1 at the edge of the finished picture. */
  function trail(way: number): [number, number, number] {
    const [x, y] = landing(), length = far(), turn = clamp(way);
    return [x - length * way, y + length * (.09 * way + .1 * turn * way - .05 * turn * turn), Math.atan(.09 + .1 * turn)];
  }
  const along = (u: number) => (u - 1) * speed * reach() / far();
  const line = (q: number) => trail(along(1 + q * runOut / flight));

  /** Across the picture at `u` of the flight. The camera holds him just off
      the middle, then lets him slip ahead, and stops as he rides out of it. */
  function pass(u: number) {
    const from = w + reach() * .46, hold = w * (portrait ? .57 : .59), away = hold - landing()[0];
    const slip = reach() * (portrait ? .11 : .15) / .45;
    if (u < 1) return hold + (from - hold) * Math.exp(-11 * u) - away * u ** 4 - slip * Math.max(0, u - .55) ** 2 / .45;
    const met = hold - away - slip * .45, rate = 4 * away + 2 * slip, e = Math.min(clear, u - 1);
    return met - rate * e - (met - rate * clear + reach() * .5) * (e / clear) ** 3;
  }

  /** His height in the picture. Most of the fall is the camera's: it comes
      down with him, so the snow rises to meet him along his own line. */
  function height(u: number) {
    const size = reach(), top = landing()[1] - size * (flipper.stance(move(1)) + .33);
    // Upside down at his full length he needs room for his skis above him.
    const long = size * (portrait ? .04 : .15) * ease(.12, .4, u) * (1 - ease(.6, .95, u));
    return top + long + (h * .74 - top) * Math.max(0, 1 - u) ** 2.2 + size * .2 * ease(.6, 1.4, u);
  }

  /** Where the snow under him is in the picture. He falls on a gravity arc
      seen from the slope, and the camera follows a little way in. */
  function floor(u: number) {
    const left = 1 - u, dip = .32;
    const above = left > 0 ? impact * left - mix(2.75, 1, clamp(h / w - 1)) * left * left
      : -impact * dip / 3 * (1 - (1 - Math.min(1, -left / dip)) ** 3);
    return height(u) + reach() * (flipper.stance(move(1)) + above);
  }

  /** Where the camera looks. It follows the first skier out to the right,
      picks up the second and swings back left with him, tipping up into the
      sky and leaning into the turn. It stays with him down the slope and
      rolls until the fall line runs across the picture. */
  function camera(t: number, settled: number) {
    const u = t < 1 ? (t - secondJump) / (1 - secondJump) : 1 + settled * runOut / flight;
    const still = settled >= exit, side = portrait ? .95 : .68, bank = -.085 * Math.sin(Math.PI * clamp(u) ** .85) ** 2;
    const swing = u < .505 ? 1 - ease(.04, .97, u) : .919 * (1 - Math.min(1, (u - .505) / (.495 + clear))) ** 1.5 - .419;
    const pan = side * (u > 0 ? swing : ease(.62, secondJump, t));
    const up = u > 0 && u < 1 ? .2 * Math.sin(Math.PI * u) ** 2 : 0;
    const view = { pan, right: still ? 0 : pan, up, bank, lean: 0, slide: 0, drop: 0, chase: u > .39 && !still, away: still ? 0 : ease(.2, .39, u) };
    if (!still) view.lean = u < .442 ? bank : mix(-.085, -.2, ease(.442, 1.05, u));
    if (view.chase) {
      // The snow is close, so it runs past much faster than the mountain.
      const [x, y] = trail(along(u));
      view.slide = x - pass(u);
      view.drop = floor(u) - y;
    }
    return view;
  }

  function shadow(x: number, y: number, wide: number, alpha: number) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = light.snow('#6f7fd0');
    ctx.beginPath();
    ctx.ellipse(x, y + reach() * .03, reach() * wide, reach() * .035, -.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /** His shadow on the slope, `left` of the flight before he meets it: wide and faint at first,
      and gathered under his skis as they come down. */
  function under(x: number, y: number, slope: number, left: number, alpha = 1) {
    const size = reach(), high = clamp(left / .4), off = size * .34 * left / .4;
    shade(x + off + size * .05, y + size * .035, size * (.62 + .12 * high), size * (.045 + .07 * high), -slope, alpha * .62 * (1 - high) ** .8);
    shade(x + off + size * .12, y + size * .06, size * (.32 + .1 * high), size * (.085 + .06 * high), -slope, alpha * .4 * (1 - high));
  }
  function flip(u: number) {
    const size = reach(), x = pass(u), pose = move(u), grown = size * mix(.88, 1, u);
    if (former) shadow(x, floor(u), .5 - .1 * u, .3 * ease(.6, 1, u));
    else {
      pose.ski = round(u);
      under(x, floor(u), trail(along(u))[2], 1 - u);
      const at = (n: number) => secondJump + (1 - secondJump) * n, now = passed(at(u));
      powder.shed(u, .01, .46, grown, 1, born => {
        const before = passed(at(born)), turn = round(born) * Math.PI / 180, low = .34 * grown, back = .3 * grown;
        return [pass(born) + Math.cos(turn) * back - Math.sin(turn) * low + now[0] - before[0],
          height(born) + Math.sin(turn) * back + Math.cos(turn) * low + now[1] - before[1]];
      });
    }
    flipper.draw(u, pose, x, height(u), grown);
  }

  // Two grooves pressed into the painted snow, in the colours of the tracks
  // already there. They stay, so you can see where he went.
  function tracks(q: number) {
    const end = q < exit ? along(1 + q * runOut / flight) : 1;
    if (end <= 0) return;
    const size = reach(), steps = 40;
    const groove = (side: number, lift: number, thick: number, color: string, alpha: number) => {
      const top: [number, number][] = [], low: [number, number][] = [];
      for (let i = 0; i <= steps; i++) {
        const at = end * i / steps, near = 1 + 1.8 * at ** .6;
        const [x, y] = trail(at);
        const wide = size * thick * near * Math.min(1, i / 9 + .06, q < exit ? (steps - i) / 8 : 1) * (1 + .16 * Math.sin(i * 2.1 + side));
        const mid = y + size * (.004 + side * .034 + lift) * near;
        top.push([x + size * .12, mid - wide]);
        low.unshift([x + size * .12, mid + wide]);
      }
      ctx.globalAlpha = alpha;
      ctx.fillStyle = light.snow(color);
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
    ctx.fillStyle = light.snow('#8f9bdc');
    for (let i = 0; i < 90; i++) {
      const at = random() ** 1.7, side = random(), away = random() ** 2, r = .5 + random();
      if (at > end) continue;
      const [x, y] = trail(at), near = 1 + 1.8 * at ** .6;
      ctx.globalAlpha = .75 - .5 * away;
      ctx.beginPath();
      ctx.ellipse(x + size * .12, y + size * near * (side < .5 ? -.008 - .022 * away : .046 + .03 * away),
        size * .0021 * r * near, size * .0011 * r * near, -.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  const veil = (q: number) => ease(.34, .485, q) * (1 - ease(.495, .7, q));

  /** Everything he leaves behind stays where it is in the snow. */
  function ride(q: number) {
    tracks(q);
    powder.burst(q, false, w, h, line);
    if (q < exit) {
      const e = q * runOut / flight, size = reach() * (1 + .12 * e + 2 * e * e);
      const [x, y, slope] = line(q), deep = sink(e) * (former ? 1 : .74);
      const pose = land(e, slope * 180 / Math.PI);
      if (!former) under(x, y, slope, 0, 1 - .5 * ease(0, .1, e));
      else if (e < .06) shadow(x, y, .4, .3 * (1 - e / .06));
      ctx.save();
      ctx.save();
      // Whatever has sunk below the surface is out of sight.
      ctx.translate(x, y + size * .035);
      ctx.rotate(-slope);
      ctx.beginPath();
      ctx.rect(-w * 2, -h * 3, w * 4, h * 3);
      ctx.restore();
      ctx.clip();
      flipper.draw(1 + e, pose, x, y + size * (deep - flipper.stance(pose)), size, give(e));
      ctx.restore();
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-slope);
      powder.spray(q, size, former ? deep : deep / .74, former ? 1.2 : .66);
      powder.wake(q, 0, 0, size, deep, !former);
      ctx.restore();
    }
    powder.burst(q, true, w, h, line);
  }

  // The sign to the hut: how near it is, whether somebody points at it, and whether
  // it could be pressed in this picture.
  let pointed = false, nudge = 0, signed = false;
  /** It stands in the snow like the trees do, `z` away, to the right of the tracks. */
  function signpost(z: number) {
    const s = 1 / z, unit = (portrait ? w * .45 / 1100 : h * .33 / 1240) * 1.17 * s;
    const x = w * (.5 + (portrait ? .215 : .3) * s), y = h * (.72 + .14 * s);
    post.draw(x, y, unit, nudge, reduce.matches);
    const middle = x + board.x * unit;
    signed = post.stands && !trek && middle < w && y + board.y * unit > 0;
    if (!signed) return;
    toHut.style.transform = `translate(${middle}px,${y + board.y * unit}px) translate(-50%, -50%) rotate(${board.lean}rad)`;
    toHut.style.width = board.width * unit + 'px';
    toHut.style.height = Math.max(44, board.height * unit) + 'px';
  }

  /** In on the mountain while he comes down it, and back out to the hut. */
  const closer = () => 1 + (portrait ? 1.75 : 1.4) * close;
  /** The camera goes with him, and lets him run down and out of the picture at
      the end. `zoom` is how large the mountain is. */
  function follow(zoom: number) {
    if (!close) return;
    const [x, y] = followed(outing), scale = Math.max(w * 1.18, h * 1.26) * zoom / backdrop.width;
    const down = mix(portrait ? .4 : .38, portrait ? .92 : 1, ease(1.3, away - .15, outing));
    peakX = mix(peakX, w * (portrait ? .54 : .52) - dx * 3 - (x - 864) * scale, close);
    peakY = mix(peakY, h * down - (y - 156) * scale, close);
  }
  /** Over the rise in front of us, from 0 to 1. */
  function cross(over: number) {
    ctx.translate(w / 2, h * (.6 + .85 * over));
    ctx.scale(1 + 1.1 * over, 1 + 1.1 * over);
    ctx.translate(-w / 2, -h * .6);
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
    const view = camera(t, settled);
    panned = view.pan;
    const curtain = veil(settled);
    // Nothing behind a closed curtain needs painting.
    if (curtain > .98) return powder.veil(curtain, w, h, settled);
    const zoom = aperture * (1 + t * .16 + climb * .48) * closer();
    peakX = center + w * (.075 * climb - view.right) - dx * 3;
    peakY = h * (headroom + view.up);
    follow(zoom);
    ctx.save();
    if (settled > 0 && settled < exit) {
      // The camera feels it too.
      const [x, y] = landing(), punch = 1 + .022 * give(settled * runOut / flight) * (1 - ease(.08, exit, settled));
      ctx.translate(x, y);
      ctx.scale(punch, punch);
      ctx.translate(-x, -y);
    }
    if (view.lean) {
      // Come in just far enough that the corners stay covered in the swing.
      // For the roll after it, the scene is painted past the edges instead.
      const turn = Math.abs(view.bank), cover = Math.cos(turn) + Math.sin(turn) * Math.max(w / h, h / w);
      ctx.translate(w / 2, h / 2);
      ctx.rotate(view.lean);
      ctx.scale(cover, cover);
      ctx.translate(-w / 2, -h / 2);
    }
    const over = Math.max(w, h) * .5 * Math.sin(Math.max(0, view.bank - view.lean));
    summit(peakX, peakY, zoom, over);

    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(aperture, aperture);
    ctx.translate(-w / 2, -h / 2);
    const margin = (w / aperture - w) / 2;
    // Perspective along the run. A row leaves the view when even its
    // innermost trees have gone past the edges of the camera.
    const travel = t * 3.25, standing = reduce.matches ? .95 : 1.74 - travel;
    let stood = standing < .3;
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
      below(t);
    }
    // Bring the snowbank into view as the camera settles.
    if (view.chase) {
      ctx.save();
      ctx.translate(-view.slide, view.drop);
      snow(h * .613, span * (portrait ? 0 : .21), 2.9, Math.abs(view.slide) + over, h * .35 + reach() * .4 + over);
      ctx.restore();
    } else if (finish > 0) {
      const drop = ((1 - finish) * .46 + view.up * 1.2 + view.away * .16) * h;
      ctx.save();
      if (dip) cross(dip);
      ctx.translate(-view.right * w * 1.2, drop);
      snow(h * .613, span * (portrait ? 0 : .21), 1.55, view.right * w * 1.3);
      ctx.restore();
    }

    for (let row = 3; row >= 0 && rise < 1; row--) {
      const z = .86 + row * .71 - travel;
      if (z < .054) continue;
      // In front of the trees beside it, though they are as near.
      if (!stood && row < 1) {
        stood = true;
        signpost(standing);
      }
      const scale = 1 / z;
      const width = Math.max(w, h * 1.05) * 1.8 * scale;
      const x = w / 2 + (Math.sin(row * 2.5) * .025 - bend * .05) * span - view.right * w * 1.3 - dx * 9;
      const floor = h * (.703 + .14 * scale) + rise * (h * .35 + width / 3);
      forest(x, floor, width);
      if (row === 3) post.perch(x - width * .52, floor - width * .97 / 3, width / 2172, portrait);
    }
    if (!stood) signpost(standing);

    if (t > .24 && t < secondJump) jump((t - .24) / (secondJump - .24));
    if (t > secondJump && t < 1) flip((t - secondJump) / (1 - secondJump));
    if (t >= 1) {
      if (dip) cross(dip);
      ctx.translate(-view.slide, view.drop);
      ride(settled);
    }
    ctx.restore();
    ctx.restore();
    powder.veil(curtain, w, h, settled);
  }

  /** On from where the page used to end: over the rise with his tracks in it,
      down between the trees and up to the hut. */
  function descend(v: number) {
    const span = Math.min(w, h * 1.85), over = mix(dip, 1, ease(0, .42, v)), near = ease(.08, .94, v);
    // The roof is wide, so the mountain moves over to be seen beside its top.
    panned = 0;
    peakX = w / 2 + w * mix(.075, portrait ? .1 : .33, near) - dx * 3;
    // On an upright screen the summit stays clear of the ridge of the roof.
    // The last bit we go right up to them.
    const up = 1 + (portrait ? .26 : .36) * ease(.5, 1, v);
    const full = up * mix(1, shot(tv.time, portrait), tv.near) * (portrait ? Math.min(w / 780, h * .47 / 705) : Math.min(w * .78 / 1536, h * .62 / 705));
    peakY = h * mix(.21, portrait ? Math.max(.1, Math.min(.2, .61 - 705 * full / h)) : .13, near);
    const zoom = mix(1.64, 1.8, near) * closer();
    follow(zoom);
    summit(peakX, peakY, zoom);
    const horizon = mix(1, .655, ease(0, .5, v)) - (portrait ? 0 : .03 * tv.near);
    // His tracks slide out of the way of the dancers.
    snow(h * horizon, -span * mix(.1, .34, near), 1.7 + near * .4);
    // The hut stands in the gap between the trees, a long way off at first.
    const depth = mix(5.2, 1, near), size = 1 / depth;
    const line = (scale: number) => h * (horizon + (portrait ? .155 : .2) * scale);
    // Close enough at the end to see what his hands are doing. On a narrow
    // screen he is in the middle, with a dancer at each end of the hatch.
    const unit = size * full;
    const hutX = w * .5 - (portrait ? 115 : 60) * unit - dx * 8, hutY = line(size) + h * .17 * (1 - ease(0, .075, v));
    // The light show is behind the hut, and the mountain is in front of the beams.
    const rock = Math.max(w * 1.18, h * 1.26) * zoom / backdrop.width;
    if (afterski.stands) rave.sky({ x: hutX, y: hutY, unit, w, h, narrow: portrait, near: v,
      land: ridge, view: { a: rock, d: rock, e: peakX - 864 * rock, f: peakY - 156 * rock } }, box);
    const wood = Math.max(w * 1.3, h * 1.5);
    // The wood goes on past the edges of the painting, one tree into the next.
    const woods = (x: number, floor: number, width: number) => {
      const left = x - width * .52, top = floor - width * .97 / 3, on = width * 2066 / grove.width;
      if (left + width * .02 > 0) ctx.drawImage(grove, left - on, top, width, width / 3);
      if (left + width * .98 < w) ctx.drawImage(grove, left + on, top, width, width / 3);
      ctx.drawImage(grove, left, top, width, width / 3);
    };
    // They come up from behind the rise, not out of nowhere.
    const hidden = h * .3 * (1 - ease(0, .16, v));
    const back = wood * (.42 + .75 * size), under = line(size * .5) + hidden;
    woods(w * .5 - dx * 4, under, back);
    rave.trees(w * .5 - dx * 4 - back * .52, under - back * .97 / 3, back);
    const nearer = depth / (depth - .5);
    afterski.draw(hutX, hutY, unit, box, portrait, { scale: nearer, down: h * (portrait ? .155 : .2) / full * (nearer - 1), middle: portrait ? 115 : 60 }, raised, box.quiet);
    rave.rim(afterski.painting);
    party.style.transform = `translate(${hutX + target.x * unit}px,${hutY + target.y * unit}px) translate(-50%, -50%)`;
    party.style.width = Math.max(44, target.width * unit) + 'px';
    party.style.height = Math.max(44, target.height * unit) + 'px';
    if (!tv.on) {
      tv.button.style.transform = `translate(${hutX + deck.x * unit}px,${hutY + deck.y * unit}px) translate(-50%, -50%)`;
      tv.button.style.width = deck.width * unit + 'px';
      tv.button.style.height = Math.max(44, deck.height * unit) + 'px';
    }
    for (let row = 3; row >= 0; row--) {
      const z = 1.1 + row * .95 - near * 4.4;
      if (z < .1 || z > depth) continue;
      woods(w * (.5 + .03 * Math.sin(row * 2.4)) - dx * 10, line(1 / z) + h * .3 * Math.max(0, 1 / z - 1) ** 1.5 + hidden, wood * 1.35 / z);
    }
    if (over < 1) {
      ctx.save();
      cross(over);
      snow(h * .613, span * (portrait ? 0 : .21), 1.55);
      ride(1);
      ctx.restore();
    }
  }

  function show(el: HTMLElement, opacity: number) {
    el.style.opacity = String(opacity);
    el.style.visibility = opacity > 0 ? 'visible' : 'hidden';
  }

  function paint(p: number) {
    // Every time: a canvas the phone has started over is back at its own pixels,
    // and the picture would only fill a corner of it.
    ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    const still = reduce.matches;
    const scrolled = p * length / openingHeight;
    const intro = still ? (p < .32 ? 0 : 1) : clamp(scrolled / pace / .415);
    const run = still ? (p < .69 ? .53 : 1) : scrolled < takeOff
      ? clamp((scrolled / pace - .29) / .71)
      : mix(secondJump, 1, clamp((scrolled - takeOff) / (touchDown - takeOff)));
    const settled = still ? (p < .69 ? 0 : 1)
      : clamp((scrolled - touchDown) / runOut);
    const trip = still ? (p < .69 ? 0 : 1) : clamp((scrolled - touchDown - runOut - watch) / (length / openingHeight - touchDown - runOut - watch));
    const out = scrolled - touchDown - exit * runOut - wait;
    outing = still ? 0 : out < 0 ? out : out < away * easy + linger ? progress(out, easy) : out - away * (easy - 1) - linger;
    close = ease(-.1, .7, outing) * (1 - ease(away - .3, away + .75, outing));
    // The rise sinks further as he runs down behind it, and the hut comes into sight.
    dip = (portrait ? .22 : .3) * ease(-.1, .7, outing) + (portrait ? .2 : .22) * ease(1.35, 2.05, outing);
    flying(!still && scrolled > takeOff - .4 && scrolled < touchDown + .3);
    // As soon as somebody is on the way, to be done before the jumps.
    if (!still && scrolled > .3 && !tv.only) {
      freerider.load();
      face.load();
    }
    atHut = trip > .1;
    if (!atHut) afterski.leave();
    // Not for those who stay at the desk, and in good time for the rest.
    if (still ? p > .3 : scrolled > 1.2) afterski.load();
    chairShown = signed = false;
    atDesk = intro < .48;
    steam(!still && intro < .25 && !film.open);
    play.hidden = !atDesk;
    details.classList.toggle('active', atDesk);
    details.classList.toggle('waiting', atDesk && intro < .15);
    turn.hidden = !turns || intro >= .15;
    if (!atDesk) {
      box.place(false);
      box.follow();
    }
    // Not before the picture is there, or there is nobody to play it.
    box.near(afterski.ready ? trip : 0);
    // Out of sight it stays in the tab order, and focus brings you to it.
    party.hidden = afterski.closed;
    party.style.pointerEvents = trip > .6 && afterski.ready ? 'auto' : 'none';
    party.style.opacity = trip > .25 ? '1' : '0';
    tv.button.hidden = party.hidden && !tv.on;
    tv.button.style.pointerEvents = tv.on ? 'auto' : party.style.pointerEvents;
    tv.button.style.opacity = tv.on ? '1' : party.style.opacity;
    if (intro < 1) {
      const { x, y, unit } = office(intro);
      if (atDesk) {
        // Use the whole glass as a target, even on a narrow phone.
        play.style.transform = `translate(${x}px,${y}px) translate(-50%, -50%)`;
        play.style.width = Math.max(44, 196 * unit) + 'px';
        play.style.height = Math.max(44, 176 * unit) + 'px';
        box.place(intro < .3, x, y, unit, openingHeight);
        // The sun on the monitor, or the top of the mountain on a phone.
        const small = 72 * unit < 24, size = small ? Math.min(120, h * .2) : Math.min(80, 72 * unit);
        const [sunX, sunY] = small ? [w * (portrait ? .76 : .554), openingHeight * (portrait ? .356 : .197) + size * .4]
          : [x + 58.5 * unit, y - 43.6 * unit];
        turn.style.transform = `translate(${sunX}px,${sunY}px) translate(-50%, -50%)`;
        turn.style.width = turn.style.height = size + 'px';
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
    } else if (trip) {
      descend(trip);
    } else {
      piste(run, 1, settled);
    }
    if (trek) powder.veil(trek.cloud, w, h, .4 + .3 * trek.time);
    toHut.hidden = !signed || intro < 1;
    if (fading) {
      ctx.save();
      ctx.globalAlpha = ease(0, 1, fading);
      ctx.drawImage(earlier, 0, 0, w, h);
      ctx.restore();
    }
    show(title, 1 - ease(.01, .38, intro));
    if (!still) title.style.transform = `translate(${-intro * w * .36 - dx * 10}px, ${-dy * 8}px) rotate(-5deg) scale(${1 + intro})`;
    else title.style.transform = '';
    show(cue, 1 - ease(0, .1, intro));
    // Keep the links in the tab order and the accessibility tree throughout.
    const arrived = ease(.84, .98, trip);
    footer.style.opacity = String(arrived);
    footer.style.pointerEvents = arrived > .5 ? 'auto' : 'none';
    const outside = still || film.open ? 0 : ease(.96, 1, intro);
    air.set({
      drift: outside * (1 - .75 * ease(0, .2, settled) + .75 * ease(.6, 1, settled)),
      banner: outside * ease(.62, 1, settled),
      pan: panned, x: peakX, y: peakY, size: Math.min(w * .5, h * .5),
    });
  }

  // The way down from the sign: into a cloud of powder, and out of it again in the
  // run up to the hut. The page moves once, inside the cloud, and only the camera
  // runs from there, so there is nothing to scroll while we are at it.
  let trek: { part: 'in' | 'out' | 'clear'; time: number; from: number; cloud: number } | undefined;
  const go = (at: number) => scrollTo({ top: at * length, behavior: 'instant' });
  function depart() {
    if (trek) return;
    afterski.load();
    box.bring();
    if (reduce.matches) return go(1);
    trek = { part: 'in', time: 0, from: position, cloud: 0 };
    request();
  }
  function onward(seconds: number) {
    if (!trek) return;
    trek.time += seconds;
    const { part, time, from } = trek;
    if (part === 'in') {
      trek.cloud = clamp(time / .7);
      position = from + .3 * openingHeight / length * Math.min(1, time / .7) ** 2;
      // The cloud lies there until there is a hut to come to, but not for ever.
      if (time > .8 && (afterski.ready || afterski.closed || time > 6)) {
        const start = (touchDown + runOut + watch) * openingHeight / length;
        trek = { part: 'out', time: 0, from: mix(start, 1, .3), cloud: 1 };
        position = trek.from;
        go(1);
      }
    } else if (part === 'out') {
      const t = Math.min(1, time / 3.6);
      trek.cloud = 1 - ease(0, 1.3, time);
      position = mix(from, 1, 1 - (1 - t) ** 3);
      if (t === 1) {
        trek = undefined;
        go(1);
        // The sign is far behind. Whoever came by the keyboard goes on from here.
        if (keyed) party.focus({ preventScroll: true });
      }
    } else {
      trek.cloud -= seconds * 2.5;
      if (trek.cloud <= 0) trek = undefined;
    }
  }
  /** Whoever scrolls on their own has the wheel. */
  function takeOver(event: Event) {
    if (!trek || trek.part === 'clear') return;
    if (event instanceof KeyboardEvent && !/^(Arrow|Page|Home|End|Escape| $)/.test(event.key)) return;
    if (trek.part === 'out') go(position);
    trek = { ...trek, part: 'clear' };
    if (position < .97) box.part();
    request();
  }
  for (const event of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(event, takeOver, { passive: true });
  let keyed = false;
  toHut.addEventListener('click', event => {
    keyed = !event.detail;
    depart();
  });
  toHut.addEventListener('pointerenter', event => { pointed = event.pointerType === 'mouse'; request(); });
  toHut.addEventListener('pointerleave', () => { pointed = false; request(); });

  function tick(now: number) {
    frame = 0;
    // Wind and fingers alone are fine with half the frames, and the hut with
    // even fewer when nobody plays.
    const pause = atHut && box.beat === null ? 46 : 30;
    if (idle && now - last < pause) {
      frame = requestAnimationFrame(tick);
      return;
    }
    onward(Math.min(.05, (now - last) / 1000));
    const goal = tv.on ? 1 : trek && trek.part !== 'clear' ? position : clamp(scrollY / length);
    // A touch scroll already includes the browser's momentum. Filtering it
    // again causes the scene to drift after stopping or reversing a swipe.
    const blend = reduce.matches || (touch.matches && !tv.on) ? 1 : 1 - Math.exp(-Math.min(50, now - last) / 80);
    const elapsed = now - last, before = position;
    if (slow > 20) breath = Math.max(0, breath - Math.min(100, elapsed) / 1500);
    else if (loaded && (idle || (box.beat !== null && position === goal))) slow = elapsed > (idle && pause > 30 ? 90 : 60) ? slow + 1 : Math.max(0, slow - 1);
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
    // The light turns first, and then the camera moves, or we would see everything twice.
    const showing = tv.step(fading ? 0 : Math.min(.05, elapsed / 1000), reduce.matches);
    const raise = lifting && !tv.on ? 1 : 0;
    raised = Math.abs(raise - raised) < .01 ? raise : mix(raised, raise, 1 - Math.exp(-Math.min(50, elapsed) / 90));
    const point = pointed && signed ? 1 : 0;
    nudge = Math.abs(point - nudge) < .01 ? point : mix(nudge, point, 1 - Math.exp(-Math.min(50, elapsed) / 70));
    const moving = !!trek || showing || raised !== raise || nudge !== point || (signed && post.arriving) || Math.abs(goal - position) > .0001 || Math.abs(sway) + Math.abs(swing) > .0012 ||
      Math.abs(mouseX - dx) + Math.abs(mouseY - dy) > .005;
    if (Math.abs(goal - position) <= .0001) position = goal;
    // Scrolling away from the picture that is fading out hurries it along.
    if (fading) fading = Math.max(0, fading - Math.min(50, elapsed) / (position !== before ? 250 : brisk ? 350 : 1500));
    paint(position);
    const seated = atDesk && !film.open;
    if (moving || fading || (atHut && afterski.arriving) || (outing > 0 && (freerider.arriving || face.arriving)) || ((seated || atHut) && box.moving)) request();
    else if ((seated || (atHut && afterski.stands)) && breath && !reduce.matches) {
      request();
      idle = true;
    }
  }
  function request() {
    idle = false;
    if (!frame) frame = requestAnimationFrame(tick);
  }
  let wide = 0;
  function resize() {
    const changed = w !== canvas.clientWidth || h !== canvas.clientHeight ||
      openingHeight !== stage.clientHeight;
    if (changed) fading = 0;
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    const before = length;
    // The show on its own has nothing to scroll, but is as far down the page.
    length = tv.only ? 15.71 * stage.clientHeight : Math.max(1, main.offsetHeight - controls.clientHeight);
    const turned = w !== wide || Math.abs(length - before) > 2;
    wide = w;
    // The page is as many windows long. In another window, or a phone on its
    // side, stay at the same place in it. An address bar leaves it as it is.
    if (turned && loaded && !tv.only && Math.abs(clamp(scrollY / length) - position) > .01) scrollTo({ top: position * length, behavior: 'instant' });
    if (!changed) {
      request();
      return;
    }
    openingHeight = stage.clientHeight;
    portrait = w <= openingHeight;
    const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(3600000 / (w * h)));
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    air.resize(w, h);
    position = tv.on ? 1 : clamp(scrollY / length);
    paint(position);
  }
  // A phone empties the graphics card while you are in another app, and every
  // painting we have made there is blank when you come back. Make them again.
  let reviving = 0;
  function revive(tries = 0) {
    clearTimeout(reviving);
    reviving = window.setTimeout(() => {
      // They come back one by one, and the light needs the card itself.
      const gone = [ctx, paper, layer, grove.getContext('2d')!].some(c => c.isContextLost?.());
      if ((gone || (light.hour !== 'day' && !light.able())) && tries < 25) return revive(tries + 1);
      fading = 0;
      plain = plain.map((painting, i) => painting instanceof HTMLCanvasElement ? originalSize(preview[i], painting.width, painting.height) : painting);
      roughen();
      forget();
      drop.forget();
      rave.forget();
      box.forget();
      afterski.forget();
      lit = undefined;
      relight(light.hour);
      turns = light.able();
      request();
    }, tries ? 120 : 30);
  }
  canvas.addEventListener('contextrestored', () => revive());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (ctx.isContextLost?.()) revive();
    else afterski.check();
  });
  addEventListener('scroll', request, { passive: true });
  // Tabbing to the link down there takes you to where it is.
  // A click on him takes you nowhere: you can see him already.
  for (const place of [footer, party, tv.button]) place.addEventListener('focusin', () => {
    if (tv.on || (place !== footer && !place.matches(':focus-visible'))) return;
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
  plain = await Promise.all(names.map((name, i) => load(name).catch(() => plain[i])));
  relight(light.hour);
  loaded = true;
  request();
  if (tv.only) return;
  // His jump, and the hut with the three in it, once the opening has all it needs.
  flipper.load();
  void post.load(document.documentElement.lang === 'en');
  setTimeout(() => afterski.early(), 300);
}
