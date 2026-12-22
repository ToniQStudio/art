// Smoke test for the simplified art! flow (Chrome CDP).
// Usage: node tools/smoke.mjs [baseUrl]
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';

const BASE = process.argv[2] || 'http://127.0.0.1:8123';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9300 + (process.pid % 500);
const OUT = new URL('../.shots/', import.meta.url);
await fs.mkdir(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
  '--no-first-run', '--autoplay-policy=no-user-gesture-required',
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=/tmp/art-smoke-${Date.now()}`,
  'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 100; i += 1) {
  try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch { /* wait */ }
  await sleep(200);
}
const target = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0;
const pending = new Map();
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) {
    const p = pending.get(m.id); pending.delete(m.id);
    if (m.error) p.reject(new Error(m.error.message)); else p.resolve(m.result);
  }
});
const send = (method, params = {}) => {
  const i = ++id;
  ws.send(JSON.stringify({ id: i, method, params }));
  return new Promise((res, rej) => pending.set(i, { resolve: res, reject: rej }));
};
await send('Page.enable');
await send('Runtime.enable');
await send('Log.enable');
const errors = [];
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(m.params.entry.text);
});

async function evaluate(expression, awaitPromise = false) {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise });
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
  return res.result.value;
}
async function viewport(width, height) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
}
async function goto(url, wait = 1500) {
  await send('Page.navigate', { url });
  await sleep(wait);
}
async function shot(name) {
  const res = await send('Page.captureScreenshot', { format: 'png' });
  await fs.writeFile(new URL(`${name}.png`, OUT), Buffer.from(res.data, 'base64'));
}

const report = {};
await viewport(1440, 900);

await goto(`${BASE}/`, 2600);
report.home = await evaluate(`(() => ({
  state: document.getElementById('stage')?.dataset.state,
  bodySplit: document.body.classList.contains('is-split'),
  museums: document.querySelectorAll('.feed-museum-card').length,
  artists: document.querySelectorAll('.feed-artist-card').length,
  title: document.title,
  oldIntroGone: !document.getElementById('intro')
}))()`);
await shot('01-split-home');

await evaluate(`document.querySelector('[data-open="artists"]').click()`);
await sleep(1400);
report.gallery = await evaluate(`(() => ({
  state: document.getElementById('stage')?.dataset.state,
  eras: document.querySelectorAll('.feed-era').length,
  artists: document.querySelectorAll('.feed-artist-card').length,
  firstEra: document.querySelector('.feed-era__name')?.textContent,
  heroTitle: document.querySelector('.panel--artists .panel__title')?.textContent.trim()
}))()`);
await shot('02-gallery');

await evaluate(`window.__introTop = Math.round(document.querySelector('.panel--artists .panel__intro').getBoundingClientRect().top); document.querySelector('.panel--artists').scrollTop = 400`);
await sleep(300);
report.sticky = await evaluate(`(() => {
  const p = document.querySelector('.panel--artists');
  const h = p.querySelector('.panel__hero').getBoundingClientRect();
  const c = p.querySelector('.panel__content').getBoundingClientRect();
  const r = p.getBoundingClientRect();
  return { scroll: p.scrollTop, heroOffset: Math.round(h.top - r.top), contentOffset: Math.round(c.top - r.top), introShift: Math.round(window.__introTop - p.querySelector('.panel__intro').getBoundingClientRect().top), contentFade: getComputedStyle(p.querySelector('.panel__content')).backgroundImage.includes('linear-gradient') };
})()`);
await evaluate(`document.querySelector('.panel--artists').scrollTop = 0`);
await sleep(150);

await evaluate(`document.querySelector('a[href="#/artist/leonardo"]').click()`);
await sleep(1200);
report.artist = await evaluate(`(() => ({
  hash: location.hash,
  name: document.querySelector('.artist-page__name')?.textContent,
  bio: document.querySelector('.artist-page__bio')?.textContent.length,
  works: document.querySelectorAll('.work-card').length,
  portrait: (() => { const i=document.querySelector('.artist-page__portrait img'); return !!i && i.naturalWidth > 0; })()
}))()`);
await shot('03-artist');

await evaluate(`document.querySelector('.work-card[href*="/painting/leonardo-mona"]').click()`);
await sleep(1400);
report.painting = await evaluate(`(() => ({
  hash: location.hash,
  title: document.querySelector('.painting-page__title')?.textContent,
  play: document.getElementById('playBtn')?.textContent.trim(),
  img: (() => { const i=document.querySelector('.painting-page__figure img'); return !!i && i.naturalWidth; })()
}))()`);
await shot('04-painting');

const hasPlay = await evaluate(`!!document.getElementById('playBtn') && !document.getElementById('playBtn').disabled`);
if (hasPlay) {
  await evaluate(`document.getElementById('playBtn').click()`);
  await sleep(900);
  report.watch = await evaluate(`(() => ({
    open: !document.getElementById('watch').hidden,
    img: document.getElementById('watchImg').naturalWidth,
    body: document.body.classList.contains('is-watch'),
    fullscreen: !!document.fullscreenElement
  }))()`);
  await shot('05-watch');

  await evaluate(`document.getElementById('watchImg').click()`);
  await sleep(600);
  report.exited = await evaluate(`(() => ({
    hidden: document.getElementById('watch').hidden,
    painting: !!document.querySelector('.painting-page'),
    audioPaused: (() => { const a=document.querySelector('audio'); return !a || a.paused; })()
  }))()`);
} else {
  report.watch = { skipped: 'у картины пока нет аудиогида' };
}

await evaluate(`document.querySelector('.brand').click()`);
await sleep(900);
report.home = await evaluate(`(() => ({
  hash: location.hash,
  state: document.getElementById('stage')?.dataset.state,
  bodySplit: document.body.classList.contains('is-split'),
  eras: document.querySelectorAll('.feed-era').length
}))()`);

// landscape painting
await goto(`${BASE}/#/painting/rembrandt-nightwatch`, 1400);
await shot('07-landscape');
report.landscape = await evaluate(`(() => {
  const img = document.querySelector('.painting-page__figure img');
  const r = img.getBoundingClientRect();
  return { w: Math.round(r.width), h: Math.round(r.height), overflow: document.documentElement.scrollWidth - window.innerWidth };
})()`);

await viewport(390, 844);
await goto(`${BASE}/#/artist/rembrandt`, 1600);
await shot('08-mobile-artist');
report.mobileArtist = await evaluate(`(() => ({
  overflow: document.documentElement.scrollWidth - window.innerWidth,
  works: document.querySelectorAll('.work-card').length
}))()`);

await goto(`${BASE}/#/painting/vermeer-girl`, 1600);
await shot('09-mobile-painting');
if (await evaluate(`!!document.getElementById('playBtn') && !document.getElementById('playBtn').disabled`)) {
  await evaluate(`document.getElementById('playBtn').click()`);
  await sleep(700);
  await shot('10-mobile-watch');
  await evaluate(`document.getElementById('watchImg').click()`);
  await sleep(400);
}

await goto(`${BASE}/#/painting/bryullov-horsewoman`, 1400);
await evaluate(`document.getElementById('textBtn').click()`);
await sleep(350);
report.textDrawer = await evaluate(`(() => ({
  open: document.getElementById('paintingDrawer').classList.contains('is-open'),
  label: document.querySelector('.painting-drawer__label')?.textContent,
  title: document.querySelector('.painting-drawer__title')?.textContent,
  textLength: document.querySelector('.painting-drawer__text')?.textContent.length,
  expanded: document.getElementById('textBtn')?.getAttribute('aria-expanded'),
  playEnabled: !document.getElementById('playBtn')?.disabled
}))()`);
await shot('10-text-drawer');
await evaluate(`document.getElementById('drawerClose').click()`);
await sleep(300);

const paintingBox = await evaluate(`(() => {
  const r = document.querySelector('.painting-page__figure img').getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
})()`);
await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: paintingBox.x, y: paintingBox.y });
await sleep(250);
report.magnifier = await evaluate(`(() => ({
  visible: document.querySelector('.art-magnifier')?.classList.contains('is-visible'),
  background: !!document.querySelector('.art-magnifier')?.style.backgroundImage,
  size: document.querySelector('.art-magnifier')?.offsetWidth
}))()`);

await evaluate(`document.getElementById('playBtn').click()`);
await sleep(6500);
report.watchHud = await evaluate(`(() => ({
  open: !document.getElementById('watch').hidden,
  visibleText: document.querySelector('.watch__hud')?.innerText,
  ariaLabel: document.getElementById('watchStatus')?.getAttribute('aria-label'),
  times: document.getElementById('watchTimes')?.textContent,
  state: document.getElementById('watchStatus')?.dataset.state,
  hudHeight: getComputedStyle(document.querySelector('.watch__hud')).height,
  buttonHeight: getComputedStyle(document.getElementById('watchPause')).height,
  fontSize: getComputedStyle(document.querySelector('.watch__times')).fontSize,
  buttonFontSize: getComputedStyle(document.getElementById('watchPause')).fontSize,
  lensSize: document.querySelector('.art-magnifier')?.getBoundingClientRect().width
}))()`);
const watchBox = await evaluate(`(() => {
  const r = document.getElementById('watchImg').getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
})()`);
await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: watchBox.x, y: watchBox.y });
await sleep(250);
report.watchMagnifier = await evaluate(`document.querySelector('.art-magnifier')?.classList.contains('is-visible')`);
report.magnifierCursor = await evaluate(`getComputedStyle(document.getElementById('watchImg')).cursor`);
await shot('10-watch-hud');
await evaluate(`document.getElementById('watchClose').click()`);
await sleep(400);

await goto(`${BASE}/#/museums`, 1400);
report.museums = await evaluate(`(() => ({
  hash: location.hash,
  state: document.getElementById('stage')?.dataset.state,
  cards: document.querySelectorAll('.feed-museum-card').length,
  title: document.querySelector('.panel--museums .panel__title')?.textContent,
  first: document.querySelector('.feed-museum-card')?.getAttribute('href')
}))()`);
await shot('11-museums');

await evaluate(`document.querySelector('.feed-museum-card').click()`);
await sleep(900);
report.museum = await evaluate(`(() => ({
  hash: location.hash,
  name: document.querySelector('.museum-page__name')?.textContent,
  placeholder: document.querySelector('.museum-page__empty')?.textContent.trim().slice(0, 40),
  works: document.querySelectorAll('.work-card').length
}))()`);
await shot('12-museum');

await goto(`${BASE}/#/museum/tretyakov`, 1400);
report.tretyakov = await evaluate(`(() => ({
  hash: location.hash,
  works: document.querySelectorAll('.work-card').length,
  audioIcons: document.querySelectorAll('.work-card__audio').length,
  dataAudio: window.ART?.paintings.filter((p) => p.audio).length,
  firstAudio: document.querySelector('.work-card[href*="bryullov-horsewoman"]')?.innerHTML.includes('work-card__audio')
}))()`);

report.errors = errors;
await fs.writeFile(new URL('report.json', OUT), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
ws.close();
chrome.kill();
