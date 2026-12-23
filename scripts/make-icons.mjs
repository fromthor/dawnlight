// Draws the app icons: node scripts/make-icons.mjs
import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

function png(size, pixel) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const rgba = pixel((x + 0.5) / size, (y + 0.5) / size);
      rgba.forEach((v, i) => (raw[y * (size * 4 + 1) + 1 + x * 4 + i] = Math.round(Math.min(1, Math.max(0, v)) * 255)));
    }
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const step = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const along = (stops, v) => {
  for (let i = 1; i < stops.length; i++) {
    const [b, to] = stops[i];
    const [a, from] = stops[i - 1];
    if (v > b && i < stops.length - 1) continue;
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return from.map((c, k) => c + (to[k] - c) * t);
  }
};

// Warm at the horizon, through rose and violet, to blue at the top of the sky.
const SKY = [
  [0.0, [1, 0.42, 0.1]],
  [0.18, [1, 0.52, 0.12]],
  [0.31, [1, 0.4, 0.22]],
  [0.38, [0.95, 0.34, 0.46]],
  [0.45, [0.6, 0.38, 0.92]],
  [0.51, [0.22, 0.5, 1]],
  [0.7, [0.1, 0.38, 1]],
];

// Ice in the air bends red the least, so a halo is red on the side of the sun.
const RAINBOW = [
  [0.0, [1, 0.2, 0.14]],
  [0.2, [1, 0.58, 0.1]],
  [0.36, [1, 0.92, 0.25]],
  [0.52, [0.3, 0.95, 0.4]],
  [0.68, [0.1, 0.8, 1]],
  [0.84, [0.25, 0.4, 1]],
  [1.0, [0.6, 0.25, 1]],
];

/** One soft round glow in the middle of the dark, with the colours of a sunrise in it. */
function sunrise(x, y) {
  const dx = x - 0.5;
  const dy = y - 0.5;
  const r = Math.hypot(dx, dy);
  const light = Math.exp(-((r / 0.31) ** 3));
  let color = along(SKY, Math.hypot(dx * 0.85, y - 0.76)).map((c) => c * light);
  const over = (top, amount) => (color = color.map((c, k) => c + (top[k] - c) * amount));
  // A piece of a halo, only up where the sky is cool and dark enough to show it.
  const across = (r - 0.215) / 0.095;
  const fromTop = Math.atan2(dx, -dy);
  const arc = 0.72 * Math.exp(-((fromTop / 0.95) ** 4)) * Math.exp(-(((across - 0.5) / 0.52) ** 6));
  over(along(RAINBOW, Math.min(1, Math.max(0, across))), arc);
  over([1, 0.74, 0.32], 0.8 * Math.exp(-((r / 0.16) ** 2)));
  over([1, 0.95, 0.78], 0.9 * Math.exp(-((r / 0.095) ** 2)));
  return [...color, 1];
}
/** Android only shows the middle two thirds of an adaptive icon. */
const adaptive = (draw) => (x, y) => draw(0.5 + (x - 0.5) * 1.5, 0.5 + (y - 0.5) * 1.5);
const clear = () => [0, 0, 0, 0];
const sun = (x, y) => [1, 1, 1, Math.exp(-((Math.hypot(x - 0.5, y - 0.5) / 0.25) ** 4))];

for (const [name, size, pixel] of [
  ['icon', 1024, sunrise],
  ['favicon', 48, sunrise],
  ['android-icon-background', 1024, adaptive(sunrise)],
  ['android-icon-foreground', 1024, clear],
  ['android-icon-monochrome', 1024, adaptive(sun)],
  ['splash-icon', 64, clear],
]) {
  writeFileSync(`assets/${name}.png`, png(size, pixel));
}
