// A scroll-controlled camera in two spaces. The second view first occupies
// just the glass of the CRT, then fills the viewport as we approach it.
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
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
  const title = main.querySelector('h1')!;
  const meter = main.querySelector('i')!;
  const cue = main.querySelector<HTMLElement>('.cue')!;
  const back = main.querySelector<HTMLElement>('.back')!;
  const contact = main.querySelector('section')!;
  const contactLink = main.querySelector<HTMLElement>('.contact')!;
  const flightCanvas = document.createElement('canvas');
  let firstView: HTMLCanvasElement | null = null;
  const source = main.querySelector<HTMLDetailsElement>('.source')!;
  type Flight = Awaited<ReturnType<typeof import('./matterhornFlight').prepareFlight>>;
  let flight: Flight = null;
  let pendingFlight: Flight = null;
  const ring = contact.querySelector<HTMLElement>('.ring')!;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const touch = matchMedia('(pointer: coarse)');
  const load = async (name: string) => {
    const image = new Image();
    image.src = `/assets/fri/${name}.webp`;
    await image.decode();
    return image;
  };
  const [mountain, desk, trees, chair, skier, phone, skis] = await Promise.all(
    ['summit', 'freeride', 'forest', 'chair', 'skier', 'brick', 'skis'].map(load)
  );
  main.classList.add('ready');

  let w = 0, h = 0, length = 0, portrait = false, openingHeight = 0;
  let position = 0, mouseX = 0, mouseY = 0, dx = 0, dy = 0;
  let frame = 0, last = 0;

  // Keep the opening poster's paper texture outside the monitor.
  const backdrop = document.createElement('canvas');
  backdrop.width = mountain.naturalWidth;
  backdrop.height = mountain.naturalHeight;
  const layer = backdrop.getContext('2d')!;
  layer.drawImage(mountain, 0, 0);
  const feather = layer.createLinearGradient(0, 0, 0, 148);
  feather.addColorStop(0, '#000');
  feather.addColorStop(1, '#0000');
  layer.globalCompositeOperation = 'destination-out';
  layer.fillStyle = feather;
  layer.fillRect(0, 0, backdrop.width, 148);

  // Follow the ridge in the 1672 × 941 poster when terrain data isn't
  // available. A horizontal crop leaves a seam level with the summit.
  const ridge = new Path2D(
    'M0 618L20 615 63 595 106 595 143 589 218 564 241 566 285 547 302 546 322 550 ' +
    '360 567 420 556 448 535 484 531 521 520 540 486 558 464 580 451 601 431 ' +
    '648 413 684 393 708 371 740 331 761 302 774 267 806 251 818 240 825 201 ' +
    '840 173 858 154 867 153 889 163 922 185 967 233 991 272 1011 312 1021 346 ' +
    '1041 357 1062 381 1092 378 1141 413 1180 427 1223 449 1288 486 1350 474 ' +
    '1370 476 1416 459 1464 484 1503 493 1554 476 1588 458 1601 465 1625 453 ' +
    '1672 475V941H0Z'
  );

  function landscape(peakX: number, peakY: number, zoom: number, inside = false) {
    const width = Math.max(w * 1.12, h * 1.26, peakX / .517, (w - peakX) / .483) * zoom;
    const left = peakX - width * .517;
    const height = Math.max((h - peakY) / .834, Math.min(h * 1.24, width * .56));
    const top = peakY - height * .166;
    if (inside) {
      ctx.save();
      ctx.translate(left, top);
      ctx.scale(width / mountain.naturalWidth, height / mountain.naturalHeight);
      ctx.clip(ridge);
      ctx.drawImage(mountain, 0, 0);
      ctx.restore();
      return;
    }
    ctx.drawImage(mountain, 4, 4, 500, 500, 0, 0, w, h);
    ctx.drawImage(backdrop, left, top, width, height);
  }

  // Carry the snowfield at the foot of the painting over the rocky
  // foreground. The tracks sweep sideways as the route turns.
  function snow(ridge: number, offset: number, zoom: number, margin = 0) {
    const width = Math.max(w, h * 1.55) * zoom;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-margin, ridge + .032 * h);
    ctx.bezierCurveTo(.25 * w, ridge - .03 * h, .62 * w, ridge + .04 * h, w + margin, ridge - .045 * h);
    ctx.lineTo(w + margin, h);
    ctx.lineTo(-margin, h);
    ctx.clip();
    ctx.drawImage(mountain, 420, 782, 1240, 159, (w - width) / 2 + offset, ridge - h * .05,
      width, h * 1.05 - ridge);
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
    ctx.drawImage(chair, x - size / 2, y - size * .036, size, size * 1.5);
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

  function piste(t: number, aperture = 1) {
    // One continuous approach from the jump to the summit.
    const climb = ease(.55, 1, t);
    const rise = ease(.55, .8, t);
    const finish = ease(.73, 1, t);
    const headroom = mix(.5, mix(.315, portrait ? .34 : .36, climb), aperture);
    const span = Math.min(w, h * 1.85);
    const bend = Math.sin(t * Math.PI * 2) * (1 - rise);
    const center = w / 2 + span * .065 * bend;
    const peak = center + w * (portrait ? .27 : .075) * climb - dx * 3;
    // A constant cobalt field sampled from the poster, independent of the
    // glass zoom. Only draw terrain below the summit, with a small allowance
    // for the crest. The lift, trees and skier are drawn on top as usual.
    ctx.fillStyle = '#052fb0';
    ctx.fillRect(0, 0, w, h);
    if (flight && !reduce.matches) {
      const skyline = Math.floor(h * headroom) - 3;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, skyline, w, h - skyline);
      ctx.clip();
      if (firstView && t === 0 && dx === 0 && Math.abs(aperture - entryAperture()) < .0001) {
        ctx.drawImage(firstView, 0, 0, w, h);
      } else {
        flight(climb, w, h, peak / w, headroom, t, aperture);
        ctx.drawImage(flightCanvas, 0, 0, w, h);
      }
      ctx.restore();
    } else {
      landscape(peak, h * headroom, Math.max(.6, aperture) + t * .16 + climb * .48, true);
    }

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
      ctx.translate(0, rise * .46 * h);
      snow(h * .69, span * (.11 * bend + .04), 1.35 + t * .2, margin);
      ctx.restore();
    }
    // The handset and the summit snowbank enter together as the camera settles.
    if (finish > 0) {
      const shift = (1 - finish) * h * .46;
      ctx.save();
      ctx.translate(0, shift);
      snow(h * .613, span * (portrait ? 0 : .21), 1.55);
      ctx.restore();
      const visible = controls.clientHeight;
      const base = portrait ? Math.min(visible * .765, visible - 150) : visible * .91;
      const height = Math.max(0, portrait ? base - visible * .22 : visible * .86) * finish;
      const width = height * phone.width / phone.height;
      const floor = base + shift;
      const x = center + (portrait ? 0 : w * .225) - dx * 8;
      ctx.drawImage(phone, x - width / 2, floor - height, width, height);

      // Keep the call link on the handset as it approaches, excluding the aerial.
      ring.style.left = x + 'px';
      ring.style.top = (floor - height * .75) + 'px';
      ring.style.width = width * .5 + 'px';
      ring.style.height = height * .69 + 'px';
    }

    for (let row = 3; row >= 0 && rise < 1; row--) {
      const z = .86 + row * .71 - travel;
      if (z < .054) continue;
      const scale = 1 / z;
      const width = Math.max(w, h * 1.05) * 1.8 * scale;
      const x = w / 2 + (Math.sin(row * 2.5) * .025 - bend * .05) * span - dx * 9;
      forest(x, h * (.703 + .14 * scale) + rise * (h * .35 + width / 3), width);
    }

    // A ballistic arc in the skier's plane, projected as the camera passes underneath.
    if (t > .24 && t < .82) {
      const u = (t - .24) / .58;
      const size = Math.min(w, h) * .48 / (1.12 - u);
      ctx.save();
      const exit = ease(.58, .83, u) * size * .84;
      ctx.translate(mix(-w * .32, w * 1.28, u) + exit, h * (.82 - 1.76 * u * (1 - u)));
      ctx.rotate(.52 - Math.sin(u * Math.PI) * .46 + .33 * ease(.5, .82, u));
      ctx.drawImage(skier, -size / 2, -size / 3, size, size / 1.5);
      ctx.restore();
    }
    ctx.restore();
  }

  function show(el: HTMLElement, opacity: number) {
    el.style.opacity = String(opacity);
    el.style.visibility = opacity > 0 ? 'visible' : 'hidden';
  }

  function entryAperture() {
    return portrait ? Math.min(1, 184 * w / (204 * h)) : 1;
  }

  // While the CRT grows, its initial mountain view is identical for many
  // frames. Prepare that view before the glass opens, then reuse it until
  // the camera starts moving. Never force a render in the middle of a swipe.
  function prepareFirstView() {
    if (!flight || firstView || reduce.matches || !touch.matches || position > 0) return;
    const aperture = entryAperture();
    flight(0, w, h, .5, mix(.5, .315, aperture), 0, aperture);
    const snapshot = document.createElement('canvas');
    snapshot.width = flightCanvas.width;
    snapshot.height = flightCanvas.height;
    const buffer = snapshot.getContext('2d');
    if (buffer) {
      buffer.drawImage(flightCanvas, 0, 0);
      firstView = snapshot;
    }
  }

  function paint(p: number) {
    const still = reduce.matches;
    const intro = still ? (p < .32 ? 0 : 1) : clamp(p / .415);
    const run = still ? (p < .69 ? .53 : 1) : clamp((p - .29) / .71);
    // A slow connection can finish the terrain download mid-zoom. Only
    // switch renderers while the glass still hides the mountain.
    if (pendingFlight && intro <= .48) {
      flight = pendingFlight;
      pendingFlight = null;
      if (touch.matches) {
        if ('requestIdleCallback' in window) requestIdleCallback(prepareFirstView);
        else requestAnimationFrame(prepareFirstView);
      }
    }
    const credit = flight && !still ? ease(.73, .9, run) : 0;
    show(source, credit);
    if (!credit) source.open = false;
    if (intro < 1) {
      const { x, y, unit } = office(intro);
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
      piste(run);
    }
    show(title, 1 - ease(.01, .38, intro));
    if (!still) title.style.transform = `translate(${-intro * w * .36 - dx * 10}px, ${-dy * 8}px) rotate(-5deg) scale(${1 + intro})`;
    else title.style.transform = '';
    show(cue, 1 - ease(0, .1, intro));
    show(contactLink, 1 - ease(.7, .8, run));
    show(contact, ease(.82, .955, run));
    show(back, ease(.93, 1, run));
    meter.style.transform = `scaleX(${p})`;
  }

  function tick(now: number) {
    frame = 0;
    const goal = clamp(scrollY / length);
    // A touch scroll already includes the browser's momentum. Filtering it
    // again causes the scene to drift after stopping or reversing a swipe.
    const blend = reduce.matches || touch.matches ? 1 : 1 - Math.exp(-Math.min(50, now - last) / 80);
    last = now;
    position = mix(position, goal, blend);
    dx = mix(dx, mouseX, blend);
    dy = mix(dy, mouseY, blend);
    const moving = Math.abs(goal - position) > .0001 ||
      Math.abs(mouseX - dx) + Math.abs(mouseY - dy) > .005;
    if (!moving) position = goal;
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
    firstView = null;
    portrait = w <= openingHeight;
    const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(3600000 / (w * h)));
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    position = clamp(scrollY / length);
    paint(position);
  }
  addEventListener('scroll', request, { passive: true });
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
  // Fragment navigation can finish before the scene images have decoded.
  if (location.hash === '#kontakt' || location.hash === '#inn') {
    document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
  }
  resize();

  flightCanvas.addEventListener('webglcontextlost', () => {
    firstView = null;
    flight = pendingFlight = null;
    request();
  });
  if (!reduce.matches) {
    import('./matterhornFlight').then(({ prepareFlight }) => prepareFlight(flightCanvas, mountain))
      .then(draw => { pendingFlight = draw; request(); })
      .catch(error => console.warn('Matterhorn flight unavailable', error));
  }
}
