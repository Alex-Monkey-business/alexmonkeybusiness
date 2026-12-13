// The height fields are shared with Relieff. World axes are east, north and
// altitude in metres, with the Matterhorn summit at (0, 0, 4478).
const terrain = `
uniform sampler2D dem, alps;

float elevation(vec2 p) {
  vec2 q = vec2(p.x, -p.y);
  vec2 local = q + vec2(4048., 4326.);
  vec2 border = min(local, 8000. - local);
  float distanceIn = min(border.x, border.y);
  // Linear sampling works because unpacking the two colour bytes is linear.
  vec2 bytes = vec2(256., 1.) * 255.;
  float nearHeight = 1500. + dot(textureLod(dem, local / 8000., 0.).rg, bytes) * .25;
  if (distanceIn > 300.) return nearHeight;
  float farHeight = dot(textureLod(alps, q / 40000. + .5, 0.).rg, bytes) * .5;
  return mix(farHeight, nearHeight, smoothstep(0., 300., distanceIn));
}
const vec3 light = vec3(.89, -.32, .52);
`;

const vertex = `#version 300 es
precision highp float;
${terrain}
uniform vec3 eye, rightAxis, forward;
uniform vec2 lens, summit;
uniform float grid;
out vec3 world;
out float shade;

void main(){
  // Concentrate vertices near the summit. One continuous mesh from the
  // foreground to the outer ranges avoids seams between levels of detail.
  vec2 uv = vec2(mod(float(gl_VertexID), grid), floor(float(gl_VertexID) / grid));
  vec2 p = 880. * sinh((uv / (grid - 1.) * 2. - 1.) * 3.81);
  world = vec3(p, elevation(p));
  vec3 v = world - eye;
  vec3 up = cross(rightAxis, forward);
  float depth = dot(v, forward);
  gl_Position = vec4(vec2(dot(v,rightAxis),dot(v,up)) * lens + depth * summit, depth * 1.002 - 64., depth);

  // Broad cast shadows on the opposite side of the ridges.
  float horizon = 0.;
  for (float i = 50.; i < 3500.; i *= 1.67) {
    horizon = max(horizon, (elevation(p + i * light.xy) - world.z) / i);
  }
  shade = smoothstep(light.z - .1, light.z + .1, horizon);
}`;

const fragment = `#version 300 es
precision highp float;
${terrain}
uniform sampler2D ortho, poster;
uniform vec3 eye;
in vec3 world;
in float shade;
out vec4 color;

void main(){
  vec2 p = world.xy;
  float range = distance(eye, world);
  float e = clamp(.00145 * range, 7.8, 85.);
  vec2 d = vec2(e, 0.);
  vec3 n = normalize(vec3(elevation(p-d.xy) - elevation(p+d.xy),
                          elevation(p-d.yx) - elevation(p+d.yx), 2.*e));
  vec2 uv = (vec2(p.x,-p.y) + vec2(1400.,1800.)) / 3100.;
  vec2 border = min(uv, 1.-uv);
  vec2 photo = mix(vec2(.5,0.), texture(ortho,uv).rg, smoothstep(0.,.05,min(border.x,border.y)));
  float grain = fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))) - .5;
  // Sample small areas of paint from the original illustration, anchored
  // in world space. The grain, brushwork and snow follow the actual ridges.
  vec2 brush = (p * vec2(1., -1.) + world.z * vec2(.26,.57)) * .00135;
  vec2 tile = abs(fract(brush)*2.-1.);
  vec3 cream = texture(poster, vec2(.285,.87) + tile * vec2(.146,.109)).rgb;
  vec3 blue = texture(poster, vec2(.545,.399) + tile * vec2(.063,.13)).rgb;
  vec3 streak = texture(poster, vec2(.425,.424) + abs(fract(brush*.57)*2.-1.) * vec2(.103,.107)).rgb;
  float fleck = streak.r - .76 + (photo.x - .5) * 1.5;
  float slope = n.z + .29*fleck + .25*photo.y + .045*grain;
  float snow = smoothstep(.465,.57,slope) * smoothstep(1900.,2750.,world.z);
  float sun = dot(n,normalize(light)) + .23*fleck;
  float lit = smoothstep(.08,.19,sun) * (1.-shade);
  vec3 rock = mix(vec3(.36,.27,.32),vec3(.84,.61,.42),clamp(.38+sun*.55+fleck,.0,1.));
  vec3 lightFace = mix(rock, mix(cream,streak,.19), snow);
  vec3 shadow = mix(blue*.74, mix(blue,vec3(.58,.655,.87),.54),snow);
  vec3 ink = mix(shadow,lightFace,lit);
  ink *= .93 + .13 * floor(sun*4.+.5)/4. + .12*(photo.x-.5);
  float haze = smoothstep(5500.,21000.,range);
  ink = mix(ink,vec3(.53,.65,.91),.68*haze);
  color = vec4(ink + .078*grain,1.);
}`;

async function mapPixels(name: string) {
  const response = await fetch('/hero/matterhorn-' + name + '.webp', {priority: 'low'});
  if (!response.ok) throw new Error('Missing Matterhorn data: ' + name);
  return createImageBitmap(await response.blob(), {colorSpaceConversion: 'none'});
}

export async function prepareFlight(canvas: HTMLCanvasElement, poster: HTMLImageElement) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true });
  if (!gl) return null;
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || 'Flight shader failed');
  gl.useProgram(program);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const eye = uniform('eye'), forward = uniform('forward'), right = uniform('rightAxis'), lens = uniform('lens');
  const maps = await Promise.all(['dem','far','ortho'].map(mapPixels));
  maps.forEach((map, index) => {
    gl.activeTexture(gl.TEXTURE0 + index);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, map);
    map.close();
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.uniform1i(uniform(['dem','alps','ortho'][index]), index);
  });

  gl.activeTexture(gl.TEXTURE3);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, poster);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.uniform1i(uniform('poster'), 3);
  const summit = uniform('summit');
  const n = matchMedia('(pointer: coarse)').matches ? 321 : 481;
  const indices = new Uint32Array((2*n+1)*(n-1));
  let k = 0;
  for (let row = 0; row < n-1; row++) {
    for (let i = row*n; i < (row+1)*n; i++) {
      indices[k++] = i;
      indices[k++] = i+n;
    }
    indices[k++] = 0xffffffff; // WebGL2 fixed primitive restart
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  gl.uniform1f(uniform('grid'),n);
  gl.enable(gl.DEPTH_TEST);

  return (t: number, width: number, height: number, x: number, y: number, run: number, aperture: number) => {
    const scale = Math.min(devicePixelRatio, 1.5, Math.sqrt(1800000 / (width * height)));
    const w = Math.round(width * scale), h = Math.round(height * scale);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0,0,w,h);
    }
    // Ease into the ridge from the valley, keeping the peak in frame.
    const angle = Math.PI * (.29 - .056*t);
    const east = Math.sin(angle), north = Math.cos(angle);
    const radius = (6800 - 1500*run) * (1-t) + 1470*t;
    const altitude = 3040 + 1250*t;
    const down = Math.atan2(altitude - 4478, radius);
    const focal = (3.55 - 1.15*t) * Math.min(1, Math.sqrt(w/h)) * aperture;
    gl.uniform2f(summit, 2*x-1, 1-2*y);
    gl.uniform3f(eye, radius*east, radius*north, altitude);
    gl.uniform3f(right, -north, east, 0);
    gl.uniform3f(forward, -east*Math.cos(down), -north*Math.cos(down), -Math.sin(down));
    gl.uniform2f(lens, focal*h/w, focal);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLE_STRIP, indices.length, gl.UNSIGNED_INT, 0);
  };
}
