import type { Painting } from './warp';

// Moves a painting by its joints, on the graphics card. The painting is cut into a few
// pieces, each piece is a grid of points, and every point follows the joints near it. So
// a knee can bend and a sleeve can swing, and there is never a cut to see.

export type Point = readonly [number, number];
/** A piece of the sheet: where it lies there, and how it is laid out as a grid. */
export interface Piece { x: number; y: number; width: number; height: number; across: number; down: number }

const vertex = `#version 300 es
in vec2 at, from; out vec2 uv; uniform vec2 size, sheet;
void main() { uv = from / sheet; gl_Position = vec4(at.x / size.x * 2. - 1., 1. - at.y / size.y * 2., 0, 1); }`;
const fragment = `#version 300 es
precision highp float;
uniform sampler2D painting; uniform float shade; in vec2 uv; out vec4 color;
void main() { vec4 c = texture(painting, uv); color = vec4(c.rgb * shade, c.a); }`;

/** Where `p` goes when each of `joints` goes to the same place in `there`: turned and moved
    with the ones close by, and never stretched more than it has to be. */
export function follow([x, y]: Point, joints: readonly Point[], there: readonly Point[]): Point {
  let all = 0, px = 0, py = 0, qx = 0, qy = 0;
  const weights = joints.map(([jx, jy], i) => {
    const w = 1 / (((jx - x) ** 2 + (jy - y) ** 2) ** 1.5 + 1);
    all += w;
    px += w * jx; py += w * jy;
    qx += w * there[i][0]; qy += w * there[i][1];
    return w;
  });
  px /= all; py /= all; qx /= all; qy /= all;
  let cos = 0, sin = 0;
  weights.forEach((w, i) => {
    const ax = joints[i][0] - px, ay = joints[i][1] - py, bx = there[i][0] - qx, by = there[i][1] - qy;
    cos += w * (ax * bx + ay * by);
    sin += w * (ax * by - ay * bx);
  });
  const long = Math.hypot(cos, sin) || 1, dx = x - px, dy = y - py;
  return [qx + (cos * dx - sin * dy) / long, qy + (sin * dx + cos * dy) / long];
}

export function createPuppet() {
  let canvas = document.createElement('canvas'), gl: WebGL2RenderingContext | null = null, ready = false;
  let program: WebGLProgram, held: Painting | undefined, buffer: WebGLBuffer | null;
  const places = new Map<string, WebGLUniformLocation | null>();
  const place = (name: string) => {
    if (!places.has(name)) places.set(name, gl!.getUniformLocation(program, name));
    return places.get(name)!;
  };

  function prepare() {
    ready = true;
    held = undefined;
    places.clear();
    // Where it would be slow, the painting cut in two does better.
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
    buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (const [i, name] of ['at', 'from'].entries()) {
      const at = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 16, i * 8);
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  /** Hands the sheet over, and tells whether there is a machine to do it. */
  function take(sheet: Painting) {
    if (gl?.isContextLost()) {
      canvas = document.createElement('canvas');
      ready = false;
    }
    if (!ready) prepare();
    if (!gl || gl.isContextLost()) return false;
    if (held === sheet) return true;
    gl.deleteTexture(gl.getParameter(gl.TEXTURE_BINDING_2D));
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
    gl.generateMipmap(gl.TEXTURE_2D);
    held = sheet;
    return true;
  }

  /** Starts a new picture, `width` × `height` of the sheet's pixels, `scale` of the screen's to each. */
  function begin(width: number, height: number, scale: number, sheetWidth: number, sheetHeight: number) {
    const w = Math.round(width * scale), h = Math.round(height * scale);
    // Room for the largest so far: a new size every time would be slow.
    if (canvas.width < w || canvas.height < h) {
      canvas.width = Math.max(canvas.width, w);
      canvas.height = Math.max(canvas.height, h);
    }
    gl!.viewport(0, canvas.height - h, w, h);
    gl!.clear(gl!.COLOR_BUFFER_BIT);
    gl!.uniform2f(place('size'), width, height);
    gl!.uniform2f(place('sheet'), sheetWidth, sheetHeight);
    return { canvas, w, h };
  }

  /** One piece, with each of its points where `to` says. */
  function draw(piece: Piece, to: (x: number, y: number) => Point, shade = 1) {
    const { across, down } = piece, points: Point[] = [], from: Point[] = [], data = new Float32Array(across * down * 24);
    for (let j = 0; j <= down; j++) for (let i = 0; i <= across; i++) {
      const x = i / across * piece.width, y = j / down * piece.height;
      from.push([piece.x + x, piece.y + y]);
      points.push(to(x, y));
    }
    let n = 0;
    for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) {
      const a = j * (across + 1) + i, c = a + across + 1;
      for (const k of [a, a + 1, c, a + 1, c + 1, c]) {
        data[n++] = points[k][0]; data[n++] = points[k][1];
        data[n++] = from[k][0]; data[n++] = from[k][1];
      }
    }
    gl!.uniform1f(place('shade'), shade);
    gl!.bufferData(gl!.ARRAY_BUFFER, data, gl!.DYNAMIC_DRAW);
    gl!.drawArrays(gl!.TRIANGLES, 0, n / 4);
  }
  return { take, begin, draw };
}
