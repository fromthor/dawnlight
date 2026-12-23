/**
 * One light: the glow around the menu's button, and the
 * sunrise that grows out of it.
 * The dither matters: without it, gradients this dark break into visible bands.
 */
export const GLOW_SHADER = `
uniform float2 size;
// Where the light comes from: the middle of the button.
uniform float2 centre;
// 0 is the button's glow, 1 fills the screen.
uniform float progress;
// How bright it is. 0 is black.
uniform float level;
// 0 to 1 as it goes out from the inside, starting at the button.
uniform float dying;
uniform float time;
// 0 is light and dark blue, 1 is the sunrise's colours.
uniform float awake;
// A haze around the title: how far down it is, half its width, and how bright. 0 is none.
uniform float3 title;

// How fast the light dances. It doesn't affect how fast the morning arrives.
const float TEMPO = 3.5;

float hash(float2 p) {
  float3 q = fract(float3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float noise(float2 p) {
  float2 i = floor(p);
  float2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + float2(1.0, 0.0)), f.x),
    mix(hash(i + float2(0.0, 1.0)), hash(i + float2(1.0, 1.0)), f.x),
    f.y);
}

// Black, a deep shade, a full colour, a pale tint: one strand of the sunrise.
float3 strand(float v, float3 deep, float3 full, float3 pale) {
  float3 c = mix(float3(0.0), deep, smoothstep(0.0, 0.22, v));
  c = mix(c, full, smoothstep(0.12, 0.55, v));
  return mix(c, pale, smoothstep(0.50, 0.90, v));
}

// "hue" picks the strand, from violet to gold.
float3 morning(float v, float hue) {
  float3 violet = strand(v, float3(0.17, 0.04, 0.15), float3(0.76, 0.32, 0.56), float3(1.0, 0.74, 0.68));
  float3 rose = strand(v, float3(0.25, 0.05, 0.07), float3(0.96, 0.39, 0.36), float3(1.0, 0.72, 0.56));
  float3 orange = strand(v, float3(0.27, 0.095, 0.02), float3(0.97, 0.48, 0.12), float3(1.0, 0.77, 0.42));
  float3 gold = strand(v, float3(0.27, 0.12, 0.02), float3(1.0, 0.68, 0.20), float3(1.0, 0.90, 0.54));
  float3 c = mix(violet, rose, smoothstep(0.0, 0.36, hue));
  c = mix(c, orange, smoothstep(0.22, 0.62, hue));
  c = mix(c, gold, smoothstep(0.48, 0.92, hue));
  return mix(c, float3(1.0, 0.95, 0.80), 0.85 * smoothstep(0.80, 1.0, v));
}

// Light blue and dark blue.
float3 night(float v, float hue) {
  float3 dark = strand(v, float3(0.01, 0.03, 0.15), float3(0.06, 0.18, 0.66), float3(0.18, 0.40, 0.92));
  float3 light = strand(v, float3(0.02, 0.09, 0.19), float3(0.22, 0.60, 0.96), float3(0.68, 0.90, 1.0));
  return mix(dark, light, smoothstep(0.25, 0.75, hue));
}

// The blue light stays while the warm one grows over it, then dies away underneath.
// The warm one leads with violet and rose, since blue and orange make a dull beige.
float3 daybreak(float v, float hue, float turn) {
  float3 cool = night(v * (1.0 - smoothstep(0.25, 0.80, turn)), hue);
  float3 warm = morning(v * smoothstep(0.0, 0.75, turn), hue * mix(0.35, 1.0, smoothstep(0.45, 1.0, turn)));
  return 1.0 - (1.0 - cool) * (1.0 - warm);
}

half4 main(float2 xy) {
  float2 uv = xy / size;
  float narrow = min(size.x, size.y) * 0.5;

  // Two currents bend each other, so the light sways and never repeats.
  float t = time * TEMPO;
  float2 cell = uv * float2(1.8, 3.2);
  float2 bend = float2(
    noise(cell + float2(t * 0.17, -t * 0.11)),
    noise(cell + float2(-t * 0.13, t * 0.19) + 17.0)) - 0.5;
  float sway = noise(cell * 1.2 + bend * 1.3 + float2(-t * 0.10, t * 0.23));
  float ripple = noise(cell * 2.4 + bend * 1.4 + float2(t * 0.31, -t * 0.21));
  float dance = (sway - 0.5) + 0.35 * (ripple - 0.5);

  // Shaped like the button at first. Grows slowly for most of the sunrise, then opens
  // up until it covers the corners.
  float2 off = xy - centre;
  float around = length(float2(max(abs(off.x) - narrow * 0.3, 0.0), off.y)) / narrow;
  around = max(0.0, around + dance * mix(0.30, 0.80, progress));
  float far = length(max(centre, size - centre)) / narrow;
  float spread = 0.36 + 0.5 * progress + (far * 1.6 - 0.86) * pow(progress, 4.0);
  float v = level * exp(-pow(around / spread, mix(1.35, 3.0, progress)));

  // A faint spill over the rest of the screen, with black drifting through it. Kept dim,
  // so the text on it stays easy to read.
  float patches = noise(cell * 0.9 + bend * 1.6 + float2(t * 0.16, -t * 0.13) + 59.0);
  float spill = 0.26 * level * smoothstep(0.30, 0.85, patches) * exp(-0.28 * around);
  v = 1.0 - (1.0 - v) * (1.0 - spill);

  // The dark that opens up behind it.
  float rim = 0.25 + 0.75 * dying;
  v *= 1.0 - smoothstep(-rim, rim, mix(-rim, far + 0.2 + rim, dying) - around);

  float hue = noise(cell * 0.75 + bend * 0.7 + float2(t * 0.09, t * 0.07) + 41.0);
  hue = clamp(0.5 + (hue - 0.5) * 1.35 + 0.10 * (ripple - 0.5), 0.0, 1.0);
  // Reaches some places well before others.
  float late = smoothstep(0.2, 0.8, noise(cell * 1.1 + bend + float2(-t * 0.08, t * 0.12) + 83.0));
  float turn = clamp(awake * 1.7 - 0.7 * late, 0.0, 1.0);
  float3 c = daybreak(v, hue, turn);

  // Cool on the left and warm on the right, and as uneven as the rest of the light.
  if (title.z > 0.0) {
    float2 from = (xy - float2(size.x * 0.5, title.x)) / title.y;
    float2 warp = float2(
      noise(from * 1.1 + float2(t * 0.21, -t * 0.15) + 7.0),
      noise(from * 1.1 + float2(-t * 0.17, t * 0.19) + 29.0)) - 0.5;
    float2 bent = from + warp * float2(1.3, 1.1);
    float haze = title.z * exp(-pow(length(bent * float2(0.62, 1.05)), 1.8));
    haze *= 0.45 + 0.75 * noise(from * 1.6 + warp + float2(t * 0.12, t * 0.16) + 53.0);
    float side = from.x + warp.x * 0.8;
    float3 cool = mix(float3(0.10, 0.42, 1.0), float3(0.36, 0.26, 1.0), smoothstep(-0.9, 0.1, side));
    float3 warm = mix(float3(0.95, 0.30, 0.45), float3(1.0, 0.55, 0.15), smoothstep(0.0, 0.8, side));
    float3 light = mix(cool, warm, smoothstep(-0.65, 0.65, side)) * haze;
    c = 1.0 - (1.0 - c) * (1.0 - light);
  }
  float grain = hash(xy) + hash(xy + 71.7) - 1.0;
  c += grain * (1.2 / 255.0) * smoothstep(0.0, 0.02, max(c.r, max(c.g, c.b)));
  c = clamp(c, 0.0, 1.0);
  return half4(half3(c), 1.0);
}
`;
