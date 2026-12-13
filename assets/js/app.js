/* app.js — залы, художник, картина, полноэкранный просмотр. */

(function () {
  'use strict';

  const D = window.ART || { eras: [], artists: [], paintings: [] };
  const ERA = new Map(D.eras.map((e) => [e.id, e]));
  const ARTIST = new Map(D.artists.map((a) => [a.id, a]));
  const PAINTING = new Map(D.paintings.map((p) => [p.id, p]));
  const WORKS = new Map(D.artists.map((a) => [a.id, D.paintings.filter((p) => p.artist === a.id)]));
  const MUSEUM = new Map((D.museums || []).map((m) => [m.id, m]));
  let paintingRO = null;
  let watchRO = null;
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  const main = document.getElementById('main');
  const soundBtn = document.getElementById('soundToggle');
  const watch = document.getElementById('watch');
  const watchImg = document.getElementById('watchImg');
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
                <a class="artist-card" href="#/artist/${a.id}" data-artist-id="${a.id}">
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

  /* ---------- музеи ---------- */

  function museumsPage() {
    if (paintingRO) { paintingRO.disconnect(); paintingRO = null; }
    const museums = D.museums || [];
    main.innerHTML = `
      <section class="museums">
        <div class="wrap museums__head">
          <p class="eyebrow">собрания мира</p>
          <h1 class="museums__title">Музеи</h1>
          <p class="museums__intro">Десять музеев, без которых трудно представить историю искусства. Начните с собрания — а внутри вас ждёт коллекция.</p>
        </div>
        <div class="wrap museum-grid">
          ${museums.map((m, index) => `
            <a class="museum-card" href="#/museum/${m.id}">
              <div class="museum-card__media">
                <img src="${m.cover}" alt="${esc(m.coverAlt)}" loading="lazy" decoding="async">
                <span class="museum-card__index">${String(index + 1).padStart(2, '0')}</span>
              </div>
              <div class="museum-card__body">
                <p class="museum-card__place">${esc(m.city)} · ${esc(m.country)}</p>
                <h2 class="museum-card__name">${esc(m.name)}</h2>
                <p class="museum-card__desc">${esc(m.description)}</p>
                <span class="museum-card__link">Смотреть музей <span aria-hidden="true">→</span></span>
              </div>
            </a>`).join('')}
        </div>
      </section>`;
    document.title = 'Музеи — art!';
  }

  function museumPage(id) {
    if (paintingRO) { paintingRO.disconnect(); paintingRO = null; }
    const museum = MUSEUM.get(id);
    if (!museum) { museumsPage(); return; }
    main.innerHTML = `
      <section class="museum-page">
        <div class="wrap">
          <a class="museum-page__back" href="#/museums">← Все музеи</a>
          <div class="museum-page__hero">
            <figure class="museum-page__figure">
              <img src="${museum.coverFull}" alt="${esc(museum.coverAlt)}" decoding="async" fetchpriority="high">
              <figcaption>${esc(museum.coverAlt)}</figcaption>
            </figure>
            <div class="museum-page__copy">
              <p class="eyebrow">${esc(museum.city)} · ${esc(museum.country)}</p>
              <h1 class="museum-page__name">${esc(museum.name)}</h1>
              <p class="museum-page__desc">${esc(museum.description)}</p>
              <dl class="museum-page__meta">
                <div><dt>Основан</dt><dd>${esc(museum.founded)}</dd></div>
                <div><dt>Город</dt><dd>${esc(museum.city)}</dd></div>
              </dl>
            </div>
          </div>
          <section class="museum-page__collection">
            <div class="museum-page__collection-head">
              <div>
                <p class="eyebrow">коллекция</p>
                <h2>Лента картин</h2>
              </div>
              <span class="museum-page__soon">скоро</span>
            </div>
            <div class="museum-page__empty">
              <p>Лента картин этого музея готовится. Пока можно вернуться к списку музеев или посмотреть художников.</p>
              <a class="btn" href="#/">К художникам</a>
            </div>
          </section>
        </div>
      </section>`;
    document.title = `${museum.name} — art!`;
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
            <p class="painting-page__meta">${esc(p.year)}</p>
            <p class="painting-page__details">${esc(artist.name)} · ${esc(artist.years)}</p>
            ${(p.about || p.fact) ? `<p class="painting-page__about">${esc([p.about, p.fact].filter(Boolean).join(' '))}</p>` : ''}
          </div>
          <div class="painting-page__actions">
            ${p.audio ? `<button class="btn btn--secondary" type="button" id="playBtn">Воспроизвести</button>` : `<span class="painting-page__soon">Аудиогид скоро</span>`}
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

  function fitWatch() {
    if (watch.hidden || !watchPainting) return;
    const cs = getComputedStyle(watch);
    const cw = watch.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const ch = watch.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const nw = watchImg.naturalWidth || watchPainting.w;
    const nh = watchImg.naturalHeight || watchPainting.h;
    if (!cw || !ch || !nw || !nh) return;
    const scale = Math.min(cw / nw, ch / nh);
    watchImg.style.width = `${Math.max(1, Math.floor(nw * scale))}px`;
    watchImg.style.height = `${Math.max(1, Math.floor(nh * scale))}px`;
  }

  function setPlaying(playing) {
    window.Ambient.duck(playing);
  }

  function openWatch(p) {
    if (!p) return;
    watchPainting = p;
    watchImg.alt = `«${p.title}», ${ARTIST.get(p.artist).name}, ${p.year}`;
    watchImg.src = p.image;
    watch.hidden = false;
    document.body.classList.add('is-watch');
    setPlaying(true);
    if (watchRO) watchRO.disconnect();
    watchRO = new ResizeObserver(fitWatch);
    watchRO.observe(watch);
    if (watchImg.complete && watchImg.naturalWidth) fitWatch();
    else watchImg.onload = fitWatch;
    requestAnimationFrame(fitWatch);
    if (p.audio) {
      audio.src = p.audio;
      audio.currentTime = 0;
      audio.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    }
    const tryFullscreen = (fn, arg) => {
      if (!fn) return false;
      try {
        const result = fn.call(watch, arg);
        if (result && result.catch) result.catch(() => {});
        return true;
      } catch (e) { return false; }
    };
    if (!tryFullscreen(watch.requestFullscreen, { navigationUI: 'hide' })) {
      if (!tryFullscreen(watch.requestFullscreen)) tryFullscreen(watch.webkitRequestFullscreen);
    }
    watchImg.focus({ preventScroll: true });
  }

  function closeWatch(silent) {
    if (watch.hidden) return;
    audio.pause();
    audio.currentTime = 0;
    watch.hidden = true;
    document.body.classList.remove('is-watch');
    if (watchRO) { watchRO.disconnect(); watchRO = null; }
    watchImg.removeAttribute('style');
    watchPainting = null;
    setPlaying(false);
    const full = document.fullscreenElement || document.webkitFullscreenElement;
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    if (full && exit) {
      try { const result = exit.call(document); if (result && result.catch) result.catch(() => {}); } catch (e) { /* ignore */ }
    }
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

  function restoreGallery(state) {
    if (!state || state.galleryScroll == null) return false;
    const card = state.galleryArtist
      ? document.querySelector(`.artist-card[data-artist-id="${state.galleryArtist}"]`)
      : null;
    const saved = Number(state.galleryScroll) || 0;
    requestAnimationFrame(() => {
      window.scrollTo(0, saved);
      requestAnimationFrame(() => {
        if (!card) return;
        const head = document.querySelector('.head')?.offsetHeight || 0;
        const rect = card.getBoundingClientRect();
        if (rect.top < head || rect.bottom > window.innerHeight) {
          window.scrollTo(0, Math.max(0, window.scrollY + rect.top - head - 24));
        }
      });
    });
    return true;
  }

  function route() {
    closeWatch(true);
    const raw = location.hash.replace(/^#\/?/, '');
    const [kind, id] = raw.split('/');
    if (['artist', 'painting', 'museums', 'museum'].includes(kind) && !document.getElementById('intro').classList.contains('is-done')) {
      if (window.Intro && window.Intro.skip) window.Intro.skip();
    }
    if (kind === 'artist') artistPage(id);
    else if (kind === 'painting') paintingPage(id);
    else if (kind === 'museums') museumsPage();
    else if (kind === 'museum') museumPage(id);
    else {
      gallery();
      if (restoreGallery(history.state)) {
        main.focus({ preventScroll: true });
        return;
      }
    }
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

  main.addEventListener('click', (event) => {
    const card = event.target.closest('.artist-card');
    if (!card || !card.dataset.artistId) return;
    try {
      history.replaceState({
        ...(history.state || {}),
        galleryScroll: window.scrollY,
        galleryArtist: card.dataset.artistId,
      }, '');
    } catch (e) { /* history may be unavailable */ }
  });

  soundBtn.addEventListener('click', () => {
    setSound(!sound);
    if (sound) window.Ambient.start();
  });

  watch.addEventListener('click', () => closeWatch(false));
  watchImg.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      closeWatch(false);
    }
  });
  audio.addEventListener('ended', () => {
    if (!watch.hidden) closeWatch(false);
  });

  document.addEventListener('keydown', (event) => {
    if (watch.hidden) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeWatch(false);
    }
  });

  const onFullscreenChange = () => {
    const full = document.fullscreenElement || document.webkitFullscreenElement;
    if (!full && !watch.hidden) closeWatch(true);
  };
  document.addEventListener('fullscreenchange', onFullscreenChange);
  document.addEventListener('webkitfullscreenchange', onFullscreenChange);

  window.addEventListener('resize', () => {
    if (watchPainting) fitWatch();
  });

  document.addEventListener('art:enter', (event) => {
    sound = Boolean(event.detail && event.detail.sound);
    updateSound();
  });

  window.addEventListener('hashchange', route);

  updateSound();
  route();
})();
