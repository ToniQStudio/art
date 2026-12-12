// Smoke test for art! via the Chrome DevTools Protocol.
// Usage: node tools/smoke.mjs [baseUrl]
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';

const BASE = process.argv[2] || 'http://127.0.0.1:8123';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9455;
const OUT = new URL('../.shots/', import.meta.url);
await fs.mkdir(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
  '--no-first-run', '--no-default-browser-check', '--autoplay-policy=no-user-gesture-required',
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=/tmp/art-smoke-${Date.now()}`,
  'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function wait() {
  for (let i = 0; i < 100; i += 1) {
    try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) return; } catch { /* wait */ }
    await sleep(200);
  }
  throw new Error('chrome did not start');
}
await wait();

class CDP {
  constructor(ws) {
    this.ws = ws; this.id = 0; this.pending = new Map();
    ws.addEventListener('message', (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && this.pending.has(m.id)) {
        const p = this.pending.get(m.id);
        this.pending.delete(m.id);
        if (m.error) p.reject(new Error(m.error.message)); else p.resolve(m.result);
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }
}

const target = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res) => ws.addEventListener('open', res, { once: true }));
const cdp = new CDP(ws);
await cdp.send('Page.enable');
await cdp.send('Runtime.enable');
await cdp.send('Log.enable');

const errors = [];
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(m.params.entry.text);
});

async function evaluate(expression, awaitPromise = false) {
  const res = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise });
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
  return res.result.value;
}
async function viewport(width, height) {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
}
async function goto(url) {
  await cdp.send('Page.navigate', { url });
  await sleep(1600);
  await evaluate(`Promise.race([Promise.all([...document.images].map(i=>i.complete?null:new Promise(r=>{i.onload=i.onerror=r}))), new Promise(r=>setTimeout(r,4000))]).then(()=>true)`, true);
}
async function shot(name, full = false) {
  const params = { format: 'png' };
  if (full) params.captureBeyondViewport = true;
  const res = await cdp.send('Page.captureScreenshot', params);
  await fs.writeFile(new URL(`${name}.png`, OUT), Buffer.from(res.data, 'base64'));
}

const report = {};
await viewport(1440, 900);

// 1. intro
await goto(`${BASE}/`);
await sleep(1200);
report.intro = await evaluate(`(() => ({
  tiles: document.querySelectorAll('.tile').length,
  bodyIntro: document.body.classList.contains('is-intro'),
  title: document.querySelector('.intro__title')?.textContent.trim(),
  footer: document.querySelector('.intro__foot')?.textContent.replace(/\\s+/g,' ').trim()
}))()`);
await shot('01-intro');

// 2. enter
await evaluate(`document.querySelector('[data-enter="sound"]').click()`);
await sleep(1400);
report.enter = await evaluate(`(() => ({
  bodyIntro: document.body.classList.contains('is-intro'),
  introDone: document.getElementById('intro').classList.contains('is-done'),
  sound: window.Ambient.enabled,
  h1: document.querySelector('#main h1')?.textContent.trim(),
  artists: document.querySelectorAll('.artist').length,
  eras: document.querySelectorAll('.era').length
}))()`);
await shot('02-home');

// 3. era -> artists
await evaluate(`document.querySelector('[data-era="baroque"]').click()`);
await sleep(400);
report.baroque = await evaluate(`(() => ({
  selected: document.querySelector('.era[aria-pressed="true"]')?.dataset.era,
  names: [...document.querySelectorAll('.artist__name')].map(n=>n.textContent.trim()),
  heading: document.querySelector('.artists__title')?.textContent.trim()
}))()`);

// 4. country filter
await evaluate(`document.querySelector('[data-country="russia"]').click()`);
await sleep(300);
report.russiaBaroque = await evaluate(`(() => ({
  empty: !!document.querySelector('.empty'),
  artists: document.querySelectorAll('.artist').length
}))()`);
await evaluate(`document.querySelector('[data-country="all"]').click()`);
await sleep(200);

// 5. artist page
await evaluate(`document.querySelector('.artist').click()`);
await sleep(900);
report.artist = await evaluate(`(() => ({
  hash: location.hash,
  h1: document.querySelector('.artistpage__name')?.textContent.trim(),
  paintings: document.querySelectorAll('.painting').length,
  portraitOk: (() => { const i=document.querySelector('.artistpage__portrait img'); return !!i && i.naturalWidth>0; })()
}))()`);
await shot('03-artist');

// 6. viewer
await evaluate(`document.querySelector('.painting').click()`);
await sleep(1300);
report.viewer = await evaluate(`(() => {
  const img=document.getElementById('artworkImg');
  const audio=document.querySelector('audio') || [...document.querySelectorAll('*')].find(n=>n.tagName==='AUDIO');
  return {
    hash: location.hash,
    open: document.getElementById('viewer').classList.contains('is-open'),
    title: document.getElementById('plateTitle').textContent,
    img: img.naturalWidth,
    motionLayers: document.querySelectorAll('.motion-layer').length,
    playing: document.getElementById('player').classList.contains('is-playing'),
    audioSrc: (document.querySelector('audio')?.currentSrc || ''),
    duration: document.getElementById('playerTime').textContent,
    transcript: document.getElementById('transcript').hidden,
  };
})()`);
await shot('04-viewer');

// 7. keyboard next + transcript + motion
await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', {key:'ArrowRight', bubbles:true}))`);
await sleep(700);
report.next = await evaluate(`(() => ({
  title: document.getElementById('plateTitle').textContent,
  hash: location.hash
}))()`);
await evaluate(`document.getElementById('textToggle').click()`);
await sleep(500);
report.transcript = await evaluate(`(() => ({
  open: document.getElementById('transcript').classList.contains('is-open'),
  chars: document.getElementById('transcriptText').textContent.length,
  expanded: document.getElementById('textToggle').getAttribute('aria-expanded')
}))()`);
await shot('05-transcript');
await evaluate(`document.getElementById('motionToggle').click()`);
report.motionOff = await evaluate(`document.querySelectorAll('.motion-layer').length`);
await evaluate(`document.getElementById('motionToggle').click()`);

// 8. close with Escape (first closes transcript, second the viewer)
await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape', bubbles:true}))`);
await sleep(500);
await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape', bubbles:true}))`);
await sleep(600);
report.closed = await evaluate(`(() => ({
  hash: location.hash,
  hidden: document.getElementById('viewer').hidden,
  bodyClass: document.body.classList.contains('is-viewer')
}))()`);

// 9. mobile viewer
await viewport(390, 844);
await goto(`${BASE}/#/painting/vermeer-girl`);
await sleep(900);
report.mobileViewer = await evaluate(`(() => ({
  overflow: document.documentElement.scrollWidth - window.innerWidth,
  title: document.getElementById('plateTitle').textContent,
  imgWidth: document.getElementById('artworkImg').getBoundingClientRect().width,
  imgHeight: document.getElementById('artworkImg').getBoundingClientRect().height,
  foot: document.querySelector('.viewer__foot').getBoundingClientRect().height
}))()`);
await shot('06-mobile-viewer');
await viewport(390, 844);
await goto(`${BASE}/#/era/renaissance`);
await shot('07-mobile-home');
report.mobileHome = await evaluate(`(() => ({
  overflow: document.documentElement.scrollWidth - window.innerWidth,
  artistCols: getComputedStyle(document.querySelector('.artist-grid')).gridTemplateColumns,
  cards: document.querySelectorAll('.artist').length
}))()`);

// 10. accessibility via axe
const axe = await fs.readFile('/Users/user/Documents/deepseek-harness/default-workspace/toniq-site/.build/qa/axe.min.js', 'utf8');
await evaluate(axe);
const axeHome = JSON.parse(await evaluate(`axe.run(document, {runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}).then(r=>JSON.stringify(r.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.length,targets:v.nodes.slice(0,3).map(n=>n.target.join(' '))}))))`, true));
report.axeHome = axeHome;

// broken images across the app
await viewport(1440, 900);
await goto(`${BASE}/#/era/renaissance`);
report.brokenImages = await evaluate(`(() => {
  const bad = [...document.images].filter(i=>i.complete && i.naturalWidth===0);
  return { total: document.images.length, bad: bad.map(i=>i.getAttribute('src')).slice(0,10) };
})()`);

report.errors = errors;
await fs.writeFile(new URL('report.json', OUT), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
ws.close();
chrome.kill();
