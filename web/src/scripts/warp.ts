// Bends a painting on the graphics card, so what moves stays one painted piece.
export type Painting = HTMLCanvasElement | HTMLImageElement;

const vertex = `#version 300 es
in vec2 at; out vec2 uv;
void main() { uv = vec2(at.x, 1. - at.y); gl_Position = vec4(at * 2. - 1., 0, 1); }`;

/** `body` is the fragment shader, with the paintings as `one` and `two`. */
export function createWarp(body: string) {
  let canvas = document.createElement('canvas');
  const places = new Map<string, WebGLUniformLocation | null>(), sources: Painting[] = [], textures: WebGLTexture[] = [];
  let gl: WebGL2RenderingContext | null = null, ready = false, program: WebGLProgram;

  function prepare() {
    ready = true;
    gl = canvas.getContext('webgl2', { antialias: false, depth: false });
    if (!gl) return;
    program = gl.createProgram()!;
    const fragment = `#version 300 es
precision highp float;
uniform sampler2D one, two; in vec2 uv; out vec4 color;
${body}`;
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
    gl.uniform1i(gl.getUniformLocation(program, 'two'), 1);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  }

  /** The bent painting, or nothing on a machine that can't do it. */
  return (paintings: Painting[], width: number, height: number, values: Record<string, number>): Painting | undefined => {
    if (gl?.isContextLost()) {
      // A phone may take it away while you are elsewhere. Start over.
      canvas = document.createElement('canvas');
      ready = false;
      places.clear();
      sources.length = textures.length = 0;
    }
    if (!ready) prepare();
    if (!gl || gl.isContextLost()) return;
    paintings.forEach((painting, i) => {
      if (sources[i] === painting) return;
      gl!.activeTexture(gl!.TEXTURE0 + i);
      gl!.bindTexture(gl!.TEXTURE_2D, textures[i] ??= gl!.createTexture()!);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR_MIPMAP_LINEAR);
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, painting);
      gl!.generateMipmap(gl!.TEXTURE_2D);
      sources[i] = painting;
    });
    width = Math.round(width);
    height = Math.round(height);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }
    for (const [name, value] of Object.entries(values)) {
      if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name));
      gl.uniform1f(places.get(name)!, value);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return canvas;
  };
}
