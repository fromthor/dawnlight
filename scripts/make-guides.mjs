// Draws the how-to videos that float over the phone's settings: npm run make:guides
// Needs Chrome or Edge, which does the H.264 encoding. No other video tools required.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const out = join(root, 'assets', 'guides');

// `seconds` is generous on purpose: find the item, read it, tap it, wait for the next page.
// Every video loops, so nobody is left behind.
const back = { text: 'Then swipe back to Dawnlight', seconds: 6, ui: 'home' };
const GUIDES = {
  'android-dnd': [
    { text: 'Find Dawnlight in the list and tap it', seconds: 10, ui: 'list', rows: ['Calendar', 'Dawnlight', 'Digital Wellbeing'], target: 1 },
    // Called "Allow Do Not Disturb" on older versions.
    { text: 'Turn on the switch', seconds: 7, ui: 'switch', rows: ['Allow Modes access'] },
    { text: 'Tap Allow', seconds: 7, ui: 'dialog', buttons: ['Deny', 'Allow'] },
    back,
  ],
  'android-notifications': [
    { text: 'Turn on the switch at the top', seconds: 9, ui: 'switch', rows: ['All Dawnlight notifications'] },
    back,
  ],
  'android-full-screen': [
    { text: 'Turn on the switch', seconds: 9, ui: 'switch', rows: ['Allow full-screen notifications'] },
    back,
  ],
  'ios-dnd': [
    { text: 'Tap the back arrow until you see all settings', seconds: 11, ui: 'back', rows: ['Dawnlight'] },
    { text: 'Scroll to Focus and tap it', seconds: 11, ui: 'list', rows: ['Sounds & Haptics', 'Focus', 'Screen Time'], target: 1 },
    { text: 'Tap Do Not Disturb', seconds: 8, ui: 'list', rows: ['Do Not Disturb', 'Personal', 'Sleep'], target: 0 },
    { text: 'Tap Add Schedule, then Time', seconds: 12, ui: 'list', rows: ['Add Schedule', 'Time'], target: 0, then: 1 },
    { text: 'Tap “From” and pick your bedtime', seconds: 13, ui: 'times', rows: ['From', 'To'], values: ['22:30', '07:15'], target: 0 },
    { text: 'Tap “To” and pick after sunrise', seconds: 13, ui: 'times', rows: ['From', 'To'], values: ['22:30', '07:15'], target: 1 },
    { text: 'Tap Done', seconds: 7, ui: 'done', rows: ['From', 'To'], values: ['22:30', '07:15'] },
    { text: 'Then go back to Dawnlight', seconds: 7, ui: 'home' },
  ],
};

/** Runs in the browser. */
async function record(guides) {
  const { Output, Mp4OutputFormat, BufferTarget, CanvasSource } = await import('/mediabunny.mjs');
  const W = 800;
  const H = 600;
  const FPS = 24;
  const C = { cream: '#FFE9CC', muted: '#A8957F', amber: '#FFB454', ink: '#2A1405', card: '#2A1F16', off: '#4A4038' };
  const font = new FontFace('Anton', 'url(/anton.ttf)');
  document.fonts.add(await font.load());
  const canvas = new OffscreenCanvas(W, H);
  const g = canvas.getContext('2d');

  const smooth = (x) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };
  const box = (x, y, w, h, r, fill, stroke) => {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = 7; g.stroke(); }
  };
  const write = (text, x, y, size, color, align = 'left', weight = 500) => {
    g.font = `${weight} ${size}px "Segoe UI", Roboto, Arial, sans-serif`;
    g.fillStyle = color;
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.fillText(text, x, y);
  };
  const wrap = (text, size, width) => {
    g.font = `700 ${size}px "Segoe UI", Roboto, Arial, sans-serif`;
    const lines = [''];
    for (const word of text.split(' ')) {
      const next = `${lines.at(-1)} ${word}`.trim();
      if (g.measureText(next).width > width) lines.push(word);
      else lines[lines.length - 1] = next;
    }
    return lines;
  };
  const toggle = (x, y, on) => {
    box(x, y - 32, 116, 64, 32, on > 0.5 ? C.amber : C.off);
    g.beginPath();
    g.arc(x + 32 + 52 * on, y, 25, 0, 7);
    g.fillStyle = C.cream;
    g.fill();
  };
  // A fingertip that arrives, presses, and leaves a ring behind.
  const finger = (x, y, p) => {
    if (p <= 0 || p >= 1) return;
    const arrive = smooth(p / 0.3);
    const press = p > 0.42 && p < 0.62 ? 0.8 : 1;
    if (p > 0.45) {
      g.globalAlpha = 1 - smooth((p - 0.45) / 0.45);
      g.beginPath();
      g.arc(x, y, 36 + 80 * smooth((p - 0.45) / 0.45), 0, 7);
      g.strokeStyle = C.amber;
      g.lineWidth = 9;
      g.stroke();
    }
    g.globalAlpha = 0.92 * arrive * (1 - smooth((p - 0.85) / 0.15));
    g.beginPath();
    g.arc(x + 70 * (1 - arrive), y + 90 * (1 - arrive), 38 * press, 0, 7);
    g.fillStyle = '#FFFFFF';
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.45)';
    g.lineWidth = 5;
    g.stroke();
    g.globalAlpha = 1;
  };

  const rowsAt = (count) => {
    const h = count > 2 ? 104 : 118;
    return Array.from({ length: count }, (_, i) => ({ y: 226 + i * (h + 12), h }));
  };
  const draw = (step, index, total, t) => {
    g.fillStyle = '#0B0705';
    g.fillRect(0, 0, W, H);
    // Instruction
    g.beginPath();
    g.arc(74, 98, 46, 0, 7);
    g.fillStyle = C.amber;
    g.fill();
    g.font = '52px Anton';
    g.fillStyle = C.ink;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(index + 1), 74, 102);
    const lines = wrap(step.text, 54, W - 180);
    lines.forEach((line, i) => write(line, 146, 98 + (i - (lines.length - 1) / 2) * 64, 54, C.cream, 'left', 700));

    // The tap comes after there has been time to read, and repeats once if there is room.
    const s = step.seconds;
    const tapAt = Math.min(3, s * 0.35);
    const tap = (t - tapAt) / 2;
    const again = (t - tapAt - Math.max(3.4, (s - tapAt) / 2)) / 2;
    const pressed = tap > 0.5;
    const tapping = tap < 1 ? tap : again;
    const glow = 0.55 + 0.45 * Math.sin(t * 4);

    if (step.ui === 'list' || step.ui === 'times' || step.ui === 'done') {
      const second = step.then != null && t > s / 2;
      const target = second ? step.then : step.target;
      rowsAt(step.rows.length).forEach(({ y, h }, i) => {
        const hit = i === target;
        g.globalAlpha = hit || step.ui !== 'list' ? 1 : 0.5;
        box(40, y, W - 80, h, 26, C.card);
        const icon = step.rows[i] === 'Dawnlight' ? 78 : 0;
        if (icon) {
          const sun = g.createRadialGradient(108, y + h / 2 + 34, 4, 108, y + h / 2 + 34, 72);
          sun.addColorStop(0, '#FFF0C4');
          sun.addColorStop(0.45, '#FFAA33');
          sun.addColorStop(0.75, '#E0560F');
          sun.addColorStop(1, '#2A0C04');
          g.beginPath();
          g.arc(108, y + h / 2, 34, 0, 7);
          g.fillStyle = sun;
          g.fill();
        }
        write(step.rows[i], 80 + icon, y + h / 2, 46, C.cream);
        if (step.values) write(step.values[i], W - 84, y + h / 2, 46, hit ? C.amber : C.muted, 'right', 600);
        g.globalAlpha = 1;
        if (hit) {
          g.globalAlpha = glow;
          box(40, y, W - 80, h, 26, null, C.amber);
          g.globalAlpha = 1;
          const half = second ? (t - s / 2 - 1.5) / 2 : tapping;
          finger(step.values ? W / 2 - 40 : W - 210, y + h / 2 + 8, step.then != null && !second ? tap : half);
        }
      });
      if (step.ui === 'done') {
        g.globalAlpha = glow;
        box(W - 230, 486, 190, 78, 26, null, C.amber);
        g.globalAlpha = 1;
        write('Done', W - 135, 525, 46, C.amber, 'center', 700);
        finger(W - 135, 532, tapping);
      }
    } else if (step.ui === 'switch') {
      const lines2 = wrap(step.rows[0], 46, W - 330);
      const h = 190;
      box(40, 262, W - 80, h, 30, C.card);
      lines2.forEach((line, i) => write(line, 80, 262 + h / 2 + (i - (lines2.length - 1) / 2) * 56, 46, C.cream));
      toggle(W - 196, 262 + h / 2, smooth((tap - 0.5) / 0.15));
      g.globalAlpha = pressed ? 0.3 : glow;
      box(W - 214, 262 + h / 2 - 50, 152, 100, 50, null, C.amber);
      g.globalAlpha = 1;
      finger(W - 138, 262 + h / 2 + 6, tap);
    } else if (step.ui === 'dialog') {
      box(80, 216, W - 160, 330, 40, C.card);
      write('Allow Dawnlight?', 130, 290, 46, C.cream, 'left', 600);
      box(130, 344, 440, 18, 9, C.off);
      box(130, 380, 330, 18, 9, C.off);
      write(step.buttons[0], 330, 482, 46, C.muted, 'center');
      write(step.buttons[1], 570, 482, 48, C.amber, 'center', 700);
      g.globalAlpha = glow;
      box(482, 440, 176, 84, 42, null, C.amber);
      g.globalAlpha = 1;
      finger(570, 492, tapping);
    } else if (step.ui === 'back') {
      box(40, 226, W - 80, 330, 30, C.card);
      write('‹', 100, 280, 110, C.amber, 'center', 600);
      write(step.rows[0], W / 2, 290, 46, C.cream, 'center', 600);
      box(80, 366, W - 160, 62, 18, C.off);
      box(80, 446, W - 160, 62, 18, C.off);
      g.globalAlpha = glow;
      g.beginPath();
      g.arc(100, 290, 52, 0, 7);
      g.strokeStyle = C.amber;
      g.lineWidth = 7;
      g.stroke();
      g.globalAlpha = 1;
      finger(100, 298, tapping);
    } else {
      // Back in the app, with its own light around the edges.
      const light = g.createRadialGradient(W / 2, 390, 60, W / 2, 390, 330);
      light.addColorStop(0, '#0B0705');
      light.addColorStop(0.62, '#3A1A08');
      light.addColorStop(1, '#F08A2C');
      g.save();
      g.beginPath();
      g.roundRect(150, 216, W - 300, 340, 40);
      g.clip();
      g.fillStyle = light;
      g.fillRect(150, 216, W - 300, 340);
      g.restore();
      g.font = '92px Anton';
      g.fillStyle = C.cream;
      g.textAlign = 'center';
      g.fillText('Dawnlight', W / 2, 392);
    }

    // How long is left on this step, and how far through they are.
    for (let i = 0; i < total; i++) {
      const w = (W - 80 - (total - 1) * 10) / total;
      const x = 40 + i * (w + 10);
      box(x, H - 22, w, 10, 5, C.off);
      const done = i < index ? 1 : i === index ? t / s : 0;
      if (done > 0) box(x, H - 22, Math.max(10, w * done), 10, 5, C.amber);
    }
    // Fade between steps.
    const fade = Math.min(smooth(t / 0.3), smooth((s - t) / 0.3));
    g.globalAlpha = 1 - fade;
    g.fillStyle = '#0B0705';
    g.fillRect(0, 180, W, H - 205);
    g.globalAlpha = 1;
  };

  for (const [name, steps] of Object.entries(guides)) {
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
    const source = new CanvasSource(canvas, { codec: 'avc', bitrate: 400_000, keyFrameInterval: 2, hardwareAcceleration: 'prefer-software' });
    output.addVideoTrack(source, { frameRate: FPS });
    await output.start();
    let frame = 0;
    for (const [index, step] of steps.entries()) {
      for (let i = 0; i < step.seconds * FPS; i++) {
        draw(step, index, steps.length, i / FPS);
        await source.add(frame++ / FPS, 1 / FPS);
      }
      draw(step, index, steps.length, Math.min(3, step.seconds * 0.35) + 1.1);
      const still = await canvas.convertToBlob({ type: 'image/png' });
      await fetch(`/still/${name}-${index + 1}.png`, { method: 'POST', body: still });
    }
    await output.finalize();
    await fetch(`/video/${name}.mp4`, { method: 'POST', body: output.target.buffer });
  }
  await fetch('/end', { method: 'POST' });
}

const files = {
  '/': ['text/html', `<!doctype html><meta charset="utf-8"><script type="module">(${record})(${JSON.stringify(GUIDES)}).catch((e) => fetch('/error', { method: 'POST', body: String(e.stack ?? e) }))</script>`],
  '/mediabunny.mjs': ['text/javascript', readFileSync(join(root, 'node_modules/mediabunny/dist/bundles/mediabunny.mjs'))],
  '/anton.ttf': ['font/ttf', readFileSync(join(root, 'node_modules/@expo-google-fonts/anton/400Regular/Anton_400Regular.ttf'))],
};
const browser = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].find((path) => path && existsSync(path));
if (!browser) throw new Error('Set CHROME to the path of Chrome or Edge.');

mkdirSync(out, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), 'dawnlight-guides-'));
const stills = process.env.STILLS;
let chrome;
const finish = (code) => {
  server.close();
  chrome.once('exit', () => {
    rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    process.exit(code);
  });
  chrome.kill();
};
const server = createServer(async (request, response) => {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const body = Buffer.concat(chunks);
  const [, kind, name] = request.url.split('/');
  if (request.method === 'GET') {
    const [type, content] = files[request.url] ?? [];
    response.writeHead(content ? 200 : 404, { 'content-type': type ?? 'text/plain' }).end(content);
    return;
  }
  response.end();
  if (kind === 'video') {
    writeFileSync(join(out, name), body);
    console.log(`${name}  ${Math.round(body.length / 1024)} KB`);
  } else if (kind === 'still' && stills) writeFileSync(join(stills, name), body);
  else if (kind === 'error') { console.error(String(body)); finish(1); }
  else if (kind === 'end') finish(0);
});
server.listen(0, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${server.address().port}/`;
  chrome = spawn(browser, ['--headless=new', `--user-data-dir=${profile}`, '--no-first-run', url], { stdio: 'ignore' });
});
