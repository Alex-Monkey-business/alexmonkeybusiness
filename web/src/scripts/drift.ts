import type { Painting } from './warp';

// From one picture of the freerider to the next, on the graphics card. Everything in it,
// he and his shadow and the snow he throws up, goes from where it is in the one to where it
// is in the other. The fields that know the way are made by scripts/trace-drift.py.
const [step, cell, reach, across] = [10, 60, 60, 8];
const vertex = `#version 300 es
in vec2 at; out vec2 to; uniform vec2 room;
void main() { to = at * room; gl_Position = vec4(at.x * 2. - 1., 1. - at.y * 2., 0, 1); }`;
const fragment = `#version 300 es
precision highp float;
uniform sampler2D sheet, ways; uniform vec4 one, two; uniform vec2 from, after, size, wide; uniform float pair, t;
in vec2 to; out vec4 color;
vec2 way(vec2 p, float back) {
  vec2 corner = vec2(mod(pair, ${across}.) * 2. + back, floor(pair / ${across}.)) * ${cell}.;
  return (texture(ways, (corner + clamp(p / ${step}., vec2(.5), vec2(${cell - .5}))) / wide).xy * 255. - 128.) / 127. * ${reach}.;
}
vec4 picture(vec4 place, vec2 corner, float back, float k) {
  vec2 p = to;
  for (int i = 0; i < 3; i++) p = to - k * way(p, back);
  vec2 q = p - corner, inside = step(vec2(0), q) * step(q, place.zw);
  // Never a neighbour on the sheet.
  return texture(sheet, (place.xy + clamp(q, vec2(1), place.zw - 1.)) / size) * inside.x * inside.y;
}
void main() { color = mix(picture(one, from, 0., t), picture(two, after, 1., 1. - t), t); }`;

/** number, then x, y, w, h in the sheet and on the mountain */
type Picture = number[];

export function createDrift(wide: number, unit: number) {
  let canvas = document.createElement('canvas'), gl: WebGL2RenderingContext | null = null, ready = false;
  let program: WebGLProgram, held: Painting | undefined, fields: Painting | undefined, high = 0;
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
  function hand(which: number, painting: Painting) {
    gl!.activeTexture(gl!.TEXTURE0 + which);
    gl!.deleteTexture(gl!.getParameter(gl!.TEXTURE_BINDING_2D));
    gl!.bindTexture(gl!.TEXTURE_2D, gl!.createTexture());
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR);
    gl!.pixelStorei(gl!.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !which);
    // The fields are numbers and not colours.
    gl!.pixelStorei(gl!.UNPACK_COLORSPACE_CONVERSION_WEBGL, which ? gl!.NONE : gl!.BROWSER_DEFAULT_WEBGL);
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, painting);
  }

  /** Hands the sheet over, and tells whether there is a machine to do it. */
  function take(sheet: Painting, ways: HTMLImageElement) {
    if (!ways.complete || !ways.naturalWidth) return false;
    if (gl?.isContextLost()) {
      canvas = document.createElement('canvas');
      ready = false;
    }
    if (!ready) prepare();
    if (!gl || gl.isContextLost()) return false;
    if (Math.max(sheet.width, sheet.height) > gl.getParameter(gl.MAX_TEXTURE_SIZE)) return false;
    if (fields !== ways) {
      hand(1, ways);
      gl.uniform2f(place('wide'), ways.naturalWidth, ways.naturalHeight);
      fields = ways;
    }
    if (held !== sheet) {
      hand(0, sheet);
      held = sheet;
      high = sheet.height / sheet.width * wide;
      gl.uniform2f(place('size'), wide, high);
    }
    return true;
  }

  /** `t` of the way from picture `one` to `two`, the pair `k`. Gives the canvas, how much of
      it to use, and where on the mountain it belongs. */
  function between(k: number, one: Picture, two: Picture, t: number, fine: number) {
    if (!gl || gl.isContextLost()) return;
    const left = Math.min(one[5], two[5]) - 2, top = Math.min(one[6], two[6]) - 2;
    const width = Math.max(one[5] + one[7], two[5] + two[7]) + 2 - left, height = Math.max(one[6] + one[8], two[6] + two[8]) + 2 - top;
    // One canvas big enough for all of them: a new size each time would be slow.
    const most = step * cell, w = Math.min(most, Math.ceil(width * unit * fine)), h = Math.min(most, Math.ceil(height * unit * fine));
    if (canvas.width !== most) canvas.width = canvas.height = most;
    gl.viewport(0, most - h, w, h);
    gl.uniform2f(place('room'), width * unit, height * unit);
    gl.uniform4f(place('one'), one[1], one[2], one[3], one[4]);
    gl.uniform4f(place('two'), two[1], two[2], two[3], two[4]);
    gl.uniform2f(place('from'), (one[5] - left) * unit, (one[6] - top) * unit);
    gl.uniform2f(place('after'), (two[5] - left) * unit, (two[6] - top) * unit);
    gl.uniform1f(place('pair'), k);
    gl.uniform1f(place('t'), t);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return { canvas, w, h, left, top, width, height };
  }
  return { take, between };
}
