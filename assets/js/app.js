/* app.js — залы, художник, картина, полноэкранный просмотр. */

(function () {
  'use strict';

  const D = window.ART || { eras: [], artists: [], paintings: [] };
  const ERA = new Map(D.eras.map((e) => [e.id, e]));
  const ARTIST = new Map(D.artists.map((a) => [a.id, a]));
  const PAINTING = new Map(D.paintings.map((p) => [p.id, p]));
  const WORKS = new Map(D.artists.map((a) => [a.id, D.paintings.filter((p) => p.artist === a.id)]));
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let paintingRO = null;

  const main = document.getElementById('main');
  const soundBtn = document.getElementById('soundToggle');
  const watch = document.getElementById('watch');
  const watchImg = document.getElementById('watchImg');
  const watchMotion = document.getElementById('watchMotion');
  const watchTitle = document.getElementById('watchTitle');
  const watchMeta = document.getElementById('watchMeta');
  const stopBtn = document.getElementById('stopBtn');
  const exitBtn = document.getElementById('exitBtn');
  const audio = new Audio();
  audio.preload = 'auto';

  let sound = true;
  let watchPainting = null;
  let lastTrigger = null;
  try {
    sound = localStorage.getItem('art.sound') !== '0';
  } catch (e) { /* storage may be unavailable */ }

  const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));

  /* ---------- галерея ---------- */

  function gallery() {
    if (paintingRO) { paintingRO.disconnect(); paintingRO = null; }
    const sections = D.eras.map((era) => {
      const artists = D.artists.filter((a) => a.era === era.id);
      if (!artists.length) return '';
      return `
        <section class="era" aria-labelledby="era-${era.id}">
          <div class="wrap">
            <header class="era__head">
              <h2 class="era__name" id="era-${era.id}">${esc(era.name)}</h2>
              <span class="era__years">${esc(era.years)}</span>
              <p class="era__desc">${esc(era.description)}</p>
            </header>
            <div class="artist-grid">
              ${artists.map((a) => `
                <a class="artist-card" href="#/artist/${a.id}">
                  <div class="artist-card__img">
                    <img src="${a.portrait}" alt="${esc(a.name)}" loading="lazy" decoding="async">
                  </div>
                  <h3 class="artist-card__name">${esc(a.name)}</h3>
                  <p class="artist-card__years">${esc(a.years)}</p>
                </a>`).join('')}
            </div>
          </div>
        </section>`;
    }).join('');

    main.innerHTML = `
      <div class="gallery">
        <h1 class="visually-hidden">Галерея art!</h1>
        ${sections}
      </div>`;
    document.title = 'art! — галерея';
  }

  /* ---------- художник ---------- */

  function artistPage(id) {
    if (paintingRO) { paintingRO.disconnect(); paintingRO = null; }
    const artist = ARTIST.get(id);
    if (!artist) { gallery(); return; }
    const works = WORKS.get(id) || [];
    main.innerHTML = `
      <section class="artist-page">
        <div class="wrap">
          <div class="artist-page__portrait">
            <img src="${artist.portrait}" alt="${esc(artist.name)}" decoding="async" fetchpriority="high">
          </div>
          <h1 class="artist-page__name">${esc(artist.name)}</h1>
          <p class="artist-page__years">${esc(artist.years)}</p>
          <div class="artist-page__bio">
            ${(artist.bio || artist.note || '').split('\n\n').map((part) => `<p>${esc(part)}</p>`).join('')}
          </div>
          <div class="works">
            ${works.map((p) => `
              <a class="work-card" href="#/painting/${p.id}">
                <div class="work-card__img">
                  <img src="${p.thumb}" alt="«${esc(p.title)}», ${esc(artist.name)}, ${esc(p.year)}" loading="lazy" decoding="async">
                </div>
                <h2 class="work-card__title">${esc(p.title)}</h2>
                <p class="work-card__year">${esc(p.year)}</p>
              </a>`).join('')}
          </div>
        </div>
      </section>`;
    document.title = `${artist.name} — art!`;
  }

  /* ---------- картина ---------- */

  function paintingPage(id) {
    const p = PAINTING.get(id);
    if (!p) { gallery(); return; }
    const artist = ARTIST.get(p.artist);
    main.innerHTML = `
      <section class="painting-page">
        <figure class="painting-page__figure">
          <div class="painting-page__canvas">
            <img src="${p.image}" width="${p.w}" height="${p.h}" alt="«${esc(p.title)}», ${esc(artist.name)}, ${esc(p.year)}" decoding="async" fetchpriority="high">
          </div>
        </figure>
        <div class="painting-page__info">
          <div class="painting-page__copy">
            <h1 class="painting-page__title">${esc(p.title)}</h1>
            <p class="painting-page__meta">${esc(artist.name)} · ${esc(p.year)}</p>
            ${p.about ? `<p class="painting-page__about">${esc(p.about)}</p>` : ''}
          </div>
          <div class="painting-page__actions">
            ${p.audio ? `<button class="btn" type="button" id="playBtn">
              <span class="play-icon" aria-hidden="true"></span>
              Воспроизвести
            </button>` : `<span class="painting-page__soon">Аудиогид скоро</span>`}
          </div>
        </div>
      </section>`;
    document.title = `${p.title} — art!`;
    const canvas = main.querySelector('.painting-page__canvas');
    const img = canvas.querySelector('img');
    const fitPainting = () => {
      const cw = canvas.clientWidth;
      const ch = canvas.clientHeight;
      const nw = img.naturalWidth || p.w;
      const nh = img.naturalHeight || p.h;
      if (!cw || !ch || !nw || !nh) return;
      const scale = Math.min(cw / nw, ch / nh);
      img.style.width = `${Math.max(1, Math.floor(nw * scale))}px`;
      img.style.height = `${Math.max(1, Math.floor(nh * scale))}px`;
    };
    if (paintingRO) paintingRO.disconnect();
    paintingRO = new ResizeObserver(fitPainting);
    paintingRO.observe(canvas);
    if (img.complete) fitPainting();
    else img.addEventListener('load', fitPainting, { once: true });
    requestAnimationFrame(fitPainting);
    const play = document.getElementById('playBtn');
    if (play) play.addEventListener('click', () => {
      lastTrigger = play;
      openWatch(p);
    });
  }

  /* ---------- просмотр ---------- */

  function buildMotion(p) {
    watchMotion.innerHTML = '';
    if (reduced || !p.motion) return;
    const width = watchImg.clientWidth;
    const height = watchImg.clientHeight;
    if (!width || !height) return;
    p.motion.forEach((region, i) => {
      const layer = document.createElement('div');
      layer.className = 'motion-layer';
      layer.style.left = `${region.x}%`;
      layer.style.top = `${region.y}%`;
      layer.style.width = `${region.w}%`;
      layer.style.height = `${region.h}%`;
      layer.style.backgroundImage = `url("${p.image}")`;
      layer.style.backgroundSize = `${(10000 / region.w).toFixed(2)}% ${(10000 / region.h).toFixed(2)}%`;
      layer.style.backgroundPosition = `${((region.x / (100 - region.w)) * 100).toFixed(2)}% ${((region.y / (100 - region.h)) * 100).toFixed(2)}%`;
      layer.style.setProperty('--dx', `${(region.dx * width).toFixed(1)}px`);
      layer.style.setProperty('--dy', `${(region.dy * height).toFixed(1)}px`);
      layer.style.setProperty('--rot', `${(i % 2 ? -0.09 : 0.09)}deg`);
      layer.style.setProperty('--dur', `${region.dur || 20}s`);
      layer.style.setProperty('--delay', `${region.delay || 0}s`);
      watchMotion.appendChild(layer);
    });
  }

  function setPlaying(playing) {
    stopBtn.hidden = !playing;
    exitBtn.hidden = playing;
    window.Ambient.duck(playing);
  }

  function openWatch(p) {
    if (!p) return;
    watchPainting = p;
    watchTitle.textContent = p.title;
    watchMeta.textContent = `${ARTIST.get(p.artist).name} · ${p.year}`;
    watchImg.alt = `«${p.title}», ${ARTIST.get(p.artist).name}, ${p.year}`;
    watchImg.src = p.image;
    watch.hidden = false;
    document.body.classList.add('is-watch');
    setPlaying(true);
    const play = () => {
      buildMotion(p);
      if (p.audio) {
        audio.src = p.audio;
        audio.currentTime = 0;
        audio.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
      } else {
        setPlaying(false);
      }
    };
    if (watchImg.complete && watchImg.naturalWidth) play();
    else watchImg.onload = play;
    stopBtn.focus({ preventScroll: true });
  }

  function stopGuide() {
    audio.pause();
    audio.currentTime = 0;
    setPlaying(false);
    if (watchPainting) exitBtn.focus({ preventScroll: true });
  }

  function closeWatch(silent) {
    if (watch.hidden) return;
    audio.pause();
    audio.currentTime = 0;
    watch.hidden = true;
    document.body.classList.remove('is-watch');
    watchMotion.innerHTML = '';
    watchPainting = null;
    setPlaying(false);
    if (!silent && lastTrigger && document.contains(lastTrigger)) {
      lastTrigger.focus({ preventScroll: true });
    }
  }

  /* ---------- звук ---------- */

  function updateSound() {
    soundBtn.setAttribute('aria-pressed', sound ? 'true' : 'false');
  }

  function setSound(value) {
    sound = Boolean(value);
    try { localStorage.setItem('art.sound', sound ? '1' : '0'); } catch (e) { /* ignore */ }
    window.Ambient.setEnabled(sound);
    updateSound();
  }

  /* ---------- маршруты ---------- */

  function route() {
    closeWatch(true);
    const raw = location.hash.replace(/^#\/?/, '');
    const [kind, id] = raw.split('/');
    if ((kind === 'artist' || kind === 'painting') && !document.getElementById('intro').classList.contains('is-done')) {
      if (window.Intro && window.Intro.skip) window.Intro.skip();
    }
    if (kind === 'artist') artistPage(id);
    else if (kind === 'painting') paintingPage(id);
    else gallery();
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
  }

  function goHome() {
    closeWatch(true);
    try { history.replaceState(null, '', '#/'); } catch (e) { /* ignore */ }
    gallery();
    window.scrollTo(0, 0);
  }

  window.ArtHome = goHome;

  /* ---------- события ---------- */

  soundBtn.addEventListener('click', () => {
    setSound(!sound);
    if (sound) window.Ambient.start();
  });

  exitBtn.addEventListener('click', () => closeWatch(false));
  stopBtn.addEventListener('click', stopGuide);
  audio.addEventListener('ended', () => {
    setPlaying(false);
  });

  document.addEventListener('keydown', (event) => {
    if (watch.hidden) return;
    if (event.key === 'Escape') {
      if (!stopBtn.hidden) stopGuide();
      else closeWatch(false);
      return;
    }
    if (event.key === 'Tab') {
      const focusable = [...watch.querySelectorAll('button, a[href]')].filter((node) => !node.hidden);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first) return;
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  });

  window.addEventListener('resize', () => {
    if (watchPainting) buildMotion(watchPainting);
  });

  document.addEventListener('art:enter', (event) => {
    sound = Boolean(event.detail && event.detail.sound);
    updateSound();
  });

  window.addEventListener('hashchange', route);

  updateSound();
  route();
})();
