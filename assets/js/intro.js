/* intro.js — мозаика из фрагментов картин и вход в галерею. */

(function () {
  const intro = document.getElementById('intro');
  const mosaic = document.getElementById('mosaic');
  const main = document.getElementById('main');
  const data = window.ART || { intro: [] };
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const deepLink = /^#\/(artist|painting)/.test(location.hash);
  let built = false;
  let entering = false;

  function tileSize() {
    const base = Math.min(window.innerWidth, 1700);
    return Math.round(Math.max(54, Math.min(120, base / 20)));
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

    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const tile = document.createElement('div');
        const inner = document.createElement('div');
        const item = items[Math.floor(Math.random() * items.length)];
        const zoom = 190 + Math.random() * 230;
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
        inner.style.setProperty('--bx', `${(Math.random() * 100).toFixed(1)}%`);
        inner.style.setProperty('--by', `${(Math.random() * 100).toFixed(1)}%`);
        inner.style.setProperty('--mx', `${(Math.random() * 40 - 20).toFixed(1)}px`);
        inner.style.setProperty('--my', `${(Math.random() * 32 - 16).toFixed(1)}px`);
        inner.style.setProperty('--mr', `${(Math.random() * 1.6 - 0.8).toFixed(2)}deg`);
        inner.style.setProperty('--dd', `${(9 + Math.random() * 9).toFixed(1)}s`);
        inner.style.setProperty('--ddl', `${(Math.random() * 6).toFixed(1)}s`);
        tile.appendChild(inner);
        frag.appendChild(tile);
      }
    }
    mosaic.appendChild(frag);
    if (reduced) mosaic.querySelectorAll('.tile').forEach((tile) => {
      tile.style.opacity = '1';
      tile.style.animation = 'none';
    });
  }

  function setInert(on) {
    ['head', 'main'].forEach((id) => {
      const node = document.getElementById(id);
      if (node) node.inert = on;
    });
  }

  function enter() {
    if (entering) return;
    entering = true;
    const withSound = (() => {
      try { return localStorage.getItem('art.sound') !== '0'; } catch (e) { return true; }
    })();
    try { sessionStorage.setItem('art.entered', '1'); } catch (e) { /* ignore */ }
    window.Ambient.setEnabled(withSound);

    document.body.classList.remove('is-intro');
    setInert(false);
    intro.classList.add('is-leaving');
    mosaic.querySelectorAll('.tile').forEach((tile) => tile.classList.add('tile-out'));
    window.setTimeout(() => {
      intro.classList.add('is-done');
      intro.setAttribute('aria-hidden', 'true');
      document.dispatchEvent(new CustomEvent('art:enter', { detail: { sound: withSound } }));
      main.focus({ preventScroll: true });
    }, reduced ? 250 : 950);
  }

  function skip() {
    intro.classList.add('is-done');
    intro.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('is-intro');
    setInert(false);
    entering = true;
  }

  function show() {
    if (!intro) return;
    entering = false;
    try { sessionStorage.removeItem('art.entered'); } catch (e) { /* ignore */ }
    intro.classList.remove('is-done', 'is-leaving');
    intro.removeAttribute('aria-hidden');
    document.body.classList.add('is-intro');
    setInert(true);
    mosaic.innerHTML = '';
    built = false;
    build();
    const ui = intro.querySelector('.intro__ui');
    ui.style.animation = 'none';
    void ui.offsetWidth;
    ui.style.animation = '';
    window.scrollTo(0, 0);
    const button = intro.querySelector('[data-enter]');
    if (button) window.setTimeout(() => button.focus({ preventScroll: true }), 300);
  }

  function init() {
    let entered = false;
    try { entered = sessionStorage.getItem('art.entered') === '1'; } catch (e) { /* ignore */ }
    if (deepLink || entered) {
      skip();
      return;
    }
    setInert(true);
    preload().then(() => {
      build();
      const button = intro.querySelector('[data-enter]');
      if (button) window.setTimeout(() => button.focus({ preventScroll: true }), 800);
    });
  }

  intro.addEventListener('click', (event) => {
    if (event.target.closest('[data-enter]')) enter();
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
