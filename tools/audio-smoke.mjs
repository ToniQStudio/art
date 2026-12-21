// Ambient-music smoke test for art! (Chrome CDP, no dependencies).
// Usage: node tools/audio-smoke.mjs [baseUrl]
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';

const BASE = process.argv[2] || 'http://127.0.0.1:8123';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9800 + (process.pid % 400);
const OUT = new URL('../.shots/', import.meta.url);
await fs.mkdir(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
  '--no-first-run', '--autoplay-policy=no-user-gesture-required',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=/tmp/art-audio-smoke-${Date.now()}`, 'about:blank',
], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 100; i += 1) {
  try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch { /* wait */ }
  await sleep(150);
}
const target = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0;
const pending = new Map();
const errors = [];
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) {
    const p = pending.get(m.id); pending.delete(m.id);
    if (m.error) p.reject(new Error(m.error.message)); else p.resolve(m.result);
  }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(m.params.entry.text);
});
const send = (method, params = {}) => {
  const i = ++id; ws.send(JSON.stringify({ id: i, method, params }));
  return new Promise((resolve, reject) => pending.set(i, { resolve, reject }));
};
await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
async function evaluate(expression, awaitPromise = false) {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise });
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
  return res.result.value;
}
const report = {};
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: `${BASE}/` });
await sleep(2500);

report.catalog = await evaluate(`(() => {
  const d = window.ART; const ids = new Set(d.music.tracks.map(t => t.id));
  const bad = d.paintings.filter(p => !ids.has(p.music));
  return { paintings: d.paintings.length, tracks: d.music.tracks.length, gallery: d.music.gallery.length,
    bad: bad.length, used: new Set(d.paintings.map(p => p.music)).size };
})()`);
report.initial = await evaluate(`({ state: Ambient.state, enabled: Ambient.enabled, mood: Ambient.mood, track: Ambient.track?.id || null })`);

async function visit(hash, wait = 1600) {
  await evaluate(`location.hash = ${JSON.stringify(hash)}`);
  await sleep(wait);
}
const checks = [];
for (const key of ['baroque-silence', 'twentieth-abstract', 'medieval-action', 'renaissance-lyric']) {
  const p = await evaluate(`(() => { const p = window.ART.paintings.find(p => p.music === ${JSON.stringify(key)}); return p ? p.id : null; })()`);
  if (!p) { checks.push({ key, painting: null, skipped: true }); continue; }
  await visit(`#/painting/${p}`, 1500);
  checks.push(await evaluate(`({ key: ${JSON.stringify(key)}, painting: ${JSON.stringify(p)}, track: Ambient.track?.id || null, mood: Ambient.mood, state: Ambient.state, t: Ambient.volume > 0 ? 1 : 0 })`));
}
report.mappings = checks;

await visit('#/painting/giotto-kiss', 1600);
report.paintingBefore = await evaluate(`({ hash: location.hash, track: Ambient.track?.id || null, state: Ambient.state, volume: +Ambient.volume.toFixed(2) })`);
const hasPlay = await evaluate(`!!document.getElementById('playBtn') && !document.getElementById('playBtn').disabled`);
if (hasPlay) {
  await evaluate(`document.getElementById('playBtn').click()`);
  await sleep(1800);
  report.watchDucked = await evaluate(`({ open: !document.getElementById('watch').hidden, state: Ambient.state, track: Ambient.track?.id || null, volume: +Ambient.volume.toFixed(2), ducked: Ambient.volume < 0.6 })`);
  await evaluate(`document.getElementById('watchClose').click()`);
  await sleep(1600);
  report.afterClose = await evaluate(`({ open: !document.getElementById('watch').hidden, state: Ambient.state, track: Ambient.track?.id || null, volume: +Ambient.volume.toFixed(2) })`);
}
await evaluate(`document.getElementById('soundToggle').click()`);
await sleep(1200);
report.soundOff = await evaluate(`({ enabled: Ambient.enabled, state: Ambient.state, stored: localStorage.getItem('art.sound'), pressed: document.getElementById('soundToggle').getAttribute('aria-pressed') })`);
await evaluate(`document.getElementById('soundToggle').click()`);
await sleep(1600);
report.soundOn = await evaluate(`({ enabled: Ambient.enabled, state: Ambient.state, stored: localStorage.getItem('art.sound'), pressed: document.getElementById('soundToggle').getAttribute('aria-pressed'), track: Ambient.track?.id || null })`);
await send('Page.navigate', { url: `${BASE}/music.html` });
await sleep(900);
report.credits = await evaluate(`({ h1: document.querySelector('h1')?.textContent, rows: document.querySelectorAll('.credit-row').length, over: document.documentElement.scrollWidth - innerWidth })`);
report.errors = errors;
await fs.writeFile(new URL('audio-report.json', OUT), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
ws.close(); chrome.kill();
if (errors.length) process.exitCode = 1;
