/**
 * Light entering from the screen edges. `progress` 0 is black; 1 fills the screen.
 * The dither matters: without it, gradients this dark break into visible bands.
 */
export const GLOW_SHADER = `
uniform float2 size;
uniform float progress;
uniform float time;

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

// Black, ember, orange, amber, yellow, warm daylight.
float3 morning(float v) {
  float3 c = mix(float3(0.0), float3(0.27, 0.095, 0.02), smoothstep(0.0, 0.22, v));
  c = mix(c, float3(0.94, 0.49, 0.12), smoothstep(0.12, 0.52, v));
  c = mix(c, float3(1.0, 0.70, 0.27), smoothstep(0.40, 0.70, v));
  c = mix(c, float3(1.0, 0.84, 0.46), smoothstep(0.62, 0.85, v));
  return mix(c, float3(1.0, 0.95, 0.80), smoothstep(0.82, 1.0, v));
}

half4 main(float2 xy) {
  float2 uv = xy / size;
  float2 n = abs(uv * 2.0 - 1.0);

  // Early on, an even rim measured in pixels; later, a rounded shape that closes on the centre.
  float narrow = min(size.x, size.y) * 0.5;
  float2 edge = (1.0 - n) * size * 0.5 / narrow;
  float blend = 0.35;
  float h = clamp(0.5 + 0.5 * (edge.y - edge.x) / blend, 0.0, 1.0);
  float rim = mix(edge.y, edge.x, h) - blend * h * (1.0 - h);
  float round = 1.0 - pow(pow(n.x, 3.0) + pow(n.y, 3.0), 1.0 / 3.0);
  float depth = mix(rim, round, smoothstep(0.1, 0.7, progress));

  float2 cell = uv * float2(2.2, 3.4);
  float drift = noise(cell + float2(time * 0.05, -time * 0.035))
              + 0.5 * noise(cell * 2.1 + float2(-time * 0.06, time * 0.045));
  depth = max(0.0, depth + (drift - 0.75) * 0.22 * (1.0 - 0.6 * progress));

  float reach = 0.10 + 0.55 * progress + 2.4 * pow(progress, 3.0);
  float strength = pow(progress, 0.65);
  float v = strength * exp(-pow(depth / reach, mix(1.0, 1.6, progress)));

  float3 c = morning(v);
  float grain = hash(xy) + hash(xy + 71.7) - 1.0;
  c += grain * (1.2 / 255.0) * smoothstep(0.0, 0.02, v);
  return half4(half3(clamp(c, 0.0, 1.0)), 1.0);
}
`;
