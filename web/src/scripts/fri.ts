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
  const canvas = main.querySelector('canvas')!;
  const ctx = canvas.getContext('2d', { alpha: false })!;
  if (!ctx) return;
  const title = main.querySelector('h1')!;
  const meter = main.querySelector('i')!;
  const cue = main.querySelector<HTMLElement>('.cue')!;
  const back = main.querySelector<HTMLElement>('.back')!;
  const contact = main.querySelector('section')!;
  const contactLink = main.querySelector<HTMLElement>('.contact')!;
  const ring = contact.querySelector<HTMLElement>('.ring')!;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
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

  let w = 0, h = 0, length = 0, portrait = false;
  let position = 0, mouseX = 0, mouseY = 0, dx = 0, dy = 0;
  let frame = 0, last = 0;

  // The summit is at (51.7%, 16.6%) in the painting. Frame it separately
  // from the snow, leaving more open sky above the title on tall screens.
  function landscape(peakX: number, peakY: number, zoom: number) {
    const width = Math.max(w * 1.12, h * 1.26, peakX / .517, (w - peakX) / .483) * zoom;
    const left = peakX - width * .517;
    const height = Math.max((h - peakY) / .834, Math.min(h * 1.24, width * .56));
    const top = peakY - height * .166;
    const cut = top > 0 ? 118 : 0;
    const y = top + height * cut / 941;
    if (cut) ctx.drawImage(mountain, 0, 0, 1672, cut, left, 0, width, y + 1);
    ctx.drawImage(mountain, 0, cut, 1672, 941 - cut, left, y, width, height + top - y);
  }

  // Carry the snowfield at the foot of the painting over the rocky
  // foreground. The tracks sweep sideways as the route turns.
  function snow(ridge: number, offset: number, zoom: number) {
    const width = Math.max(w, h * 1.55) * zoom;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, ridge + .032 * h);
    ctx.bezierCurveTo(.25 * w, ridge - .03 * h, .62 * w, ridge + .04 * h, w, ridge - .045 * h);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.clip();
    ctx.drawImage(mountain, 420, 782, 1240, 159, (w - width) / 2 + offset, ridge - h * .05,
      width, h * 1.05 - ridge);
    ctx.restore();
  }

  function forest(x: number, floor: number, width: number) {
    const height = width / 3;
    ctx.drawImage(trees, x - width * .52, floor - height * .97, width, height);
  }

  function lift(x: number, y: number, size: number, slope: number) {
    ctx.beginPath();
    ctx.moveTo(0, y - x * slope);
    ctx.lineTo(w, y + (w - x) * slope);
    ctx.strokeStyle = '#142246';
    ctx.lineWidth = Math.max(1, size * .012);
    ctx.stroke();
    ctx.drawImage(chair, x - size / 2, y - size * .036, size, size * 1.5);
  }

  function office(t: number) {
    const width = portrait ? Math.min(w * .92, h * .73) : Math.min(w * .56, h * 1.02);
    const height = width / 1.5;
    const left = portrait ? (w - width) / 2 + width * .03 : w * .98 - width;
    const top = h * (portrait ? .893 : .959) - height;
    // Pixel coordinates of the blue glass in the original 1536 × 1024 art.
    const glass = width / 1536;
    const zoom = Math.pow(Math.max(w / (glass * 180), h / (glass * 158)), t);
    const pan = ease(0, .71, t);
    const x = mix(left + glass * 602 - dx * 14, w / 2, pan);
    const y = mix(top + glass * 204 - dy * 10, h / 2, pan);
    const unit = glass * zoom;
    landscape(w * (portrait ? .76 : .554) - dx * 2, h * (portrait ? .356 : .197), 1 + .16 * t);
    const span = Math.min(w, h * 1.86);
    lift(w * (portrait ? .87 : .726) + span * t * .38 - dx * 4,
      h * (portrait ? .13 : .04) + t * h * .09, span * (portrait ? .17 : .085) * (1 + t), .72);
    snow(h * .76, -w * .08, 1.22);
    forest(w * .51 - dx * 6, h * (.811 + .1 * t), Math.max(w * 1.22, h * 1.25) * (1 + .55 * t));

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(unit, unit);
    ctx.translate(-602, -204);
    if (t < .6) {
      // Long blue contact shadow on the snow extends to camera right.
      ctx.fillStyle = 'rgba(24,58,145,.54)';
      const shadow = new Path2D('M145 988L335 864L1070 881L1210 884L1920 1003L1340 998L1110 1032L941 994L574 1004L420 983L182 995Z');
      ctx.fill(shadow);
    }
    ctx.drawImage(desk, 0, 0, 1536, 1024);
    // The skis are planted in the snow just forward of the left table leg.
    ctx.translate(portrait ? 42 : 24, 1000);
    ctx.rotate(portrait ? .033 : .12);
    const skiHeight = portrait ? Math.min(1150, h * .442 / glass) : 1110;
    const skiWidth = skiHeight * (portrait ? .314 : .37);
    ctx.drawImage(skis, -skiWidth / 2, -skiHeight, skiWidth, skiHeight);
    ctx.restore();
    return { x, y, unit };
  }

  function piste(t: number) {
    const finish = ease(.68, 1, t);
    const headroom = mix(.315, portrait ? .365 : .435, finish);
    const span = Math.min(w, h * 1.85);
    const bend = Math.sin(t * Math.PI * 2);
    const center = w / 2 + span * .065 * bend;
    landscape(center - dx * 3 + w * (portrait ? .23 : .055) * finish, h * headroom, 1 + t * .16);

    // Perspective along the run. A row leaves the view when even its
    // innermost trees have gone past the edges of the camera.
    const travel = t * 3.25;
    const liftScale = 1 / Math.max(.08, 1.64 - travel);
    if (travel < 1.64) {
      lift(w / 2 - span * .21 * liftScale - dx * 10,
        h * (.49 - .38 * liftScale), span * .17 * liftScale, -.52);
    }

    snow(h * (.69 - .077 * finish), span * (.11 * bend + .04), 1.35 + t * .2);
    // Reveal the phone over the last rise after the jumper passes.
    if (t > .72) {
      const base = portrait ? Math.min(h * .765, h - 150) : h * .91;
      const height = Math.max(0, portrait ? base - h * .22 : h * .86) * ease(.72, .82, t) / (1 + (3.25 - travel) * 2.55);
      const width = height * phone.width / phone.height;
      const floor = mix(h * .7, base, finish);
      const x = center + (portrait ? 0 : w * .225 * finish) - dx * 8;
      ctx.drawImage(phone, x - width / 2, floor - height, width, height);

      // Keep the call link on the handset as it approaches, excluding the aerial.
      ring.style.left = x + 'px';
      ring.style.top = (floor - height * .75) + 'px';
      ring.style.width = width * .5 + 'px';
      ring.style.height = height * .69 + 'px';
    }

    for (let row = 3; row >= 0; row--) {
      const z = .86 + row * .71 - travel;
      if (z < .054) continue;
      const scale = 1 / z;
      const width = Math.max(w, h * 1.05) * 1.8 * scale;
      const x = w / 2 + (Math.sin(row * 2.5) * .025 - bend * .05) * span - dx * 9;
      forest(x, h * (.703 + .14 * scale), width);
    }

    // A ballistic arc in the skier's plane, projected as the camera passes underneath.
    if (t > .24 && t < .82) {
      const u = (t - .24) / .58;
      const size = Math.min(w, h) * .48 / (1.12 - u);
      ctx.save();
      const exit = ease(.59, 1, u) * size * .68;
      ctx.translate(mix(-w * .32, w * 1.28, u) + exit, h * (.82 - 1.76 * u * (1 - u)));
      ctx.rotate(.52 - Math.sin(u * Math.PI) * .46 + .33 * ease(.5, .82, u));
      ctx.drawImage(skier, -size / 2, -size / 3, size, size / 1.5);
      ctx.restore();
    }
  }

  function show(el: HTMLElement, opacity: number) {
    el.style.opacity = String(opacity);
    el.style.visibility = opacity > 0 ? 'visible' : 'hidden';
  }

  function paint(p: number) {
    const still = reduce.matches;
    const intro = still ? (p < .32 ? 0 : 1) : clamp(p / .415);
    const run = still ? (p < .69 ? .53 : 1) : clamp((p - .29) / .71);
    if (intro < 1) {
      const { x, y, unit } = office(intro);
      if (intro > .48) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(x - 96 * unit, y - 85 * unit, 192 * unit, 170 * unit, 18 * unit);
        ctx.clip();
        // Render the second scene inside the monitor before taking over the frame.
        const scale = Math.min(1, Math.max(192 * unit / w, 170 * unit / h));
        ctx.translate(x - w * scale / 2, y - h * scale / 2);
        ctx.scale(scale, scale);
        piste(run);
        if (intro < .82) {
          ctx.globalAlpha = 1 - ease(.48, .82, intro);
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
    show(contactLink, 1 - ease(.76, .82, run));
    show(contact, ease(.82, .955, run));
    show(back, ease(.93, 1, run));
    meter.style.transform = `scaleX(${p})`;
  }

  function tick(now: number) {
    frame = 0;
    const goal = clamp(scrollY / length);
    const blend = reduce.matches ? 1 : 1 - Math.exp(-Math.min(50, now - last) / 80);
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
    w = stage.clientWidth;
    h = stage.clientHeight;
    length = Math.max(1, main.offsetHeight - h);
    portrait = w <= h;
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
  new ResizeObserver(resize).observe(stage);
  // Fragment navigation can finish before the scene images have decoded.
  if (location.hash === '#kontakt' || location.hash === '#inn') {
    document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
  }
  resize();
}
