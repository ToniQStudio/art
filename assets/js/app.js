/* app.js — маршруты, залы, художники, просмотр и аудиогид. */

(function () {
  'use strict';

  const D = window.ART || { eras: [], artists: [], paintings: [], meta: {} };
  const ERA = new Map(D.eras.map((e) => [e.id, e]));
  const ARTIST = new Map(D.artists.map((a) => [a.id, a]));
  const PAINTING = new Map(D.paintings.map((p) => [p.id, p]));
  const WORKS = new Map(D.artists.map((a) => [a.id, D.paintings.filter((p) => p.artist === a.id)]));
  const ERA_ORDER = new Map(D.eras.map((e, i) => [e.id, i]));
  const ARTIST_LIST = [...D.artists].sort((a, b) => ERA_ORDER.get(a.era) - ERA_ORDER.get(b.era));
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const main = document.getElementById('main');
  const head = document.getElementById('head');
  const soundBtn = document.getElementById('soundToggle');
  const viewer = document.getElementById('viewer');
  const artworkImg = document.getElementById('artworkImg');
  const artworkMotion = document.getElementById('artworkMotion');
  const player = document.getElementById('player');
  const playBtn = document.getElementById('playBtn');
  const playerFill = document.getElementById('playerFill');
  const playerSeek = document.getElementById('playerSeek');
  const playerTime = document.getElementById('playerTime');
  const transcript = document.getElementById('transcript');
  const textToggle = document.getElementById('textToggle');
  const audioEl = new Audio();
  audioEl.preload = 'auto';

  const state = {
    era: 'renaissance',
    country: 'all',
    sound: true,
    motion: !reduced,
    painting: null,
    currentArtist: null,
    lastView: 'home',
    lastFocus: null,
  };
  try {
    state.sound = localStorage.getItem('art.sound') !== '0';
    const motionPref = localStorage.getItem('art.motion');
    if (motionPref === '0') state.motion = false;
  } catch (e) { /* storage may be unavailable */ }

  /* ---------- helpers ---------- */

  const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));

  const plural = (n, one, few, many) => {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return one;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return few;
    return many;
  };

  const fmt = (seconds) => {
    const value = Math.max(0, Math.round(seconds || 0));
    return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`;
  };

  const countryName = (country) => (country === 'russia' ? 'Россия' : 'Мир');
  const num = (id) => (ERA.get(id) || {}).numeral || '';

  function setNav(name) {
    document.querySelectorAll('[data-nav]').forEach((link) => {
      if (link.getAttribute('data-nav') === name) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }

  let revealObserver = null;
  function observeReveals() {
    if (!revealObserver) {
      revealObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            revealObserver.unobserve(entry.target);
          }
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    }
    document.querySelectorAll('[data-reveal]:not(.is-in)').forEach((node) => revealObserver.observe(node));
  }

  function fadeImages() {
    document.querySelectorAll('img[data-fade]').forEach((img) => {
      const done = () => img.classList.add('is-loaded');
      if (img.complete && img.naturalWidth) done();
      else img.addEventListener('load', done, { once: true });
    });
  }

  function updateSoundBtn() {
    soundBtn.setAttribute('aria-pressed', state.sound ? 'true' : 'false');
    soundBtn.querySelector('.soundbtn__label').textContent = state.sound ? 'Звук' : 'Тихо';
  }

  /* ---------- home ---------- */

  function eraButtons() {
    return D.eras.map((era) => {
      const preview = new URL(era.preview, document.baseURI).href;
      return `
      <button class="era" type="button" data-era="${era.id}" aria-pressed="${era.id === state.era}"
        style="--era-img:url('${preview}')">
        <span class="era__num">${esc(era.numeral)}</span>
        <span class="era__name">${esc(era.name)}</span>
        <span class="era__years">${esc(era.years)}</span>
        <span class="era__count">${era.artists} ${plural(era.artists, 'художник', 'художника', 'художников')}</span>
      </button>`;
    }).join('');
  }

  function artistCard(artist) {
    const portrait = PAINTING.get(artist.portraitId);
    const focus = portrait ? portrait.focus : [0.5, 0.3];
    const works = WORKS.get(artist.id) || [];
    return `
      <a class="artist" href="#/artist/${artist.id}" data-reveal
         aria-label="${esc(artist.name)} — ${works.length} ${plural(works.length, 'картина', 'картины', 'картин')}">
        <div class="artist__media" style="background:${artist.color}">
          <img data-fade src="${artist.portrait}" alt="Фрагмент работы «${esc(portrait ? portrait.title : artist.name)}»"
            loading="lazy" decoding="async" style="--pos:${(focus[0] * 100).toFixed(1)}% ${(focus[1] * 100).toFixed(1)}%">
          <span class="artist__num" aria-hidden="true">${esc(num(artist.era))}</span>
          <span class="artist__go" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none"><path d="M5 12h13M12 5l7 7-7 7" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </span>
        </div>
        <div class="artist__body">
          <div>
            <div class="artist__name">${esc(artist.name)}</div>
            <div class="artist__years">${esc(artist.years)} · ${countryName(artist.country)}</div>
          </div>
          <div class="artist__count">${works.length} ${plural(works.length, 'картина', 'картины', 'картин')}</div>
        </div>
      </a>`;
  }

  function artistsSection() {
    const era = ERA.get(state.era);
    const list = ARTIST_LIST.filter((a) => a.era === era.id && (state.country === 'all' || a.country === state.country));
    const works = list.reduce((sum, a) => sum + (WORKS.get(a.id) || []).length, 0);
    const empty = !list.length;
    return `
      <div class="artists__head">
        <div>
          <h2 class="artists__title">Художники <em>${esc(era.genitive)}</em></h2>
          <p class="artists__sub">${esc(era.description)}</p>
        </div>
        <div class="segments" role="group" aria-label="Коллекция">
          <button type="button" data-country="all" aria-pressed="${state.country === 'all'}">Все</button>
          <button type="button" data-country="world" aria-pressed="${state.country === 'world'}">Мир</button>
          <button type="button" data-country="russia" aria-pressed="${state.country === 'russia'}">Россия</button>
        </div>
      </div>
      ${empty ? `
        <div class="empty">
          В этом зале нет художников из выбранной коллекции.
          <button type="button" data-country="all">Показать всех</button>
        </div>` : `
        <p class="artists__count" style="font-size:12px;color:var(--muted);margin:-16px 0 26px;">
          ${list.length} ${plural(list.length, 'художник', 'художника', 'художников')} · ${works} ${plural(works, 'картина', 'картины', 'картин')}
        </p>
        <div class="artist-grid">${list.map(artistCard).join('')}</div>`}`;
  }

  function renderArtists() {
    const section = document.getElementById('artistsSection');
    if (!section) return;
    section.innerHTML = artistsSection();
    document.querySelectorAll('[data-era]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-era') === state.era));
    });
    observeReveals();
    fadeImages();
  }

  function renderHome(options = {}) {
    state.currentArtist = null;
    state.lastView = 'home';
    const era = ERA.get(state.era) || D.eras[0];
    main.innerHTML = `
      <section class="hall">
        <div class="hall__in">
          <div class="hall__top">
            <div>
              <p class="hall__kicker">постоянная экспозиция · ${D.meta.eras || 8} залов</p>
              <h1>От Средневековья<br>до <em>XX века</em></h1>
            </div>
            <div class="hall__aside">
              <p>Восемь эпох, двадцать художников мира и России, шестьдесят картин. Выберите зал, затем художника — и слушайте: у каждой работы есть аудиогид, а детали холста медленно живут своей жизнью.</p>
              <div class="hall__stats">
                <div><b>${D.meta.artists || 20}</b><span>художников</span></div>
                <div><b>${D.meta.paintings || 60}</b><span>картин</span></div>
                <div><b>${D.meta.eras || 8}</b><span>эпох</span></div>
              </div>
            </div>
          </div>
        </div>
        <div class="eras">
          <div class="eras__scroll" aria-label="Эпохи">${eraButtons()}</div>
        </div>
        <div class="hall__in artists" id="artistsSection">${artistsSection(era)}</div>
      </section>`;
    setNav('hall');
    document.title = 'art! — галерея с аудиогидом: 20 художников, 8 эпох';
    observeReveals();
    fadeImages();
    if (options.restore) {
      const y = Number(sessionStorage.getItem('art.homeScroll') || 0);
      window.scrollTo(0, y);
    } else {
      window.scrollTo(0, 0);
    }
  }

  function selectEra(id) {
    if (!ERA.has(id) || id === state.era) return;
    state.era = id;
    renderArtists();
    try { history.replaceState(null, '', `#/era/${id}`); } catch (e) { /* ignore */ }
    const active = document.querySelector(`[data-era="${id}"]`);
    if (active) active.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    const section = document.getElementById('artistsSection');
    if (section && section.getBoundingClientRect().top > window.innerHeight - 140) {
      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  /* ---------- artist ---------- */

  function renderArtist(id, options = {}) {
    const artist = ARTIST.get(id);
    if (!artist) { renderHome(); return; }
    const works = WORKS.get(id) || [];
    const era = ERA.get(artist.era);
    const portrait = PAINTING.get(artist.portraitId);
    const focus = portrait ? portrait.focus : [0.5, 0.3];
    const index = ARTIST_LIST.findIndex((a) => a.id === artist.id);
    const prev = ARTIST_LIST[(index - 1 + ARTIST_LIST.length) % ARTIST_LIST.length];
    const next = ARTIST_LIST[(index + 1) % ARTIST_LIST.length];

    state.currentArtist = id;
    state.lastView = 'artist';

    main.innerHTML = `
      <section class="artistpage">
        <div class="wrap">
          <a class="backlink" href="#/">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" aria-hidden="true"><path d="M15 5l-7 7 7 7" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
            Все художники
          </a>
          <div class="artistpage__head">
            <div class="artistpage__portrait" style="background:${artist.color}">
              <img src="${artist.portrait}" alt="Фрагмент работы «${esc(portrait ? portrait.title : artist.name)}»"
                style="--pos:${(focus[0] * 100).toFixed(1)}% ${(focus[1] * 100).toFixed(1)}%" decoding="async" fetchpriority="high">
            </div>
            <div>
              <div class="artistpage__meta">
                <span>${esc(era.numeral)} · ${esc(era.name)}</span>
                <span><i aria-hidden="true"></i>${countryName(artist.country)}</span>
                <span>${works.length} ${plural(works.length, 'картина', 'картины', 'картин')} с аудиогидом</span>
              </div>
              <h1 class="artistpage__name">${esc(artist.name)}</h1>
              <p class="artistpage__original">${esc(artist.original)} · ${esc(artist.years)}</p>
              <p class="artistpage__note">${esc(artist.note)}</p>
            </div>
          </div>

          <div class="paintings">
            <div class="paintings__head">
              <h2>Картины</h2>
              <p>нажмите, чтобы открыть на весь экран</p>
            </div>
            <div class="painting-grid">
              ${works.map((p, i) => `
                <a class="painting" href="#/painting/${p.id}" data-reveal
                   aria-label="Смотреть «${esc(p.title)}» с аудиогидом">
                  <div class="painting__frame" style="background:${p.color}">
                    <img src="${p.thumb}" alt="«${esc(p.title)}», ${esc(artist.name)}, ${esc(p.year)}"
                      loading="${i === 0 ? 'eager' : 'lazy'}" decoding="async">
                    <span class="painting__play" aria-hidden="true">
                      <svg viewBox="0 0 24 24" width="16" height="16"><path d="M8 5.5v13l11-6.5-11-6.5z" fill="currentColor"/></svg>
                    </span>
                  </div>
                  <div class="painting__body">
                    <div>
                      <div class="painting__title">${esc(p.title)}</div>
                      <div class="painting__year">${esc(p.year)}</div>
                    </div>
                    <div class="painting__dur">${p.dur ? fmt(p.dur) : '—'}</div>
                  </div>
                </a>`).join('')}
            </div>
          </div>
        </div>
        <nav class="artistnav" aria-label="Другие художники">
          <a href="#/artist/${prev.id}"><span>Предыдущий художник</span><b>${esc(prev.name)}</b></a>
          <a href="#/artist/${next.id}"><span>Следующий художник</span><b>${esc(next.name)}</b></a>
        </nav>
      </section>`;
    setNav('hall');
    document.title = `${artist.name} — art!`;
    if (!options.keepScroll) window.scrollTo(0, 0);
    observeReveals();
    fadeImages();
  }

  /* ---------- about ---------- */

  function renderAbout() {
    state.currentArtist = null;
    state.lastView = 'about';
    main.innerHTML = `
      <section class="about">
        <div class="about__in">
          <p class="about__kicker">о проекте</p>
          <h1>Галерея, в которой можно задержаться</h1>
          <p class="about__lede">art! — эксперимент ToniQ Studio: музейный аудиогид, тихая музыка и живопись, которая не совсем стоит на месте.</p>
          <div class="about__grid">
            <div>
              <h2>Как устроено</h2>
              <p>Восемь эпох — от Средневековья до XX века. Двадцать художников: десять мировых и десять русских. У каждого — три работы, всего шестьдесят картин.</p>
              <p>Маршрут живёт в адресной строке: зал, художник и картина — отдельные ссылки. Их можно сохранить и отправить.</p>
            </div>
            <div>
              <h2>Аудиогид</h2>
              <p>К каждой картине написан короткий текст — на 15–25 секунд. Его читает голос, и он же показан в панели «Текст».</p>
              <p>Записи музеев защищены авторским правом, поэтому здесь собственный гид: тексты написаны для проекта и озвучены синтезом речи.</p>
            </div>
            <div>
              <h2>Живая живопись</h2>
              <p>На холсте остаются два-три фрагмента, вырезанные с мягкой маской. Они смещаются на несколько пикселей и возвращаются — цикл длится 16–30 секунд.</p>
              <p>Движение можно выключить кнопкой «Живая картина»; при системной настройке «меньше движения» оно отключается само.</p>
            </div>
            <div>
              <h2>Музыка</h2>
              <p>Фоновая музыка генерируется в браузере: медленные аккорды, редкие колокольчики и длинный реверб. Ни одного аудиофайла — и никаких лицензионных ограничений.</p>
              <p>Пока играет гид, музыка автоматически затихает.</p>
            </div>
            <div>
              <h2>Источники</h2>
              <p>Изображения — общественное достояние, Wikimedia Commons. В коллекции только работы, перешедшие в общественное достояние: поэтому здесь нет, например, Пикассо.</p>
              <p>Кредиты и ссылки на исходные файлы — в исходниках проекта (<code>tools/images.json</code>).</p>
            </div>
            <div>
              <h2>Технологии и статус</h2>
              <p>Статический сайт: HTML, CSS и JavaScript без сборщика и фреймворков. Мозаика на входе — CSS-плитки, музыка — Web Audio API, счётчиков и трекеров нет.</p>
              <p>Это первый этап. Дальше — записи профессиональных гидов, больше художников и режим «только картина».</p>
            </div>
          </div>
          <div class="about__back">
            <a class="backlink" href="#/">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" aria-hidden="true"><path d="M15 5l-7 7 7 7" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
              Вернуться в галерею
            </a>
          </div>
        </div>
      </section>`;
    setNav('about');
    document.title = 'О проекте — art!';
    window.scrollTo(0, 0);
    observeReveals();
  }

  /* ---------- viewer ---------- */

  function paintingNeighbours(id) {
    const p = PAINTING.get(id);
    if (!p) return { prev: null, next: null, index: 0, total: 0 };
    const works = WORKS.get(p.artist) || [];
    const index = works.findIndex((w) => w.id === id);
    return {
      prev: works[(index - 1 + works.length) % works.length],
      next: works[(index + 1) % works.length],
      index,
      total: works.length,
    };
  }

  function buildMotion(p) {
    if (!artworkMotion) return;
    artworkMotion.innerHTML = '';
    if (!state.motion) return;
    const width = artworkImg.clientWidth || 1200;
    const height = artworkImg.clientHeight || 800;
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
      layer.style.setProperty('--dur', `${region.dur}s`);
      layer.style.setProperty('--delay', `${region.delay}s`);
      artworkMotion.appendChild(layer);
    });
  }

  function relayoutMotion() {
    if (!state.painting) return;
    const p = PAINTING.get(state.painting);
    if (p) buildMotion(p);
  }

  function loadGuide(p) {
    if (!p.audio) {
      player.hidden = true;
      return;
    }
    player.hidden = false;
    if (audioEl.dataset.painting !== p.id) {
      audioEl.src = p.audio;
      audioEl.dataset.painting = p.id;
      audioEl.load();
    }
    playerTime.textContent = `${fmt(0)} / ${fmt(p.dur)}`;
    playerFill.style.width = '0%';
    playerSeek.value = '0';
    player.classList.remove('is-playing');
    playBtn.setAttribute('aria-label', 'Слушать аудиогид');
  }

  function setPlaying(playing) {
    player.classList.toggle('is-playing', playing);
    playBtn.setAttribute('aria-label', playing ? 'Пауза' : 'Слушать аудиогид');
    window.Ambient.duck(playing);
  }

  function playGuide() {
    if (!state.sound) setSound(true);
    audioEl.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
  }

  function pauseGuide() {
    audioEl.pause();
    setPlaying(false);
  }

  function toggleGuide() {
    if (audioEl.paused) playGuide();
    else pauseGuide();
  }

  function openPainting(id, options = {}) {
    const p = PAINTING.get(id);
    if (!p) return;
    const artist = ARTIST.get(p.artist);
    const era = ERA.get(p.era);
    const nav = paintingNeighbours(id);
    const wasOpen = Boolean(state.painting) && !viewer.hidden;
    state.painting = id;
    if (!wasOpen) state.lastFocus = document.activeElement;

    document.getElementById('viewerCrumb').textContent = `${artist.name} · ${era.name}`;
    document.getElementById('plateNum').textContent = `№ ${String(nav.index + 1).padStart(2, '0')} / ${String(nav.total).padStart(2, '0')}`;
    document.getElementById('plateTitle').textContent = p.title;
    document.getElementById('plateMeta').textContent = `${artist.name} · ${p.year}`;
    document.getElementById('transcriptTitle').textContent = p.title;
    document.getElementById('transcriptText').textContent = p.guide;
    document.getElementById('prevPainting').disabled = nav.total < 2;
    document.getElementById('nextPainting').disabled = nav.total < 2;

    artworkImg.alt = `«${p.title}», ${artist.name}, ${p.year}`;
    artworkImg.style.background = p.color;
    if (artworkImg.dataset.src !== p.image) {
      artworkImg.src = p.image;
      artworkImg.dataset.src = p.image;
    }
    if (artworkImg.complete && artworkImg.naturalWidth) buildMotion(p);
    else artworkImg.onload = () => buildMotion(p);

    loadGuide(p);
    closeTranscript();

    viewer.hidden = false;
    viewer.setAttribute('aria-hidden', 'false');
    document.body.classList.add('is-viewer');
    requestAnimationFrame(() => viewer.classList.add('is-open'));
    document.getElementById('motionToggle').setAttribute('aria-pressed', state.motion ? 'true' : 'false');
    viewer.classList.toggle('no-motion', !state.motion);
    if (options.focus !== false) {
      window.setTimeout(() => {
        const close = viewer.querySelector('[data-close]');
        if (close) close.focus({ preventScroll: true });
      }, 40);
    }
    if (state.sound) window.setTimeout(() => { if (state.painting === id && audioEl.paused) playGuide(); }, 350);
    document.title = `${p.title} — art!`;
  }

  function closePainting(options = {}) {
    if (!state.painting) return;
    const p = PAINTING.get(state.painting);
    const artistId = p ? p.artist : null;
    pauseGuide();
    viewer.classList.remove('is-open');
    viewer.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('is-viewer');
    closeTranscript();
    window.setTimeout(() => {
      if (!state.painting) viewer.hidden = true;
    }, 380);
    state.painting = null;
    if (options.syncHash !== false && artistId) {
      try { history.replaceState(null, '', `#/artist/${artistId}`); } catch (e) { /* ignore */ }
    }
    if (p) document.title = `${ARTIST.get(artistId).name} — art!`;
    if (state.lastFocus && document.contains(state.lastFocus)) {
      state.lastFocus.focus({ preventScroll: true });
    }
  }

  function stepPainting(delta) {
    if (!state.painting) return;
    const nav = paintingNeighbours(state.painting);
    const target = delta > 0 ? nav.next : nav.prev;
    if (!target) return;
    try { history.replaceState(null, '', `#/painting/${target.id}`); } catch (e) { /* ignore */ }
    openPainting(target.id, { focus: false });
  }

  function toggleMotion() {
    state.motion = !state.motion;
    try { localStorage.setItem('art.motion', state.motion ? '1' : '0'); } catch (e) { /* ignore */ }
    viewer.classList.toggle('no-motion', !state.motion);
    document.getElementById('motionToggle').setAttribute('aria-pressed', state.motion ? 'true' : 'false');
    if (state.painting) buildMotion(PAINTING.get(state.painting));
  }

  function setSound(on) {
    state.sound = Boolean(on);
    try { localStorage.setItem('art.sound', state.sound ? '1' : '0'); } catch (e) { /* ignore */ }
    window.Ambient.setEnabled(state.sound);
    if (!state.sound) pauseGuide();
    updateSoundBtn();
  }

  function openTranscript() {
    transcript.hidden = false;
    requestAnimationFrame(() => transcript.classList.add('is-open'));
    textToggle.setAttribute('aria-expanded', 'true');
    transcript.querySelector('[data-transcript-close]').focus({ preventScroll: true });
  }

  function closeTranscript() {
    if (!transcript || transcript.hidden) return;
    transcript.classList.remove('is-open');
    textToggle.setAttribute('aria-expanded', 'false');
    window.setTimeout(() => { if (!transcript.classList.contains('is-open')) transcript.hidden = true; }, 350);
  }

  /* ---------- audio events ---------- */

  audioEl.addEventListener('timeupdate', () => {
    const duration = audioEl.duration || (state.painting ? PAINTING.get(state.painting).dur : 0) || 0;
    if (!duration) return;
    const ratio = Math.min(1, audioEl.currentTime / duration);
    playerFill.style.width = `${ratio * 100}%`;
    playerSeek.value = String(Math.round(ratio * 1000));
    playerTime.textContent = `${fmt(audioEl.currentTime)} / ${fmt(duration)}`;
  });
  audioEl.addEventListener('play', () => setPlaying(true));
  audioEl.addEventListener('pause', () => setPlaying(false));
  audioEl.addEventListener('ended', () => setPlaying(false));

  playerSeek.addEventListener('input', () => {
    const duration = audioEl.duration || (state.painting ? PAINTING.get(state.painting).dur : 0);
    if (!duration) return;
    audioEl.currentTime = (Number(playerSeek.value) / 1000) * duration;
  });

  playBtn.addEventListener('click', toggleGuide);
  document.getElementById('prevPainting').addEventListener('click', () => stepPainting(-1));
  document.getElementById('nextPainting').addEventListener('click', () => stepPainting(1));
  document.getElementById('motionToggle').addEventListener('click', toggleMotion);
  textToggle.addEventListener('click', () => {
    if (transcript.hidden) openTranscript();
    else closeTranscript();
  });
  transcript.querySelector('[data-transcript-close]').addEventListener('click', closeTranscript);
  viewer.querySelector('[data-close]').addEventListener('click', () => closePainting());

  document.getElementById('fsToggle').addEventListener('click', () => {
    if (!document.fullscreenElement) {
      viewer.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.();
    }
  });
  document.addEventListener('fullscreenchange', () => {
    document.getElementById('fsToggle').setAttribute('aria-pressed', document.fullscreenElement ? 'true' : 'false');
  });

  /* ---------- input ---------- */

  main.addEventListener('click', (event) => {
    const eraBtn = event.target.closest('[data-era]');
    if (eraBtn) {
      selectEra(eraBtn.getAttribute('data-era'));
      return;
    }
    const countryBtn = event.target.closest('[data-country]');
    if (countryBtn) {
      state.country = countryBtn.getAttribute('data-country');
      renderArtists();
    }
  });

  soundBtn.addEventListener('click', () => {
    setSound(!state.sound);
    if (state.sound) window.Ambient.start();
  });

  document.addEventListener('keydown', (event) => {
    if (!state.painting) return;
    const tag = (event.target.tagName || '').toLowerCase();
    if (event.key === 'Escape') {
      if (!transcript.hidden) closeTranscript();
      else closePainting();
      return;
    }
    if (tag === 'input' || tag === 'textarea') return;
    if (event.key === 'ArrowRight') { event.preventDefault(); stepPainting(1); }
    else if (event.key === 'ArrowLeft') { event.preventDefault(); stepPainting(-1); }
    else if (event.code === 'Space') { event.preventDefault(); toggleGuide(); }
    else if (event.key.toLowerCase() === 'm') { toggleMotion(); }
    else if (event.key === 'Tab') {
      const focusable = [...viewer.querySelectorAll('button, [href], input, [tabindex]:not([tabindex="-1"])')]
        .filter((node) => !node.disabled && node.offsetParent !== null);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(relayoutMotion, 220);
  });

  window.addEventListener('scroll', () => {
    head.classList.toggle('is-scrolled', window.scrollY > 12);
  }, { passive: true });

  /* ---------- routing ---------- */

  function saveHomeScroll() {
    if (state.lastView === 'home') {
      try { sessionStorage.setItem('art.homeScroll', String(window.scrollY)); } catch (e) { /* ignore */ }
    }
  }

  function route() {
    const raw = location.hash.replace(/^#\/?/, '');
    const [kind, id] = raw.split('/');

    if (kind === 'painting') {
      const p = PAINTING.get(id);
      if (!p) { history.replaceState(null, '', '#/'); renderHome(); return; }
      if (state.currentArtist !== p.artist) renderArtist(p.artist, { keepScroll: true });
      openPainting(id);
      return;
    }

    if (state.painting) closePainting({ syncHash: false });

    if (kind === 'artist') {
      saveHomeScroll();
      renderArtist(id);
      return;
    }
    if (kind === 'about') {
      saveHomeScroll();
      renderAbout();
      return;
    }
    if (kind === 'era' && ERA.has(id)) {
      state.era = id;
      renderHome({ restore: false });
      return;
    }
    renderHome({ restore: state.lastView !== 'home' });
  }

  window.addEventListener('hashchange', route);

  /* start audio at the first gesture on deep links */
  function startAudioOnce() {
    if (document.body.classList.contains('is-intro')) return;
    if (state.sound && !window.Ambient.enabled) window.Ambient.setEnabled(true);
    document.removeEventListener('pointerdown', startAudioOnce);
    document.removeEventListener('keydown', startAudioOnce);
  }

  document.addEventListener('art:enter', (event) => {
    state.sound = Boolean(event.detail && event.detail.sound);
    updateSoundBtn();
  });

  document.addEventListener('pointerdown', startAudioOnce, { passive: true });
  document.addEventListener('keydown', startAudioOnce);

  updateSoundBtn();
  route();
  head.classList.toggle('is-scrolled', window.scrollY > 12);
})();
