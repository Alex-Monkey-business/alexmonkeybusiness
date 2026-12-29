import rhythm from '../data/beat.json';
import { createWarp, type Painting } from './warp';

// The boom box in the snow, and the man who can't sit still when it plays.
// Everything is drawn in the desk's 1536 × 1024 coordinate space.
type Spring = { at: number; v: number };

// The box is painted flat, 840 × 600, then set down at a slight angle.
const flat = [.4, .014, 0, .4, 625, 757] as const;
const speakers = [[236, 352], [644, 352]];
// The painted cassette keys: stop, play and forward. Same size, side by side.
const key = { play: 422, top: 373, width: 36, face: 94, side: 13 };
/** Where the box sits, for the button on top of it. */
const spot = { x: 800, y: 868, width: 312, height: 236 };

// Along the top of his collar. Everything above it is head.
const collar: [number, number][] = [[1205, 262], [1220, 252], [1232, 241], [1256, 239], [1268, 229], [1292, 218],
  [1316, 214], [1340, 209], [1360, 206], [1424, 199], [1440, 205], [1468, 218]];
const neck = [1352, 226];

// Where the bass comes in after a silence, in seconds. It opens the song too,
// but then there is nothing yet to miss.
const drops: { at: number; force: number }[] = [];
let heard = -1e6;
for (let i = 0; i < rhythm.bass.length; i++) {
  if (parseInt(rhythm.bass[i], 36) < 18) continue;
  if (i - heard > 240) drops.push({ at: i / 30, force: drops.length ? 1 : .45 });
  heard = i;
}

// Room around the painting for a bobble that swings out of it.
const edge = 24;
// The chair tips on its post, and he goes with it. The hand on the keyboard
// and the boots in the snow stay put, and arm and legs give in between.
const lean = `
uniform float nod, rock, sink, pom;
const vec2 size = vec2(1536, 1024), post = vec2(1115, 812), neck = vec2(${neck.join(', ')});
vec2 turn(vec2 p, vec2 about, float angle) {
  p -= about;
  return about + vec2(p.x * cos(angle) - p.y * sin(angle), p.x * sin(angle) + p.y * cos(angle));
}
vec2 shift(vec2 p) {
  float low = smoothstep(500., 620., p.y);
  float held = smoothstep(mix(920., 640., low), mix(mix(1060., 1130., smoothstep(330., 430., p.y)), 900., low), p.x)
    * (1. - smoothstep(806., 836., p.y));
  return held * (turn(p, post, -rock) - p + vec2(0, sink * smoothstep(760., 460., p.y)));
}
vec4 look(sampler2D painting, vec2 p) {
  vec2 inside = step(vec2(0), p) * step(p, size);
  return texture(painting, p / size) * inside.x * inside.y;
}
void main() {
  vec2 p = uv * (size + ${2 * edge}.) - ${edge}.;
  vec4 body = look(one, p - shift(p));
  vec2 q = turn(p - shift(neck) - vec2(-26, 11) * nod, neck, rock + nod);
  // The bobble is only tied on, and comes a little late.
  q = mix(q, turn(q, vec2(1396, 96), pom), smoothstep(66., 40., distance(q, vec2(1425, 47))));
  color = body + look(two, q) * (1. - body.a);
}`;

export function createBoombox(ctx: CanvasRenderingContext2D, request: () => void, still: () => boolean, dropped: (force: number) => void, asked: () => void) {
  const play = document.querySelector<HTMLButtonElement>('.play-box')!;
  const party = document.querySelector<HTMLButtonElement>('.play-dj')!;
  const hush = document.querySelector<HTMLButtonElement>('.stop-music')!;
  const page = document.querySelector<HTMLElement>('main')!;
  const audio = new Audio();
  audio.preload = 'none';
  audio.loop = true;
  const { bpm, bass } = rhythm;
  let playing = false, hover = false;
  let clock = 0, groove = 0, thump = 0, energy = 0, last = 0, kicked = false;
  const nod: Spring = { at: 0, v: 0 }, rock: Spring = { at: 0, v: 0 }, pom: Spring = { at: 0, v: 0 };
  const body = createWarp(lean);
  let shell: Painting | undefined, cone: Painting | undefined;
  const plain: Record<string, HTMLImageElement> = {};
  let paint = (painting: Painting) => painting, flake = '#fff8ec', rim = '#f7e2bf';
  let source: Painting | undefined, seated: HTMLCanvasElement, head: HTMLCanvasElement, drift: HTMLCanvasElement;
  const crumbs: { x: number; y: number; vx: number; vy: number; r: number }[] = [];

  for (const name of ['body', 'cone']) {
    const image = new Image();
    image.src = `/assets/fri/boom-${name}.webp?v=2`;
    image.decode().then(() => {
      plain[name] = image;
      relight();
      request();
    }).catch(() => {});
  }

  function relight() {
    if (plain.body) shell = paint(plain.body);
    if (plain.cone) cone = paint(plain.cone);
  }

  const tape = '/assets/fri/musikk/alexmonkeybusiness.mp3';
  // The song also starts on its own at the hut. `visiting`: it did, and goes out
  // again when you leave. `declined`: somebody has turned it off, so it stays off.
  let there = false, visiting = false, declined = false, leaving = false, fade = 0;
  /** Bring the sound up or down, over a second or so. An iPhone has its own
      hand on the volume, so there it only starts and stops. */
  function volume(to: number, seconds: number, done?: () => void) {
    clearInterval(fade);
    const from = audio.volume, began = performance.now();
    if (from === to) return done?.();
    fade = window.setInterval(() => {
      const t = Math.min(1, (performance.now() - began) / 1000 / seconds);
      audio.volume = from + (to - from) * t;
      if (t < 1 && Math.abs(audio.volume - from - (to - from) * t) < .01) return;
      clearInterval(fade);
      done?.();
    }, 40);
  }
  /** Somebody asked for it. Then it is theirs, wherever on the page they go. */
  function start() {
    visiting = declined = leaving = false;
    if (!audio.src || audio.error) audio.src = tape;
    volume(1, .3);
    audio.play().catch(changed);
  }
  function stop() {
    declined = true;
    visiting = leaving = false;
    clearInterval(fade);
    audio.pause();
  }
  /** Off to the hut by the sign. The tap that takes you there is also what lets the
      song start, so it fades in on the way. Not for those who have turned it off. */
  function bring() {
    if (leaving) {
      leaving = false;
      return volume(1, .8);
    }
    if (declined || (!audio.paused && !audio.error)) return;
    if (!audio.src || audio.error) audio.src = tape;
    visiting = true;
    audio.volume = .01;
    audio.play().then(() => {
      if (visiting && !leaving) volume(1, 2.5);
    }, () => {
      // The hut tries again when you are there.
      visiting = false;
      audio.volume = 1;
      changed();
    });
  }
  /** Out again, if it is only on because you are at the hut or on your way. */
  function part() {
    if (!visiting || audio.paused) return;
    leaving = true;
    volume(0, 1.2, () => {
      audio.pause();
      audio.volume = 1;
      leaving = visiting = false;
    });
  }
  let tabbed = false;
  for (const event of ['keydown', 'wheel', 'pointerdown']) {
    addEventListener(event, e => { tabbed = e instanceof KeyboardEvent && (e.key === 'Tab' || (tabbed && e.key === 'Shift')); }, { passive: true });
  }
  /** You are at the hut, or not any more. */
  function visit(now: boolean) {
    if (now === there) return;
    there = now;
    if (!now) {
      wait(false);
      return part();
    }
    if (leaving) {
      leaving = false;
      return volume(1, .8);
    }
    if (declined || (!audio.paused && !audio.error)) return tell();
    // Tabbed here, on the way through the page. That is not asking for a song.
    if (tabbed) return wait(true);
    if (!audio.src || audio.error) audio.src = tape;
    visiting = true;
    // Not all the way down: Firefox lets a silent song start, and stops it again
    // as it becomes heard. This way it says no at once.
    audio.volume = .01;
    audio.play().then(() => {
      if (visiting && !leaving) volume(1, 1.6);
    }, error => {
      visiting = false;
      audio.volume = 1;
      // No sound before somebody has touched the page. Then the first touch will do.
      if (error.name === 'NotAllowedError' && there && !declined) wait(true);
      changed();
    });
  }
  // What the browser and the page do with the keys themselves.
  const busy = /^(Tab|Escape|Shift|Control|Alt|Meta|CapsLock|Arrow.*|Page.*|Home|End| |F\d+|Audio.*|Media.*)$/;
  function touched(event: Event) {
    if (event instanceof KeyboardEvent && (busy.test(event.key) || event.metaKey || event.ctrlKey || event.altKey)) return;
    if (event.target instanceof Element && event.target.closest('a, button, input, dialog')) return;
    // A tap by the dark hut is asking for the show. Any old key is not.
    if (event instanceof KeyboardEvent) start();
    else asked();
  }
  /** The hut is dark until somebody starts him. Once you have stopped him only he and
      his decks will do, not a tap anywhere. */
  function tell() {
    inviting = there && audio.paused && (waiting || declined);
    request();
  }
  let waiting = false, inviting = false;
  function wait(on: boolean) {
    waiting = on;
    tell();
    // An iPhone only makes a click of a tap when something inside the page
    // listens for it. The document itself does not count.
    for (const [event, where] of [['click', page], ['keydown', document]] as const) {
      if (on) where.addEventListener(event, touched);
      else where.removeEventListener(event, touched);
    }
  }

  function changed() {
    // Asked to play is not the same as playing: wait for the sound to arrive.
    const on = !audio.paused && !audio.ended && !audio.error;
    playing = on && audio.readyState > 2;
    if (on) wait(false);
    else tell();
    for (const button of [play, party]) button.setAttribute('aria-pressed', String(on));
    request();
  }
  for (const event of ['play', 'playing', 'waiting', 'pause', 'error']) audio.addEventListener(event, changed);
  // Stopped from the keyboard or the headphones, that also counts.
  // Safari also says pause when it would not let the song start. That does not.
  let sounded = false;
  audio.addEventListener('playing', () => { sounded = true; });
  audio.addEventListener('pause', () => {
    if (sounded && there && !leaving && !away && audio.paused && !audio.ended) declined = true;
    sounded = false;
    tell();
  });
  // A song that started by itself doesn't follow you into another app. One you
  // have asked for does.
  let away = false;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (!visiting || leaving || audio.paused) return;
      away = true;
      audio.pause();
    } else if (away) {
      away = false;
      if (there && visiting) audio.play().catch(() => { visiting = false; wait(true); });
    }
  });
  // The same tape, from either end of the page.
  for (const button of [play, party]) button.addEventListener('click', () => {
    if (!audio.paused && !audio.error && !leaving) stop();
    // By the hut the picture fills the screen as well. The box only plays.
    else if (button === party) asked();
    else start();
  });
  hush.addEventListener('click', () => {
    stop();
    // The button is on its way out. Don't lose your place with it.
    if (there && hush.matches(':focus-visible')) party.focus({ preventScroll: true });
  });
  play.addEventListener('pointerenter', e => { hover = e.pointerType === 'mouse'; request(); });
  play.addEventListener('pointerleave', () => { hover = false; request(); });
  // The film has its own sound.
  document.querySelector('.play-film')!.addEventListener('click', () => audio.pause());
  addEventListener('pagehide', () => {
    there = visiting = leaving = false;
    clearInterval(fade);
    audio.pause();
    audio.volume = 1;
  });
  // Back again, with the page as it was: then you have just arrived at the hut.
  addEventListener('pageshow', event => { if (event.persisted) request(); });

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
    const before = clock;
    if (playing) {
      clock += dt;
      const off = audio.currentTime - clock;
      clock += Math.abs(off) > .12 ? off : off * .08;
    }
    const nods = playing && !still();
    const drop = nods && clock - before < 1 && drops.find(({ at }) => before < at && clock >= at);
    if (drop) {
      energy = 1;
      dropped(drop.force);
    }
    groove += ((nods ? 1 : 0) - groove) * (1 - Math.exp(-dt * 5));
    if (!nods && groove < .004) groove = 0;
    const at = clock * 30, i = Math.floor(at);
    const level = (n: number) => parseInt(bass[n] ?? '0', 36) / 35;
    thump = playing ? level(i) + (level(i + 1) - level(i)) * (at - i) : thump * Math.exp(-dt * 12);
    // How much is going on in the song, over the last bar or so.
    energy += (Math.min(1, playing ? level(i) * 2.2 : 0) - energy) * (1 - Math.exp(-dt * .9));
    if (nods || groove) dance(dt);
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
  }

  /** He leans back in the chair and the music moves him: the body rocks over
      two beats, the head drops on the beat and floats up again, and heavier
      on every other one. Everything hangs on springs, so nothing ever snaps. */
  function dance(dt: number) {
    const beat = clock * bpm / 60 + .16, near = Math.floor(beat + .4), into = beat - Math.floor(beat);
    const fall = into < .6 ? .5 + .5 * Math.cos(Math.PI * into / .6) : .5 - .5 * Math.cos(Math.PI * (into - .6) / .4);
    // In the quiet parts he only sways along on every other beat.
    const depth = near % 2 ? .1 + .4 * energy : near % 4 ? .85 : 1;
    const feel = groove * (.35 + .65 * energy) * (.88 + .12 * Math.sin(beat * .23));
    for (let left = dt; left > 0; left -= .008) {
      const step = Math.min(.008, left);
      const spring = (part: Spring, to: number, stiff: number, damp: number) => {
        part.v += ((to - part.at) * stiff * stiff - part.v * 2 * damp * stiff) * step;
        part.at += part.v * step;
      };
      spring(nod, feel * fall * depth, 15, .8);
      spring(rock, feel * (Math.cos(Math.PI * (beat - .12)) + .35 * Math.sin(Math.PI * beat / 8)), 9, .9);
      spring(pom, nod.at, 19, .22);
    }
  }

  function man(desk: Painting, tired: boolean) {
    if (!groove || still()) {
      nod.at = nod.v = rock.at = rock.v = pom.at = pom.v = 0;
      return ctx.drawImage(desk, 0, 0, 1536, 1024);
    }
    const bent = tired ? undefined : body([seated, head], 1536 + 2 * edge, 1024 + 2 * edge,
      { nod: .095 * nod.at, rock: .0075 * rock.at, sink: 2.2 * nod.at, pom: .16 * (pom.at - nod.at) });
    if (bent) return ctx.drawImage(bent, -edge, -edge);
    ctx.save();
    ctx.translate(neck[0], neck[1] + 2.5 * nod.at);
    ctx.rotate(-.095 * nod.at);
    ctx.translate(-neck[0], -neck[1]);
    ctx.drawImage(head, 0, 0);
    ctx.restore();
    ctx.drawImage(seated, 0, 0);
  }

  /** Play stays down for as long as the tape runs. */
  function keys() {
    const { top, width, face, side } = key, sunk = side - 4;
    if (!audio.paused && !audio.error) {
      const x = key.play;
      ctx.fillStyle = '#0a0d28';
      ctx.fillRect(x - 1.5, top - 1.5, width + 3, face + side + 3);
      ctx.drawImage(shell!, x, top, width, face, x, top + sunk, width, face);
      ctx.fillStyle = 'rgba(10, 13, 40, .07)';
      ctx.fillRect(x, top + sunk, width, face);
    } else if (hover) {
      ctx.fillStyle = 'rgba(255, 246, 222, .22)';
      ctx.fillRect(key.play + 1, top + 1, width - 2, face - 2);
    }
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
    ctx.rotate(.007 * push * (Math.round(clock * bpm / 60) % 2 ? 1 : -1));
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
    ctx.strokeStyle = rim;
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
    ctx.fillStyle = flake;
    if (!still()) for (const { x, y, r } of crumbs) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return {
    bring, part,
    /** Play it, if it isn't playing already. */
    start() { if (audio.paused || audio.error || leaving) start(); },
    toggle() { if (audio.paused || audio.error || leaving) start(); else stop(); },
    /** What was cut out is gone from the graphics card. Cut it again. */
    forget() { source = undefined; },
    /** How near the hut you are, from 0 to 1. The song waits until you are there. */
    near(trip: number) {
      if (trip > .5 && !audio.src && !declined) {
        audio.preload = 'metadata';
        audio.src = tape;
      }
      visit(trip > (there ? .8 : .97));
    },
    /** The whole desk scene. The canvas must be in desk coordinates. */
    draw(desk: Painting, tired: boolean) {
      if (source !== desk) cut(desk);
      step(performance.now());
      man(desk, tired);
      box();
    },
    /** Follow the song from somewhere the box is out of sight. */
    follow() { step(performance.now()); },
    /** Paint the box over in another light, and what it kicks up. */
    relight(next: typeof paint, snow: string, reels: string) {
      paint = next;
      flake = snow;
      rim = reels;
      relight();
    },
    /** Lay the buttons over the painted box. */
    place(visible: boolean, x = 0, y = 0, unit = 0, floor = 0) {
      play.hidden = !visible || !shell || y + (spot.y - 204) * unit > floor - 16;
      const on = !audio.paused && !audio.error;
      hush.hidden = !play.hidden || !on;
      if (play.hidden) return;
      const at = (px: number, py: number) => `translate(${x + (px - 602) * unit}px,${y + (py - 204) * unit}px)`;
      play.style.transform = `${at(spot.x, spot.y)} translate(-50%, -50%)`;
      play.style.width = Math.max(44, spot.width * unit) + 'px';
      play.style.height = Math.max(44, spot.height * unit) + 'px';
    },
    /** The held breath before a big one: 1, and down to 0 as it closes in. */
    get calm() {
      if (!playing) return 1;
      const wait = drops.reduce((min, { at, force }) => force < 1 || at < clock ? min : Math.min(min, at - clock), 9);
      return Math.min(1, Math.max(0, wait - .5) / 3);
    },
    /** How far into the song he is, in beats, while it plays. */
    get beat() { return playing && !still() ? clock * bpm / 60 : null; },
    /** Whether there is sound, even for someone who wants the picture still. */
    get on() { return playing; },
    /** Whether the hut is dark: nobody plays, and nobody will before there is a tap. On the
        way there it only is if the browser would say no to the song. */
    get quiet() {
      if (!audio.paused && !audio.error) return false;
      return there ? inviting : declined || navigator.userActivation?.hasBeenActive === false;
    },
    /** The bass right now, and how much has been going on lately. */
    get thump() { return still() ? 0 : thump; },
    get energy() { return energy; },
    /** Whether the scene has to be painted again on its own. */
    get moving() { return (playing && !still()) || groove > 0 || crumbs.length > 0; },
  };
}
