/**
 * One light in the middle of the screen: the glow that is the menu's button, and the
 * sunrise that grows out of it.
 * The dither matters: without it, gradients this dark break into visible bands.
 */
export const GLOW_SHADER = `
uniform float2 size;
// 0 is the menu's glow, 1 fills the screen.
uniform float progress;
// Makes it bigger or smaller, as it breathes and is touched. 1 is its usual size.
uniform float swell;
// How bright it is. 0 is black.
uniform float level;
// 0 to 1 as it goes out from the inside, starting in the middle.
uniform float dying;
uniform float time;
// Where on the edge the wave starts, from -1 to 1 across and down.
uniform float2 origin;
// The same for the one that comes to meet it.
uniform float2 rival;
// How far they have come, from 0 where they start to 1 at the opposite edge, and how strong
// each of the two is.
uniform float3 wave;
// A glow never changes its colours on the menu. Instead a new one is born inside the old one,
// which dies around it. 0 is the moment of birth, and at 1 only the new one is left.
uniform float fresh;
// How much of the old one was there at that moment.
uniform float before;
// The new one and the old one: 0 is light and dark blue, 1 is the sunrise's colours. Only a
// sunrise goes from one to the other.
uniform float2 warm;
// The same two: each has a number that gives it a shape of its own.
uniform float2 seed;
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

// A single ring that spreads from "start" through the middle and out the other side, a little
// ragged. Gives which way it pushes, how bright its crest is, and how deep the dip behind it.
float4 ring(float2 spot, float2 start, float strength) {
  float2 away = spot - start;
  float2 outward = away / max(length(away), 0.001);
  float ahead = length(away) - wave.x * length(start) * 2.2
    + 0.24 * (noise(away * 1.7 + time * 0.5) - 0.5);
  // Aimed at the middle, and fading off to the sides.
  float aim = strength * smoothstep(0.25, 0.85, dot(outward, -normalize(start)));
  float behind = ahead + 0.2;
  return float4(
    outward * aim * exp(-5.0 * ahead * ahead),
    aim * exp(-45.0 * ahead * ahead),
    aim * exp(-30.0 * behind * behind));
}

// A few thin wisps that trail off the glow, each one curling and as long as it likes.
// "q" is the distance from the middle, where 1 is about where the glow has faded.
float wisps(float2 toward, float q, float t, float own) {
  float curl = 1.5 * (noise(toward * 1.3 + float2(q * 0.9 - t * 0.16, t * 0.11) + 7.0 + own) - 0.5) * q;
  float2 dir = float2(
    toward.x * cos(curl) - toward.y * sin(curl),
    toward.x * sin(curl) + toward.y * cos(curl));
  float n = noise(dir * 2.1 + float2(t * 0.10, -t * 0.08) + 23.0 + own);
  // Bright only along a line, and thinner the farther out it gets.
  float line = pow(1.0 - abs(2.0 * n - 1.0), 3.0 + 4.0 * q);
  // Only some of them show at a time.
  float some = smoothstep(0.38, 0.62, noise(dir * 1.4 + float2(-t * 0.07, t * 0.09) + 47.0 + own));
  float reach = 0.9 + 0.9 * noise(dir * 1.6 + float2(t * 0.14, t * 0.12) + 71.0 + own);
  return line * some * exp(-pow(q / reach, 2.0));
}

// One glow. "big" is its size and "bright" its brightness. "hollow" opens it up from the inside,
// from 0 to 1, and "roll" is how bright the crest and how deep the dip that roll over it are.
// The alpha is how much light there is, of any colour.
float4 shine(float2 xy, float own, float warmth, float big, float bright, float hollow, float2 roll) {
  float narrow = min(size.x, size.y) * 0.5;
  float2 uv = xy / size;

  // Two currents bend each other, so the light sways and never repeats.
  float t = time * TEMPO;
  float2 cell = uv * float2(1.8, 3.2) + own;
  float2 bend = float2(
    noise(cell + float2(t * 0.17, -t * 0.11)),
    noise(cell + float2(-t * 0.13, t * 0.19) + 17.0)) - 0.5;
  float sway = noise(cell * 1.2 + bend * 1.3 + float2(-t * 0.10, t * 0.23));
  float ripple = noise(cell * 2.4 + bend * 1.4 + float2(t * 0.31, -t * 0.21));
  float dance = (sway - 0.5) + 0.35 * (ripple - 0.5);

  // Grows slowly for most of the sunrise, then opens up until it covers the corners.
  float around = length(xy - size * 0.5) / narrow;
  float straight = around;
  around = max(0.0, around + dance * mix(0.62, 0.80, progress));
  float far = length(size * 0.5) / narrow;
  float spread = 0.44 * big + 0.46 * progress + (far * 1.6 - 0.9) * pow(progress, 4.0);
  float body = exp(-pow(around / spread, mix(1.35, 3.0, progress)));
  // A soft, misshapen glow, most intense in the middle, with a few wisps trailing off it.
  // They melt into it as the sunrise fills the screen.
  float q = straight / spread;
  float2 toward = (xy - size * 0.5) / narrow / max(straight, 0.001);
  // Lopsided: it bulges one way and caves in another, and that slowly wanders around.
  float bulge = noise(toward * 0.9 + float2(t * 0.09, -t * 0.07) + 11.0 + own) - 0.5;
  // The middle itself stays whole.
  float loose = smoothstep(0.0, 0.7, q);
  float glow = exp(-pow(max(0.0, q + 1.1 * dance * loose) / (0.72 + 0.75 * bulge * loose), 1.25));
  float flare = 1.0 - (1.0 - glow) * (1.0 - 0.55 * wisps(toward, q, t, own) * smoothstep(0.35, 0.85, q));
  float v = bright * mix(flare, body, smoothstep(0.25, 0.80, progress));

  // It floats in the black. On the menu it never reaches the edge, and in a sunrise only
  // once it has grown that far.
  float grown = 1.0 + (spread - 0.44 * big) / 0.44;
  v *= 1.0 - smoothstep(0.45 * grown, 0.92 * grown, straight);

  // Later in a sunrise some of it spills over the rest of the screen, with black drifting through.
  float patches = noise(cell * 0.9 + bend * 1.6 + float2(t * 0.16, -t * 0.13) + 59.0);
  float spill = 0.26 * smoothstep(0.15, 0.6, progress) * bright * smoothstep(0.30, 0.85, patches) * exp(-0.28 * around);
  v = 1.0 - (1.0 - v) * (1.0 - spill);

  // A wave is the glow's own light, gathered into a bright crest with a deeper dip behind it.
  // The dip is what shows once everything is bright. In the black there is nothing to gather.
  v *= 1.0 - 0.42 * roll.y;
  v = min(1.0, v * (1.0 + 0.8 * roll.x));

  // Pushed out by the one that is born inside.
  v *= 1.0 - smoothstep(-0.35, 0.35, mix(-0.35, 1.9, hollow) - q + 0.5 * dance);

  // The dark that opens up as it dies.
  float rim = 0.25 + 0.75 * dying;
  v *= 1.0 - smoothstep(-rim, rim, mix(-rim, far + 0.2 + rim, dying) - around);

  float hue = noise(cell * 0.75 + bend * 0.7 + float2(t * 0.09, t * 0.07) + 41.0);
  // A small glow still shows several colours side by side.
  hue = clamp(0.5 + (hue - 0.5) * mix(2.3, 1.35, smoothstep(0.0, 0.5, progress)) + 0.10 * (ripple - 0.5), 0.0, 1.0);
  // Reaches some places well before others.
  float late = smoothstep(0.2, 0.8, noise(cell * 1.1 + bend + float2(-t * 0.08, t * 0.12) + 83.0));
  float turn = clamp(warmth * 1.7 - 0.7 * late, 0.0, 1.0);
  return float4(daybreak(v, hue, turn), v);
}

half4 main(float2 point) {
  float narrow = min(size.x, size.y) * 0.5;
  float2 spot = (point - size * 0.5) / narrow;
  float4 one = ring(spot, origin * size * 0.5 / narrow, wave.y);
  float4 other = ring(spot, rival * size * 0.5 / narrow, wave.z);
  // It flares up where the two hit each other.
  float2 roll = float2(
    min(1.3, one.z + other.z + 1.5 * one.z * other.z),
    max(one.w, other.w));
  float2 xy = point - 0.38 * (one.xy + other.xy) * narrow;

  float4 young = shine(xy, seed.x, warm.x, swell * mix(0.12, 1.0, fresh), level * min(1.0, 2.5 * fresh), 0.0, roll);
  float3 c = young.rgb;
  if (fresh < 1.0) {
    float4 old = shine(xy, seed.y, warm.y,
      swell * before * (1.0 + 0.35 * fresh), level * before * (1.0 - fresh * fresh), fresh, roll);
    // The young one outshines it, since blue and orange on top of each other turn gray.
    c = 1.0 - (1.0 - c) * (1.0 - old.rgb * (1.0 - smoothstep(0.0, 0.5, young.a)));
  }

  float grain = hash(point) + hash(point + 71.7) - 1.0;
  c += grain * (1.2 / 255.0) * smoothstep(0.0, 0.02, max(c.r, max(c.g, c.b)));
  c = clamp(c, 0.0, 1.0);
  return half4(half3(c), 1.0);
}
`;
