import { lull } from './lull';

// The DJ and the dancers move little from one picture to the next, so their sheets are
// sent as small films and laid out as sheets here. Each film has the picture on top and,
// under it, how solid he is. The file is the length of its head, the head, and then the
// packets. Made by scripts/pack-film.py. A browser that can't do it gets the sheets.
interface Head { width: number; height: number; across: number; down: number; sizes: number[]; pieces: number[][][] }

const fragment = `#version 300 es
precision highp float;
uniform sampler2D film; in vec2 uv; out vec4 color;
void main() {
  float a = clamp((texture(film, vec2(uv.x, .5 + uv.y * .5)).g - .02) / .96, 0., 1.);
  color = vec4(texture(film, vec2(uv.x, uv.y * .5)).rgb * a, a);
}`;
const vertex = `#version 300 es
in vec2 at; out vec2 uv;
void main() { uv = at; gl_Position = vec4(at.x * 2. - 1., 1. - at.y * 2., 0, 1); }`;

/** One picture of the film at a time, with nothing behind it. */
function createCutter() {
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { antialias: false, depth: false, failIfMajorPerformanceCaveat: true });
  if (!gl) return;
  const program = gl.createProgram()!;
  for (const [kind, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(program, 'at');
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  // Pixel for pixel, or the two halves run into each other.
  for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
  return {
    canvas,
    get lost() { return gl.isContextLost(); },
    cut(picture: VideoFrame, across: number, down: number) {
      if (canvas.width !== across || canvas.height !== down) [canvas.width, canvas.height] = [across, down];
      gl.viewport(0, 0, across, down);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
}
let cutter: ReturnType<typeof createCutter>, able = 'VideoDecoder' in window;

/** The sheet in the film at `url`, or nothing if it can't be had. `gone` tells that
    nobody waits for it any more. */
export async function develop(url: string, priority: 'high' | 'low', gone: () => boolean): Promise<HTMLCanvasElement | undefined> {
  if (!able) return;
  let decoder: VideoDecoder | undefined;
  const reel: VideoFrame[] = [];
  try {
    if (!cutter || cutter.lost) cutter = createCutter();
    const setup: VideoDecoderConfig = {
      codec: 'vp09.00.21.08', optimizeForLatency: false,
      colorSpace: { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false },
    };
    // In software if there is a choice: chips are made for films, not for stamps.
    let ways = (['prefer-software', 'no-preference'] as const).map(hardwareAcceleration => ({ ...setup, hardwareAcceleration }));
    const fit = await Promise.all(ways.map(way => VideoDecoder.isConfigSupported(way).then(({ supported }) => supported, () => false)));
    ways = ways.filter((_, i) => fit[i]);
    if (!cutter || !ways.length) return void (able = false);

    const answer = await fetch(url, { priority });
    if (!answer.ok) return;
    const file = await answer.arrayBuffer(), size = new DataView(file).getUint32(0, true);
    const { width, height, across, down, sizes, pieces }: Head = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, size)));
    await lull();
    const sheet = document.createElement('canvas');
    [sheet.width, sheet.height] = [width, height];
    const c = sheet.getContext('2d')!;

    let failed = false, wake = () => {}, sent = 0, done = 0, from = 4 + size;
    decoder = new VideoDecoder({
      output(picture) { reel.push(picture); wake(); },
      error() { failed = true; wake(); },
    });
    decoder.configure(ways[0]);
    while (done < sizes.length) {
      // A few at a time, so neither the memory nor the scroll notices.
      while (sent < sizes.length && sent - done < 16) {
        decoder.decode(new EncodedVideoChunk({ type: sent ? 'delta' : 'key', timestamp: sent * 40000, data: new Uint8Array(file, from, sizes[sent]) }));
        from += sizes[sent++];
        if (sent === sizes.length) decoder.flush().catch(() => { failed = true; wake(); });
      }
      if (!reel.length) await new Promise<void>(go => {
        const late = setTimeout(() => { failed = true; go(); }, 4000);
        wake = () => { clearTimeout(late); go(); };
      });
      if (failed) able = false;
      if (failed || gone() || cutter.lost) return;
      const since = performance.now();
      while (reel.length && performance.now() - since < 6) {
        const picture = reel.shift()!;
        cutter.cut(picture, across, down);
        picture.close();
        for (const [x, y, w, h, left, top] of pieces[done]) {
          c.clearRect(x, y, w, h);
          c.drawImage(cutter.canvas, left, top, w, h, x, y, w, h);
        }
        done++;
      }
      // Whatever else there is to do comes in between.
      await new Promise(go => setTimeout(go));
      await lull();
    }
    return sheet;
  } catch {
    // The net may be better next time, but a film it can't read stays that way.
    if (decoder) able = false;
    return;
  } finally {
    for (const picture of reel) picture.close();
    if (decoder && decoder.state !== 'closed') decoder.close();
    if (cutter) cutter.canvas.width = cutter.canvas.height = 1;
  }
}
