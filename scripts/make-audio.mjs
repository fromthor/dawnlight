// Synthesizes the two loops and the waves the sunrise plays, so the app ships no third-party audio.
//   node scripts/make-audio.mjs          all of them
//   node scripts/make-audio.mjs forest   just one
// Each loop fades to silence at its ends, and the two have different lengths, so
// one loop's restart is always covered by the other.
import { writeFileSync, mkdirSync } from 'node:fs';
import { Mp3Encoder } from '@breezystack/lamejs';

const SR = 44100;
const TAU = Math.PI * 2;

function rng(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const smooth = (x) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};
const stereo = (seconds) => [
  new Float32Array(Math.round(seconds * SR)),
  new Float32Array(Math.round(seconds * SR)),
];

/** Mixes one sample generator into a stereo buffer; pan runs 0 (left) to 1 (right). */
function place(buf, start, dur, gain, pan, sample) {
  const from = Math.floor(start * SR);
  const n = Math.floor(dur * SR);
  const l = gain * Math.cos((pan * Math.PI) / 2);
  const r = gain * Math.sin((pan * Math.PI) / 2);
  for (let i = 0; i < n && from + i < buf[0].length; i++) {
    const s = sample(i / SR);
    buf[0][from + i] += s * l;
    buf[1][from + i] += s * r;
  }
}

/** Schroeder reverb: parallel damped combs into all-passes. */
function reverb(buf, { decay, damp, wet }) {
  return buf.map((dry, ch) => {
    const out = new Float32Array(dry.length);
    for (const base of [1557, 1617, 1491, 1422, 1277, 1356]) {
      const line = new Float32Array(base * 2 + ch * 46);
      let p = 0;
      let low = 0;
      for (let i = 0; i < dry.length; i++) {
        const y = line[p];
        low = y * (1 - damp) + low * damp;
        line[p] = dry[i] + low * decay;
        out[i] += y / 6;
        if (++p === line.length) p = 0;
      }
    }
    for (const len of [225, 556, 441]) {
      const line = new Float32Array(len + ch * 23);
      let p = 0;
      for (let i = 0; i < out.length; i++) {
        const y = line[p];
        const x = out[i] + y * 0.5;
        line[p] = x;
        out[i] = y - x * 0.5;
        if (++p === line.length) p = 0;
      }
    }
    for (let i = 0; i < out.length; i++) out[i] = dry[i] + out[i] * wet;
    return out;
  });
}

// ---- Forest -------------------------------------------------------------

/** One whistled note: pitch follows `freq(u)` for u in 0..1. */
function whistle(buf, rand, start, dur, freq, gain, pan, { trill = 0, depth = 0 } = {}) {
  let phase = 0;
  const breath = 0.02 + rand() * 0.02;
  place(buf, start, dur, gain, pan, (t) => {
    const u = t / dur;
    const f = freq(u) * (1 + depth * Math.sin(TAU * trill * t));
    phase += (TAU * f) / SR;
    const env = smooth(u / 0.18) * smooth((1 - u) / 0.35);
    return env * (Math.sin(phase) + 0.12 * Math.sin(2 * phase) + breath * (rand() * 2 - 1));
  });
}

const birds = {
  // Slow, fluting phrases ending in a soft twitter.
  blackbird(buf, rand, at, gain, pan) {
    let t = at;
    const notes = 4 + Math.floor(rand() * 3);
    const scale = [1650, 1850, 2080, 2200, 2470, 2780];
    for (let i = 0; i < notes; i++) {
      const a = scale[Math.floor(rand() * scale.length)];
      const b = a * (0.88 + rand() * 0.26);
      const dur = 0.14 + rand() * 0.24;
      whistle(buf, rand, t, dur, (u) => a + (b - a) * smooth(u), gain, pan, { trill: 24, depth: 0.006 });
      t += dur + 0.03 + rand() * 0.07;
    }
    for (let i = 0; i < 5; i++) {
      const f = 3600 + rand() * 1500;
      whistle(buf, rand, t, 0.05, (u) => f * (1.12 - 0.25 * u), gain * 0.35, pan);
      t += 0.065;
    }
  },
  // A run of falling notes that speeds up, with a flourish.
  chaffinch(buf, rand, at, gain, pan) {
    let t = at;
    let gap = 0.16;
    for (let i = 0; i < 11; i++) {
      const f = 4700 - i * 170;
      whistle(buf, rand, t, 0.075, (u) => f * (1.16 - 0.34 * u), gain * (0.5 + i * 0.045), pan);
      t += gap;
      gap *= 0.92;
    }
    whistle(buf, rand, t, 0.2, (u) => 2700 + 1500 * Math.sin(u * Math.PI), gain, pan);
  },
  // "Tea-cher, tea-cher".
  greatTit(buf, rand, at, gain, pan) {
    const pairs = 3 + Math.floor(rand() * 3);
    for (let i = 0; i < pairs; i++) {
      whistle(buf, rand, at + i * 0.36, 0.11, () => 4900, gain * 0.8, pan);
      whistle(buf, rand, at + i * 0.36 + 0.15, 0.15, () => 3650, gain, pan);
    }
  },
  // Thin, high, silvery cascade.
  robin(buf, rand, at, gain, pan) {
    let t = at;
    for (let i = 0; i < 9; i++) {
      const f = 3000 + rand() * 3000;
      const slide = 0.8 + rand() * 0.4;
      const dur = 0.06 + rand() * 0.14;
      whistle(buf, rand, t, dur, (u) => f * (1 + (slide - 1) * u), gain * 0.65, pan, {
        trill: 30,
        depth: rand() < 0.4 ? 0.03 : 0,
      });
      t += dur + 0.02 + rand() * 0.05;
    }
  },
  // Two low, far-off notes.
  cuckoo(buf, rand, at, gain, pan) {
    for (let i = 0; i < 3; i++) {
      whistle(buf, rand, at + i * 1.35, 0.2, (u) => 660 - 12 * u, gain, pan);
      whistle(buf, rand, at + i * 1.35 + 0.34, 0.3, (u) => 535 - 12 * u, gain * 0.9, pan);
    }
  },
};

function forest() {
  const seconds = 97;
  const rand = rng(20261222);
  const song = stereo(seconds);

  // Each bird keeps its own perch and distance.
  const cast = [
    ['blackbird', 0.3, 0.17, 7.5],
    ['chaffinch', 0.75, 0.075, 12],
    ['greatTit', 0.15, 0.06, 14],
    ['robin', 0.6, 0.075, 9.5],
    ['blackbird', 0.88, 0.055, 11],
    ['cuckoo', 0.45, 0.05, 33],
  ];
  for (const [name, pan, gain, every] of cast) {
    let t = 3 + rand() * every;
    while (t < seconds - 7) {
      birds[name](song, rand, t, gain * (0.7 + rand() * 0.5), pan);
      t += every * (0.65 + rand() * 0.8);
    }
  }
  const out = reverb(song, { decay: 0.8, damp: 0.35, wet: 0.45 });

  for (let ch = 0; ch < 2; ch++) {
    let lowA = 0;
    let lowB = 0;
    let brook = 0;
    let brook2 = 0;
    for (let i = 0; i < out[ch].length; i++) {
      const t = i / SR;
      const white = rand() * 2 - 1;
      // Leaves: band-limited noise swelling on slow, unrelated cycles.
      const gust = 0.5 + 0.3 * Math.sin(TAU * t * 0.043 + ch * 0.7) + 0.2 * Math.sin(TAU * t * 0.107 + 2);
      lowA += (white - lowA) * (0.05 + 0.07 * gust);
      lowB += (lowA - lowB) * 0.012;
      const leaves = (lowA - lowB) * 0.13 * (0.35 + gust);
      // Brook: a softer band with quick, irregular ripples.
      brook += (rand() * 2 - 1 - brook) * 0.16;
      brook2 += (brook - brook2) * 0.07;
      const ripple = 0.6 + 0.25 * Math.sin(TAU * t * 2.3 + 3 * Math.sin(t * 1.1 + ch)) + 0.15 * Math.sin(TAU * t * 5.1 + ch);
      out[ch][i] += leaves + (brook - brook2) * 0.035 * ripple;
    }
  }
  return out;
}

// ---- Music --------------------------------------------------------------

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

function music() {
  const bar = 10;
  // D major, unhurried: Dmaj9, Bm7, Gmaj9, A6sus, and round again to rest on D.
  const chords = [
    [38, 57, 61, 64, 66],
    [35, 54, 57, 62, 66],
    [31, 55, 59, 62, 69],
    [33, 52, 57, 62, 66],
    [38, 57, 61, 64, 69],
    [35, 54, 59, 62, 66],
    [31, 50, 59, 66, 69],
    [33, 52, 59, 64, 69],
    [31, 55, 59, 62, 66],
    [38, 54, 57, 62, 66],
  ];
  const seconds = bar * chords.length + 14;
  const rand = rng(511);
  const buf = stereo(seconds);

  chords.forEach((chord, c) => {
    const at = c * bar + 0.5;
    // Pads: detuned pairs that overlap the next chord.
    chord.forEach((note, i) => {
      for (const side of [-1, 1]) {
        const f = hz(note) * (1 + side * 0.0013);
        const start = rand() * TAU;
        const dur = bar + 4.5;
        const pan = 0.5 + side * (i === 0 ? 0.05 : 0.3);
        place(buf, at, dur, i === 0 ? 0.075 : 0.032, pan, (t) => {
          const env = smooth(t / 4) * smooth((dur - t) / 4.5);
          const w = TAU * f * t + start;
          const swell = 1 + 0.12 * Math.sin(TAU * 0.13 * t + i);
          return env * swell * (Math.sin(w) + 0.28 * Math.sin(2 * w) + 0.08 * Math.sin(3 * w));
        });
      }
    });
    // Soft bell notes drawn from the chord, sparse and slightly late.
    const order = [2, 4, 3, 1, 4];
    order.forEach((pick, k) => {
      if (rand() < 0.2 && k > 0) return;
      const f = hz(chord[pick] + 12);
      const when = at + 1 + k * 1.75 + rand() * 0.12;
      const gain = 0.075 * (0.7 + rand() * 0.4);
      place(buf, when, 4.5, gain, 0.3 + rand() * 0.4, (t) => {
        const env = smooth(t / 0.012) * Math.exp(-t * 1.25) * smooth((4.5 - t) / 0.6);
        const w = TAU * f * t;
        return env * (Math.sin(w) + 0.3 * Math.exp(-t * 2) * Math.sin(2 * w) + 0.1 * Math.exp(-t * 5) * Math.sin(4.01 * w));
      });
    });
  });
  return reverb(buf, { decay: 0.87, damp: 0.45, wet: 0.7 });
}

// ---- Waves --------------------------------------------------------------

/** One soft wave of air and surf that rolls across from one side to the other. */
function wave(fromLeft) {
  const seconds = 7.5; // As long as a wave in src/waves.ts takes to cross.
  const rand = rng(77);
  const buf = stereo(seconds);
  const n = buf[0].length;
  let low = 0;
  let lower = 0;
  let rumble = 0;
  let hiss = 0;
  for (let i = 0; i < n; i++) {
    const u = i / n;
    // Swells up, and draws back a little slower.
    const env = smooth(u / 0.45) * smooth((1 - u) / 0.55);
    const white = rand() * 2 - 1;
    // Opens up as it passes, then dulls again.
    const open = 0.015 + 0.11 * env * env;
    low += (white - low) * open;
    lower += (low - lower) * open;
    rumble += (white - rumble) * 0.006;
    hiss += (white - hiss) * 0.35;
    const s = env * (lower * 1.6 + rumble * 1.4 + (white - hiss) * 0.02 * env * env);
    const across = 0.04 + 0.9 * smooth(u);
    const pan = ((fromLeft ? across : 1 - across) * Math.PI) / 2;
    buf[0][i] = s * Math.cos(pan);
    buf[1][i] = s * Math.sin(pan);
  }
  return reverb(buf, { decay: 0.75, damp: 0.5, wet: 0.35 });
}

// ---- Output -------------------------------------------------------------

function finish(name, buf, { peak, fade }) {
  const n = buf[0].length;
  let max = 0;
  for (const ch of buf) {
    for (let i = 0; i < n; i++) {
      ch[i] *= smooth(i / SR / fade) * smooth((n - 1 - i) / SR / fade);
      max = Math.max(max, Math.abs(ch[i]));
    }
  }
  let sum = 0;
  const pcm = buf.map((ch) => {
    const o = new Int16Array(n);
    for (let i = 0; i < n; i++) {
      const v = (ch[i] / max) * peak;
      sum += v * v;
      o[i] = Math.round(v * 32767);
    }
    return o;
  });
  const enc = new Mp3Encoder(2, SR, 128);
  const parts = [];
  for (let i = 0; i < n; i += 1152) {
    parts.push(Buffer.from(enc.encodeBuffer(pcm[0].subarray(i, i + 1152), pcm[1].subarray(i, i + 1152))));
  }
  parts.push(Buffer.from(enc.flush()));
  const file = Buffer.concat(parts);
  mkdirSync('assets/audio', { recursive: true });
  writeFileSync(`assets/audio/${name}.mp3`, file);
  const rms = 10 * Math.log10(sum / (2 * n));
  console.log(`${name}.mp3  ${(n / SR).toFixed(1)}s  ${(file.length / 1e6).toFixed(2)} MB  rms ${rms.toFixed(1)} dBFS`);
}

const only = process.argv[2];
if (!only || only === 'forest') finish('forest', forest(), { peak: 0.85, fade: 4 });
if (!only || only === 'music') finish('music', music(), { peak: 0.8, fade: 3 });
if (!only || only === 'waves') {
  finish('wave-left', wave(true), { peak: 0.7, fade: 0.8 });
  finish('wave-right', wave(false), { peak: 0.7, fade: 0.8 });
}
