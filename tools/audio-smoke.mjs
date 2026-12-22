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
async function waitFor(expression, timeout = 12000, interval = 200) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (await evaluate(expression)) return true;
    await sleep(interval);
  }
  return false;
}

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
for (const key of ['baroque-silence', 'twentieth-abstract', 'renaissance-lyric']) {
  const p = await evaluate(`(() => { const p = window.ART.paintings.find(p => p.music === ${JSON.stringify(key)}); return p ? p.id : null; })()`);
  if (!p) { checks.push({ key, painting: null, skipped: true }); continue; }
  await visit(`#/painting/${p}`, 1500);
  const before = await evaluate(`({ mood: Ambient.mood, track: Ambient.track?.id || null, state: Ambient.state })`);
  await evaluate(`document.getElementById('playBtn').click()`);
  await waitFor(`Ambient.track && Ambient.mood === ${JSON.stringify(key)}`, 15000);
  await sleep(300);
  const during = await evaluate(`({ open: !document.getElementById('watch').hidden, mood: Ambient.mood, track: Ambient.track?.id || null, state: Ambient.state })`);
  await evaluate(`document.getElementById('watchClose').click()`);
  await waitFor(`Ambient.mood === 'gallery' && Ambient.state === 'running'`, 9000);
  const after = await evaluate(`({ open: !document.getElementById('watch').hidden, mood: Ambient.mood, track: Ambient.track?.id || null, state: Ambient.state })`);
  checks.push({ key, painting: p, before, during, after });
}
report.mappings = checks;

await visit('#/painting/giotto-kiss', 1600);
report.paintingBefore = await evaluate(`({ hash: location.hash, mood: Ambient.mood, track: Ambient.track?.id || null, state: Ambient.state, volume: +Ambient.volume.toFixed(2) })`);
const hasPlay = await evaluate(`!!document.getElementById('playBtn') && !document.getElementById('playBtn').disabled`);
if (hasPlay) {
  await evaluate(`document.getElementById('playBtn').click()`);
  await waitFor(`Ambient.track && Ambient.mood === 'medieval-lyric'`, 15000);
  await sleep(300);
  report.watchDucked = await evaluate(`({ open: !document.getElementById('watch').hidden, mood: Ambient.mood, state: Ambient.state, track: Ambient.track?.id || null, volume: +Ambient.volume.toFixed(2), ambientDucked: Ambient.ducked, ducked: Ambient.volume < 0.6 })`);
  await waitFor(`document.getElementById('watchStatus')?.dataset.state === 'playing'`, 12000);
  await sleep(1200);
  report.guideWithMusic = await evaluate(`({ watchState: document.getElementById('watchStatus')?.dataset.state, times: document.getElementById('watchTimes')?.textContent, mood: Ambient.mood, state: Ambient.state, track: Ambient.track?.id || null, ambientDucked: Ambient.ducked })`);
  await evaluate(`document.getElementById('watchClose').click()`);
  await waitFor(`Ambient.mood === 'gallery' && Ambient.state === 'running'`, 9000);
  report.afterClose = await evaluate(`({ open: !document.getElementById('watch').hidden, mood: Ambient.mood, state: Ambient.state, track: Ambient.track?.id || null, volume: +Ambient.volume.toFixed(2) })`);
}
report.creditsLinkOnSite = await evaluate(`!!document.querySelector('a[href="music.html"]')`);
await evaluate(`document.getElementById('soundToggle').click()`);
await sleep(1200);
report.soundOff = await evaluate(`({ enabled: Ambient.enabled, state: Ambient.state, stored: localStorage.getItem('art.sound'), pressed: document.getElementById('soundToggle').getAttribute('aria-pressed') })`);
await evaluate(`document.getElementById('soundToggle').click()`);
await waitFor(`Ambient.enabled && Ambient.state === 'running'`, 6000);
report.soundOn = await evaluate(`({ enabled: Ambient.enabled, state: Ambient.state, stored: localStorage.getItem('art.sound'), pressed: document.getElementById('soundToggle').getAttribute('aria-pressed'), mood: Ambient.mood, track: Ambient.track?.id || null })`);
report.checks = {
  neutralHome: report.initial.mood === 'gallery' && report.initial.track === null && report.initial.state === 'running',
  creditsLinkRemoved: report.creditsLinkOnSite === false,
  mappingsOnlyInView: checks.every((c) => c.skipped || (c.before.mood === 'gallery' && c.before.track === null && c.during.mood === c.key && c.during.track === c.key && c.after.mood === 'gallery' && c.after.track === null)),
  paintingNeutralBeforePlay: report.paintingBefore.mood === 'gallery' && report.paintingBefore.track === null,
  duckedInView: report.watchDucked && report.watchDucked.track === 'medieval-lyric' && report.watchDucked.ambientDucked === true,
  musicContinuesWithGuide: report.guideWithMusic && report.guideWithMusic.watchState === 'playing' && /^0:0[1-9]|^0:[1-5][0-9]/.test(report.guideWithMusic.times || '') && report.guideWithMusic.mood === 'medieval-lyric' && report.guideWithMusic.track === 'medieval-lyric' && report.guideWithMusic.state === 'running' && report.guideWithMusic.ambientDucked === true,
  neutralAfterClose: report.afterClose && report.afterClose.mood === 'gallery' && report.afterClose.track === null && report.afterClose.state === 'running',
  soundToggle: report.soundOff.enabled === false && report.soundOn.enabled === true && report.soundOn.mood === 'gallery' && report.soundOn.track === null && report.soundOn.state === 'running',
};
await send('Page.navigate', { url: `${BASE}/music.html` });
await sleep(900);
report.credits = await evaluate(`({ h1: document.querySelector('h1')?.textContent, rows: document.querySelectorAll('.credit-row').length, over: document.documentElement.scrollWidth - innerWidth })`);
report.errors = errors;
await fs.writeFile(new URL('audio-report.json', OUT), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
ws.close(); chrome.kill();
if (errors.length || Object.values(report.checks).some((v) => !v)) process.exitCode = 1;
