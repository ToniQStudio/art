/* intro.js — мозаика из фрагментов картин и вход в галерею. */

(function () {
  const intro = document.getElementById('intro');
  const mosaic = document.getElementById('mosaic');
  const data = window.ART || { intro: [] };
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const deepLink = /^#\/(artist|painting|era|about)/.test(location.hash);
  let built = false;
  let entering = false;

  function tileSize() {
    const base = Math.min(window.innerWidth, 1700);
    return Math.round(Math.max(54, Math.min(120, base / 20)));
  }

  function preload() {
    const sources = data.intro.map((item) => item.src);
    return Promise.all(sources.map((src) => new Promise((resolve) => {
      const img = new Image();
      img.onload = img.onerror = () => resolve();
      img.src = src;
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
        inner.style.setProperty('--bw', `auto`);
        inner.style.setProperty('--bh', `${zoom}%`);
        inner.style.setProperty('--bx', `${(Math.random() * 100).toFixed(1)}%`);
        inner.style.setProperty('--by', `${(Math.random() * 100).toFixed(1)}%`);
        inner.style.setProperty('--mx', `${(Math.random() * 12 - 6).toFixed(1)}px`);
        inner.style.setProperty('--my', `${(Math.random() * 12 - 6).toFixed(1)}px`);
        inner.style.setProperty('--dd', `${(16 + Math.random() * 16).toFixed(1)}s`);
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
    const foot = document.querySelector('.foot');
    if (foot) foot.inert = on;
  }

  function enter(withSound) {
    if (entering) return;
    entering = true;
    try { localStorage.setItem('art.sound', withSound ? '1' : '0'); } catch (e) { /* ignore */ }
    if (withSound) window.Ambient.setEnabled(true);
    else window.Ambient.setEnabled(false);

    document.body.classList.remove('is-intro');
    setInert(false);
    intro.classList.add('is-leaving');
    mosaic.querySelectorAll('.tile').forEach((tile) => tile.classList.add('tile-out'));
    window.setTimeout(() => {
      intro.classList.add('is-done');
      intro.setAttribute('aria-hidden', 'true');
      document.dispatchEvent(new CustomEvent('art:enter', { detail: { sound: withSound } }));
      const heading = document.querySelector('#main h1');
      if (heading) {
        heading.setAttribute('tabindex', '-1');
        heading.focus({ preventScroll: true });
      }
    }, reduced ? 250 : 1000);
  }

  function skip() {
    intro.classList.add('is-done');
    intro.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('is-intro');
    setInert(false);
    entering = true;
  }

  function init() {
    if (deepLink) {
      skip();
      return;
    }
    setInert(true);
    preload().then(() => {
      build();
      const first = intro.querySelector('[data-enter="sound"]');
      if (first) window.setTimeout(() => first.focus({ preventScroll: true }), 900);
    });
  }

  document.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-enter]');
    if (!trigger || !intro || intro.classList.contains('is-done')) return;
    enter(trigger.getAttribute('data-enter') === 'sound');
  });

  document.addEventListener('keydown', (event) => {
    if (!intro || intro.classList.contains('is-done')) return;
    if (event.key === 'Tab') {
      const buttons = [...intro.querySelectorAll('button')];
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    if (event.key === 'Enter' && document.activeElement === document.body) {
      enter(true);
    }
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

  window.Intro = { enter, skip };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
