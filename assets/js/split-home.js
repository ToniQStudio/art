(() => {
  const root = document.getElementById('stage');
  const panels = Array.from(root.querySelectorAll('.panel'));
  const center = root.querySelector('.center');
  const homeMark = root.querySelector('.home-mark');
  const status = document.getElementById('splitStatus');
  const data = window.ART || {};

  const assetBase = new URL('./', location.href).href;
  const asset = (value) => new URL(String(value).replace(/^\//, ''), assetBase).href;

  // Для стартовой мозаики — облегчённые варианты (assets/img/mosaic), полные
  // исходники остаются в лентах и на страницах картин. Один и тот же data-путь
  // превращается в имя миниатюры заменой «/» на «-».
  const mosaicThumb = (value) => {
    const clean = String(value).split('?', 1)[0].replace(/^\/+/, '').replace(/^assets\/img\//, '');
    return `assets/img/mosaic/${clean.replace(/\//g, '-')}?v=20261225b`;
  };
  // Только фотография со страницы музея (та же panorama || photo, что в
  // .museum-page__figure), без фото из компактных карточек списка музеев.
  const museumSources = [...new Set((data.museums || [])
    .map((museum) => museum.panorama || museum.photo)
    .filter(Boolean))].map(mosaicThumb);
  // Отдельный низковесный набор стартовых портретов: квадратные 256×256 WebP q55.
  // Версия в URL сбрасывает старый 480×640 кэш после пересборки.
  const portraitMosaicThumb = (value) => mosaicThumb(value);
  // Карточки художников внутри стартовой панели: 600×800 WebP q72 вместо
  // полноразмерных 1800×2400. Отдельный набор, страницы художников не тронуты.
  const feedPortraitThumb = (artist) => `assets/img/portraits-feed/${encodeURIComponent(artist.id)}.webp?v=20261225b`;
  const portraitSources = (data.artists || [])
    .filter((artist) => !artist.hidden)
    .map((artist) => artist.portrait)
    .filter(Boolean)
    .map(portraitMosaicThumb);
  if (!portraitSources.length) portraitSources.push(...(data.intro || []).map((item) => item.src).filter(Boolean));

  function seeded(seed) {
    let state = seed >>> 0;
    return () => {
      state += 0x6D2B79F5;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffled(list, random) {
    const result = list.slice();
    for (let i = result.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  const mosaics = new Map();

  function appendMosaicTile(state) {
    const { kind, holder, sequence } = state;
    const i = state.count++;
    let photoIndex = i % sequence.length;
    const usedIndexes = new Set(Array.from(holder.children, (el) => Number(el.dataset.photoIndex)));
    if (usedIndexes.has(photoIndex)) {
      for (let k = 1; k < sequence.length; k += 1) {
        const candidate = (photoIndex + k) % sequence.length;
        if (!usedIndexes.has(candidate)) { photoIndex = candidate; break; }
      }
    }
    const source = sequence[photoIndex];
    const tile = document.createElement('div');
    tile.className = 'panel__tile';
    tile.style.setProperty('--i', i % 36);
    tile.dataset.photoIndex = String(photoIndex);
    tile.style.backgroundImage = `url("${asset(source)}")`;
    holder.appendChild(tile);
    // Стартовые плитки должны сразу иметь конечный размер: без входной
    // анимации scale(1.06)→1, иначе при перезагрузке все карточки заметно
    // уменьшаются до нужного размера полтора секунды.
  }

  // Держим только те плитки, которые реально закрывают экран.
  // Раньше всегда было 96 музейных и 192 портретных плиток — лишние пересчитывались при каждом кадре анимации.
  function ensureMosaic(kind, force = false) {
    const state = mosaics.get(kind);
    const view = root.dataset.state || 'split';
    if (!state || (!force && view !== 'split' && view !== kind) || !state.holder.clientWidth) return;
    const { holder } = state;
    if (!state.count) appendMosaicTile(state);
    const columns = getComputedStyle(holder).gridTemplateColumns.split(/\s+/).filter(Boolean).length;
    if (!columns) return;
    // Во время анимации ширины 1fr-колонки ещё не финального размера. Для
    // расчёта нужного числа строк берём ширину, которая будет после перехода,
    // иначе временно добавляются десятки лишних плиток, а при закрытии они
    // удаляются и анимируются заново.
    let panelWidth = 0;
    const returningToSplit = root.classList.contains('is-returning-from-artists')
      || root.classList.contains('is-returning-from-museums');
    if (!root.classList.contains('is-panel-moving')) {
      panelWidth = holder.clientWidth;
    } else if (view === 'split') {
      // При возврате по логотипу открытая сетка ещё живёт на полной ширине
      // (её 4/8 колонок потом масштабируются на створку, а не перестраиваются
      // в 2/4). Поэтому для числа строк берём реальную ширину сетки, а не
      // половину экрана: иначе временно добавляется вдвое больше плиток,
      // треки сжимаются вдвое и карточки видны половинками.
      panelWidth = returningToSplit ? holder.clientWidth : root.clientWidth / 2;
    } else {
      const content = holder.closest('.panel').querySelector('.panel__content');
      const contentWidth = content ? content.getBoundingClientRect().width : 0;
      // У закрывающейся створки content уже display:none (width 0), но её
      // мозаика в is-panel-crossing имеет полную ширину 100vw−rail.
      panelWidth = contentWidth || holder.clientWidth;
    }
    const tileHeight = (panelWidth / columns) * (kind === 'museums' ? 0.5 : 1);
    if (!tileHeight) return;
    const target = columns * Math.ceil(holder.clientHeight / tileHeight);
    while (state.count < target) appendMosaicTile(state);
    while (state.count > target && holder.lastElementChild) {
      state.count -= 1;
      holder.lastElementChild.remove();
    }
  }

  // Закрытая створка после бокового переключения хранит «открытое» число
  // плиток (48 у художников / 36 у музеев). К возврату её надо снова
  // подогнать под стартовую половину (4×5=20 / 2×5=10), иначе в половине
  // экрана 48 карточек складываются в 12 рядов и перекрывают друг друга.
  // Активную сетку это не трогает: её при возврате только масштабирует CSS.
  function fitClosedMosaicForSplit(kind) {
    const state = mosaics.get(kind);
    if (!state || !root.clientWidth || !state.holder.clientHeight) return;
    const columns = kind === 'museums' ? 2 : 4;
    const panelWidth = root.clientWidth / 2;
    const tileHeight = (panelWidth / columns) * (kind === 'museums' ? 0.5 : 1);
    const target = columns * Math.ceil(state.holder.clientHeight / tileHeight);
    while (state.count < target) appendMosaicTile(state);
    while (state.count > target && state.holder.lastElementChild) {
      state.count -= 1;
      state.holder.lastElementChild.remove();
    }
  }

  function buildMosaic(kind, sources) {
    const holder = root.querySelector(`[data-mosaic="${kind}"]`);
    if (!holder || !sources.length) return;
    const random = seeded(kind === 'museums' ? 211 : 733);
    const sequence = shuffled(sources, random);
    mosaics.set(kind, { kind, holder, sequence, random, count: 0 });
    ensureMosaic(kind);
  }

  let mosaicsBooted = false;
  function bootMosaics() {
    if (mosaicsBooted) return;
    mosaicsBooted = true;
    buildMosaic('museums', museumSources);
    buildMosaic('artists', portraitSources);
    scheduleMosaicWarmups();
  }

  // При раскрытии в мозаику добавляются новые плитки. Заранее (в простое)
  // загружаем и декодируем картинки будущих открытых колонок, чтобы их
  // появление не совпало с движением створки и не вызывало рывок.
  const mosaicWarmups = [];
  function warmMosaicPreloads() {
    if (navigator.connection && navigator.connection.saveData) return;
    const probe = document.createElement('div');
    probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;width:var(--rail)';
    root.appendChild(probe);
    const rail = probe.getBoundingClientRect().width;
    probe.remove();
    for (const [kind, columns, tileRatio] of [['museums', 4, 0.5], ['artists', 8, 1]]) {
      const state = mosaics.get(kind);
      if (!state) continue;
      // Сколько плиток понадобится в открытой панели при текущем окне.
      const tileWidth = (root.clientWidth - rail) / columns;
      const tileHeight = tileWidth * tileRatio;
      const rows = Math.ceil(state.holder.clientHeight / tileHeight);
      const limit = Math.min(state.sequence.length, columns * rows);
      for (const source of state.sequence.slice(state.count, limit)) {
        const img = new Image();
        img.decoding = 'async';
        if (img.fetchPriority) img.fetchPriority = 'low';
        img.src = asset(source);
        mosaicWarmups.push(img);
        if (typeof img.decode === 'function') img.decode().catch(() => {});
      }
    }
  }
  function scheduleMosaicWarmups() {
    if ('requestIdleCallback' in window) window.requestIdleCallback(warmMosaicPreloads, { timeout: 1200 });
    else window.setTimeout(warmMosaicPreloads, 700);
  }
  let mosaicResizeTimer = 0;
  window.addEventListener('resize', () => {
    window.clearTimeout(mosaicResizeTimer);
    mosaicResizeTimer = window.setTimeout(() => {
      syncReturnGeometry('artists');
      syncReturnGeometry('museums');
      ensureMosaic('museums');
      ensureMosaic('artists');
      alignRailToHeading();
      syncCenterLine();
    }, 180);
  });

  // Верх тонкой осевой линии — сразу под центральным текстовым блоком.
  // Считаем по offset-геометрии (не по rect), чтобы transform скрытого
  // .center при открытой панели не искажал вычисление.
  function syncCenterLine() {
    const inner = center.querySelector('.center__inner');
    if (!inner) return;
    const top = center.offsetTop + inner.offsetTop + inner.offsetHeight + 18;
    root.style.setProperty('--center-line-top', `${top.toFixed(1)}px`);
  }
  syncCenterLine();
  // --return-scale нужен не только на возврате: открытые Музеи теперь
  // масштабируют свою 4-колоночную сетку тем же коэффициентом, чтобы
  // плитка 360×180 не уменьшалась при открытии и не увеличивалась назад.
  syncReturnGeometry('artists');
  syncReturnGeometry('museums');

  const norm = (value) => String(value || '').toLowerCase().replace(/ё/g, 'е').trim();
  const escapeHtml = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[ch]));
  const siteHome = '';
  const MUSEUM_ORDER = ['louvre', 'vatican', 'met', 'uffizi', 'russian-museum', 'tretyakov', 'national-gallery', 'hermitage', 'orsay', 'prado', 'moma', 'rijksmuseum', 'pushkin', 'guggenheim'];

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

  function renderFeeds() {
    const museumHost = root.querySelector('[data-feed="museums"]');
    const artistHost = root.querySelector('[data-feed="artists"]');
    if (museumHost) {
      const rank = new Map(MUSEUM_ORDER.map((id, index) => [id, index]));
      const museums = (data.museums || []).slice().sort((a, b) =>
        (rank.get(a.id) ?? MUSEUM_ORDER.length) - (rank.get(b.id) ?? MUSEUM_ORDER.length)
        || (b.works?.length || 0) - (a.works?.length || 0)
        || String(a.name).localeCompare(String(b.name), 'ru'));
      museumHost.innerHTML = `<section class="feed-era" aria-labelledby="feed-museums-title">
        <header class="feed-era__head">
          <h3 class="feed-era__name" id="feed-museums-title">Музеи мира</h3>
          <p class="feed-era__years">От античности до современности</p>
          <p class="feed-era__desc">Музейные залы собирают искусство в одно пространство: здесь встречаются эпохи, страны и школы — от древних собраний до авангарда XX века. Лувр, Прадо, Уффици, Третьяковка — каждое собрание по-своему рассказывает, как менялся взгляд человека на мир.</p>
        </header>
        <div class="feed-museum-grid">${museums.map((museum) => `
        <a class="feed-museum-card" href="#/museum/${encodeURIComponent(museum.id)}" data-museum-id="${escapeHtml(museum.id)}">
          <div class="feed-museum-card__media">
            <img src="${escapeHtml(asset(museum.photo))}" alt="${escapeHtml(museum.photoAlt || museum.name)}" loading="lazy" decoding="async">
          </div>
          <div class="feed-museum-card__body">
            <h3 class="feed-museum-card__name">${escapeHtml(museum.name)}</h3>
            <p class="feed-museum-card__place">${escapeHtml(museum.city)} · ${escapeHtml(museum.country)}</p>
          </div>
        </a>`).join('')}</div>
      </section>`;
    }
    if (artistHost) {
      artistHost.innerHTML = (data.eras || []).map((era) => {
        const artists = (data.artists || [])
          .filter((artist) => artist.era === era.id && !artist.hidden)
          .sort((a, b) => yearStart(a.years) - yearStart(b.years) || String(a.name).localeCompare(String(b.name), 'ru'));
        if (!artists.length) return '';
        return `<section class="feed-era" aria-labelledby="feed-era-${escapeHtml(era.id)}">
          <header class="feed-era__head">
            <h3 class="feed-era__name" id="feed-era-${escapeHtml(era.id)}">${escapeHtml(era.name)}</h3>
            <p class="feed-era__years">${escapeHtml(era.years)}</p>
            <p class="feed-era__desc">${escapeHtml(era.description)}</p>
          </header>
          <div class="feed-artist-grid">
            ${artists.map((artist) => `
              <a class="feed-artist-card" href="#/artist/${encodeURIComponent(artist.id)}" data-artist-id="${escapeHtml(artist.id)}">
                <div class="feed-artist-card__img">
                  <img src="${escapeHtml(asset(feedPortraitThumb(artist)))}" alt="${escapeHtml(artist.name)}" loading="lazy" decoding="async" fetchpriority="low">
                </div>
                <h4 class="feed-artist-card__name">${escapeHtml(artist.name)}</h4>
                <p class="feed-artist-card__years">${escapeHtml(artist.years)}</p>
              </a>`).join('')}
          </div>
        </section>`;
      }).join('');
    }
  }

  renderFeeds();
  const searchInput = document.getElementById('splitSearch');
  const searchResults = document.getElementById('splitSearchResults');
  const searchRoot = searchInput ? searchInput.closest('.screen-search') : null;

  function closeSearch() {
    if (searchResults) searchResults.hidden = true;
    if (searchInput) searchInput.setAttribute('aria-expanded', 'false');
  }

  if (searchInput && searchResults && searchRoot) {
    const museumByWork = new Map();
    for (const museum of data.museums || []) {
      for (const workId of museum.works || []) museumByWork.set(workId, museum);
    }
    const artistIndex = (data.artists || [])
      .filter((artist) => !artist.hidden)
      .map((artist) => ({ artist, hay: norm([artist.name, artist.original, artist.years].filter(Boolean).join(' ')) }));
    const museumIndex = (data.museums || [])
      .map((museum) => ({ museum, hay: norm([museum.name, museum.city, museum.country].filter(Boolean).join(' ')) }));
    const paintingIndex = (data.paintings || [])
      .map((painting) => {
        const artist = (data.artists || []).find((item) => item.id === painting.artist);
        const museum = museumByWork.get(painting.id);
        return {
          painting, artist, museum,
          hay: norm([painting.title, artist && artist.name, artist && artist.original, museum && museum.name, museum && museum.city, museum && museum.country].filter(Boolean).join(' ')),
        };
      });
    const setSearchOpen = (open) => {
      searchResults.hidden = !open;
      searchInput.setAttribute('aria-expanded', String(open));
    };
    const renderSearch = () => {
      const query = norm(searchInput.value);
      if (!query) { searchResults.innerHTML = ''; setSearchOpen(false); return; }
      const artists = artistIndex
        .filter((item) => item.hay.includes(query))
        .sort((x, y) => Number(norm(y.artist.name).startsWith(query)) - Number(norm(x.artist.name).startsWith(query)))
        .slice(0, 5);
      const museums = museumIndex
        .filter((item) => item.hay.includes(query))
        .sort((x, y) => Number(norm(y.museum.name).startsWith(query)) - Number(norm(x.museum.name).startsWith(query)))
        .slice(0, 4);
      const paintings = paintingIndex
        .filter((item) => item.hay.includes(query))
        .sort((x, y) => Number(norm(y.painting.title).startsWith(query)) - Number(norm(x.painting.title).startsWith(query)))
        .slice(0, 8);
      if (!artists.length && !museums.length && !paintings.length) {
        setSearchOpen(true);
        searchResults.innerHTML = '<p class="screen-search__empty">Ничего не найдено. Попробуйте художника, музей или картину.</p>';
        return;
      }
      const group = (title, items, markup) => `<section class="screen-search__group">
        <h2 class="screen-search__heading">${title}<span>${items.length}</span></h2>
        ${markup}
      </section>`;
      const item = (href, image, name, meta, extra = '') => `<a class="screen-search__item" href="${href}">
        <img class="screen-search__thumb${extra}" src="${escapeHtml(asset(image))}" alt="" loading="lazy" decoding="async">
        <span class="screen-search__copy"><span class="screen-search__name">${escapeHtml(name)}</span><span class="screen-search__meta">${escapeHtml(meta)}</span></span>
      </a>`;
      searchResults.innerHTML = [
        artists.length ? group('Художники', artists, artists.map(({ artist }) => item(`#/artist/${encodeURIComponent(artist.id)}`, artist.portrait, artist.name, artist.years || '', ' screen-search__thumb--artist')).join('')) : '',
        museums.length ? group('Музеи', museums, museums.map(({ museum }) => item(`#/museum/${encodeURIComponent(museum.id)}`, museum.photo, museum.name, [museum.city, museum.country].filter(Boolean).join(' · '))).join('')) : '',
        paintings.length ? group('Картины', paintings, paintings.map(({ painting, artist, museum }) => item(`#/painting/${encodeURIComponent(painting.id)}`, painting.thumb, painting.title, [artist && artist.name, museum && museum.name].filter(Boolean).join(' · '))).join('')) : '',
      ].join('');
      setSearchOpen(true);
    };
    searchInput.addEventListener('input', renderSearch);
    searchInput.addEventListener('focus', () => { if (norm(searchInput.value)) renderSearch(); });
    searchInput.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        searchInput.value = '';
        searchResults.innerHTML = '';
        setSearchOpen(false);
        searchInput.blur();
      }
      if (event.key === 'Enter' && !event.isComposing) {
        const first = searchResults.querySelector('.screen-search__item');
        if (first) { event.preventDefault(); first.click(); }
      }
    });
    searchResults.addEventListener('click', (event) => {
      if (event.target.closest('.screen-search__item')) setSearchOpen(false);
    });
    document.addEventListener('pointerdown', (event) => {
      if (!searchRoot.contains(event.target)) closeSearch();
    });
  }

  const stateText = {
    split: 'Выберите раздел: Музеи или Художники.',
    museums: 'Открыт раздел «Музеи». Лента музеев.',
    artists: 'Открыт раздел «Художники». Лента мастеров.',
  };

  let current = 'split';
  let visible = false;
  let booted = false;

  // Скрытая створка показывает вертикальный заголовок. Его нижний край
  // совпадает с нижним краем круглой стрелки «к списку» активной панели
  // (без её покачивания — берём положение покоя). Считаем поправку к уже
  // действующему translateY (0 в старте).
  function railShiftForCaption(next) {
    const scrollCue = root.querySelector(`.panel[data-panel="${next}"] .panel__scroll`);
    const hidden = next === 'museums' ? 'artists' : 'museums';
    const railLabel = root.querySelector(`.panel[data-panel="${hidden}"] .panel__rail-label`);
    if (!scrollCue || !railLabel) return 0;
    const cueRect = scrollCue.getBoundingClientRect();
    const cssTranslate = getComputedStyle(scrollCue).translate;
    const bob = cssTranslate && cssTranslate !== 'none'
      ? (parseFloat(cssTranslate.split(/\s+/)[1]) || 0)
      : 0;
    const targetBottom = cueRect.bottom - bob;
    const shiftNow = parseFloat(root.style.getPropertyValue('--rail-shift')) || 0;
    return shiftNow + targetBottom - railLabel.getBoundingClientRect().bottom;
  }

  function alignRailToHeading() {
    if (current === 'split') {
      root.style.removeProperty('--rail-shift');
      return;
    }
    root.style.setProperty('--rail-shift', `${railShiftForCaption(current).toFixed(1)}px`);
  }

  // Геометрия возврата по логотипу: активная открытая сетка (W = 100vw−rail)
  // равномерно увеличивается от левого края до ширины вьюпорта и заполняет
  // половину ровно четырьмя/тремя колонками — у обоих разделов одинаково.
  function syncReturnGeometry(kind) {
    if (!root.querySelector(`.panel--${kind} .panel__mosaic`)) return;
    // Та же формула rail, что у .split: clamp(54px, 6.2vw, 92px). Ширина
    // открытой сетки = 100vw − rail; у активных музеев 2px border-right
    // делали clientWidth/offsetWidth меньше заданной ширины сетки.
    const rail = Math.min(92, Math.max(54, root.clientWidth * 0.062));
    const width = root.clientWidth - rail;
    if (!width) return;
    root.style.setProperty('--return-scale', String(root.clientWidth / width));
  }

  // До начала анимации меряем геометрию будущего открытого состояния без
  // переходов. Это позволяет сразу поставить вертикальную подпись на её
  // итоговый уровень — без видимого «опускания» после раскрытия створки.
  function measureRailShiftFor(next) {
    const previousState = root.dataset.state;
    // Временная смена data-state для замера может снять overflow-y с уходящей
    // панели и сбросить её scrollTop. Сохраняем и возвращаем позицию, чтобы
    // лента не прыгала вверх в момент переключения.
    const scrollback = panels.map((panel) => ({
      panel,
      top: panel.scrollTop,
      custom: panel.style.getPropertyValue('--panel-scroll'),
    }));
    root.classList.add('is-measuring');
    root.dataset.state = next;
    const shift = railShiftForCaption(next);
    root.dataset.state = previousState;
    // Фиксируем восстановленное состояние до снятия запрета переходов:
    // иначе прежним вычисленным значением ширины останется открытая панель
    // и штатная анимация раскрытия не запустится.
    void root.offsetWidth;
    for (const entry of scrollback) {
      entry.panel.scrollTop = entry.top;
      if (entry.custom) entry.panel.style.setProperty('--panel-scroll', entry.custom);
      else entry.panel.style.removeProperty('--panel-scroll');
    }
    root.classList.remove('is-measuring');
    return shift;
  }

  function setView(next, { changed = true, focus = true } = {}) {
    if (!['split', 'museums', 'artists'].includes(next)) next = 'split';
    const previous = current;
    closeSearch();
    current = next;
    root.dataset.state = next;
    if (changed) {
      panels.forEach((panel) => {
        const outgoing = previous !== 'split' && next !== 'split' && panel.dataset.panel === previous;
        if (outgoing) return;
        panel.scrollTop = 0;
        panel.style.setProperty('--panel-scroll', '0px');
      });
      root.classList.remove('is-scrolled');
    }
    root.querySelectorAll('.panel__hit').forEach((hit) => {
      const active = hit.dataset.open === next;
      hit.inert = active;
      hit.setAttribute('aria-expanded', active ? 'true' : 'false');
    });
    root.querySelectorAll('.panel__title-button').forEach((button) => {
      button.tabIndex = next !== 'split' && button.closest('.panel').dataset.panel === next ? 0 : -1;
    });
    root.querySelectorAll('.panel__content').forEach((content) => {
      content.inert = content.closest('.panel').dataset.panel !== next;
    });
    center.inert = next !== 'split';
    document.title = next === 'split' ? 'art! — услышь картины' : `${next === 'museums' ? 'Музеи' : 'Художники'} — art!`;
    status.textContent = stateText[next];
    if (next === 'split') root.style.removeProperty('--rail-shift');
    else if (!root.classList.contains('is-panel-moving')) window.requestAnimationFrame(alignRailToHeading);

    // Returning from a museum/artist page restores the exact list position.
    const saved = history.state;
    if (saved && saved.splitView === next && Number.isFinite(saved.splitScroll)) {
      const panel = root.querySelector(`.panel[data-panel="${next}"]`);
      window.requestAnimationFrame(() => {
        if (!visible || current !== next) return;
        if (panel) panel.scrollTop = Math.max(0, saved.splitScroll);
        root.classList.toggle('is-scrolled', Boolean(panel && panel.scrollTop > 24));
      });
    }

    if (changed && focus) {
      window.setTimeout(() => {
        if (!visible || current !== next) return;
        const target = next === 'split'
          ? center.querySelector('[data-reset]')
          : root.querySelector(`.panel[data-panel="${next}"] .panel__content`);
        if (target) target.focus({ preventScroll: true });
      }, next === 'split' ? 60 : 520);
    }
  }

  function applyShow(next, options, changed) {
    visible = true;
    root.hidden = false;
    document.body.classList.add('is-split');
    setView(next, { changed, focus: options.focus !== undefined ? options.focus : booted });
    booted = true;
    window.scrollTo(0, 0);
    if (changed) window.setTimeout(() => {
      const returning = root.classList.contains('is-returning-from-artists')
        || root.classList.contains('is-returning-from-museums');
      if (!(current === 'split' && returning)) {
        ensureMosaic('museums');
        ensureMosaic('artists');
      }
      alignRailToHeading();
    }, 1300);
    const skip = document.querySelector('.skip-link');
    if (skip) { skip.setAttribute('href', '#stage'); skip.textContent = 'К выбору раздела'; }
  }

  let panelMotionTimer = 0;
  let panelSlideAnimation = null;
  let panelArtistSlideAnimations = [];
  let panelMuseumHeroAnimations = [];
  const PANEL_MOTION_MS = 1900;
  const CROSSING_MOTION_MS = 720;
  const CROSSING_CLEANUP_MS = 1100;
  // Боковое переключение: после ускорения вдвое и замедления на треть — 480/733.
  const SIDE_MOTION_MS = Math.round(CROSSING_MOTION_MS * 2 / 3); // 480
  const SIDE_CLEANUP_MS = Math.round(CROSSING_CLEANUP_MS * 2 / 3); // 733
  // Возврат по логотипу теперь с той же скоростью, что боковое переключение.
  const RETURN_TO_SPLIT_MS = SIDE_CLEANUP_MS; // 733
  // Раскрытие из старта — на треть медленнее базовых 720/1100.
  const OPENING_MOTION_MS = Math.round(CROSSING_MOTION_MS * 4 / 3); // 960
  const OPENING_CLEANUP_MS = Math.round(CROSSING_CLEANUP_MS * 4 / 3); // 1467
  const CROSSING_EASE = 'cubic-bezier(0.2, 0.65, 0.2, 1)';

  function clearPanelSlide() {
    if (panelSlideAnimation) {
      panelSlideAnimation.cancel();
      panelSlideAnimation = null;
    }
    for (const animation of panelArtistSlideAnimations) animation.cancel();
    panelArtistSlideAnimations = [];
    for (const animation of panelMuseumHeroAnimations) animation.cancel();
    panelMuseumHeroAnimations = [];
    root.classList.remove('is-slide-done');
  }

  // Музеи прижаты к левому краю экрана. Чтобы при переключении их мозаика
  // уходила к этому краю (а не просто обрезалась справа), сдвигаем её на
  // разницу между полной шириной открытой панели и шириной её рельса.
  // Художники прижаты вправо: их мозаика уезжает/выезжает сама вместе с
  // движущейся левой границей панели. Ширина мозаики на время перехода
  // зафиксирована CSS-классом is-panel-crossing, поэтому плитки не растут.
  function slideMuseumMosaic(previous, next, duration = CROSSING_MOTION_MS, fromReturningMuseums = false) {
    const mosaic = root.querySelector('.panel--museums .panel__mosaic');
    const activeContent = root.querySelector(`.panel[data-panel="${next}"] .panel__content`);
    if (!mosaic || !activeContent || typeof mosaic.animate !== 'function') return;
    const fullWidth = activeContent.getBoundingClientRect().width;
    const rail = root.clientWidth - fullWidth;
    if (!(fullWidth > 0) || rail <= 0) return;
    const scale = parseFloat(root.style.getPropertyValue('--return-scale')) || 1;
    const trackWidth = fullWidth * scale;
    // slideMuseumMosaic вызывается только для уходящих Музеев. Сдвиг ленты
    // должен точно совпадать с изменением ширины панели на каждом кадре.
    // Старт зависит от того, откуда закрываются Музеи: из обычного split
    // лента стоит на 0, из открытых Музеев — уже сдвинута на −rail, а из
    // возвращённого split (после логотипа) — на −50vw.
    const startWidth = previous === 'split' ? root.clientWidth / 2 : fullWidth;
    const from = previous === 'split'
      ? (fromReturningMuseums ? -root.clientWidth / 2 : 0)
      : -rail;
    const to = from - (startWidth - rail);
    if (from === to) return;
    const animation = mosaic.animate(
      [
        { transform: `translateX(${from}px) scale(${scale})` },
        { transform: `translateX(${to}px) scale(${scale})` },
      ],
      { duration, easing: CROSSING_EASE, fill: 'both' }
    );
    // Не снимаем fill по окончании движения: иначе уходящая мозаика на
    // мгновение прыгнет обратно к левому краю, пока ещё действует класс
    // перехода. Анимацию снимет общий таймер вместе с классом.
    panelSlideAnimation = animation;
    animation.finished.then(() => {
      if (panelSlideAnimation === animation) root.classList.add('is-slide-done');
    }, () => {});
  }

  // «Музеи» открываются слева: на время их входа фиксируем створке полную
  // ширину и ведём только hero-слой через translateX. Раньше здесь была
  // width-анимация правого края, которая на каждом кадре пересчитывала
  // сетку и давала рывки при Artists→Museums (и split→Museums).
  function slideMuseumHero(previous, duration = CROSSING_MOTION_MS) {
    const panel = root.querySelector('.panel--museums');
    const activeContent = root.querySelector('.panel--museums .panel__content');
    if (!panel || !activeContent) return;
    const hero = panel.querySelector('.panel__hero');
    if (!hero || typeof hero.animate !== 'function') return;
    const fullWidth = activeContent.getBoundingClientRect().width;
    const rail = root.clientWidth - fullWidth;
    if (!(fullWidth > 0) || rail <= 0) return;
    const startWindow = previous === 'split' ? root.clientWidth / 2 : rail;
    // Открытая лента имеет базовый сдвиг −rail; чтобы при старте её правый
    // край был на startWindow, hero должен стоять на startWindow−fullWidth.
    const from = startWindow - fullWidth;
    if (from === 0) return;
    const animation = hero.animate(
      [{ transform: `translateX(${from}px)` }, { transform: 'translateX(0px)' }],
      { duration, easing: CROSSING_EASE, fill: 'both' }
    );
    panelMuseumHeroAnimations.push(animation);
    animation.finished.then(() => {
      if (panelMuseumHeroAnimations.includes(animation)) root.classList.add('is-slide-done');
    }, () => {});
  }

  // Художники прижаты вправо, поэтому их створку ведём не width-анимацией
  // (она пересчитывает сетку каждый кадр), а композитным transform.
  // Двигаем только hero и рельс: вся лента художников (~23 000 px) остаётся
  // вне композитного слоя, иначе Chrome растрирует гигантскую поверхность.
  function slideArtistPanel(previous, next, duration = CROSSING_MOTION_MS) {
    const panel = root.querySelector('.panel--artists');
    const activeContent = root.querySelector(`.panel[data-panel="${next}"] .panel__content`);
    if (!panel || !activeContent) return;
    const hero = panel.querySelector('.panel__hero');
    const railLabel = panel.querySelector('.panel__rail');
    if (!hero || !railLabel || typeof hero.animate !== 'function') return;
    const fullWidth = activeContent.getBoundingClientRect().width;
    const rail = root.clientWidth - fullWidth;
    if (!(fullWidth > 0) || rail <= 0) return;
    const startWindow = previous === 'artists' ? rail : previous === 'split' ? root.clientWidth / 2 : fullWidth;
    const endWindow = next === 'artists' ? rail : fullWidth;
    const from = startWindow - rail;
    const to = endWindow - rail;
    if (from === to) return;
    // Only the 100vh hero and the tiny rail label move. The hit-area button
    // and the 23 000-px feed stay out of the compositor layer.
    // The rail keeps its CSS transform: translateY(var(--rail-shift)) for
    // optical alignment, so animate its horizontal offset via the independent
    // `translate` property instead of overwriting `transform` (otherwise the
    // closed-panel caption jumps from the top before settling into place).
    const animations = [
      hero.animate(
        [{ transform: `translateX(${from}px)` }, { transform: `translateX(${to}px)` }],
        { duration, easing: CROSSING_EASE, fill: 'both' }
      ),
      railLabel.animate(
        [{ translate: `${from}px 0px` }, { translate: `${to}px 0px` }],
        { duration, easing: CROSSING_EASE, fill: 'both' }
      )
    ];
    panelArtistSlideAnimations = animations;
    Promise.all(animations.map((animation) => animation.finished)).then(() => {
      if (panelArtistSlideAnimations === animations) root.classList.add('is-slide-done');
    }, () => {});
  }

  function commitShow(next, options, changed, animate) {
    const previous = current;
    const fromReturningMuseums = previous === 'split'
      && root.classList.contains('is-returning-from-museums');
    const crossing = animate && next !== 'split';
    const sides = animate && previous !== 'split' && next !== 'split';
    const returningToSplit = animate && next === 'split' && previous !== 'split';
    if (animate) clearPanelSlide();
    let railShift = null;
    if (animate && next !== 'split') {
      if (crossing) {
        // У «Музеев» и «Художников» подписи разной высоты, поэтому одной
        // прежней поправки недостаточно. Но обе подписи-заголовка уже есть
        // в DOM, и их можно измерить без временной смены состояния.
        railShift = railShiftForCaption(next);
      }
      if (railShift === null) railShift = measureRailShiftFor(next);
    }
    const crossingDuration = sides ? SIDE_MOTION_MS : OPENING_MOTION_MS;
    const motionMs = crossing
      ? (sides ? SIDE_CLEANUP_MS : OPENING_CLEANUP_MS)
      : returningToSplit ? RETURN_TO_SPLIT_MS : PANEL_MOTION_MS;
    if (returningToSplit) {
      // Подгоняем только закрытую створку (в обычном случае она уже нужного
      // размера после cleanup бокового переключения — тогда это no-op).
      fitClosedMosaicForSplit(previous === 'artists' ? 'museums' : 'artists');
      syncReturnGeometry(previous);
    }
    root.classList.toggle('is-panel-crossing', crossing);
    root.classList.toggle('is-panel-switching-sides', sides);
    root.classList.toggle('is-center-delayed', returningToSplit);
    root.classList.toggle('is-returning-from-artists', returningToSplit && previous === 'artists');
    root.classList.toggle('is-returning-from-museums', returningToSplit && previous === 'museums');
    if (animate) {
      root.classList.add('is-panel-moving');
      void root.offsetWidth;
    }
    if (railShift !== null) root.style.setProperty('--rail-shift', `${railShift.toFixed(1)}px`);
    applyShow(next, options, changed);
    // Возврат по логотипу не пересчитывает активную сетку: она уже имеет
    // нужные 4/8 колонок и правильное число плиток, её просто отодвигают.
    // Закрытая же створка заранее подогнана под 4×5 / 2×5 (fitClosedMosaicForSplit).
    if (!returningToSplit) {
      // При открытии/переключении вторая (закрывающаяся) створка тоже
      // должна на всю высоту заполниться плитками: её колонки в новом
      // состоянии уже открытые, поэтому force добирает нужное число,
      // пока она ещё видна во время движения.
      ensureMosaic('museums', crossing);
      ensureMosaic('artists', crossing);
    }
    if (crossing) {
      // Обе створки всегда едут одновременно: закрывающаяся и открывающаяся
      // панели делят одну движущуюся границу. Никаких fade/перекрытий.
      if (next === 'museums') slideMuseumHero(previous, crossingDuration);
      else slideMuseumMosaic(previous, next, crossingDuration, fromReturningMuseums);
      slideArtistPanel(previous, next, crossingDuration);
    }
    if (animate && next !== 'split' && previous !== 'split') {
      const outgoing = root.querySelector(`.panel[data-panel="${previous}"]`);
      window.setTimeout(() => {
        if (current !== next || !outgoing) return;
        outgoing.scrollTop = 0;
        outgoing.style.setProperty('--panel-scroll', '0px');
      }, motionMs + 100);
    }
    if (animate) {
      window.clearTimeout(panelMotionTimer);
      panelMotionTimer = window.setTimeout(() => {
        root.classList.remove('is-panel-moving', 'is-panel-crossing', 'is-panel-switching-sides', 'is-center-delayed');
        clearPanelSlide();
        // Возвратные классы остаются до следующей смены состояния: активная
        // сетка уже равномерно увеличена до ширины вьюпорта и ровно занимает
        // половину экрана (4 целых художника / 3 целых музея). На возврате
        // ensureMosaic не вызываем — иначе число плиток меняется в середине
        // и карточки временно видны половинками. Следующий commitShow снимет
        // эти классы.
        if (sides) fitClosedMosaicForSplit(previous);
        if (!returningToSplit) {
          ensureMosaic('museums');
          ensureMosaic('artists');
        }
      }, motionMs);
    }
  }

  function clearToolsSwap() {
    const tools = root.querySelector('.screen-tools');
    if (!tools) return;
    tools.getAnimations().filter((a) => a.id === 'tools-swap').forEach((a) => a.cancel());
    tools.querySelectorAll(':scope > *').forEach((el) => {
      el.getAnimations().filter((a) => a.id === 'tools-swap').forEach((a) => a.cancel());
    });
  }

  function startToolsSwap(oldRects, tools) {
    if (!tools || typeof tools.animate !== 'function') return;
    // Header всегда виден: не fade-out/fade-in, а непрерывный переезд
    // каждого элемента из старой позиции в новую (FLIP через transform).
    Array.from(tools.children).forEach((el, i) => {
      const before = oldRects[i];
      if (!before) return;
      const after = el.getBoundingClientRect();
      const dx = before.left - after.left;
      const dy = before.top - after.top;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
      el.animate(
        [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0px, 0px)' }],
        { id: 'tools-swap', duration: SIDE_MOTION_MS, easing: CROSSING_EASE }
      );
    });
  }

  function show(next, options = {}) {
    if (!['museums', 'artists'].includes(next)) next = 'split';
    // Не создаём и не начинаем грузить мозаики, пока стартовый экран реально
    // не показан: на страницах музея/художника/картины split-home спрятан
    // и его фоновые фотографии не нужны.
    bootMosaics();
    const changed = !visible || next !== current;
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Плавное движение створок: состояния меняют их ширину, а класс на время
    // перехода включает CSS-анимацию ширины и подписей. После кадра с классом
    // меняем data-state — тогда браузер видит стартовое значение transition.
    const animate = changed && visible && !reduced;
    clearToolsSwap();
    const switchingSides = animate && current !== 'split' && next !== 'split';
    const toolsBefore = switchingSides
      ? Array.from(root.querySelectorAll('.screen-tools > *'), (el) => el.getBoundingClientRect())
      : null;
    // Панели и текст запускаем сразу; header остаётся видимым и синхронно
    // переезжает на новое место (без fade-out/fade-in).
    commitShow(next, options, changed, animate);
    if (toolsBefore) startToolsSwap(toolsBefore, root.querySelector('.screen-tools'));
  }

  function hide() {
    if (!visible && root.hidden) return;
    window.clearTimeout(panelMotionTimer);
    clearToolsSwap();
    clearPanelSlide();
    root.classList.remove('is-panel-moving', 'is-panel-crossing', 'is-panel-switching-sides', 'is-center-delayed', 'is-returning-from-artists', 'is-returning-from-museums');
    visible = false;
    closeSearch();
    document.body.classList.remove('is-split');
    root.hidden = true;
    root.classList.remove('is-scrolled');
    const skip = document.querySelector('.skip-link');
    if (skip) { skip.setAttribute('href', '#main'); skip.textContent = 'К содержанию'; }
  }

  window.SplitHome = { show, hide, current: () => current };

  root.addEventListener('click', (event) => {
    if (window.Ambient && window.Ambient.enabled && window.Ambient.state !== 'running') window.Ambient.start();
    const scrollCue = event.target.closest('[data-scroll-down]');
    if (scrollCue) {
      const panel = scrollCue.closest('.panel');
      if (panel) {
        // Скроллим ровно до начала непрозрачной ленты (.panel__content):
        // в этот момент чёрный фон поднят до самого верхнего края экрана.
        const content = panel.querySelector('.panel__content');
        if (content) {
          const top = content.getBoundingClientRect().top - panel.getBoundingClientRect().top + panel.scrollTop;
          const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          panel.scrollTo({ top: Math.round(top), behavior: reduced ? 'auto' : 'smooth' });
        }
      }
      return;
    }
    const opener = event.target.closest('[data-open]');
    if (opener) {
      const panel = opener.closest('.panel');
      if (panel) {
        const target = panel.dataset.panel === 'museums' ? '#/museums' : '#/artists';
        if (location.hash !== target) location.hash = target;
        return;
      }
    }
    if (event.target.closest('[data-reset]')) {
      event.preventDefault();
      if (location.hash === '#/' || !location.hash) show('split');
      else location.hash = '#/';
      return;
    }
    const link = event.target.closest('a[href^="#/"]');
    if (link) {
      const panel = link.closest('.panel');
      try {
        history.replaceState({ ...(history.state || {}), splitView: current, splitScroll: panel ? panel.scrollTop : 0 }, '');
      } catch (e) { /* history may be unavailable */ }
    }
  });

  document.addEventListener('keydown', (event) => {
    if (!visible || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
    if (event.key === 'Escape' && current !== 'split') {
      event.preventDefault();
      location.hash = '#/';
    }
    if (event.key === 'ArrowLeft' && current !== 'split') {
      event.preventDefault();
      location.hash = '#/museums';
    }
    if (event.key === 'ArrowRight' && current !== 'split') {
      event.preventDefault();
      location.hash = '#/artists';
    }
  });

  const soundButtons = Array.from(document.querySelectorAll('[data-sound]'));
  const ambient = window.Ambient || null;
  function reflectSound() {
    const on = Boolean(ambient && ambient.state === 'running');
    soundButtons.forEach((button) => {
      button.setAttribute('aria-pressed', on ? 'true' : 'false');
      button.setAttribute('aria-label', on ? 'Выключить звук' : 'Включить звук');
    });
  }
  if (soundButtons.length && ambient) {
    reflectSound();
    document.addEventListener('art:audio', reflectSound);
    soundButtons.forEach((button) => {
      button.addEventListener('click', () => {
        const pressed = button.getAttribute('aria-pressed') === 'true';
        if (pressed && ambient.state !== 'running') {
          ambient.start();
          document.dispatchEvent(new CustomEvent('art:sound', { detail: { sound: true } }));
          reflectSound();
          return;
        }
        const nextSound = !pressed;
        ambient.setEnabled(nextSound);
        document.dispatchEvent(new CustomEvent('art:sound', { detail: { sound: nextSound } }));
        reflectSound();
      });
    });
  }

  panels.forEach((panel) => {
    panel.addEventListener('scroll', () => {
      panel.style.setProperty('--panel-scroll', `${panel.scrollTop}px`);
      if (panel.dataset.panel === current) {
        root.classList.toggle('is-scrolled', panel.scrollTop > 24);
      }
    }, { passive: true });
  });

  // Тихая смена фотографий на стартовой развилке: в случайные моменты
  // (раз в 0,5–1 с) на разных участках обеих половин плавно меняются 2–4 плитки.
  // Следующий кадр не совпадает с видимыми и с недавними показанными,
  // поэтому подборка получается разнообразнее.
  // В открытых разделах и при скрытой вкладке таймер ничего не делает; при
  // reduced-motion не запускается.
  const PHOTO_FADE_MS = 2200;
  const PHOTO_MIN_DELAY = 500;
  const PHOTO_MAX_DELAY = 1000;
  const photoLast = { museums: [], artists: [] };
  const photoRecent = { museums: [], artists: [] };
  let photoCycleTimer = 0;
  const photoMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  function chooseNextPhotoIndex(state, tile, currentIndex) {
    const total = state.sequence.length;
    const used = new Set();
    for (const other of state.holder.children) {
      if (other !== tile) used.add(Number(other.dataset.photoIndex));
    }
    const recent = photoRecent[state.kind] || [];
    let available = [];
    for (let i = 0; i < total; i += 1) {
      if (i !== currentIndex && !used.has(i) && !recent.includes(i)) available.push(i);
    }
    if (!available.length) {
      for (let i = 0; i < total; i += 1) if (i !== currentIndex && !used.has(i)) available.push(i);
    }
    if (!available.length) {
      for (let i = 0; i < total; i += 1) if (i !== currentIndex) available.push(i);
    }
    if (!available.length) return currentIndex;
    const picked = available[Math.floor(Math.random() * available.length)];
    recent.push(picked);
    while (recent.length > Math.min(16, total - 1)) recent.shift();
    return picked;
  }

  function changeTilePhoto(tile, state) {
    if (!tile || tile.dataset.photoChanging === '1') return;
    const currentIndex = Number(tile.dataset.photoIndex || 0);
    const nextIndex = chooseNextPhotoIndex(state, tile, currentIndex);
    const source = state.sequence[nextIndex];
    const url = `url("${asset(source)}")`;
    // Резервируем новый кадр сразу, чтобы второй выбор в этом же такте
    // не взял тот же файл на соседнюю плитку.
    tile.dataset.photoIndex = String(nextIndex);
    tile.dataset.photoChanging = '1';
    const loader = new Image();
    loader.onload = () => {
      if (!tile.isConnected) {
        delete tile.dataset.photoChanging;
        return;
      }
      tile.style.setProperty('--next-photo', url);
      tile.classList.add('is-photo-changing');
      window.setTimeout(() => {
        // Сначала фиксируем новый кадр в фоне и без перехода возвращаем
        // ::after к opacity 0, чтобы следующий кроссфейд всегда начинался с нуля.
        tile.classList.add('is-photo-snap');
        tile.style.backgroundImage = url;
        tile.classList.remove('is-photo-changing');
        void tile.offsetWidth;
        tile.classList.remove('is-photo-snap');
        delete tile.dataset.photoChanging;
      }, PHOTO_FADE_MS);
    };
    loader.onerror = () => {
      tile.dataset.photoIndex = String(currentIndex);
      delete tile.dataset.photoChanging;
    };
    loader.src = asset(source);
  }

  function takeRandomTile(kind) {
    const state = mosaics.get(kind);
    if (!state) return null;
    const tiles = state.holder.children;
    const total = tiles.length;
    if (!total) return null;
    const recent = photoLast[kind];
    const recentLimit = Math.min(12, total - 1, Math.max(3, Math.round(total * 0.6)));
    const free = [];
    for (let i = 0; i < total; i += 1) {
      if (!recent.includes(i) && tiles[i].dataset.photoChanging !== '1') free.push(i);
    }
    if (!free.length) return null;
    const index = free[Math.floor(Math.random() * free.length)];
    recent.push(index);
    while (recent.length > recentLimit) recent.shift();
    return { tile: tiles[index], state };
  }

  function rotatePhotos() {
    if (!visible || document.hidden || root.classList.contains('is-panel-moving')) return;
    // На старте меняются обе половины; в открытом разделе — его видимая
    // мозаика. Ритм и плавность те же, но на такт меняются 2–4 плитки.
    const kinds = current === 'split' ? ['museums', 'artists'] : [current];
    for (const kind of kinds) {
      // Больше карточек в каждом такте: 2–4 вместо 1–2. Позиции выбираются
      // без повтора из широкого окна последних, а новый кадр не совпадает
      // с видимыми и с последними 16 показанными — подборка разнообразнее.
      const count = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < count; i += 1) {
        const picked = takeRandomTile(kind);
        if (picked) changeTilePhoto(picked.tile, picked.state);
      }
    }
  }

  function schedulePhotoCycle(delay) {
    window.clearTimeout(photoCycleTimer);
    photoCycleTimer = 0;
    if (photoMotion && photoMotion.matches) return;
    const wait = delay == null
      ? PHOTO_MIN_DELAY + Math.random() * (PHOTO_MAX_DELAY - PHOTO_MIN_DELAY)
      : delay;
    photoCycleTimer = window.setTimeout(() => {
      rotatePhotos();
      schedulePhotoCycle();
    }, wait);
  }

  function syncPhotoCycle() {
    if (photoMotion && photoMotion.matches) {
      window.clearTimeout(photoCycleTimer);
      photoCycleTimer = 0;
      return;
    }
    if (!photoCycleTimer) schedulePhotoCycle();
  }
  syncPhotoCycle();
  if (photoMotion && photoMotion.addEventListener) photoMotion.addEventListener('change', syncPhotoCycle);

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => { if (visible) alignRailToHeading(); syncCenterLine(); });
  }

})();
