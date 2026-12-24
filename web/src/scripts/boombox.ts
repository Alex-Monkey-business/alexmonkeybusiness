import beats from '../data/beat.json';

// The boom box in the snow, and the man who can't sit still when it plays.
// Everything is drawn in the desk's 1536 × 1024 coordinate space.
type Painting = HTMLCanvasElement | HTMLImageElement;
type Track = keyof typeof beats;
const names = Object.keys(beats) as Track[];

// The box is painted flat, 840 × 600, then set down at a slight angle.
const flat = [.4, .014, 0, .4, 625, 757] as const;
const speakers = [[236, 352], [644, 352]];
// The painted cassette keys: stop, play and forward. Same size, side by side.
const key = { play: 422, forward: 461, top: 373, width: 36, face: 94, side: 13 };
/** Where the box sits, for the button on top of it. */
const spot = { x: 800, y: 868, width: 312, height: 236, foot: 990 };

// Along the top of his collar. Everything above it is head.
const collar: [number, number][] = [[1205, 262], [1220, 252], [1232, 241], [1256, 239], [1268, 229], [1292, 218],
  [1316, 214], [1340, 209], [1360, 206], [1424, 199], [1440, 205], [1468, 218]];
const neck = [1352, 226];

export function createBoombox(ctx: CanvasRenderingContext2D, request: () => void, still: () => boolean) {
  const play = document.querySelector<HTMLButtonElement>('.play-box')!;
  const next = document.querySelector<HTMLButtonElement>('.next-track')!;
  const hush = document.querySelector<HTMLButtonElement>('.stop-music')!;
  const audio = new Audio();
  audio.preload = 'none';
  let track = 0, playing = false, hover = false, forward = false;
  let clock = 0, groove = 0, thump = 0, last = 0, kicked = false;
  let shell: HTMLImageElement | undefined, cone: HTMLImageElement | undefined;
  let source: Painting | undefined, seated: HTMLCanvasElement, head: HTMLCanvasElement, drift: HTMLCanvasElement;
  const crumbs: { x: number; y: number; vx: number; vy: number; r: number }[] = [];

  for (const name of ['body', 'cone']) {
    const image = new Image();
    image.src = `/assets/fri/boom-${name}.webp?v=2`;
    image.decode().then(() => {
      if (name === 'body') shell = image; else cone = image;
      request();
    }).catch(() => {});
  }

  function start() {
    const src = `/assets/fri/musikk/${names[track]}.m4a`;
    if (audio.getAttribute('src') !== src || audio.error) {
      audio.src = src;
      clock = 0;
    }
    audio.play().catch(() => {});
  }
  function skip() {
    track = (track + 1) % names.length;
    start();
  }
  function changed() {
    // Between two songs. The next one is on its way.
    if (audio.ended) return;
    // Asked to play is not the same as playing: wait for the sound to arrive.
    const on = !audio.paused && !audio.ended && !audio.error;
    playing = on && audio.readyState > 2;
    play.setAttribute('aria-pressed', String(on));
    request();
  }
  for (const event of ['play', 'playing', 'waiting', 'pause', 'error']) audio.addEventListener(event, changed);
  audio.addEventListener('ended', skip);
  play.addEventListener('click', e => {
    // With a mouse you can hit the forward key itself. A finger can't.
    const box = play.getBoundingClientRect(), across = (e.clientX - box.left - box.width / 2) / box.width * spot.width / flat[0];
    const down = (e.clientY - box.top - box.height / 2) / box.height * spot.height / flat[3];
    if (e.detail && matchMedia('(pointer: fine)').matches && across > 20 && across < 72 && down > 80) {
      forward = true;
      setTimeout(() => { forward = false; request(); }, 180);
      skip();
    } else if (audio.paused || audio.error) start();
    else audio.pause();
  });
  hush.addEventListener('click', () => audio.pause());
  next.addEventListener('click', skip);
  play.addEventListener('pointerenter', e => { hover = e.pointerType === 'mouse'; request(); });
  play.addEventListener('pointerleave', () => { hover = false; request(); });
  // The film has its own sound.
  document.querySelector('.play-film')!.addEventListener('click', () => audio.pause());
  addEventListener('pagehide', () => audio.pause());

  function layer(paint: (c: CanvasRenderingContext2D) => void, width = 1536, height = 1024) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    paint(canvas.getContext('2d')!);
    return canvas;
  }
  function above(c: CanvasRenderingContext2D, lower = 0) {
    c.beginPath();
    c.moveTo(1206, 0);
    // Past the rim of the cup, which he holds still.
    c.lineTo(1160, 0);
    c.lineTo(1160, 130);
    c.lineTo(1190, 160);
    c.lineTo(1207, 196);
    for (const [x, y] of collar) c.lineTo(x, y + lower);
    c.lineTo(1536, 218);
    c.lineTo(1536, 0);
    c.closePath();
  }
  /** Take his head off his shoulders, and a strip of snow to bury the box in. */
  function cut(desk: Painting) {
    source = desk;
    seated = layer(c => {
      c.drawImage(desk, 0, 0, 1536, 1024);
      c.globalCompositeOperation = 'destination-out';
      above(c);
      c.fill();
    });
    const top = layer(c => {
      above(c, 1);
      c.clip();
      c.drawImage(desk, 0, 0, 1536, 1024);
    });
    // Run the neck on down inside the collar, so there is something to see
    // there when he lifts his chin.
    head = layer(c => {
      c.save();
      c.beginPath();
      c.rect(1250, 190, 190, 60);
      c.clip();
      for (let y = 16; y > 0; y--) c.drawImage(top, 0, y);
      c.restore();
      c.drawImage(top, 0, 0);
    });
    drift = layer(c => {
      c.filter = 'blur(1.6px)';
      c.beginPath();
      c.moveTo(625, 1024);
      for (let x = 625; x <= 975; x += 5) {
        c.lineTo(x, 965 + (x - 625) * .03 - 4 * Math.sin(x * .031) - 2.6 * Math.sin(x * .083 + 1) - 1.4 * Math.sin(x * .31));
      }
      c.lineTo(975, 1024);
      c.fill();
      c.filter = 'none';
      c.globalCompositeOperation = 'source-in';
      c.drawImage(desk, 0, 0, 1536, 1024);
    });
  }

  function step(now: number) {
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    const { bpm, bass } = beats[names[track]];
    if (playing) {
      clock += dt;
      const off = audio.currentTime - clock;
      clock += Math.abs(off) > .12 ? off : off * .08;
    }
    const nods = playing && !still();
    groove += ((nods ? 1 : 0) - groove) * (1 - Math.exp(-dt * 5));
    if (!nods && groove < .004) groove = 0;
    const at = clock * 30, i = Math.floor(at);
    const level = (n: number) => parseInt(bass[n] ?? '0', 36) / 35;
    thump = playing ? level(i) + (level(i + 1) - level(i)) * (at - i) : thump * Math.exp(-dt * 12);
    if (thump > .8 && !kicked && nods) {
      for (let k = 0; k < 9; k++) {
        const side = Math.random() < .5 ? -1 : 1;
        crumbs.push({ x: 800 + side * (60 + Math.random() * 105), y: 966 + Math.random() * 8,
          vx: side * (10 + Math.random() * 50), vy: -70 - Math.random() * 110, r: 1.3 + Math.random() * 2.3 });
      }
      kicked = true;
    } else if (thump < .5) kicked = false;
    for (const c of crumbs) {
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vy += 520 * dt;
    }
    for (let k = crumbs.length; k--;) if (crumbs[k].y > 982) crumbs.splice(k, 1);
    return bpm;
  }

  function man(desk: Painting, bpm: number) {
    if (!groove || still()) return ctx.drawImage(desk, 0, 0, 1536, 1024);
    // Down on the beat, and a little deeper on every other one.
    const beat = clock * bpm / 60, dip = (.5 + .5 * Math.cos(2 * Math.PI * beat)) ** 1.35;
    const nod = groove * dip * (.86 + .14 * Math.cos(Math.PI * beat));
    ctx.save();
    ctx.translate(neck[0], neck[1] + 2.5 * nod);
    ctx.rotate(-.085 * nod);
    ctx.translate(-neck[0], -neck[1]);
    ctx.drawImage(head, 0, 0);
    ctx.restore();
    ctx.drawImage(seated, 0, 0);
  }

  /** Play stays down for as long as the tape runs. */
  function keys() {
    const { top, width, face, side } = key, sunk = side - 4;
    const press = (x: number) => {
      ctx.fillStyle = '#0a0d28';
      ctx.fillRect(x - 1.5, top - 1.5, width + 3, face + side + 3);
      ctx.drawImage(shell!, x, top, width, face, x, top + sunk, width, face);
      ctx.fillStyle = 'rgba(10, 13, 40, .07)';
      ctx.fillRect(x, top + sunk, width, face);
    };
    if (!audio.paused && !audio.error) press(key.play);
    else if (hover) {
      ctx.fillStyle = 'rgba(255, 246, 222, .22)';
      ctx.fillRect(key.play + 1, top + 1, width - 2, face - 2);
    }
    if (forward) press(key.forward);
  }

  function box() {
    if (!shell || !cone) return;
    const push = still() ? 0 : thump;
    ctx.save();
    ctx.fillStyle = 'rgba(38, 58, 150, .34)';
    ctx.beginPath();
    ctx.ellipse(786, 972, 176, 13, .02, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(800, 975);
    ctx.rotate(.007 * push * (Math.floor(clock * 30 / 9) % 2 ? 1 : -1));
    ctx.scale(1 + .008 * push, 1 + .028 * push);
    ctx.translate(-800, -975);
    ctx.transform(...flat);
    ctx.drawImage(shell, 0, 0);
    for (const [x, y] of speakers) {
      const r = 120 * (1 + .075 * push);
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, 118, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(cone, x - r, y - r, r * 2, r * 2);
      ctx.restore();
    }
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#f7e2bf';
    for (const x of [416, 464]) {
      ctx.save();
      ctx.translate(x, 303);
      ctx.rotate(still() ? 0 : clock * 2.6);
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      for (let k = 0; k < 3; k++) {
        ctx.rotate(Math.PI * 2 / 3);
        ctx.moveTo(4, 0);
        ctx.lineTo(9, 0);
      }
      ctx.stroke();
      ctx.restore();
    }
    keys();
    ctx.restore();
    ctx.drawImage(drift, 0, 0);
    ctx.fillStyle = '#fff8ec';
    if (!still()) for (const { x, y, r } of crumbs) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return {
    /** The whole desk scene. The canvas must be in desk coordinates. */
    draw(desk: Painting) {
      if (source !== desk) cut(desk);
      const bpm = step(performance.now());
      man(desk, bpm);
      box();
    },
    /** Lay the buttons over the painted box. */
    place(visible: boolean, x = 0, y = 0, unit = 0, floor = 0) {
      play.hidden = !visible || !shell || y + (spot.y - 204) * unit > floor - 16;
      const on = (!audio.paused || audio.ended) && !audio.error;
      // It keeps its place under the box, and goes when that is out of view.
      const under = y + (spot.foot - 204) * unit - 8;
      next.hidden = play.hidden || !on || under > floor - 26;
      hush.hidden = !play.hidden || !on;
      if (play.hidden) return;
      const at = (px: number, py: number) => `translate(${x + (px - 602) * unit}px,${y + (py - 204) * unit}px)`;
      play.style.transform = `${at(spot.x, spot.y)} translate(-50%, -50%)`;
      play.style.width = Math.max(44, spot.width * unit) + 'px';
      play.style.height = Math.max(44, spot.height * unit) + 'px';
      next.style.transform = `translate(${x + (spot.x - 602) * unit}px,${Math.min(floor - 46, under)}px) translateX(-50%)`;
    },
    /** How far into the song he is, in beats, while it plays. */
    get beat() { return playing && !still() ? clock * beats[names[track]].bpm / 60 : null; },
    /** Whether the scene has to be painted again on its own. */
    get moving() { return (playing && !still()) || groove > 0 || crumbs.length > 0; },
  };
}
