// A light wind through the painted trees. The painting is bent on the graphics
// card, row by row: the tops give a little, the snow at their feet not at all.
type Painting = HTMLCanvasElement | HTMLImageElement;

const vertex = `#version 300 es
in vec2 at; out vec2 uv;
void main() { uv = vec2(at.x, 1. - at.y); gl_Position = vec4(at * 2. - 1., 0, 1); }`;
const fragment = `#version 300 es
precision highp float;
uniform sampler2D trees; uniform float time, amount;
in vec2 uv; out vec4 color;
void main() {
  float up = clamp((.92 - uv.y) / .9, 0., 1.);
  // Slow gusts from the right, the way the steam from the cup is carried.
  float gust = .5 + .32 * sin(time * .43 + uv.x * 3.1) + .18 * sin(time * .19 + uv.x * 1.7 + 2.);
  float bend = gust * (.62 + .38 * sin(time * 1.25 + uv.x * 9.));
  float needles = sin(time * 2.1 + uv.x * 71. + uv.y * 38.) * sin(time * 1.3 - uv.x * 29. + uv.y * 57.);
  vec2 from = uv;
  from.x += amount * (.0044 * pow(up, 1.6) * bend + .0005 * sqrt(up) * gust * needles);
  from.y += amount * .0011 * sqrt(up) * gust * needles;
  color = texture(trees, from);
}`;

export function createWind() {
  const canvas = document.createElement('canvas');
  let gl: WebGL2RenderingContext | null = null, ready = false, source: Painting | undefined;
  let time: WebGLUniformLocation | null, amount: WebGLUniformLocation | null;

  function prepare() {
    ready = true;
    gl = canvas.getContext('webgl2', { antialias: false, depth: false });
    if (!gl) return;
    const program = gl.createProgram()!;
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
    time = gl.getUniformLocation(program, 'time');
    amount = gl.getUniformLocation(program, 'amount');
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  }

  /** The trees as they stand right now, `width` pixels across. */
  return (trees: Painting, strength: number, width: number): Painting => {
    if (strength <= 0) return trees;
    if (!ready) prepare();
    if (!gl || gl.isContextLost()) return trees;
    if (source !== trees) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, trees);
      gl.generateMipmap(gl.TEXTURE_2D);
      source = trees;
    }
    const across = Math.round(Math.min(2172, width)), down = Math.round(across / 3);
    if (canvas.width !== across || canvas.height !== down) {
      canvas.width = across;
      canvas.height = down;
      gl.viewport(0, 0, across, down);
    }
    gl.uniform1f(time, performance.now() / 1000 % 6000);
    gl.uniform1f(amount, strength);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return canvas;
  };
}
