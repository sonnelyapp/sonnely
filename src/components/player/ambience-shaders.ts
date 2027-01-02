export const SMOKE_VERTEX = "attribute vec2 at; void main() { gl_Position = vec4(at, 0.0, 1.0); }"

/**
 * Smoke in the colors of the cover. The cover is only 64 pixels wide and already soft, and is read at places that
 * swirl slowly, so a whole screen costs four texture reads per pixel and no blur.
 */
export const SMOKE_FRAGMENT = `
precision highp float;
uniform vec2 size;
uniform float time, blend;
uniform sampler2D before, cover;
float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 look(vec2 p) { return mix(texture2D(before, p).rgb, texture2D(cover, p).rgb, blend); }
vec2 turned(vec2 p, float a) { return vec2(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a)); }
void main() {
  vec2 uv = gl_FragCoord.xy / size;
  vec2 p = (uv - 0.5) * vec2(size.x / size.y, 1.0);
  vec2 swirl = vec2(
    sin(p.y * 2.3 + time * 0.31) + 0.5 * sin(p.x * 3.7 - time * 0.23 + 1.7),
    cos(p.x * 1.9 - time * 0.27) + 0.5 * cos(p.y * 3.3 + time * 0.19 + 0.6)
  );
  vec3 a = look(turned(p, time * 0.045) * 0.34 + swirl * 0.13 + 0.5);
  vec3 b = look(turned(p, 2.1 - time * 0.036) * 0.46 - swirl.yx * 0.17 + 0.5);
  float fold = 0.5 + 0.5 * sin(p.x * 1.9 + p.y * 1.4 + swirl.x * 1.2 + time * 0.13);
  vec3 rgb = mix(a, b, smoothstep(0.15, 0.85, fold));

  float luma = dot(rgb, vec3(0.299, 0.587, 0.114));
  rgb = max(mix(vec3(luma), rgb, 1.5), 0.0);
  // A white cover must not wash out the text, and a black one should still glow a little
  rgb *= 0.5 / (0.42 + luma * 1.25);
  float light = 0.5 + 0.5 * sin(p.x * 1.3 - p.y * 1.1 + swirl.y * 1.5 - time * 0.17);
  rgb *= mix(0.2, 0.95, light * light);
  vec2 c = uv - vec2(0.5, 0.56);
  rgb *= 1.0 - smoothstep(0.1, 0.85, length(c * vec2(0.95, 1.15))) * 0.62;
  rgb += (grain(gl_FragCoord.xy) - 0.5) * 0.014;
  gl_FragColor = vec4(rgb, 1.0);
}`

/** Each flake finds its own place from the time, so the processor has nothing to move */
export const SNOW_VERTEX = `
precision highp float;
attribute vec4 seed;
attribute vec2 more;
uniform vec2 size;
uniform float time, unit;
varying float alpha, disc;
void main() {
  disc = step(0.975, seed.z);
  float z = mix(pow(seed.z / 0.975, 1.6), 1.0, disc);
  float radius = mix(mix(1.5, 4.4, z) * mix(0.85, 1.15, more.y), mix(9.0, 20.0, more.y), disc);
  float fall = mix(mix(13.0, 42.0, z) * mix(0.85, 1.15, more.x), mix(48.0, 70.0, more.x), disc);
  float sway = mix(4.0, 15.0, z) * sin(time * mix(0.35, 0.8, more.x) + seed.w * 6.2832);
  float wind = (sin(time * 0.11) * 60.0 + sin(time * 0.31 + 1.3) * 16.0) * mix(0.35, 1.0, z);
  vec2 box = size + 48.0;
  float down = seed.y * box.y + time * fall;
  // Comes back in at another place, so the same flakes never repeat
  float round = floor(down / box.y);
  float x = mod(seed.x * box.x + wind + sway + round * 377.0, box.x) - 24.0;
  float y = mod(down, box.y) - 24.0;
  alpha = mix(mix(0.22, 0.72, z), mix(0.04, 0.08, more.x), disc);
  gl_Position = vec4(x / size.x * 2.0 - 1.0, 1.0 - y / size.y * 2.0, 0.0, 1.0);
  gl_PointSize = radius * 2.0 * unit;
}`

/** Small flakes are soft dots. The few near ones are out of focus: a flat disc with a slightly brighter rim */
export const SNOW_FRAGMENT = `
precision mediump float;
uniform vec3 tint;
uniform float shown;
varying float alpha, disc;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float dot = pow(max(0.0, 1.0 - d), 1.7);
  float bokeh = (1.0 - smoothstep(0.55, 1.0, d)) * (0.8 + 0.3 * d * d);
  float a = alpha * shown * mix(dot, bokeh, disc);
  gl_FragColor = vec4(tint * a, a);
}`
