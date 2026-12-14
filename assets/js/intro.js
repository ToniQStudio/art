/* intro.js — мозаика из фрагментов картин и вход в галерею. */

(function () {
  const intro = document.getElementById('intro');
  const mosaic = document.getElementById('mosaic');
  const introSound = document.getElementById('introSound');
  const main = document.getElementById('main');
  const data = window.ART || { intro: [] };
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const deepLink = /^#\/(artist|painting|museums|museum)/.test(location.hash);
  let built = false;
  let entering = false;
  let shuffleTimer = 0;
  let readyTimer = 0;
  const flights = new Set();

  function soundPref() {
    try { return localStorage.getItem('art.sound') !== '0'; } catch (e) { return true; }
  }

  function soundPlaying() {
    const ambient = window.Ambient;
    return soundPref() && (!ambient || ambient.state === 'running' || ambient.state === 'none');
  }

  function reflectSound(on) {
    if (!introSound) return;
    introSound.setAttribute('aria-pressed', on ? 'true' : 'false');
    introSound.setAttribute('aria-label', on ? 'Выключить звук' : 'Включить звук');
  }

  function bindIntroSound() {
    if (!introSound) return;
    reflectSound(soundPlaying());
    document.addEventListener('art:audio', (event) => {
      reflectSound(Boolean(event.detail && event.detail.state === 'running'));
    });
    introSound.addEventListener('click', () => {
      const pressed = introSound.getAttribute('aria-pressed') === 'true';
      const ambient = window.Ambient;
      if (pressed && ambient && ambient.state !== 'running') {
        ambient.start();
        reflectSound(true);
        document.dispatchEvent(new CustomEvent('art:sound', { detail: { sound: true } }));
        return;
      }
      const on = !pressed;
      if (ambient) ambient.setEnabled(on);
      reflectSound(on);
      document.dispatchEvent(new CustomEvent('art:sound', { detail: { sound: on } }));
    });
  }

  function tileSize() {
    const base = Math.min(window.innerWidth, 1700);
    return Math.round(Math.max(72, Math.min(150, base / 14)));
  }

  function preload() {
    return Promise.all(data.intro.map((item) => new Promise((resolve) => {
      const img = new Image();
      img.onload = img.onerror = () => resolve();
      img.src = item.src;
    })));
  }

  function build() {
    if (built || !mosaic) return;
    built = true;
    const size = tileSize();
    const width = window.innerWidth * 1.16;
    const height = window.innerHeight * 1.16;
    const cols = Math.ceil(width / size);
    const rows = Math.ceil(height / size);
    const items = data.intro.length ? data.intro : [{ src: '' }];
    const frag = document.createDocumentFragment();
    const baseFrag = document.createDocumentFragment();

    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const item = items[Math.floor(Math.random() * items.length)];
        const zoom = 190 + Math.random() * 230;
        const bx = (Math.random() * 100).toFixed(1);
        const by = (Math.random() * 100).toFixed(1);
        const base = document.createElement('div');
        const baseInner = document.createElement('div');
        base.className = 'tile tile--base';
        base.style.left = `${col * size}px`;
        base.style.top = `${row * size}px`;
        base.style.width = `${size}px`;
        base.style.height = `${size}px`;
        baseInner.className = 'tile__i';
        baseInner.style.backgroundImage = `url("${item.src}")`;
        baseInner.style.setProperty('--bw', 'auto');
        baseInner.style.setProperty('--bh', `${zoom}%`);
        baseInner.style.setProperty('--bx', `${bx}%`);
        baseInner.style.setProperty('--by', `${by}%`);
        base.appendChild(baseInner);
        baseFrag.appendChild(base);

        const tile = document.createElement('div');
        const inner = document.createElement('div');
        tile.className = 'tile';
        tile.style.left = `${col * size}px`;
        tile.style.top = `${row * size}px`;
        tile.style.width = `${size}px`;
        tile.style.height = `${size}px`;
        tile.style.setProperty('--d', `${(Math.random() * 1.15).toFixed(2)}s`);
        tile.style.setProperty('--tx', `${(Math.random() * 90 - 45).toFixed(1)}vw`);
        tile.style.setProperty('--ty', `${(Math.random() * 90 - 45).toFixed(1)}vh`);
        tile.style.setProperty('--rz', `${(Math.random() * 50 - 25).toFixed(1)}deg`);
        tile.style.setProperty('--od', `${(Math.random() * 0.5).toFixed(2)}s`);
        tile.style.setProperty('--ox', `${(Math.random() * 120 - 60).toFixed(1)}vw`);
        tile.style.setProperty('--oy', `${(Math.random() * 120 - 60).toFixed(1)}vh`);
        tile.style.setProperty('--orz', `${(Math.random() * 80 - 40).toFixed(1)}deg`);
        inner.className = 'tile__i';
        inner.style.backgroundImage = `url("${item.src}")`;
        inner.style.setProperty('--bw', 'auto');
        inner.style.setProperty('--bh', `${zoom}%`);
        inner.style.setProperty('--bx', `${bx}%`);
        inner.style.setProperty('--by', `${by}%`);
        tile.appendChild(inner);
        frag.appendChild(tile);
      }
    }
    mosaic.appendChild(baseFrag);
    mosaic.appendChild(frag);
    mosaic.classList.remove('is-ready');
    clearTimeout(readyTimer);
    const topTiles = mosaic.querySelectorAll('.tile:not(.tile--base)');
    if (reduced) {
      topTiles.forEach((tile) => {
        tile.style.opacity = '1';
        tile.style.animation = 'none';
      });
      mosaic.classList.add('is-ready');
    } else {
      readyTimer = window.setTimeout(() => mosaic.classList.add('is-ready'), 2200);
    }
    scheduleShuffle(4200);
  }

  function stopShuffle() {
    clearTimeout(shuffleTimer);
    shuffleTimer = 0;
    flights.forEach((anim) => {
      try { anim.cancel(); } catch (e) { /* ignore */ }
    });
    flights.clear();
    mosaic.querySelectorAll('.tile--flying').forEach((tile) => {
      tile.classList.remove('tile--flying');
    });
    mosaic.querySelectorAll('.tile-hole').forEach((hole) => hole.remove());
  }

  function scheduleShuffle(delay = 4600) {
    if (reduced) return;
    clearTimeout(shuffleTimer);
    shuffleTimer = window.setTimeout(shuffleTiles, delay);
  }

  function makeHole(x, y, width, height) {
    const hole = document.createElement('div');
    hole.className = 'tile-hole';
    hole.style.left = `${x}px`;
    hole.style.top = `${y}px`;
    hole.style.width = `${width}px`;
    hole.style.height = `${height}px`;
    mosaic.appendChild(hole);
    return hole;
  }

  function flyTile(tile, dx, dy, hole) {
    tile.classList.add('tile--flying');
    const tilt = (Math.random() * 8 - 4).toFixed(1);
    const lift = 18 + Math.random() * 22;
    const anim = tile.animate([
      { transform: `translate3d(${dx}px, ${dy}px, 0) rotate(0deg) scale(1)` },
      { transform: `translate3d(${dx * 0.5}px, ${dy * 0.5 - lift}px, 0) rotate(${tilt}deg) scale(1.04)`, offset: 0.5 },
      { transform: 'translate3d(0, 0, 0) rotate(0deg) scale(1)' },
    ], {
      duration: 3200 + Math.random() * 1600,
      delay: Math.random() * 420,
      easing: 'cubic-bezier(.22,.61,.36,1)',
      fill: 'both',
    });
    flights.add(anim);
    anim.onfinish = () => {
      flights.delete(anim);
      tile.classList.remove('tile--flying');
      anim.cancel();
      if (hole && hole.isConnected) hole.remove();
    };
  }

  function shuffleTiles() {
    if (reduced || entering || !built || intro.classList.contains('is-done') ||
        intro.classList.contains('is-leaving') || document.hidden) {
      scheduleShuffle(6200);
      return;
    }
    const tiles = Array.from(mosaic.querySelectorAll('.tile:not(.tile--base)'));
    if (tiles.length < 10) {
      scheduleShuffle(6200);
      return;
    }
    for (let i = tiles.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
    }
    const wanted = Math.min(tiles.length - (tiles.length % 2), Math.max(8, Math.round(tiles.length * 0.1)));
    const count = wanted - (wanted % 2);
    for (let i = 0; i < count; i += 2) {
      const a = tiles[i];
      const b = tiles[i + 1];
      const ax = parseFloat(a.style.left);
      const ay = parseFloat(a.style.top);
      const bx = parseFloat(b.style.left);
      const by = parseFloat(b.style.top);
      if (![ax, ay, bx, by].every(Number.isFinite)) continue;
      const aw = parseFloat(a.style.width) || 0;
      const ah = parseFloat(a.style.height) || 0;
      const bw = parseFloat(b.style.width) || 0;
      const bh = parseFloat(b.style.height) || 0;
      const holeA = makeHole(ax, ay, aw, ah);
      const holeB = makeHole(bx, by, bw, bh);
      a.style.left = `${bx}px`;
      a.style.top = `${by}px`;
      b.style.left = `${ax}px`;
      b.style.top = `${ay}px`;
      flyTile(a, ax - bx, ay - by, holeB);
      flyTile(b, bx - ax, by - ay, holeA);
    }
    scheduleShuffle(7200 + Math.random() * 2600);
  }

  function setInert(on) {
    ['head', 'main'].forEach((id) => {
      const node = document.getElementById(id);
      if (node) node.inert = on;
    });
  }

  function enter(route = '#/') {
    if (entering) return;
    entering = true;
    stopShuffle();
    const withSound = (() => {
      try { return localStorage.getItem('art.sound') !== '0'; } catch (e) { return true; }
    })();
    try { sessionStorage.setItem('art.entered', '1'); } catch (e) { /* ignore */ }
    try {
      const state = { ...(history.state || {}) };
      if (location.hash && location.hash === route) {
        // Same URL as the start screen: add a separate gallery entry,
        // otherwise Back jumps over it to the previous museum page.
        history.pushState({}, '', location.href);
      } else {
        state.introEntry = true;
        history.replaceState(state, '', location.href);
      }
    } catch (e) { /* ignore */ }
    window.Ambient.setEnabled(withSound);

    document.body.classList.remove('is-intro');
    setInert(false);
    intro.classList.add('is-leaving');
    mosaic.querySelectorAll('.tile:not(.tile--base)').forEach((tile) => tile.classList.add('tile-out'));
    window.setTimeout(() => {
      intro.classList.add('is-done');
      intro.setAttribute('aria-hidden', 'true');
      document.dispatchEvent(new CustomEvent('art:enter', { detail: { sound: withSound } }));
      if (route && location.hash !== route) location.hash = route;
      main.focus({ preventScroll: true });
    }, reduced ? 250 : 950);
  }

  function skip() {
    stopShuffle();
    try {
      const withSound = localStorage.getItem('art.sound') !== '0';
      if (window.Ambient) window.Ambient.setEnabled(withSound);
    } catch (e) { /* ignore */ }
    intro.classList.add('is-done');
    intro.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('is-intro');
    setInert(false);
    entering = true;
  }

  function show() {
    if (!intro) return;
    stopShuffle();
    entering = false;
    try { sessionStorage.removeItem('art.entered'); } catch (e) { /* ignore */ }
    intro.classList.remove('is-done', 'is-leaving');
    intro.removeAttribute('aria-hidden');
    document.body.classList.add('is-intro');
    setInert(true);
    reflectSound(soundPlaying());
    mosaic.innerHTML = '';
    built = false;
    build();
    const ui = intro.querySelector('.intro__ui');
    ui.style.animation = 'none';
    void ui.offsetWidth;
    ui.style.animation = '';
    window.scrollTo(0, 0);
    window.setTimeout(() => intro.focus({ preventScroll: true }), 300);
  }

  function init() {
    bindIntroSound();
    let entered = false;
    try { entered = sessionStorage.getItem('art.entered') === '1'; } catch (e) { /* ignore */ }
    if (deepLink || entered) {
      skip();
      return;
    }
    setInert(true);
    preload().then(() => {
      build();
      window.setTimeout(() => intro.focus({ preventScroll: true }), 800);
    });
  }

  intro.addEventListener('click', (event) => {
    const choice = event.target.closest('[data-enter]');
    if (!choice) return;
    event.preventDefault();
    enter(choice.dataset.target || '#/');
  });

  document.addEventListener('click', (event) => {
    const brand = event.target.closest('.brand');
    if (!brand) return;
    event.preventDefault();
    if (window.ArtHome) window.ArtHome();
    show();
  });

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    if (intro.classList.contains('is-done')) return;
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      stopShuffle();
      mosaic.innerHTML = '';
      built = false;
      build();
    }, 400);
  });

  window.Intro = { enter, skip, show };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
