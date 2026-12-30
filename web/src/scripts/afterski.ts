import song from '../data/beat.json';
import gestures from '../data/dance.json';
import { sketch } from '../data/hut.json';
import { cloudlet, sequence } from './powder';
import { createBlackout } from './blackout';
import { bulbs, type Hour, type Kind } from './light';
import { lull } from './lull';
import type { Painting } from './warp';

// The hut at the end of the run, and the party in it. The hut is one painting,
// and so are the decks. The DJ and the dancers are painted films, picture after
// picture on a sheet. They have no clock of their own: the song decides which
// picture it is. Everything is measured in the hut's own 1536 × 1024 pixels,
// from the middle of the doorstep.
type Pen = CanvasRenderingContext2D;

const step = [768, 905];
/** Where the DJ stands on the counter, and how wide his decks are. */
const booth = { x: 883, y: 718, width: 282, wide: .92, narrow: .78 };
/** The part of him you can press, and the record on his finger with him. */
export const target = { x: booth.x - step[0], y: 632 - step[1], width: 236, height: 184 };
/** His decks, and the edge of the counter under them. */
export const deck = { x: booth.x - step[0], y: 712 - step[1], width: booth.width, height: 48 };
const hatch = new Path2D('M593 512H1176V706H593Z');
const panes = new Path2D('M400 562H495V690H400ZM1275 569H1351V676H1275Z');
// The places along the edge of the roof where the snow lets go, clear of him.
const eaves = [[250, 458], [505, 396], [1330, 416]];

// His decks are painted 768 wide. In their pixels: how far down they stand, his
// place behind them, and the middle of the two records.
const decks = { wide: 768, high: 99, foot: 93 };
const film = { width: 335, height: 251, across: 12, x: 20, y: -442, w: 670, h: 502 };
const records = [178, 593];
// Two films of ten beats each, twelve pictures to a beat: one where he lifts his
// arm, and one where he keeps to himself, with every other picture. They begin
// and end in the same pose, so that is where one takes over from the other.
const round = 10;
// While nobody plays he holds a record up and looks at it. How he takes it off the deck is
// a film of its own, that begins in the same pose as the other two. Backwards, he puts it
// on. These are its pictures, counted in the film: all of them until he only stands there.
const picks = [...Array.from({ length: 68 }, (_, i) => 1 + i), 70, 72, 74, 76];
const top = picks[picks.length - 1];

// Two stacks of speakers in the snow at either end of the hut, from the middle of the
// doorstep, turned in towards the floor. `woofers` are the cones in one: where, and how far
// out from the middle, across and up. The painting is twice as large, with a cone beside it. On a narrow screen they stand
// in front of its corners, or they would hardly be seen.
const stack = { width: 214, height: 350, cone: 130, middle: 120, foot: 340, woofers: [[93.5, 254, 50.3, 56.4], [92.5, 120.4, 35.5, 39.8]] };
const stacks = [{ x: -545, narrow: -365, y: 22, size: .94, flip: -1 }, { x: 640, narrow: 595, y: 18, size: .94, flip: 1 }];

const TAU = Math.PI * 2;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const smooth = (n: number) => { n = clamp(n); return n * n * (3 - 2 * n); };

// Two dancers, their boots 435 down in every picture. `boots` are the soles,
// from the middle: where, half how long, and how much further in.
// The two stand side by side on the sheet, each as wide as the dance needs.
const cell = { widths: [230 / 332 * 288, 205 / 332 * 288], height: 444, foot: 435, across: 9, down: 6 };
const sheet = (cell.widths[0] + cell.widths[1]) * cell.across;
// They stand as far from him on either side, clear of the hatch, and on a
// narrow screen clear of his decks and of the edge of the picture. They have `count` pictures
// each, and the last leads back to the first: one long sway. It takes `beats`, and
// `turns` are the pictures where the hips turn, and when: on the one and the three.
// They were filmed the other way round of each other, so they lean apart and then
// together. `ahead` is how far into it they begin, `bob` how deep the knees go, and `heavy` whether that is
// deepest on the one and the three (0) or on the clap between them (1).
const dancers = [
  { wide: [-341, 86], narrow: [-96, 84], size: 1.05, count: 54, beats: 4, turns: [[0, 9], [2, 36]],
    ahead: 0, bob: 1, heavy: 0, still: 22, boots: [[-39, 26, 0], [41, 31, -5]] },
  { wide: [531, 88], narrow: [332, 88], size: 1.05, count: 54, beats: 4, turns: [[0, 6], [2, 32]],
    ahead: 0, bob: .8, heavy: 1, still: 19, boots: [[-39, 34, -4], [41, 23, 0]] },
];
// The end of her cigarette, in each of her pictures.
const tips = [[-81.7, -82, -82.3, -82.8, -83.2, -83.7, -83.8, -83.7, -83.3, -83, -82.6, -82, -81.3, -80.7, -80, -79.4, -79, -78.6, -77.9, -77.1, -76.3, -75.8, -75.3, -75.1, -74.9, -74.7, -74.3, -74.1, -74, -74, -74, -74, -74.1, -74.3, -74.7, -75, -75.3, -75.7, -75.9, -76.1, -76.4, -77, -77.6, -78, -78.3, -78.7, -78.9, -79.1, -79.3, -79.7, -80, -80.3, -80.8, -81.2],
  [-386, -386, -386, -385.9, -385.7, -385.2, -384.7, -384, -383.4, -383, -382.6, -382, -381.3, -380.7, -380, -379.4, -379, -378.6, -378, -377.3, -376.8, -376.3, -376, -375.7, -375.3, -375.1, -375, -375.1, -375.3, -375.7, -376, -376.4, -377.1, -377.9, -378.7, -379.2, -379.8, -380.3, -381, -381.7, -382.2, -382.8, -383.2, -383.8, -384.2, -384.8, -385.2, -385.7, -385.9, -386, -386, -386, -386, -386]];
/** How much smaller they are on a narrow screen. */
const fewer = .85;

type Move = keyof typeof gestures;
// How wide each part of that picture is, and how high he is in it.
const posed = { dancers: 305, host: 250, low: 187 };
// Now and then one of them does something more than sway: an arm floats up, or she
// turns away and brushes her hair back. Every picture lies on the sheet as tightly as
// it can, with its place in `gestures`.
const long = 8;
/** What she does, from one of the two films: which picture she has come to at which beat.
    It begins and ends in the sway, and takes as many bars as there are. Where the pictures
    go back and forth she stays in it for a while and moves there, always turning on the beat. */
interface Phrase { move: Move; path: number[][] }
const phrases: Record<string, Phrase>[] = [{
  // The arm floats all the way up, and down again.
  reach: { move: 'reach', path: [[0, -2], [2, 15.5], [4, 29], [6, 42.5], [8, 58]] },
  // It stays up there, and she with it, her face to the sky.
  high: { move: 'reach', path: [[0, -2], [2, 15.5], [4, 30], [6, 42], [8, 30], [10, 43], [12, 31], [14, 44], [16, 58]] },
  // Only out to the side, where it rolls like a wave.
  wave: { move: 'reach', path: [[0, 0], [1.5, 11], [3, 22], [4, 14], [5, 22.5], [6, 13], [8, 0]] },
  // She turns away and brushes her hair back.
  turn: { move: 'turn', path: [[0, -2], [2, 15.5], [4, 30], [6, 44], [8, 58.5]] },
  // She dances a while with her back half turned before she does.
  away: { move: 'turn', path: [[0, -2], [2, 14], [4, 21], [6, 12], [8, 20.5], [10, 13], [12, 30], [14, 44], [16, 58.5]] },
  // Her hand stays in her hair.
  hair: { move: 'turn', path: [[0, -2], [2, 15], [4, 31], [6, 42], [8, 32], [10, 43], [12, 34], [14, 46], [16, 58.5]] },
}, {
  // She turns her face to us, and away again.
  look: { move: 'reach', path: [[0, -2], [2, 14], [4, 28.5], [6, 42], [8, 58]] },
  // And stays with us for a bit.
  gaze: { move: 'reach', path: [[0, -2], [2, 14], [4, 28], [6, 41], [8, 32], [10, 42], [12, 31], [14, 44], [16, 58]] },
  // The arm comes loose and sweeps out over the snow.
  sweep: { move: 'turn', path: [[0, -2], [2, 16.5], [4, 31], [6, 45], [8, 58]] },
  // Out and in and out, low over her hip.
  drift: { move: 'turn', path: [[0, -2], [2, 18], [4, 31], [6, 19], [8, 31], [10, 20], [12, 32], [14, 45], [16, 58]] },
  // A small one: her hand down along her hip and back.
  hip: { move: 'turn', path: [[0, 0], [2, 13], [3, 19], [4, 13], [5, 20], [6, 12], [8, 0]] },
}];
/** The picture at `beat` of a phrase. She slows down where she turns back, and otherwise
    goes through it without a stop. */
function along(path: number[][], beat: number) {
  let i = 0;
  while (i < path.length - 2 && path[i + 1][0] <= beat) i++;
  const pace = (k: number) => k < 0 || k > path.length - 2 ? undefined : (path[k + 1][1] - path[k][1]) / (path[k + 1][0] - path[k][0]);
  const through = (a?: number, b?: number) => a === undefined || b === undefined ? a ?? b! : a * b <= 0 ? 0 : 2 * a * b / (a + b);
  const [t0, p0] = path[i], [t1, p1] = path[i + 1], span = t1 - t0, t = Math.max(0, Math.min(1, (beat - t0) / span));
  const from = through(pace(i - 1), pace(i)) * span, to = through(pace(i), pace(i + 1)) * span;
  return (2 * t ** 3 - 3 * t * t + 1) * p0 + (t ** 3 - 2 * t * t + t) * from + (3 * t * t - 2 * t ** 3) * p1 + (t ** 3 - t * t) * to;
}
const lasts = ({ path }: Phrase) => path[path.length - 1][0];
/** The room they need, from the boots. */
const room = { x: -114, y: -458, width: 290, height: 468 };

/** The picture of a dancer at `beat`, evenly through all of them. It can be
    between two. */
function pose({ turns, count, beats }: { turns: number[][]; count: number; beats: number }, beat: number) {
  const b = (beat % beats + beats) % beats, n = turns.length, i = turns.filter(([at]) => at <= b).length - 1;
  const at = (k: number) => { const round = Math.floor(k / n), [when, which] = turns[k - round * n]; return [when + beats * round, which + count * round]; };
  const [[t0, p0], [t1, p1], [t2, p2], [t3, p3]] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  const t = (b - t1) / (t2 - t1), m1 = (p2 - p0) / (t2 - t0) * (t2 - t1), m2 = (p3 - p1) / (t3 - t1) * (t2 - t1);
  const p = (2 * t ** 3 - 3 * t * t + 1) * p1 + (t ** 3 - 2 * t * t + t) * m1 + (3 * t * t - 2 * t ** 3) * p2 + (t ** 3 - t * t) * m2;
  return (p % count + count) % count;
}

interface Music {
  /** Beats into the song, or null in silence. */
  beat: number | null;
  /** The bass right now, and how much has been going on lately. Both 0 to 1. */
  thump: number; energy: number;
}

/** What stands a little in front of the hut: how much larger it is for that, how much
    further down it stands, and where the middle of the screen is, from the doorstep. */
interface Nearer { scale: number; down: number; middle: number }

/** How much bass there is in `long` beats of the song. */
function heavy(from: number, long: number) {
  const size = long * 60 / song.bpm * 30, at = from / long * size, part = [...song.bass.slice(Math.max(0, Math.floor(at)), Math.floor(at + size))];
  return part.reduce((sum, level) => sum + parseInt(level, 36) / 35, 0) / size;
}
/** The beats where the bass comes back after a long silence. */
const returns: number[] = [];
for (let i = 0, heard = 0; i < song.bass.length; i++) {
  if (parseInt(song.bass[i], 36) < 18) continue;
  if (i - heard > 240) returns.push(i / 30 * song.bpm / 60);
  heard = i;
}
// His arm is at the top this far into the round. So that it gets there with the
// bass, he counts his rounds from it, from three rounds ahead.
const up = 2.4;
const counts = [0, ...returns.map(at => at - up - 3 * round)];
const counted = (beat: number) => counts.filter(from => from <= beat).pop() ?? 0;

/** How full the song is, two bars at a time. */
const fullness = Array.from({ length: Math.ceil(song.bass.length / 30 * song.bpm / 60 / long) }, (_, k) => heavy(k * long, long));
/** What each of them does, eight bars at a time, two bars to a word. They take turns, and
    it is a while before anything comes again. The longer ones run on into the next. */
const routines = {
  // Only the voice and the synths: one long movement each.
  bare: [[['high', '', '', ''], ['', '', 'look', '']], [['', '', 'reach', ''], ['gaze', '', '', '']]],
  half: [[['', 'turn', '', ''], ['', '', '', 'look']], [['', '', 'wave', ''], ['hip', '', '', '']], [['reach', '', '', ''], ['', '', 'drift', '']]],
  full: [
    [['', 'turn', '', 'wave'], ['look', '', 'sweep', '']],
    [['high', '', '', 'turn'], ['', '', 'hip', '']],
    [['', 'wave', 'away', ''], ['drift', '', '', 'look']],
    [['reach', '', 'wave', ''], ['', 'hip', '', 'sweep']],
    [['', 'hair', '', ''], ['', '', 'gaze', '']],
  ],
};
/** What dancer `i` begins on in these two bars. The song is built in fours of them, and so
    is this. When the bass comes back they both do something. */
function choose(i: number, k: number): string {
  const full = fullness[k] ?? 0, before = fullness[k - 1] ?? 1;
  if (k < 1 || k > fullness.length - 3) return '';
  if (before < .15 && full > .25) return i ? 'sweep' : 'reach';
  const kind = routines[full < .15 ? 'bare' : full < .4 ? 'half' : 'full'];
  return kind[Math.floor(k / 4) % kind.length][i][k % 4];
}

export function createAfterski(ctx: Pen, request: () => void, still: () => boolean) {
  const names = ['hut', 'decks', 'dj', 'dancers'], kinds: Kind[] = ['hut', 'host', 'host', 'crowd'];
  // The three of them in one picture each. They stand there until the films come,
  // so the hut is never empty.
  let stood: { dancers: Painting; host: Painting } | undefined, sheets = 0;
  let hut: Painting | undefined, table: Painting | undefined, dj: Painting | undefined, crowd: Painting | undefined;
  let speakers: Painting | undefined, plugged = 0, pick: Painting | undefined, picked: typeof paint | undefined;
  let paint = (painting: Painting, _kind: Kind) => painting, flake = '#fff6e6', glow = .16, dark = false;
  let asked = false, settled = false, times = 0, tries = 0, rough: Painting | undefined, roughed = 0;
  /** When each of them came. */
  const came = [0, 0, 0, 0];
  let moves: Partial<Record<Move, Painting>> = {};
  // They were all here, and are only being painted again.
  let before = false;

  // The hut, with everyone in it standing still, is small and comes early. The films
  // are big, and wait until somebody is on the way.
  let come = () => {}, underway = false;
  const coming = new Promise<void>(go => { come = go; });
  function early() {
    if (asked) return;
    asked = true;
    void prepare();
  }
  function load() {
    if (!underway) come();
    underway = true;
    early();
  }

  /** The hut in a hundred pixels, in the page from the start. On a slow line it
      stands there until the painting comes. */
  async function outline() {
    const image = new Image();
    image.src = sketch;
    await image.decode();
    if (hut) return;
    const canvas = document.createElement('canvas');
    // Large enough that the light falls on it as on the painting.
    [canvas.width, canvas.height] = [768, 512];
    const c = canvas.getContext('2d')!;
    c.imageSmoothingQuality = 'high';
    c.filter = 'blur(5px)';
    c.drawImage(image, 0, 0, 768, 512);
    const lit = paint(canvas, 'hut');
    if (hut) return;
    rough = lit;
    roughed ||= performance.now();
    request();
  }

  const frame = () => new Promise(requestAnimationFrame);
  /** A phone short of memory can hand us an empty painting without a word. Looked at
      through a new canvas large enough to stay on the graphics card, or the whole
      painting is read back. */
  function empty(painting: Painting) {
    const look = document.createElement('canvas');
    look.width = look.height = 160;
    const c = look.getContext('2d');
    if (!c) return false;
    c.drawImage(painting, 0, 0, 160, 160);
    const blank = !c.getImageData(0, 0, 160, 160).data.some(Boolean);
    look.width = look.height = 1;
    return blank;
  }
  const small = () => ctx.canvas.width < 1300;
  /** One painting as it looks in this light, or nothing if it never came. */
  async function fetched(file: string, kind: Kind, turn: number, priority: 'high' | 'low') {
    try {
      const answer = await fetch(`/assets/fri/${file}.webp?v=12`, { priority });
      if (!answer.ok) return;
      const sheet = await answer.blob();
      await lull();
      const image = await createImageBitmap(sheet);
      await lull();
      if (turn !== times) { image.close(); return; }
      const plain = document.createElement('canvas');
      [plain.width, plain.height] = [image.width, image.height];
      plain.getContext('2d')!.drawImage(image, 0, 0);
      image.close();
      await frame();
      await lull();
      if (turn !== times) return;
      const lit = paint(plain, kind);
      if (lit !== plain) plain.width = plain.height = 1;
      await frame();
      return empty(lit) ? undefined : lit;
    } catch { return; }
  }
  /** The three standing still, cut apart: they are not in the same light. */
  async function standing(turn: number) {
    try {
      const image = await createImageBitmap(await (await fetch('/assets/fri/party.webp?v=1', { priority: 'high' })).blob());
      if (turn !== times) return;
      const [dancers, host] = [[0, posed.dancers, 'crowd'], [posed.dancers, posed.host, 'host']].map(([x, wide, kind]) => {
        const canvas = document.createElement('canvas');
        [canvas.width, canvas.height] = [wide as number, kind === 'host' ? posed.low : image.height];
        canvas.getContext('2d')!.drawImage(image, -x, 0);
        return paint(canvas, kind as Kind);
      });
      return { dancers, host };
    } catch { return; }
  }
  /** Now and then the phone takes one of them back, and gives us an empty one. */
  function guard(painting: Painting, again: () => void) {
    if (painting instanceof HTMLCanvasElement) painting.addEventListener('contextrestored', () => setTimeout(again, 400), { once: true });
  }

  /** They are big, so only the ones in use are kept: in another light they are
      read again. One at a time, a frame to each, or the scroll stops meanwhile.
      The first time each is hung as it comes, later all at once. */
  async function prepare() {
    clearTimeout(stale);
    stale = 0;
    const turn = ++times, whole = !!(hut && table && dj && crowd);
    if (!hut) void outline().catch(() => {});
    const done: (Painting | undefined)[] = [];
    let still = stood, missing = false;
    const hang = () => {
      [hut, table, dj, crowd] = names.map((_, i) => done[i] ?? [hut, table, dj, crowd][i]);
      stood = still;
      if (fresh) [pick, picked] = [fresh, light];
      const now = performance.now();
      names.forEach((_, i) => { if (done[i] || (i > 1 && stood)) came[i] ||= now; });
      if (crowd) sheets ||= now;
      request();
    };
    const bring = async (i: number) => {
      const big = i > 1, painting = await fetched(names[i] + (big && small() ? '-small' : ''), kinds[i], turn, big ? 'low' : 'high');
      if (turn !== times) return;
      done[i] = painting;
      missing ||= !painting;
      if (painting) guard(painting, () => {
        if ([hut, table, dj, crowd][i] !== painting) return;
        if (i === 0) hut = undefined;
        if (i === 1) table = undefined;
        if (i === 2) dj = undefined;
        if (i === 3) crowd = undefined;
        void prepare();
      });
    };
    if (whole) moves = {};
    let fresh: Painting | undefined;
    // Those that are already here, in this light, can stay.
    const here = [hut, table, dj, crowd], keep = (i: number) => light === hung && !!here[i];
    const light = paint;
    if (!keep(0)) await bring(0);
    if (!keep(1)) await bring(1);
    if (light !== hung || !still) still = await standing(turn) ?? still;
    if (light !== hung || !speakers) speakers = await fetched('stacks', 'host', turn, 'low') ?? speakers;
    if (turn !== times) return;
    if (speakers) plugged ||= performance.now();
    // The hut turns with everything around it, and those in it a moment later.
    hang();
    await coming;
    for (const i of [2, 3]) {
      if (turn !== times) return;
      if (!keep(i)) await bring(i);
      if (turn !== times) return;
      if (!whole) hang();
    }
    // The record is in his hand, and turns with him.
    if (whole && pick && picked !== light) fresh = await fetched(`dj-record${small() ? '-small' : ''}`, 'host', turn, 'low');
    if (turn !== times) return;
    rest();
    if (whole) hang();
    hung = light;
    settled = true;
    before = false;
    request();
    if (crowd) void learn(turn);
    // Something never came. The net, or the memory, may be back in a while.
    if (missing && ++tries < 9) setTimeout(() => {
      if (turn === times) void prepare();
    }, 1500 * tries);
    else if (!missing) tries = 0;
  }
  // The light they were painted in.
  let hung: typeof paint | undefined;
  /** The graphics card holds on to the last thing it painted. Make that a dot. */
  function rest() {
    const dot = document.createElement('canvas');
    dot.width = dot.height = 1;
    paint(dot, 'hut');
  }
  /** What more they can do, once the party is on. They dance without it too, so a small
      phone and a dear line are spared. */
  async function learn(turn: number) {
    const { deviceMemory = 8, connection } = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    if (deviceMemory < 3 || connection?.saveData) return;
    if (!pick || picked !== paint) {
      const light = paint, lit = await fetched(`dj-record${small() ? '-small' : ''}`, 'host', turn, 'low');
      if (turn !== times) return;
      if (lit) {
        rest();
        [pick, picked] = [lit, light];
        guard(lit, () => {
          if (pick !== lit) return;
          pick = undefined;
          void learn(times);
        });
        request();
        await frame();
      }
    }
    if (still()) return;
    for (const name of Object.keys(gestures) as Move[]) {
      if (moves[name]) continue;
      const lit = await fetched(`dance-${name}${small() ? '-small' : ''}`, 'crowd', turn, 'low');
      if (turn !== times || !lit) return;
      rest();
      moves[name] = lit;
      guard(lit, () => {
        if (moves[name] !== lit) return;
        delete moves[name];
        void learn(times);
      });
      await frame();
    }
  }
  let stale = 0, shadow = '', hour: Hour = 'day';
  /** `here` is whether the hut is in the picture. Otherwise it can wait until
      the light has turned where you are. */
  function relight(next: typeof paint, snow: string, at: Hour, shade: string, here: boolean) {
    paint = next;
    hour = at;
    dark = at !== 'day';
    flake = snow;
    glow = dark ? .4 : .14;
    shadow = shade;
    clearTimeout(stale);
    if (!asked) return;
    if (here) void prepare();
    else stale = window.setTimeout(prepare, 1200);
  }

  /** The graphics card has lost them. `relight` fetches them again, and he plays
      on in the meantime. */
  function forget() {
    before ||= !!hut && !!dj && !!table;
    blackout.forget();
    speakers = hut = table = dj = crowd = rough = stood = hung = pick = undefined;
    sheets = 0;
    moves = {};
    times++;
    came.fill(0);
    roughed = tries = 0;
    settled = false;
  }

  /** Back at the page: is everybody still in their picture? */
  function check() {
    if (!settled) return;
    const gone = (painting?: Painting) => !!painting && empty(painting);
    if (gone(hut)) hut = undefined;
    if (gone(table)) table = undefined;
    if (gone(speakers)) speakers = undefined;
    if (gone(dj)) dj = undefined;
    if (gone(crowd)) crowd = undefined;
    if (gone(pick)) pick = undefined;
    for (const name of Object.keys(moves) as Move[]) if (gone(moves[name])) delete moves[name];
    if (stood && (gone(stood.dancers) || gone(stood.host))) stood = undefined;
    if (!(hut && table && dj && crowd && speakers)) void prepare();
  }

  // How dark the hut is: 1 while nobody plays, 0 when the party is on.
  const blackout = createBlackout(ctx);
  // And whether it was in the last picture. A phone can stop for a moment on its way to
  // the full screen, and nobody should jump for that.
  let out = 0, dimming = false, here = false;
  let groove = 0, last = 0, fell = -1e6;
  /** The bass is back, and the roof lets go of some snow. */
  function hit(force: number) {
    if (still() || !hut) return;
    if (force === 1) fell = performance.now();
  }

  // Where he is in his round, and which of the two films it is. In silence he
  // finishes what he is doing and then only just moves.
  let place = 0, lively = false, spin = 0, free = 0;
  const turned = [0, 0];
  // How far he is in taking the record off, in pictures: 0 while he plays. And the picture
  // he is on his way out of.
  let taken = 0, pace = 0, melted: [Painting, number] | undefined, melt = 0, shown: [Painting, number] | undefined;
  /** Hand to the headphones, down to the deck and up with the record. Back again when
      the song starts, a good deal faster. All three films begin and end in one pose, and
      only there does he go from one to another: anywhere else we would see two of him. */
  function take(dt: number, beat: number | null, waits: boolean) {
    const up = waits && !!pick;
    if (!up && !taken) {
      pace = 0;
      return false;
    }
    if (!taken) {
      // First he finishes what he is doing, the shortest way.
      const back = place < round / 2, left = back ? place : round - place;
      pace += (Math.min(5.5, 1.2 + left * 5) - pace) * (1 - Math.exp(-dt * 9));
      if (left > pace * dt) {
        place += (back ? -pace : pace) * dt;
        return true;
      }
      [melted, melt, taken, place, pace] = [shown, 1, 1, 0, 6];
    }
    pace += ((up ? 27 : -54) - pace) * (1 - Math.exp(-dt * 7));
    taken = Math.min(top, taken + pace * dt);
    if (taken > 1) return true;
    // The record is on, and he finds his way into the beat from there.
    [melted, melt, taken, place, pace, lively] = [shown, 1, up ? 1 : 0, 0, 0, false];
    return true;
  }
  function follow(dt: number, beat: number | null, waits: boolean) {
    melt = Math.max(0, melt - dt / .2);
    if (!dj) return;
    if (!take(dt, beat, waits)) perform(dt, beat);
    turn(dt, beat);
  }
  function perform(dt: number, beat: number | null) {
    const tempo = song.bpm / 60, before = place;
    let speed = tempo * (lively ? .6 : .22);
    if (beat !== null) {
      // Into the beat again from wherever he was, without jumping there.
      const off = ((beat - counted(beat) - .04 - place) % round + round * 1.5) % round - round / 2;
      speed = tempo + Math.max(.3 - tempo, Math.min(2.5, off * 4));
    }
    place += speed * dt;
    if (place >= round) {
      place %= round;
      lively = beat !== null && (heavy(beat, round) > .3 || returns.some(at => at > beat && at < beat + round / 2));
    }
    if (before > place && beat === null) lively = false;
  }
  function turn(dt: number, beat: number | null) {
    // The records run while the song does, and take a moment to stop. The one
    // to the right stands still under his hand.
    const at = place * 12, stopped = taken > 0 || at < (lively ? 14 : 46) || at > 105;
    spin += ((beat === null ? 0 : 1) - spin) * (1 - Math.exp(-dt * 1.8));
    free += ((stopped ? 0 : 1) - free) * (1 - Math.exp(-dt * 9));
    turned[0] += spin * dt * Math.PI;
    turned[1] += spin * free * dt * Math.PI;
  }
  /** What there is to see on a record as it goes round: the print on the label
      and a scratch. The shine lies still. */
  function record(x: number, angle: number) {
    ctx.save();
    ctx.translate(x, 29);
    ctx.scale(1, .235);
    ctx.rotate(angle);
    // Half the label is another colour, or nobody would see it turn.
    const alpha = ctx.globalAlpha;
    ctx.fillStyle = '#ffe6bd';
    ctx.globalAlpha = alpha * .92;
    ctx.beginPath();
    ctx.arc(0, 0, 33, -1.35, 1.35);
    ctx.fill();
    ctx.strokeStyle = '#5a1d0a';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(0, 0, 21, -.8, .8);
    ctx.stroke();
    ctx.strokeStyle = '#ffd9a0';
    ctx.globalAlpha = alpha * .5;
    ctx.lineWidth = 5;
    for (const [r, from, to] of [[50, .1, .9], [60, .35, .8], [54, 3.4, 4.1]]) {
      ctx.beginPath();
      ctx.arc(0, 0, r, from, to);
      ctx.stroke();
    }
    ctx.restore();
    ctx.drawImage(table!, x - 7, 20, 14, 13, x - 7, 20, 14, 13);
  }
  /** The record comes a little way up off the deck when somebody points at it, and leaves
      its shadow behind. */
  function lifted(x: number, angle: number, up: number) {
    const wide = 104, high = 23;
    const disc = (y: number) => {
      ctx.beginPath();
      ctx.ellipse(x, y, wide, high, 0, 0, TAU);
    };
    ctx.save();
    ctx.fillStyle = `rgba(6, 6, 16, ${.8 * Math.min(1, up * 3)})`;
    disc(29);
    ctx.fill();
    ctx.translate(0, -26 * up);
    // Its edge, seen from the front.
    ctx.fillStyle = '#17131a';
    disc(32);
    ctx.fill();
    disc(29);
    ctx.clip();
    ctx.drawImage(table!, x - wide, 0, wide * 2, 60, x - wide, 0, wide * 2, 60);
    record(x, angle);
    ctx.restore();
  }
  function host(narrow: boolean, lift: number) {
    // Further in than the dancers, so a little smaller than they are.
    const scale = booth.width / decks.wide * (narrow ? booth.narrow : booth.wide), quiet = still();
    ctx.save();
    ctx.translate(booth.x, booth.y);
    ctx.scale(scale, scale);
    ctx.translate(-decks.wide / 2, -decks.foot);
    ctx.drawImage(table!, 0, 0);
    const off = dj && pick ? taken : 0;
    // It lies there until he takes it, but then the label is as in the painting.
    lift *= 1 - smooth(off / 8);
    records.forEach((x, i) => {
      const alpha = i ? 1 : 1 - smooth((off - 8) / 14);
      if ((lift && !i) || !alpha) return;
      ctx.save();
      ctx.globalAlpha *= alpha;
      record(x, turned[i] + i * 2);
      ctx.restore();
    });
    const at = Math.min(119, Math.floor(place * 12));
    if (dj) {
      const show = (sheet: Painting, n: number) => {
        const size = sheet.width / film.width / film.across, wide = film.width * size, high = film.height * size;
        ctx.drawImage(sheet, n % film.across * wide, Math.floor(n / film.across) * high, wide, high, film.x, film.y, film.w, film.h);
      };
      const faint = (alpha: number, sheet: Painting, n: number) => {
        ctx.save();
        ctx.globalAlpha *= alpha;
        show(sheet, n);
        ctx.restore();
      };
      if (off && pick) {
        let n = 0;
        while (n < picks.length - 1 && picks[n + 1] <= off) n++;
        const between = n < picks.length - 1 ? (off - picks[n]) / (picks[n + 1] - picks[n]) : 0;
        shown = [pick, n];
        // He breathes while he stands there.
        if (!quiet) {
          ctx.translate(0, decks.high);
          ctx.scale(1, 1 + .005 * smooth((off - 50) / 26) * Math.sin(performance.now() / 750));
          ctx.translate(0, -decks.high);
        }
        show(pick, n);
        // Where the pictures are far apart, he glides from one to the next.
        if (between && picks[n + 1] - picks[n] > 1) faint(between, pick, n + 1);
      } else {
        const n = quiet ? 120 : lively ? at : 120 + (at >> 1);
        shown = [dj, n];
        show(dj, n);
      }
      if (melt > 0 && melted && !quiet) faint(smooth(melt), ...melted);
      else melted = undefined;
    } else ctx.drawImage(stood!.host, film.x, film.y, film.w, film.h);
    if (lift) lifted(records[0], turned[0], lift);
    ctx.restore();
  }

  /** Their weight in the snow. */
  function ground({ x, y, size }: typeof stacks[number]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    ctx.translate(0, -3);
    ctx.scale(1, .13);
    const shade = ctx.createRadialGradient(0, 0, 40, 0, 0, 128);
    shade.addColorStop(0, `rgba(${dark ? '14, 20, 74' : '52, 62, 138'}, .62)`);
    shade.addColorStop(1, `rgba(${dark ? '14, 20, 74' : '52, 62, 138'}, 0)`);
    ctx.fillStyle = shade;
    ctx.fillRect(-130, -130, 260, 260);
    ctx.restore();
  }
  /** A stack of speakers. The cones go out and in with the bass, as they do. */
  function plays({ x, y, size, flip }: typeof stacks[number], thump: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size * flip, size);
    ctx.translate(-stack.middle, -stack.foot);
    ctx.drawImage(speakers!, 0, 0, stack.width * 2, stack.height * 2, 0, 0, stack.width, stack.height);
    for (const [cx, cy, across, up] of stack.woofers) {
      const x = across * (1 + .075 * thump), y = up * (1 + .075 * thump);
      ctx.drawImage(speakers!, stack.width * 2, 0, stack.cone * 2, stack.cone * 2, cx - x, cy - y, x * 2, y * 2);
    }
    ctx.restore();
  }

  /** The lamps breathe with the bass, just enough to feel it. */
  function lamps(thump: number) {
    const force = (glow + .3 * thump) * (1 - out);
    if (force < .01) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const warm = ctx.createRadialGradient(883, 560, 20, 883, 600, 330);
    warm.addColorStop(0, `rgba(255, 150, 50, ${.42 * force})`);
    warm.addColorStop(1, `rgba(255, 90, 10, ${.1 * force})`);
    ctx.fillStyle = warm;
    ctx.fill(hatch);
    ctx.fillStyle = `rgba(255, 140, 40, ${.24 * force})`;
    ctx.fill(panes);
    for (const [i, [x, y]] of bulbs.entries()) {
      const r = 34 + 14 * thump * (i % 2 ? .6 : 1);
      const halo = ctx.createRadialGradient(x, y, 3, x, y, r);
      halo.addColorStop(0, `rgba(255, 190, 90, ${.7 * force})`);
      halo.addColorStop(1, 'rgba(255, 140, 40, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    ctx.restore();
  }

  const random = sequence(94);
  // A few lumps from each place, in no particular shape, in a veil of powder.
  const lumps = Array.from({ length: 66 }, (_, i) => {
    const [x, y] = eaves[i % 3], veil = i % 11 < 3, size = veil ? 40 + 40 * random() : 1.2 + 6 * random() ** 4;
    const shape = Array.from({ length: 7 }, (_, k) => [Math.cos(k * .9), Math.sin(k * .9)].map(n => n * size * (.55 + .75 * random())));
    return { x: x + 80 * (random() + random() - 1), y, veil, shape, size, i,
      wait: [.05, .5, .22][i % 3] + .3 * random() ** 2, life: .95 + .35 * random(), drift: 26 * random() - 8, spin: 3 * random() - 1.5 };
  });
  function slide(now: number) {
    const t = (now - fell) / 1000;
    if (t > 2.4) return;
    ctx.save();
    ctx.fillStyle = flake;
    for (const p of lumps) {
      const a = (t - p.wait) / p.life;
      if (a <= 0 || a >= 1) continue;
      const x = p.x + p.drift * a, y = p.y + (p.veil ? 230 : 430) * (a * p.life) ** 2;
      if (y > 925) continue;
      if (p.veil) {
        const d = p.size * (1 + 1.6 * a);
        ctx.globalAlpha = .5 * Math.min(1, a * 8) * (1 - a) ** 1.5;
        ctx.drawImage(cloudlet(p.i), x - d / 2, y - d * .6, d, d * 1.3);
      } else {
        const [c, s] = [Math.cos(p.spin * a), Math.sin(p.spin * a)];
        ctx.globalAlpha = Math.min(1, a * 9, (1 - a) * 4) * .95;
        ctx.beginPath();
        for (const [u, v] of p.shape) ctx.lineTo(x + u * c - v * s, y + u * s + v * c);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  const soft = [0, 1].map(() => [4, 8].map(less => {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [room.width / less, room.height / less / 3];
    return canvas;
  }));
  /** A small copy of what she looks like now in one colour, to be laid down on the
      snow. Being small is what makes the edge of the shadow soft. */
  function flatten(i: number, shown: HTMLCanvasElement) {
    const [large, small] = soft[i], s = small.getContext('2d')!, c = large.getContext('2d')!;
    // Squeezed together already here, about as flat as it will lie on the snow.
    s.imageSmoothingQuality = 'high';
    s.globalCompositeOperation = 'copy';
    s.drawImage(shown, 0, 0, small.width, small.height);
    c.imageSmoothingQuality = 'high';
    c.globalCompositeOperation = 'copy';
    c.drawImage(small, 0, 0, large.width, large.height);
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = shadow;
    c.fillRect(0, 0, large.width, large.height);
    // Dark at the boots, and thinner and thinner the further out it lies.
    c.globalCompositeOperation = 'destination-in';
    const at = (y: number) => (y - room.y) / room.height * large.height;
    const thin = c.createLinearGradient(0, at(-cell.foot), 0, at(cell.height - cell.foot));
    thin.addColorStop(.12, 'rgba(0, 0, 0, .12)');
    thin.addColorStop(.6, 'rgba(0, 0, 0, .55)');
    thin.addColorStop(.97, '#000');
    c.fillStyle = thin;
    c.fillRect(0, 0, large.width, large.height);
    return large;
  }

  // The smoke from her cigarette. It goes straight up at first and then wavers,
  // and follows her hand a little late.
  let handX = 0, handY = 0;
  function smoke(x: number, y: number) {
    const now = performance.now() / 1000, tall = 150, steps = 26;
    if (Math.abs(handX - x) > 40) [handX, handY] = [x, y];
    handX += (x - handX) * .06;
    handY += (y - handY) * .06;
    const fade = ctx.createLinearGradient(0, y, 0, y - tall);
    for (const [at, alpha] of [[0, .5], [.12, .42], [.5, .2], [1, 0]]) fade.addColorStop(at, `rgba(${dark ? '186, 206, 255' : '255, 250, 238'}, ${alpha * (dark ? 1 : .85)})`);
    ctx.save();
    ctx.fillStyle = fade;
    for (const [late, wide] of [[0, 1], [.5, .6]]) {
      const left: number[][] = [], right: number[][] = [];
      for (let k = 0; k <= steps; k++) {
        const a = k / steps, sway = a * a * (15 * Math.sin(a * 6.5 - now * 1.1 + late) + 7 * Math.sin(a * 13 - now * 1.9 + late * 2));
        const at = x + (handX - x) * smooth(a * 3) + 12 * a * a + sway, up = y + (handY - y) * smooth(a * 3) - tall * a;
        const half = wide * (.7 + 5.5 * a * (.6 + .4 * Math.sin(a * 9 - now * 1.4 + late)));
        left.push([at - half, up]);
        right.unshift([at + half, up]);
      }
      ctx.beginPath();
      for (const [px, py] of [...left, ...right]) ctx.lineTo(px, py);
      ctx.fill();
    }
    ctx.restore();
  }

  // Beats danced. It is where the song is, and hardly moves without it. After a
  // start, a jump or the end of the tape they are `slip` beats off, and find the
  // beat again within a second or so, without a jolt.
  let danced = 0, slip = 0, heard: number | null = null, bar = 0;
  /** What each of them does besides swaying: which, since when, and how much of it
      is left if the song stopped. */
  const doing: { phrase: Phrase; from: number; left: number }[][] = [[], []];
  function follows(dt: number, beat: number | null) {
    for (const [i, steps] of doing.entries()) {
      for (const step of steps) step.left = Math.max(0, Math.min(1, step.left + (beat === null ? -dt * 1.2 : 0)));
      doing[i] = steps.filter(({ phrase, from, left }) => left && moves[phrase.move] && danced - from < lasts(phrase) + .4);
    }
    const now = Math.floor(danced / long);
    if (now === bar) return;
    bar = now;
    if (beat === null || Math.abs(slip) > .3) return;
    for (const i of [0, 1]) {
      // She finishes what she is doing first.
      const phrase = phrases[i][choose(i, now)], busy = doing[i].some(({ phrase, from }) => now * long < from + lasts(phrase) - .5);
      if (phrase && moves[phrase.move] && !busy) doing[i].push({ phrase, from: now * long, left: 1 });
    }
  }
  function keep(dt: number, beat: number | null) {
    if (beat === null) danced += dt * song.bpm / 60 * (.12 + .88 * groove);
    else {
      if (heard === null || beat < heard || beat - heard > .5) {
        slip = ((danced - beat) % 4 + 6) % 4 - 2;
        // Whatever they are in the middle of, they finish.
        for (const step of [...doing[0], ...doing[1]]) step.from += beat + slip - danced;
        bar = Math.floor((beat + slip) / long);
      }
      slip -= Math.max(-dt * 2.5, Math.min(dt * 1.1, slip * Math.min(1, dt * 5)));
      danced = beat + slip;
    }
    heard = beat;
  }
  // How much the song has in it. A drop comes from one picture to the next, but
  // knees take a moment.
  let vigor = 0;
  const between = [document.createElement('canvas'), document.createElement('canvas')];
  /** Dancer `i` as she is right now, on a canvas of its own, and the end of her
      cigarette. There is so little between two pictures that one can melt into the
      next, and the same goes for the way from the sway to something else and back. */
  const scale = () => crowd ? crowd.width / sheet : .806;
  function picture(i: number, sway: number) {
    const { widths, across, down } = cell, { count } = dancers[i], canvas = between[i], c = canvas.getContext('2d')!;
    const k = scale(), l = (crowd?.height ?? 0) / down, size = [Math.ceil(room.width * k), Math.ceil(room.height * k)];
    if (canvas.width !== size[0] || canvas.height !== size[1]) [canvas.width, canvas.height] = size;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, ...size as [number, number]);
    c.setTransform(k, 0, 0, k, -room.x * k, -room.y * k);
    c.globalCompositeOperation = 'lighter';
    const tip = [0, 0];
    let rest = 1;
    for (const { phrase, from, left } of still() ? [] : [...doing[i]].reverse()) {
      const { move } = phrase, b = danced - from, { width, scale, cells, tips } = gestures[move], count = cells[i].length, painting = moves[move]!, z = painting.width / width;
      const much = rest * left * smooth((b - .1) / .5) * (1 - smooth((b - lasts(phrase) + .2) / .5));
      const at = (along(phrase.path, b) + count) % count, n = Math.floor(at);
      if (!much) continue;
      rest -= much;
      for (const [m, part] of [[n, 1 - at + n], [(n + 1) % count, at - n]]) {
        if (!part) continue;
        const [x, y, w, h, left, top] = cells[i][m];
        c.globalAlpha = much * part;
        c.drawImage(painting, x * z, y * z, w * z, h * z, left, top, w / scale, h / scale);
        tip[0] += much * part * tips[0][m];
        tip[1] += much * part * tips[1][m];
      }
    }
    // Out of the one picture and into the film.
    const film = crowd ? smooth((performance.now() - sheets) / 350) : 0;
    if (film < 1 && stood) {
      const { width, height } = stood.dancers, all = widths[0] + widths[1];
      c.globalAlpha = rest * (1 - film);
      c.drawImage(stood.dancers, i * widths[0] / all * width, 0, widths[i] / all * width, height, -widths[i] / 2, -cell.foot, widths[i], cell.height);
      const at = dancers[i].turns[0][1];
      tip[0] += rest * (1 - film) * tips[0][at];
      tip[1] += rest * (1 - film) * tips[1][at];
      rest *= film;
    }
    const first = Math.floor(sway);
    if (crowd) for (const [n, part] of [[first, 1 - sway + first], [(first + 1) % count, sway - first]]) {
      c.globalAlpha = rest * part;
      if (rest * part < .002) continue;
      c.drawImage(crowd, (n % across * (widths[0] + widths[1]) + i * widths[0]) * k, Math.floor(n / across) * l, widths[i] * k, l, -widths[i] / 2, -cell.foot, widths[i], cell.height);
      tip[0] += rest * part * tips[0][n];
      tip[1] += rest * part * tips[1][n];
    }
    if (out) {
      // Less light from the hatch on her as well.
      c.globalCompositeOperation = 'source-atop';
      c.globalAlpha = 1;
      c.fillStyle = `rgba(10, 6, 40, ${(dark ? .36 : .1) * out})`;
      c.fillRect(room.x, room.y, room.width, room.height);
    }
    return { canvas, tip };
  }
  /** The film has the swing and the arms. The knees give a little on every beat,
      and the head comes just after: the boots stay where they are. */
  function dance(i: number, [x, y]: number[], size: number) {
    const dancer = dancers[i], { ahead, bob, heavy, boots, still: rest } = dancer;
    const { canvas: shown, tip } = picture(i, still() ? rest : pose(dancer, danced + ahead)), { width, height } = room, force = groove * (.65 + .35 * vigor) * bob;
    // How far down she is, `up` from the boots: 0 at their top, 1 at the hips, 2 at the top of the head.
    const sunk = (up: number) => {
      const beat = danced + ahead - .1 * Math.max(0, up - 1), deep = 1 - .35 * (.5 - .5 * Math.cos(Math.PI * (beat - heavy)));
      return force * deep * (.5 + .5 * Math.cos(2 * Math.PI * beat)) ** 1.3 * (7.5 * smooth(up) + 2.5 * smooth(up - 1));
    };
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    // By day the sun comes from the left. Later the light is the hatch behind
    // them, and the shadows come out towards us and away from it.
    ctx.save();
    ctx.globalAlpha *= dark ? .62 : .55;
    if (dark) ctx.transform(1, 0, -Math.max(-.6, Math.min(.6, (x - 115) / 900)), -.27, 0, -1);
    else ctx.transform(1, 0, -.42, -.12, 0, -1);
    ctx.imageSmoothingQuality = 'low';
    ctx.drawImage(flatten(i, shown), room.x, room.y, width, height);
    ctx.restore();
    // Darkest where the sole meets the snow, and no edge to it.
    for (const [at, half, up] of boots) {
      ctx.save();
      ctx.translate(at + (dark ? 0 : 3), up - 2);
      ctx.scale(half * 1.25, 5);
      const under = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      for (const [far, alpha] of [[0, .85], [.55, .7], [.8, .28], [1, 0]]) under.addColorStop(far, `rgba(${dark ? '18, 28, 92' : '52, 66, 140'}, ${alpha})`);
      ctx.fillStyle = under;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
    // Strips overlap a little, which shows if they are see-through. As they
    // fade in they are in one piece, and stand still.
    const strip = came[3] + 600 > performance.now() || force < .01 ? height : 12, k = scale();
    for (let top = 0; top < height; top += strip) {
      const down = sunk((-room.y - 58 - top) / 170), tall = Math.min(strip + 2, height - top);
      ctx.drawImage(shown, 0, top * k, width * k, tall * k, room.x, room.y + top + down, width, tall);
    }
    if (i === 1 && !still()) smoke(tip[0], tip[1] + sunk(1.9));
    ctx.restore();
  }

  const arriving = () => !still() && performance.now() - Math.max(roughed, ...came) < 600;
  /** The whole party, standing at `x`, `y`. */
  function draw(x: number, y: number, scale: number, music: Music, narrow: boolean, nearer: Nearer, lift = 0, quiet = false) {
    if (stale) void prepare();
    if (!hut && !rough) return;
    const now = performance.now(), dt = Math.min(.05, (now - last) / 1000), { beat, thump } = music;
    // Out over a second. On again faster, but not all at once.
    if (still() || !here) {
      out = quiet ? 1 : 0;
      taken = quiet && pick ? top : 0;
    }
    else out = Math.max(0, Math.min(1, out + dt / (quiet ? 1.1 : -1.25)));
    dimming = out !== (quiet ? 1 : 0) || (quiet ? !!pick && taken < top : taken > 0);
    last = now;
    here = true;
    if (arriving()) groove = 0;
    groove += ((beat === null ? 0 : 1) - groove) * (1 - Math.exp(-dt * 5));
    vigor += (music.energy - vigor) * (1 - Math.exp(-dt * 1.6));
    if (!still()) {
      follow(dt, beat, quiet);
      keep(dt, beat);
      follows(dt, beat);
    }
    ctx.save();
    // It can come late on a slow line. Then it eases in.
    const seen = (since: number) => still() ? 1 : smooth((now - since) / 500);
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.save();
    ctx.translate(-step[0], -step[1]);
    if (hut && seen(came[0]) === 1) rough = undefined;
    ctx.globalAlpha = seen(roughed || came[0]);
    if (rough) ctx.drawImage(rough, 0, 0, 1536, 1024);
    ctx.globalAlpha = seen(came[0]);
    if (hut) ctx.drawImage(hut, 0, 0);
    ctx.globalAlpha = 1;
    if (hut && out) {
      // They come on from him and outwards, and go out together.
      const on = 1 - out;
      blackout.draw(hut, hour, quiet ? smooth(out) : smooth(out * 1.5), i => quiet ? 0 : smooth((on - Math.abs(i - 3.6) * .16) * 6));
    }
    if (hut) lamps(still() ? 0 : thump);
    ctx.globalAlpha = seen(Math.max(came[1], came[2]));
    if (table && (dj || stood)) host(narrow, lift);
    ctx.globalAlpha = 1;
    if (hut) slide(now);
    ctx.restore();
    // Light from the hatch, on the snow from the foot of the wall and out.
    ctx.save();
    ctx.beginPath();
    ctx.rect(-600, -6, 1500, 260);
    ctx.clip();
    ctx.globalCompositeOperation = dark ? 'source-over' : 'soft-light';
    ctx.translate(115, -10);
    ctx.scale(1, .3);
    const spill = ctx.createRadialGradient(0, 0, 30, 0, 0, 430), force = (dark ? .42 + .1 * thump : .5 + .15 * thump) * (1 - .7 * out);
    for (const [at, alpha] of [[0, 1], [.35, .66], [.7, .2], [1, 0]]) spill.addColorStop(at, `rgba(${dark ? '236, 150, 84' : '255, 140, 40'}, ${force * alpha})`);
    ctx.fillStyle = spill;
    ctx.fillRect(-430, 0, 860, 430);
    ctx.restore();
    if (speakers && hut) {
      // Nearer to us than the hut, so they are out of the picture when we are all the way in.
      const { a, e } = ctx.getTransform(), k = nearer.scale;
      ctx.globalAlpha = seen(plugged);
      for (const one of stacks) {
        const at = { ...one, x: nearer.middle + ((narrow ? one.narrow : one.x) - nearer.middle) * k, y: one.y * k + nearer.down, size: one.size * k };
        if (e + (at.x + 130 * k) * a < 0 || e + (at.x - 130 * k) * a > ctx.canvas.width) continue;
        ground(at);
        plays(at, thump);
      }
    }
    ctx.globalAlpha = seen(came[3]);
    if (crowd || stood) for (const [i, d] of dancers.entries()) dance(i, narrow ? d.narrow : d.wide, d.size * (narrow ? fewer : 1));
    ctx.restore();
  }
  return {
    early, load, check, relight, forget, draw, hit,
    get ready() { return before || (!!hut && !!table && !!(dj || stood)); },
    /** The paintings came, but not enough of them for anyone to play. */
    get closed() { return settled && !(hut && table && (dj || stood)); },
    /** The hut is out of the picture. */
    leave() { here = false; },
    get stands() { return !!(hut || rough); },
    /** The hut as it is painted right now. */
    get painting() { return hut; },
    get arriving() { return arriving() || dimming; },
  };
}
