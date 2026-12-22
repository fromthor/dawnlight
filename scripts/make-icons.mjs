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
const stops = [
  [0, [0, 0, 0]],
  [0.3, [0.3, 0.07, 0.015]],
  [0.55, [0.93, 0.38, 0.07]],
  [0.75, [1, 0.66, 0.2]],
  [0.9, [1, 0.84, 0.46]],
  [1, [1, 0.95, 0.8]],
];
function morning(v) {
  for (let i = 1; i < stops.length; i++) {
    const [b, to] = stops[i];
    const [a, from] = stops[i - 1];
    if (v <= b || i === stops.length - 1) {
      const t = Math.min(1, (v - a) / (b - a));
      return from.map((c, k) => c + (to[k] - c) * t);
    }
  }
}
// A sun coming over the lower edge into the dark.
const sunrise = (x, y) => [...morning(Math.exp(-((Math.hypot(x - 0.5, y - 0.86) / 0.52) ** 2.2))), 1];
const clear = () => [0, 0, 0, 0];
const halfSun = (x, y) => {
  const disk = 1 - step(0.2, 0.206, Math.hypot(x - 0.5, y - 0.58));
  const above = 1 - step(0.577, 0.583, y);
  const horizon = step(0.62, 0.626, y) * (1 - step(0.65, 0.656, y)) * step(0.24, 0.246, x) * (1 - step(0.754, 0.76, x));
  return [1, 1, 1, Math.max(disk * above, horizon)];
};

for (const [name, size, pixel] of [
  ['icon', 1024, sunrise],
  ['favicon', 48, sunrise],
  ['android-icon-background', 1024, sunrise],
  ['android-icon-foreground', 1024, clear],
  ['android-icon-monochrome', 1024, halfSun],
  ['splash-icon', 64, clear],
]) {
  writeFileSync(`assets/${name}.png`, png(size, pixel));
}
