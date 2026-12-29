import type { Painting } from './warp';

// Carries one painted picture over into the next on the graphics card. Every part of
// him goes from where it is in the one to where it is in the other, so he is in
// motion at any place in the scroll and not only where there is a picture.
const vertex = `#version 300 es
in vec2 at; out vec2 to; uniform vec4 box;
void main() { to = box.xy + at * box.zw; gl_Position = vec4(at.x * 2. - 1., 1. - at.y * 2., 0, 1); }`;
// `ways` has a field for each pair, there and back, `across` pairs to a row, and in its
// blue where his leg and ski are. The far leg is the near one once more behind him, held
// at the hip and moved by itself.
const fragment = `#version 300 es
precision highp float;
uniform sampler2D sheet, ways; uniform vec4 one, two; uniform vec2 from, after, size, wide; uniform float pair, across, t;
uniform vec4 leg, board; uniform vec2 hip, sole, near, far;
in vec2 to; out vec4 color;
const vec2 field = vec2(124., 90.);
vec3 look(vec2 p, float back) {
  vec2 cell = vec2(mod(pair, across) * 2. + back, floor(pair / across));
  vec2 q = (cell * field + clamp(p / 10., vec2(.5), field - .5)) / wide;
  return texture(ways, q).xyz;
}
vec2 way(vec2 p, float back) { return (look(p, back).xy * 255. - 127.5) / 127.5 * 80.; }
vec4 piece(vec2 to, vec4 cell, vec2 corner, float back, float k, bool only) {
  vec2 p = to;
  for (int i = 0; i < 2; i++) p = to - k * way(p, back);
  vec2 q = p - corner;
  // Taken from the whole sheet, so the size is told by hand, and never from a neighbour.
  vec2 inside = step(vec2(0), q) * step(q, cell.zw);
  vec4 found = texture(sheet, (cell.xy + clamp(q, vec2(1), cell.zw - 1.)) / size) * inside.x * inside.y;
  return only ? found * smoothstep(.3, .7, look(p, back).z) : found;
}
vec4 him(vec2 to, bool only) {
  // Mostly one of them is enough.
  float m = smoothstep(.38, .62, t);
  if (m <= 0.) return piece(to, one, from, 0., t, only);
  if (m >= 1.) return piece(to, two, after, 1., 1. - t, only);
  return mix(piece(to, one, from, 0., t, only), piece(to, two, after, 1., 1. - t, only), m);
}
// The ski lies flat in the sheet and is bent here: up at both ends, and with a spring in it.
// In how: how much it gives, and how much of its face we see.
vec4 plank(vec2 to, vec2 how) {
  float s = (to.x - 550. - 18.) / 283., a = abs(s), end = max(0., a - .35) / .65, tip = s < 0. ? 26. : 14.;
  if (a > 1.) return vec4(0);
  float high = tip * end * end + how.x * 32. * s * s, lean = (3.08 * tip * end + how.x * 64. * a) / 283.;
  float face = 60. * how.y * sqrt(1. + lean * lean);
  float y = to.y - 860. - (sole.x + sole.y * (to.x - 588.)) + high - face * .16;
  vec4 edge = board + vec4(1, 1, -2, -2);
  vec2 q = edge.xy + vec2(s * .5 + .5, 0) * edge.zw;
  float v = y / face + .5, low = (y - 4.5) / face + .5;
  vec4 top = v < 0. || v > 1. ? vec4(0) : texture(sheet, (q + vec2(0, v * edge.w)) / size);
  // Its side, in the dark of its middle.
  float side = low < 0. || low > 1. ? 0. : texture(sheet, (q + vec2(0, low * edge.w)) / size).a;
  vec4 dark = texture(sheet, (board.xy + board.zw * vec2(.5, .4)) / size);
  return top + vec4(dark.rgb * .55, 1.) * side * (1. - top.a);
}
void main() {
  color = him(to, false);
  if (color.a > .99) return;
  color += plank(to, near) * (1. - color.a);
  if (color.a > .99 || to.y < hip.y - 170.) return;
  vec2 there = hip + mat2(leg) * (to - hip);
  vec4 other = him(there, true);
  other += plank(there, far) * (1. - other.a);
  // It is in his shade.
  color += vec4(other.rgb * vec3(.76, .76, .81), other.a) * (1. - color.a);
}`;

export type Cell = number[];
/** Two by two, column by column: from the far leg back to the near one, round the hip. */
export type Leg = [number, number, number, number];
/** How much each ski gives, and how much of its face we see. */
export type Skis = { near: [number, number], far: [number, number], sole: [number, number], board: number[] };

export function createMorph(wide: number) {
  let canvas = document.createElement('canvas'), gl: WebGL2RenderingContext | null = null, ready = false, high = 0;
  let program: WebGLProgram, held: Painting | undefined, fields: Painting | undefined;
  const places = new Map<string, WebGLUniformLocation | null>();
  const place = (name: string) => {
    if (!places.has(name)) places.set(name, gl!.getUniformLocation(program, name));
    return places.get(name)!;
  };

  function prepare() {
    ready = true;
    held = fields = undefined;
    places.clear();
    // Where it would be slow, the pictures as they are do better.
    gl = canvas.getContext('webgl2', { antialias: false, depth: false, failIfMajorPerformanceCaveat: true });
    if (!gl) return;
    program = gl.createProgram()!;
    for (const [kind, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(kind)!;
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return void (gl = null);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(program, 'at');
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1i(place('ways'), 1);
  }

  function hand(unit: number, painting: Painting, smooth: boolean) {
    gl!.activeTexture(gl!.TEXTURE0 + unit);
    gl!.bindTexture(gl!.TEXTURE_2D, gl!.createTexture());
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, smooth ? gl!.LINEAR_MIPMAP_LINEAR : gl!.LINEAR);
    gl!.pixelStorei(gl!.UNPACK_PREMULTIPLY_ALPHA_WEBGL, smooth);
    // The fields are numbers and not colours.
    gl!.pixelStorei(gl!.UNPACK_COLORSPACE_CONVERSION_WEBGL, smooth ? gl!.BROWSER_DEFAULT_WEBGL : gl!.NONE);
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, painting);
    if (smooth) gl!.generateMipmap(gl!.TEXTURE_2D);
  }

  /** Hands the sheet over, and tells whether there is a machine to do it. */
  function take(sheet: Painting, ways: HTMLImageElement) {
    if (gl?.isContextLost()) {
      canvas = document.createElement('canvas');
      ready = false;
    }
    // One more try with each new sheet: right after a loss there may be no machine.
    if (!ready || (!gl && held !== sheet)) {
      if (ready) canvas = document.createElement('canvas');
      prepare();
    }
    if (!gl || gl.isContextLost()) {
      held = sheet;
      return false;
    }
    if (fields !== ways) {
      hand(1, ways, false);
      gl.uniform2f(place('wide'), ways.naturalWidth, ways.naturalHeight);
      gl.uniform1f(place('across'), Math.round(ways.naturalWidth / 248));
      fields = ways;
    }
    if (held !== sheet) {
      gl.activeTexture(gl.TEXTURE0);
      const old = gl.getParameter(gl.TEXTURE_BINDING_2D);
      hand(0, sheet, true);
      gl.deleteTexture(old);
      held = sheet;
      high = sheet.height / sheet.width * wide;
      gl.uniform2f(place('size'), wide, high);
    }
    return true;
  }

  /** `t` of the way from picture `one` to `two`, the pair `k`, `scale` pixels to one of
      the sheet's. Gives the canvas and where its corner belongs. */
  function between(k: number, one: Cell, two: Cell, t: number, scale: number, leg: Leg, hip: [number, number], skis: Skis) {
    if (!gl || gl.isContextLost()) return;
    const left = Math.min(one[4], two[4]) - 104, top = Math.min(one[5], two[5]) - 6;
    const width = Math.max(one[4] + one[2], two[4] + two[2], 302) + 6 - left, height = Math.max(one[5] + one[3], two[5] + two[3]) + 136 - top;
    // One canvas big enough for all of them: a new size each time would be slow.
    const w = 980, h = 760;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    // Only as much of it as he takes up.
    const across = Math.min(w, Math.ceil(width * scale)), down = Math.min(h, Math.ceil(height * scale));
    gl.viewport(0, h - down, across, down);
    // The fields have their corner here, with his skis at 0.
    const x = 550, y = 860;
    gl.uniform4f(place('box'), left + x, top + y, across / scale, down / scale);
    gl.uniform4f(place('one'), one[0], one[1], one[2], one[3]);
    gl.uniform4f(place('two'), two[0], two[1], two[2], two[3]);
    gl.uniform2f(place('from'), one[4] + x, one[5] + y);
    gl.uniform2f(place('after'), two[4] + x, two[5] + y);
    gl.uniform4f(place('leg'), ...leg);
    gl.uniform2f(place('hip'), hip[0] + x, hip[1] + y);
    gl.uniform4f(place('board'), skis.board[0], skis.board[1], skis.board[2], skis.board[3]);
    gl.uniform2f(place('sole'), ...skis.sole);
    gl.uniform2f(place('near'), ...skis.near);
    gl.uniform2f(place('far'), ...skis.far);
    gl.uniform1f(place('pair'), k);
    gl.uniform1f(place('t'), t);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return { canvas, left, top, across, down, width: across / scale, height: down / scale };
  }
  return { take, between };
}
