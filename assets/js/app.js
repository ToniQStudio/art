/* app.js — залы, художник, картина, полноэкранный просмотр. */

(function () {
  'use strict';

  const D = window.ART || { eras: [], artists: [], paintings: [] };
  const ERA = new Map(D.eras.map((e) => [e.id, e]));
  const ARTIST = new Map(D.artists.map((a) => [a.id, a]));
  const PAINTING = new Map(D.paintings.map((p) => [p.id, p]));
  const WORKS = new Map(D.artists.map((a) => [a.id, D.paintings.filter((p) => p.artist === a.id && p.artistWorks !== false)]));
  const MUSEUM = new Map((D.museums || []).map((m) => [m.id, m]));
  const ARTIST_FEED = D.eras.flatMap((era) =>
    D.artists
      .filter((a) => a.era === era.id && !a.hidden)
      .sort((a, b) => yearStart(a.years) - yearStart(b.years) || a.name.localeCompare(b.name, 'ru'))
  );
  const MUSEUM_ORDER = [
    'louvre', 'vatican', 'met', 'uffizi', 'russian-museum', 'tretyakov',
    'national-gallery', 'hermitage', 'orsay', 'prado', 'moma', 'rijksmuseum',
    'pushkin', 'guggenheim',
  ];
  const MUSEUM_RANK = new Map(MUSEUM_ORDER.map((id, index) => [id, index]));
  const MUSEUM_FEED = (D.museums || []).slice().sort((a, b) =>
    (MUSEUM_RANK.get(a.id) ?? MUSEUM_ORDER.length) - (MUSEUM_RANK.get(b.id) ?? MUSEUM_ORDER.length)
    || (b.works?.length || 0) - (a.works?.length || 0)
    || a.name.localeCompare(b.name, 'ru')
  );
  const GUIDE_CACHE = new Map();
  function loadGuide(id) {
    if (GUIDE_CACHE.has(id)) return GUIDE_CACHE.get(id);
    const version = (D.meta && D.meta.guideVersion) ? `?v=${encodeURIComponent(D.meta.guideVersion)}` : '';
    const url = `assets/guides/${encodeURIComponent(id)}.json${version}`;
    const promise = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(String(res.status));
        return res.json();
      })
      .then((data) => (data && typeof data.text === 'string' ? data.text : ''))
      .catch(() => '');
    GUIDE_CACHE.set(id, promise);
    return promise;
  }
  let paintingRO = null;
  let watchRO = null;
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  const main = document.getElementById('main');
  const soundBtn = document.getElementById('soundToggle');
  const headNav = document.getElementById('headNav');
  const watch = document.getElementById('watch');
  const watchImg = document.getElementById('watchImg');
  const watchPause = document.getElementById('watchPause');
  const watchClose = document.getElementById('watchClose');
  const watchNotice = document.getElementById('watchNotice');
  const watchStatus = document.getElementById('watchStatus');
  const watchTimes = document.getElementById('watchTimes');
  const audio = new Audio();
  audio.preload = 'auto';
  audio.volume = 1;
  audio.loop = false;
  audio.autoplay = false;

  const magnifier = document.createElement('div');
  magnifier.className = 'art-magnifier';
  magnifier.setAttribute('aria-hidden', 'true');
  watch.appendChild(magnifier);
  let magnifierTarget = null;
  const MAGNIFIER_ZOOM = 2.6;

  let sound = true;
  let watchPainting = null;
  let watchPaused = false;
  let watchEnded = false;
  let watchAudioStarted = false;
  let watchControlsTimer = 0;
  let watchAudioTimer = 0;
  let watchNoticeTimer = 0;
  let watchNoticeHideTimer = 0;
  let lastTrigger = null;
  try {
    sound = localStorage.getItem('art.sound') !== '0';
  } catch (e) { /* storage may be unavailable */ }

  function setHeadNav(kind) {
    if (!headNav) return;
    if (kind !== 'artists' && kind !== 'museums') {
      headNav.innerHTML = '';
      return;
    }
    const artistsActive = kind === 'artists';
    headNav.innerHTML = `
      <a class="head-tab${artistsActive ? '' : ' is-active'}" href="#/museums"${artistsActive ? '' : ' aria-current="page"'}>Музеи</a>
      <a class="head-tab${artistsActive ? ' is-active' : ''}" href="#/"${artistsActive ? ' aria-current="page"' : ''}>Художники</a>
    `;
  }

  const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
  const norm = (value) => String(value == null ? '' : value).toLowerCase().replace(/ё/g, 'е').trim();

  function workMeta(p) {
    const rows = [['Размер', p.size], ['Материал', p.material], ['Техника', p.technique]];
    return `<div class="work-card__meta">${rows.map(([label, value]) => `<p>${label} – ${esc(value || '—')}</p>`).join('')}</div>`;
  }

  function paintingMeta(p) {
    const rows = [['Размер', p.size], ['Материал', p.material], ['Техника', p.technique]];
    return `<dl class="painting-page__meta">${rows.map(([label, value]) => `<div><dt>${label}</dt><dd>${esc(value || '—')}</dd></div>`).join('')}</dl>`;
  }

  function yearStart(value) {
    const text = String(value || '').toLowerCase();
    const match = text.match(/(1[0-9]{3}|20[0-9]{2}|[0-9]{3})/);
    if (match) return Number(match[1]);
    if (/xii\b|xii\s*век/.test(text)) return 1100;
    if (/xi\b|xi\s*век/.test(text)) return 1000;
    if (/xiii\b|xiii\s*век/.test(text)) return 1200;
    if (/xiv\b|xiv\s*век/.test(text)) return 1300;
    if (/xv\b|xv\s*век/.test(text)) return 1400;
    if (/xvi\b|xvi\s*век/.test(text)) return 1500;
    if (/xvii\b|xvii\s*век/.test(text)) return 1600;
    if (/xviii\b|xviii\s*век/.test(text)) return 1700;
    if (/xix\b|xix\s*век/.test(text)) return 1800;
    if (/xx\b|xx\s*век/.test(text)) return 1900;
    return Number.POSITIVE_INFINITY;
  }

  const byYear = (a, b) => yearStart(a.year) - yearStart(b.year);

  function detailNavigation(type, id) {
    const list = type === 'artist' ? ARTIST_FEED : MUSEUM_FEED;
    const index = list.findIndex((item) => item.id === id);
    if (index < 0) return '';
    const prev = list[index - 1];
    const next = list[index + 1];
    if (!prev && !next) return '';
    const base = type === 'artist' ? 'artist' : 'museum';
    const labelPrev = type === 'artist' ? 'Предыдущий художник' : 'Предыдущий музей';
    const labelNext = type === 'artist' ? 'Следующий художник' : 'Следующий музей';
    const thumb = (item) => type === 'artist' ? item.portrait : item.photo;
    const link = (item, direction, label) => {
      const isNext = direction === 'next';
      const arrow = isNext
        ? '<svg class="detail-nav__arrow" viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
        : '<svg class="detail-nav__arrow" viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      const image = `<img class="detail-nav__thumb" src="${esc(thumb(item))}" alt="" loading="lazy" decoding="async">`;
      const copy = `<span class="detail-nav__copy"><span class="detail-nav__label">${label}</span><span class="detail-nav__name">${esc(item.name)}</span></span>`;
      return `<a class="detail-nav__item detail-nav__item--${direction}" href="#/${base}/${esc(item.id)}" rel="${direction}">${isNext ? `${copy}${image}${arrow}` : `${arrow}${image}${copy}`}</a>`;
    };
    return `<nav class="detail-nav" aria-label="Соседние ${type === 'artist' ? 'художники' : 'музеи'}">
      ${prev ? link(prev, 'prev', labelPrev) : '<span class="detail-nav__spacer" aria-hidden="true"></span>'}
      ${next ? link(next, 'next', labelNext) : '<span class="detail-nav__spacer" aria-hidden="true"></span>'}
    </nav>`;
  }

  /* ---------- галерея ---------- */

  function gallery() {
    setHeadNav('artists');
    if (paintingRO) { paintingRO.disconnect(); paintingRO = null; }
    if (window.Ambient) window.Ambient.setMood('gallery');
    const sections = D.eras.map((era) => {
      const artists = ARTIST_FEED.filter((a) => a.era === era.id);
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
      <div class="artists">
        <header class="wrap artists__head">
          <p class="eyebrow">мастера и эпохи</p>
          <h1 class="artists__title">Художники</h1>
          <p class="artists__intro">От Средневековья до XX века: художники, без которых трудно представить историю искусства. Выберите имя — внутри откроется галерея мастера.</p>
        </header>
        <div class="gallery">
          ${sections}
        </div>
      </div>`;
    document.title = 'Художники — art!';
  }

  /* ---------- поиск по сайту ---------- */

  function bindGlobalSearch() {
    const input = document.getElementById('globalSearchInput');
    const results = document.getElementById('globalSearchResults');
    if (!input || !results) return;
    const searchRoot = input.closest('.head-search');
    const museumByWork = new Map();
    for (const museum of D.museums || []) {
      for (const workId of museum.works || []) museumByWork.set(workId, museum);
    }
    const setOpen = (open) => {
      results.hidden = !open;
      input.setAttribute('aria-expanded', String(open));
    };
    const render = () => {
      const query = norm(input.value);
      if (!query) { setOpen(false); results.innerHTML = ''; return; }
      const artists = D.artists
        .filter((a) => !a.hidden)
        .map((a) => ({ a, hay: norm([a.name, a.original, a.years].filter(Boolean).join(' ')) }))
        .filter((item) => item.hay.includes(query))
        .sort((x, y) => Number(norm(y.a.name).startsWith(query)) - Number(norm(x.a.name).startsWith(query)))
        .slice(0, 6);
      const museums = (D.museums || [])
        .map((m) => ({ m, hay: norm([m.name, m.city, m.country].filter(Boolean).join(' ')) }))
        .filter((item) => item.hay.includes(query))
        .sort((x, y) => Number(norm(y.m.name).startsWith(query)) - Number(norm(x.m.name).startsWith(query)))
        .slice(0, 5);
      const paintings = D.paintings
        .map((p) => {
          const artist = ARTIST.get(p.artist);
          const museum = museumByWork.get(p.id);
          return {
            p,
            artist,
            museum,
            hay: norm([p.title, artist?.name, artist?.original, museum?.name, museum?.city, museum?.country].filter(Boolean).join(' ')),
          };
        })
        .filter((item) => item.hay.includes(query))
        .sort((x, y) => Number(norm(y.p.title).startsWith(query)) - Number(norm(x.p.title).startsWith(query)))
        .slice(0, 10);
      if (!artists.length && !museums.length && !paintings.length) {
        setOpen(true);
        results.innerHTML = `<p class="artist-search__empty">Ничего не найдено. Попробуйте художника, музей или картину.</p>`;
        return;
      }
      setOpen(true);
      results.innerHTML = `
        ${artists.length ? `<section class="artist-search__group" aria-labelledby="global-search-artists-label">
          <h2 class="artist-search__heading" id="global-search-artists-label">Художники <span>${artists.length}</span></h2>
          <div class="artist-search__list">
            ${artists.map(({ a }) => `<a class="artist-search__item" href="#/artist/${a.id}">
              <img class="artist-search__thumb artist-search__thumb--artist" src="${a.portrait}" alt="" loading="lazy" decoding="async">
              <span class="artist-search__copy"><span class="artist-search__name">${esc(a.name)}</span><span class="artist-search__meta">${esc(a.years)}</span></span>
            </a>`).join('')}
          </div>
        </section>` : ''}
        ${museums.length ? `<section class="artist-search__group" aria-labelledby="global-search-museums-label">
          <h2 class="artist-search__heading" id="global-search-museums-label">Музеи <span>${museums.length}</span></h2>
          <div class="artist-search__list">
            ${museums.map(({ m }) => `<a class="artist-search__item" href="#/museum/${m.id}">
              <img class="artist-search__thumb" src="${esc(m.photo)}" alt="" loading="lazy" decoding="async">
              <span class="artist-search__copy"><span class="artist-search__name">${esc(m.name)}</span><span class="artist-search__meta">${esc(m.city)} · ${esc(m.country)}</span></span>
            </a>`).join('')}
          </div>
        </section>` : ''}
        ${paintings.length ? `<section class="artist-search__group" aria-labelledby="global-search-paintings-label">
          <h2 class="artist-search__heading" id="global-search-paintings-label">Картины <span>${paintings.length}</span></h2>
          <div class="artist-search__list">
            ${paintings.map(({ p, artist, museum }) => `<a class="artist-search__item" href="#/painting/${p.id}">
              <img class="artist-search__thumb" src="${esc(p.thumb)}" alt="" loading="lazy" decoding="async">
              <span class="artist-search__copy"><span class="artist-search__name">${esc(p.title)}</span><span class="artist-search__meta">${esc(artist?.name || '')}${museum ? ` · ${esc(museum.name)}` : ''}</span></span>
            </a>`).join('')}
          </div>
        </section>` : ''}`;
    };
    input.addEventListener('input', render);
    input.addEventListener('focus', () => { if (norm(input.value)) render(); });
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        input.value = '';
        results.innerHTML = '';
        setOpen(false);
        input.blur();
      }
      if (event.key === 'Enter') {
        const first = results.querySelector('.artist-search__item');
        if (first) { event.preventDefault(); first.click(); }
      }
    });
    results.addEventListener('click', (event) => {
      if (event.target.closest('.artist-search__item')) setOpen(false);
    });
    document.addEventListener('pointerdown', (event) => {
      if (searchRoot && !searchRoot.contains(event.target)) setOpen(false);
    });
    window.addEventListener('hashchange', () => setOpen(false));
  }

  /* ---------- художник ---------- */

  function artistPage(id) {
    setHeadNav('');
    if (paintingRO) { paintingRO.disconnect(); paintingRO = null; }
    if (window.Ambient) window.Ambient.setMood('gallery');
    const artist = ARTIST.get(id);
    if (!artist || artist.hidden) { gallery(); return; }
    const works = (WORKS.get(id) || []).slice().sort(byYear);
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
              <a class="work-card${p.adult ? ' is-adult' : ''}" href="#/painting/${p.id}?from=artist/${artist.id}">
                <div class="work-card__img">
                  <img src="${p.thumb}" alt="«${esc(p.title)}», ${esc(artist.name)}, ${esc(p.year)}" loading="lazy" decoding="async">
                  ${p.adult ? '<span class="work-card__adult">18+</span>' : ''}
                </div>
                <div class="work-card__head">
                  <h2 class="work-card__title">${esc(p.title)}<span class="work-card__date"> · ${esc(p.year)}</span></h2>
                </div>
                <p class="work-card__author">${esc(artist.name)} · ${esc(artist.years)}</p>
                ${workMeta(p)}
              </a>`).join('')}
          </div>
          ${detailNavigation('artist', artist.id)}
        </div>
      </section>`;
    document.title = `${artist.name} — art!`;
    bindFullscreenImage(main.querySelector('.artist-page__portrait img'), {
      title: artist.name,
      image: artist.portrait,
      alt: `Портрет: ${artist.name}`,
    });
  }

  /* ---------- музеи ---------- */

  function museumsPage() {
    setHeadNav('museums');
    if (paintingRO) { paintingRO.disconnect(); paintingRO = null; }
    if (window.Ambient) window.Ambient.setMood('gallery');
    const museums = MUSEUM_FEED;
    main.innerHTML = `
      <section class="museums">
        <div class="wrap museums__head">
          <p class="eyebrow">собрания мира</p>
          <h1 class="museums__title">Музеи</h1>
          <p class="museums__intro">От древности до XX века: собрания, без которых трудно представить историю искусства. Выберите музей — внутри вас ждёт коллекция.</p>
        </div>
        <div class="wrap museum-grid">
          ${museums.map((m, index) => `
            <a class="museum-card" href="#/museum/${m.id}" data-museum-id="${m.id}">
              <div class="museum-card__media">
                <img src="${m.photo}" alt="${esc(m.photoAlt)}" loading="lazy" decoding="async">
              </div>
              <div class="museum-card__body">
                <h2 class="museum-card__name">${esc(m.name)}</h2>
                <p class="museum-card__place">${esc(m.city)} · ${esc(m.country)}</p>
              </div>
            </a>`).join('')}
        </div>
      </section>`;
    document.title = 'Музеи — art!';
  }

  function museumPage(id) {
    setHeadNav('');
    if (paintingRO) { paintingRO.disconnect(); paintingRO = null; }
    if (window.Ambient) window.Ambient.setMood('gallery');
    const museum = MUSEUM.get(id);
    if (!museum) { museumsPage(); return; }
    const works = (museum.works || []).map((wid) => PAINTING.get(wid)).filter(Boolean).sort(byYear);
    main.innerHTML = `
      <section class="museum-page">
        <div class="wrap">
          <figure class="museum-page__figure">
            <img src="${museum.panorama || museum.photo}" alt="${esc(museum.photoAlt)}" width="1600" height="800" decoding="async" fetchpriority="high">
          </figure>
          <h1 class="museum-page__name">${esc(museum.name)}</h1>
          <p class="museum-page__place">${esc(museum.city)} · ${esc(museum.country)}</p>
          <div class="museum-page__bio">
            <p>${esc(museum.description)}</p>
          </div>
          ${works.length ? `<div class="works">
            ${works.map((p) => {
              const artist = ARTIST.get(p.artist);
              return `<a class="work-card${p.adult ? ' is-adult' : ''}" href="#/painting/${p.id}?from=museum/${museum.id}">
                <div class="work-card__img">
                  <img src="${p.thumb}" alt="«${esc(p.title)}», ${esc(artist.name)}, ${esc(p.year)}" loading="lazy" decoding="async">
                  ${p.adult ? '<span class="work-card__adult">18+</span>' : ''}
                </div>
                <div class="work-card__head">
                  <h2 class="work-card__title">${esc(p.title)}<span class="work-card__date"> · ${esc(p.year)}</span></h2>
                </div>
                <p class="work-card__author">${esc(artist.name)} · ${esc(artist.years)}</p>
                ${workMeta(p)}
              </a>`;
            }).join('')}
          </div>` : `<p class="museum-page__empty">Лента картин этого музея готовится.</p>`}
          ${detailNavigation('museum', museum.id)}
        </div>
      </section>`;
    document.title = `${museum.name} — art!`;
    bindFullscreenImage(main.querySelector('.museum-page__figure img'), {
      title: museum.name,
      image: museum.panorama || museum.photo,
      alt: museum.photoAlt || museum.name,
    });
  }

  /* ---------- картина ---------- */

  function paintingContextFromLocation() {
    const raw = location.hash.replace(/^#\/?/, '');
    const [kind, id] = raw.split('/');
    if ((kind === 'museum' || kind === 'artist') && id) return { type: kind, id };
    return null;
  }

  function paintingSequence(context, currentId) {
    if (!context) return [];
    let list = [];
    if (context.type === 'museum') {
      const museum = MUSEUM.get(context.id);
      list = (museum?.works || []).map((wid) => PAINTING.get(wid)).filter(Boolean);
    } else if (context.type === 'artist') {
      list = WORKS.get(context.id) || [];
    }
    return list.slice().sort(byYear);
  }

  const MOOD_OVERRIDES = {
    'leonardo-mona': 'portrait',
    'delacroix-liberty': 'military',
    'gericault-raft': 'tragic',
    'goya-third-may': 'military',
    'goya-second-may': 'military',
    'goya-saturn': 'tragic',
    'picasso-demoiselles': 'modern',
    'matisse-dance': 'romantic',
    'klimt-kiss': 'romantic',
    'warhol-marilyn': 'modern',
    'vangogh-starry': 'landscape',
    'munch-scream': 'tragic',
    'rembrandt-prodigal': 'sacred',
    'rembrandt-nightwatch': 'military',
    'david-coronation': 'military',
    'poussin-arcadia': 'landscape',
    'vermeer-milkmaid': 'portrait',
    'dali-persistence': 'modern',
    'warhol-soup': 'modern',
    'gauguin-ahaoe': 'romantic',
    'rousseau-dream': 'modern',
    'bruegel-hunters': 'landscape',
  };

  function moodFor(p) {
    if (MOOD_OVERRIDES[p.id]) return MOOD_OVERRIDES[p.id];
    const artist = ARTIST.get(p.artist);
    const era = artist?.era || '';
    const title = String(p.title || '').toLowerCase();
    if (/(битв|сраж|батал|бой|атак|побежд|переправ|войн|воен|солдат|арми|полк|переход|ватерлоо|бородин|полтав|ганнибал|сдача|бред|революц|бунт|восстани|казн|расстрел|суворов|ермак|свобод|дозор|офицер|кавалер|стрельц|запорож|рыцар|герника|коронац)/.test(title)) return 'military';
    if (/(смерт|убий|оплак|распят|мучен|страдан|пьета|погреб|гроб|утоп|отруб|трагед|ад |страшн|апокалипс|избиен|гнев|самоубий|юдифь|олеферн|плот|медуз|помпеи|снятие с креста|несение креста|голгоф|крестн|меланхол|дуэл|панихид|резн|слеп|безум|дракон|изгнан|потоп|отчаян|горе|грозн)/.test(title)) return 'tragic';
    if (/(мадонн|христ|бог|свят|апостол|троиц|благовещ|поклонен|икон|ангел|ра[йя]|грехопад|сотворен|воскрес|крещен|тайная вечеря|молен|блудн|спас|иоанн|предтеч|пророк|сивилл|алтар|диспут|причаст|преображ|храм|церк|маэста|вселенск|древний днями|адам|ева|сусанн|магдалин|кающ|покров)/.test(title)) return 'sacred';
    if (/(любов|венер|флор|поцел|свадьб|невест|возлюбл|купидон|адонис|даная|леда|нимф|галант|паломничество|танц|ревнуешь|концерт|граци|вакх|похищ|одалиск|баня|мулен|бал в|психе|встреч)/.test(title)) return 'romantic';
    if (/(пейзаж|поле|лес|море|горы|сад|река|озер|зим|лето|осень|весн|кувшинк|стог|облак|небо|улиц|город|мельниц|пруд|берег|волна|долин|роща|луг|снег|охотник|пастух|вал|грачи|покой|вид |вид$|скал|дожд|закан|рассвет|закат|радуг|лунн|луна|солн|восход|зар[яю]|туман|бур[яи]|кораб|рейс|регат|бульвар|вокзал|кафе|террас|мост|улочк|крыш|колос|рожь|сено|сенокос|траве|дорог|просёл|окрестност|башн|собор|двор|дом|ночь|утро|март|апрел|май|июн|июл|август|сентябр|октябр|ноябр|декабр|лошад|озеро|волг)/.test(title)) return 'landscape';
    if (/(натюрморт|цвет|фрукт|яблок|груш|ваза|сыр|виноград|рыб|стол|букет|персик|лимон|апельсин|яйц|устриц|дич|снедь|завтрак)/.test(title)) return 'still';
    if (/(композиц|импровизац|абстракт|квадрат|круг|номер|супремат|кубизм|констру|белое на белом|цветовые|постоянств|суп|банк)/.test(title)) return 'modern';
    if (/(портрет|автопортрет|дама|женщин|мужчин|девушк|юнош|ребен|семья|мать|отец|мона лиза|джоконда|молочниц|менин|регент|цыган|маха|неизвестн|кружевниц|астроном|флейтист|прях|мастерск|анатом|олимпия|лизация|бобов|едок|криспен|прачк|сеятель|веяльщиц|собирательниц|морозов|тройк|не ждали|витрувиан|ферроньер|урбинск|портретн|бюст|голов[аыу]|король|королев|император|княз|графин|царевн|боярын)/.test(title)) return 'portrait';
    if (era === 'modern' || era === 'contemporary') return 'modern';
    if (era === 'impressionism') return 'landscape';
    if (era === 'romanticism') return 'romantic';
    if (era === 'realism') return 'portrait';
    if (era === 'medieval' || era === 'renaissance') return 'sacred';
    if (era === 'baroque') return 'portrait';
    return 'portrait';
  }

  function pageMood() {
    const raw = location.hash.replace(/^#\/?/, '');
    const [kind, rawId] = raw.split('/');
    const [id] = String(rawId || '').split('?');
    if (kind === 'painting') {
      const p = PAINTING.get(id);
      if (p) return moodFor(p);
    }
    return 'gallery';
  }

  function paintingPage(id) {
    setHeadNav('');
    const p = PAINTING.get(id);
    if (!p) { gallery(); return; }
    const artist = ARTIST.get(p.artist);
    if (window.Ambient) window.Ambient.setMood(moodFor(p));
    const rawHash = location.hash.replace(/^#\/?/, '');
    const query = rawHash.includes('?') ? rawHash.slice(rawHash.indexOf('?') + 1) : '';
    const from = new URLSearchParams(query).get('from') || '';
    const [fromType, fromId] = from.split('/');
    const context = (fromType === 'museum' || fromType === 'artist') && fromId ? { type: fromType, id: fromId } : null;
    const sequence = paintingSequence(context, id);
    const index = sequence.findIndex((item) => item.id === p.id);
    const prev = index > 0 ? sequence[index - 1] : null;
    const next = index >= 0 && index < sequence.length - 1 ? sequence[index + 1] : null;
    const hasNav = Boolean(context && sequence.length > 1);
    const adult = Boolean(p.adult);
    main.innerHTML = `
      <section class="painting-page">
                <figure class="painting-page__figure${adult ? ' is-adult' : ''}">
          <div class="painting-page__canvas">
            <img src="${p.image}" width="${p.w}" height="${p.h}" alt="«${esc(p.title)}», ${esc(artist.name)}, ${esc(p.year)}" decoding="async" fetchpriority="high" role="button" tabindex="0" aria-label="Открыть картину на весь экран">
          </div>
          ${adult ? '<button class="painting-page__adult" id="adultReveal" type="button" aria-label="Показать картину без размытия">18+</button>' : ''}
        </figure>
        <div class="painting-page__info">
          <div class="painting-page__head">
            <div class="painting-page__copy">
              <h1 class="painting-page__title">
                <span class="painting-page__title-text">${esc(p.title)}</span>
                <span class="painting-page__year">• ${esc(p.year)}</span>
              </h1>
            </div>
            <div class="painting-page__actions">
              ${hasNav ? `<div class="painting-nav" aria-label="Соседние картины">
                <button class="painting-nav__btn" type="button" id="prevPainting" aria-label="Предыдущая картина" ${prev ? '' : 'disabled'}>
                  <svg class="painting-nav__icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M18 12H6M6 12l5-5M6 12l5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
                </button>
                <button class="painting-nav__btn" type="button" id="nextPainting" aria-label="Следующая картина" ${next ? '' : 'disabled'}>
                  <svg class="painting-nav__icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M6 12h12M18 12l-5-5M18 12l-5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
                </button>
              </div>` : ''}
              <button class="painting-page__text-btn" id="textBtn" type="button" aria-label="Текст о картине" aria-expanded="false" aria-controls="paintingDrawer">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true"><path d="M5 6h14M5 10h14M5 14h9M5 18h11" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
              </button>
              <button class="btn btn--secondary" type="button" id="playBtn" ${p.audio ? '' : 'disabled'}>Воспроизвести</button>
            </div>
          </div>
          <p class="painting-page__details">${esc(artist.name)} <span class="painting-page__sep">•</span> ${esc(String(artist.years || '').replace(/\s*[–-]\s*/g, ' – '))}</p>
          <div class="painting-page__body">
            ${paintingMeta(p)}
            ${(p.caption || p.about || p.fact) ? `<p class="painting-page__about">${esc(p.caption || [p.about, p.fact].filter(Boolean).join(' '))}</p>` : ''}
          </div>
        </div>
        <aside class="painting-drawer" id="paintingDrawer" aria-hidden="true">
          <button class="painting-drawer__close" id="drawerClose" type="button" aria-label="Закрыть текст">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
          </button>
          <div class="painting-drawer__body" id="drawerBody">
            <p class="painting-drawer__label">${p.audio ? 'Текст аудиогида' : (p.hasGuide ? 'Текст о картине' : 'О картине')}</p>
            <h2 class="painting-drawer__title">${esc(p.title)}</h2>
            <p class="painting-drawer__text">${esc(p.caption || [p.about, p.fact].filter(Boolean).join(' ') || 'Текст пока готовится.')}</p>
          </div>
        </aside>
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

    const drawer = document.getElementById('paintingDrawer');
    const drawerText = drawer ? drawer.querySelector('.painting-drawer__text') : null;
    if (p.hasGuide && drawerText) {
      loadGuide(p.id).then((text) => {
        if (text && drawerText.isConnected) drawerText.textContent = text;
      });
    }
    const textBtn = document.getElementById('textBtn');
    const drawerClose = document.getElementById('drawerClose');
    const setDrawer = (open) => {
      if (!drawer || !textBtn) return;
      drawer.classList.toggle('is-open', open);
      drawer.setAttribute('aria-hidden', open ? 'false' : 'true');
      textBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) drawerClose.focus({ preventScroll: true });
      else textBtn.focus({ preventScroll: true });
    };
    if (textBtn) textBtn.addEventListener('click', () => setDrawer(!drawer.classList.contains('is-open')));
    if (drawerClose) drawerClose.addEventListener('click', () => setDrawer(false));

    const adultReveal = document.getElementById('adultReveal');
    if (adultReveal) adultReveal.addEventListener('click', () => {
      const figure = main.querySelector('.painting-page__figure');
      figure.classList.add('is-revealed');
      adultReveal.remove();
    });

    const paintingImg = main.querySelector('.painting-page__figure img');
    if (paintingImg) {
      const openImage = () => {
        const figure = paintingImg.closest('.painting-page__figure');
        if (figure.classList.contains('is-adult') && !figure.classList.contains('is-revealed')) return;
        openWatch(p, true);
      };
      paintingImg.addEventListener('click', openImage);
      paintingImg.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          openImage();
        }
      });
    }

    const play = document.getElementById('playBtn');
    if (play && !play.disabled) play.addEventListener('click', () => {
      setDrawer(false);
      lastTrigger = play;
      if (sound) window.Ambient.start();
      openWatch(p);
    });
    const goToPainting = (target) => {
      if (!target) return;
      try {
        const suffix = context ? `?from=${context.type}/${context.id}` : '';
        history.replaceState({}, '', `#/painting/${target.id}${suffix}`);
      } catch (e) { /* ignore */ }
      paintingPage(target.id);
      window.scrollTo(0, 0);
    };
    const prevBtn = document.getElementById('prevPainting');
    const nextBtn = document.getElementById('nextPainting');
    if (prevBtn) prevBtn.addEventListener('click', () => goToPainting(prev));
    if (nextBtn) nextBtn.addEventListener('click', () => goToPainting(next));
  }

  /* ---------- просмотр ---------- */

  function hideWatchNotice() {
    if (!watchNotice) return;
    clearTimeout(watchNoticeTimer);
    clearTimeout(watchNoticeHideTimer);
    watchNotice.classList.remove('is-visible');
    watchNoticeHideTimer = window.setTimeout(() => {
      if (!watchNotice.classList.contains('is-visible')) watchNotice.hidden = true;
    }, 650);
  }

  function showWatchNotice(message, duration = 5000) {
    if (!watchNotice) return;
    clearTimeout(watchNoticeTimer);
    clearTimeout(watchNoticeHideTimer);
    watchNotice.textContent = message;
    watchNotice.hidden = false;
    requestAnimationFrame(() => watchNotice.classList.add('is-visible'));
    if (duration) {
      watchNoticeTimer = window.setTimeout(hideWatchNotice, duration);
    }
  }

  function showCheckSoundNotice() {
    showWatchNotice('Проверьте, что звук на устройстве включён');
  }

  function handleWatchAudioError() {
    watchPaused = true;
    watchAudioStarted = false;
    updateWatchPause();
    showWatchNotice('Не удалось запустить аудиогид. Проверьте, что звук включён и разрешён автозапуск.', 5000);
    showWatchControls();
  }

  function showWatchControls() {
    if (!watch || watch.hidden) return;
    if (!watchPaused && !watchEnded && !watchAudioStarted) {
      watch.classList.remove('is-controls');
      return;
    }
    watch.classList.add('is-controls');
    clearTimeout(watchControlsTimer);
    if (!watchPaused && !watchEnded) {
      watchControlsTimer = window.setTimeout(() => watch.classList.remove('is-controls'), 5000);
    }
  }

  function updateWatchPause() {
    if (!watchPause) return;
    const stopped = watchPaused || watchEnded || !watchAudioStarted;
    watchPause.textContent = stopped ? 'Воспроизвести' : 'Остановить';
    watchPause.setAttribute('aria-label', stopped ? 'Воспроизвести' : 'Остановить');
    updateWatchHud();
  }

  function formatWatchTime(value) {
    if (!Number.isFinite(value) || value < 0) return '0:00';
    const total = Math.floor(value);
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
  }

  function updateWatchHud() {
    if (!watchStatus || !watchTimes) return;
    const playing = Boolean(watchPainting && !watchPaused && !watchEnded && !audio.paused);
    watchStatus.dataset.state = playing ? 'playing' : 'stopped';
    watchStatus.setAttribute('aria-label', playing ? 'Аудио воспроизводится' : 'Аудио остановлено');
    const fallback = watchPainting && Number.isFinite(watchPainting.dur) ? watchPainting.dur : 0;
    const total = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : fallback;
    const current = Number.isFinite(audio.currentTime) ? Math.min(audio.currentTime, total || audio.currentTime) : 0;
    watchTimes.textContent = `${formatWatchTime(current)} / ${formatWatchTime(total)}`;
  }

  function hideMagnifier() {
    if (magnifierTarget) magnifierTarget.classList.remove('is-magnifier-active');
    magnifierTarget = null;
    magnifier.classList.remove('is-visible');
  }

  function updateMagnifier(img, event) {
    if (!img || event.pointerType === 'touch') return;
    const figure = img.closest('.painting-page__figure');
    if (figure && figure.classList.contains('is-adult') && !figure.classList.contains('is-revealed')) {
      hideMagnifier();
      return;
    }
    const rect = img.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) {
      hideMagnifier();
      return;
    }
    const source = img.currentSrc || img.src;
    if (!source || !rect.width || !rect.height) return;
    const size = magnifier.offsetWidth || 510;
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    magnifier.style.backgroundImage = `url(${JSON.stringify(source)})`;
    magnifier.style.backgroundSize = `${rect.width * MAGNIFIER_ZOOM}px ${rect.height * MAGNIFIER_ZOOM}px`;
    magnifier.style.backgroundPosition = `${size / 2 - x * MAGNIFIER_ZOOM}px ${size / 2 - y * MAGNIFIER_ZOOM}px`;
    magnifier.style.transform = `translate(${event.clientX - size / 2}px, ${event.clientY - size / 2}px)`;
    img.classList.add('is-magnifier-active');
    magnifier.classList.add('is-visible');
  }

  function bindMagnifier(img) {
    if (!img || img.dataset.magnifierBound === '1') return;
    img.dataset.magnifierBound = '1';
    img.addEventListener('pointermove', (event) => {
      magnifierTarget = img;
      updateMagnifier(img, event);
    });
    img.addEventListener('pointerleave', () => {
      if (magnifierTarget === img) hideMagnifier();
    });
    img.addEventListener('pointercancel', hideMagnifier);
  }

  function scheduleWatchAudio() {
    clearTimeout(watchAudioTimer);
    watchAudioTimer = window.setTimeout(() => {
      if (!watchPainting || watchPaused) return;
      audio.play().then(() => {
        watchAudioStarted = true;
        updateWatchPause();
      }).catch(() => {
        handleWatchAudioError();
      });
    }, 5000);
  }

  function toggleWatchPause() {
    if (!watchPainting) return;
    if (watchEnded) {
      watchEnded = false;
      watchPaused = false;
      audio.currentTime = 0;
      audio.play().then(() => {
        watchAudioStarted = true;
        updateWatchPause();
        showWatchControls();
      }).catch(() => {
        handleWatchAudioError();
      });
      if (sound && window.Ambient) window.Ambient.resume();
      updateWatchPause();
      showWatchControls();
      return;
    }
    watchPaused = !watchPaused;
    if (watchPaused) {
      audio.pause();
      watchAudioStarted = false;
      clearTimeout(watchAudioTimer);
      hideWatchNotice();
    } else {
      if (audio.src) {
        if (audio.currentTime > 0) {
          audio.play().then(() => {
            watchAudioStarted = true;
            updateWatchPause();
            showWatchControls();
          }).catch(() => {
            handleWatchAudioError();
          });
        } else {
          showCheckSoundNotice();
          scheduleWatchAudio();
        }
      }
      if (sound && window.Ambient) window.Ambient.resume();
    }
    updateWatchPause();
    showWatchControls();
  }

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
    if (window.Ambient && window.Ambient.duck) window.Ambient.duck(playing);
  }

  function bindFullscreenImage(img, view) {
    if (!img) return;
    img.setAttribute('role', 'button');
    img.setAttribute('tabindex', '0');
    img.setAttribute('aria-label', `${view.title}: открыть на весь экран`);
    const open = () => {
      lastTrigger = img;
      openWatch(view, true);
    };
    img.addEventListener('click', open);
    img.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        open();
      }
    });
  }

  function openWatch(p, imageOnly = false) {
    if (!p) return;
    hideMagnifier();
    if (!imageOnly && window.Ambient) {
      window.Ambient.setMood(moodFor(p));
      window.Ambient.start();
    }
    const currentDrawer = document.getElementById('paintingDrawer');
    currentDrawer?.classList.remove('is-open');
    currentDrawer?.setAttribute('aria-hidden', 'true');
    document.getElementById('textBtn')?.setAttribute('aria-expanded', 'false');
    watchPainting = p;
    watchPaused = false;
    watchEnded = false;
    watchAudioStarted = false;
    setPlaying(false);
    updateWatchPause();
    const artist = p.artist ? ARTIST.get(p.artist) : null;
    watchImg.alt = p.alt || (artist ? `«${p.title}», ${artist.name}, ${p.year}` : p.title);
    watchImg.src = p.image;
    watchImg.setAttribute('aria-label', `«${p.title}», закрыть просмотр`);
    watch.classList.toggle('watch--image-only', imageOnly);
    watch.hidden = false;
    document.body.classList.add('is-watch');
    if (!imageOnly) {
      setPlaying(true);
      showCheckSoundNotice();
    } else {
      hideWatchNotice();
    }
    if (watchRO) watchRO.disconnect();
    watchRO = new ResizeObserver(fitWatch);
    watchRO.observe(watch);
    if (watchImg.complete && watchImg.naturalWidth) fitWatch();
    else watchImg.onload = fitWatch;
    requestAnimationFrame(fitWatch);
    clearTimeout(watchAudioTimer);
    if (!imageOnly && p.audio) {
      audio.src = p.audio;
      audio.currentTime = 0;
      scheduleWatchAudio();
    }
    updateWatchHud();
    const tryFullscreen = (fn, arg) => {
      if (!fn) return false;
      try {
        const result = fn.call(watch, arg);
        if (result && result.catch) result.catch(() => {});
        return true;
      } catch (e) { return false; }
    };
    if (!imageOnly && !tryFullscreen(watch.requestFullscreen, { navigationUI: 'hide' })) {
      if (!tryFullscreen(watch.requestFullscreen)) tryFullscreen(watch.webkitRequestFullscreen);
    }
    watchImg.focus({ preventScroll: true });
  }

  function closeWatch(silent) {
    if (watch.hidden) return;
    hideMagnifier();
    audio.pause();
    audio.currentTime = 0;
    clearTimeout(watchAudioTimer);
    watch.hidden = true;
    watchPaused = false;
    watchEnded = false;
    watchAudioStarted = false;
    clearTimeout(watchControlsTimer);
    hideWatchNotice();
    watch.classList.remove('is-controls', 'watch--image-only');
    document.body.classList.remove('is-watch');
    if (watchRO) { watchRO.disconnect(); watchRO = null; }
    watchImg.removeAttribute('style');
    watchPainting = null;
    setPlaying(false);
    if (window.Ambient) {
      if (sound) {
        window.Ambient.setMood(pageMood());
        window.Ambient.resume();
      } else {
        window.Ambient.setEnabled(false);
        window.Ambient.setMood(pageMood());
      }
    }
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
    const pending = sound && window.Ambient && window.Ambient.state === 'suspended';
    soundBtn.setAttribute('aria-pressed', sound && !pending ? 'true' : 'false');
    soundBtn.setAttribute('aria-label', sound && !pending ? 'Выключить звук' : 'Включить звук');
  }

  function setSound(value) {
    sound = Boolean(value);
    try { localStorage.setItem('art.sound', sound ? '1' : '0'); } catch (e) { /* ignore */ }
    const inPlayback = watch && !watch.hidden && !watch.classList.contains('watch--image-only');
    if (!inPlayback) window.Ambient.setEnabled(sound);
    updateSound();
  }

  document.addEventListener('art:sound', (event) => {
    sound = Boolean(event.detail && event.detail.sound);
    updateSound();
  });
  document.addEventListener('art:audio', updateSound);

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

  function restoreDetailScroll(state) {
    if (!state || state.detailScroll == null) return false;
    const saved = Number(state.detailScroll) || 0;
    requestAnimationFrame(() => window.scrollTo(0, saved));
    return true;
  }

  function restoreMuseums(state) {
    if (!state || state.museumsScroll == null) return false;
    const card = state.museumsCard
      ? document.querySelector(`.museum-card[data-museum-id="${state.museumsCard}"]`)
      : null;
    const saved = Number(state.museumsScroll) || 0;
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
    const atStart = !location.hash || location.hash === '#/';
    if (atStart && history.state && history.state.introEntry) {
      if (window.Intro && document.getElementById('intro').classList.contains('is-done')) {
        gallery();
        window.Intro.show();
      }
      return;
    }
    const raw = location.hash.replace(/^#\/?/, '');
    const [kind, rawId] = raw.split('/');
    const [id] = String(rawId || '').split('?');
    if (kind !== 'painting') {
    }
    if (kind !== 'painting' && window.Ambient) window.Ambient.setMood('gallery');
    if (['artist', 'painting', 'museums', 'museum'].includes(kind) && !document.getElementById('intro').classList.contains('is-done')) {
      if (window.Intro && window.Intro.skip) window.Intro.skip();
    }
    if (kind === 'artist') {
      artistPage(id);
      if (restoreDetailScroll(history.state)) {
        main.focus({ preventScroll: true });
        return;
      }
    } else if (kind === 'painting') paintingPage(id);
    else if (kind === 'museums') {
      museumsPage();
      if (restoreMuseums(history.state)) {
        main.focus({ preventScroll: true });
        return;
      }
    } else if (kind === 'museum') {
      museumPage(id);
      if (restoreDetailScroll(history.state)) {
        main.focus({ preventScroll: true });
        return;
      }
    } else {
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
    if (window.Ambient) window.Ambient.setMood('gallery');
    gallery();
    window.scrollTo(0, 0);
  }

  window.ArtHome = goHome;

  /* ---------- события ---------- */

  main.addEventListener('click', (event) => {
    const paintingLink = event.target.closest('a[href*="#/painting/"]');
    if (paintingLink) {
      try {
        const rawHref = paintingLink.getAttribute('href') || '';
        const query = rawHref.includes('?') ? rawHref.slice(rawHref.indexOf('?') + 1) : '';
        const from = new URLSearchParams(query).get('from') || '';
        const [fromType, fromId] = from.split('/');
        if (fromType === 'museum' || fromType === 'artist') {
          history.replaceState({ ...(history.state || {}), detailScroll: window.scrollY, detailKind: fromType, detailId: fromId }, '');
        } else {
          history.replaceState({ ...(history.state || {}), galleryScroll: window.scrollY }, '');
        }
      } catch (e) { /* history/storage may be unavailable */ }
    }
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

  main.addEventListener('click', (event) => {
    const card = event.target.closest('.museum-card');
    if (!card || !card.dataset.museumId) return;
    try {
      history.replaceState({
        ...(history.state || {}),
        museumsScroll: window.scrollY,
        museumsCard: card.dataset.museumId,
      }, '');
    } catch (e) { /* history may be unavailable */ }
  });

  soundBtn.addEventListener('click', () => {
    const ambient = window.Ambient;
    if (sound && ambient && ambient.state !== 'running') {
      ambient.start();
      updateSound();
      return;
    }
    setSound(!sound);
    if (sound) window.Ambient.start();
  });

  watch.addEventListener('mousemove', showWatchControls);
  watch.addEventListener('touchstart', showWatchControls, { passive: true });
  if (watchPause) watchPause.addEventListener('click', toggleWatchPause);
  if (watchClose) watchClose.addEventListener('click', () => closeWatch(false));
  watchImg.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      closeWatch(false);
    }
  });
  bindMagnifier(watchImg);
  audio.addEventListener('timeupdate', updateWatchHud);
  audio.addEventListener('loadedmetadata', updateWatchHud);
  audio.addEventListener('durationchange', updateWatchHud);
  audio.addEventListener('pause', () => {
    updateWatchHud();
  });
  audio.addEventListener('play', () => {
    if (watchEnded) {
      audio.pause();
      audio.currentTime = 0;
      return;
    }
    updateWatchHud();
  });
  audio.addEventListener('ended', () => {
    if (watch.hidden || !watchPainting) return;
    watchEnded = true;
    watchPaused = false;
    watchAudioStarted = false;
    audio.pause();
    updateWatchPause();
    showWatchControls();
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

  let ambientPrimed = false;
  const primeAmbient = () => {
    if (ambientPrimed) return;
    ambientPrimed = true;
    if (sound && window.Ambient) window.Ambient.start();
  };
  document.addEventListener('pointerdown', primeAmbient, { once: true, capture: true });
  document.addEventListener('keydown', primeAmbient, { once: true, capture: true });

  let routeHash = location.hash;
  window.addEventListener('hashchange', () => {
    routeHash = location.hash;
    route();
  });
  window.addEventListener('popstate', () => {
    // Same-URL history entries (start screen and gallery both live at #/)
    // do not emit hashchange, so route them explicitly.
    if (location.hash === routeHash) route();
  });

  bindGlobalSearch();
  updateSound();
  route();
  if (sound && window.Ambient) window.Ambient.start();
})();
