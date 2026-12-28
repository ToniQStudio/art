/* typo.js — русская типографика для всего видимого текста сайта. */
(function () {
  'use strict';

  const NBSP = '\u00A0';
  const PREPOSITIONS = new Set([
    'а', 'без', 'безо', 'благодаря', 'в', 'во', 'вне', 'внутри', 'возле',
    'вокруг', 'вдоль', 'вместо', 'вопреки', 'да', 'до', 'для', 'за', 'и', 'из', 'изо',
    'или', 'к', 'ко', 'кроме', 'ли', 'либо', 'между', 'мимо', 'на', 'над',
    'надо', 'не', 'ни', 'но', 'о', 'об', 'обо', 'около', 'от', 'ото', 'перед',
    'передо', 'по', 'под', 'подо', 'после', 'поверх', 'посреди', 'при', 'про', 'против',
    'ради', 'с', 'со', 'согласно', 'сквозь', 'среди', 'навстречу', 'у', 'через', 'чем', 'что', 'я',
  ]);

  function typoText(value) {
    let s = String(value == null ? '' : value);
    if (!s) return s;

    /* Инициалы: А.С. → А. С., затем пробелы после них — неразрывные. */
    s = s.replace(/([А-ЯЁA-Z])\.(?=[А-ЯЁA-Z]\.)/g, '$1. ');
    s = s.replace(/([А-ЯЁA-Z])\.\s+(?=[А-ЯЁA-Z]\.)/g, '$1.' + NBSP);
    s = s.replace(/([А-ЯЁA-Z])\.\s+(?=[А-ЯЁA-Z][а-яё])/g, '$1.' + NBSP);

    /* Размеры: 200х185см → 200 × 185 см; пробелы внутри размера неразрывные. */
    s = s.replace(/(\d+(?:[.,]\d+)?)\s*[xх×]\s*(\d+(?:[.,]\d+)?)\s*(см|мм|м)(?![А-Яа-яЁё])/g,
      '$1' + NBSP + '×' + NBSP + '$2' + NBSP + '$3');

    /* Длинное тире не отрывается от соседних слов. */
    s = s.replace(/[ \u00A0]*—[ \u00A0]*/g, NBSP + '—' + NBSP);

    /* Число и слово года/единица измерения остаются вместе. */
    s = s.replace(/(\d[\d\u00A0.,]*)[ \u00A0]+((?:год|года|году|годов|годах|годам|лет|век|века|веке|веков|веках|векам|тысяч)(?![А-Яа-яЁё]))/g,
      '$1' + NBSP + '$2');
    s = s.replace(/(№)[ \u00A0]*/g, '$1' + NBSP);

    /* Короткие предлоги, союзы и частицы не остаются в конце строки. */
    const prepositions = /([а-яё]+)[ \u00A0]+(?=\S)/gi;
    s = s.replace(prepositions, (match, word) =>
      PREPOSITIONS.has(word.toLowerCase()) ? word + NBSP : match);

    return s;
  }

  window.typoText = typoText;

  function apply(root) {
    if (!root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        if (parent.closest('script, style, noscript, textarea, code, pre, [contenteditable="true"]')) {
          return NodeFilter.FILTER_REJECT;
        }
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    const nodes = [];
    let node;
    while ((node = walker.nextNode())) nodes.push(node);
    for (const item of nodes) {
      const before = item.nodeValue;
      const after = typoText(before);
      if (after !== before) item.nodeValue = after;
    }
  }

  let scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      apply(document.body);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', schedule, { once: true });
  else schedule();

  new MutationObserver(schedule).observe(document.documentElement, {
    childList: true,
    subtree: true,
    characterData: true,
  });

  window.addEventListener('load', schedule, { once: true });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);
})();
