(() => {
  'use strict';

  const fine = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)');
  if (!fine || !fine.matches) return;

  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');

  function init() {
    if (!document.body || document.querySelector('.art-cursor')) return;

    const html = document.documentElement;
    const layer = document.createElement('div');
    layer.className = 'art-cursor';
    layer.setAttribute('aria-hidden', 'true');
    const ring = document.createElement('span');
    ring.className = 'art-cursor__ring';
    const dot = document.createElement('span');
    dot.className = 'art-cursor__dot';
    layer.append(ring, dot);
    document.body.appendChild(layer);

    let x = 0;
    let y = 0;
    let ringX = 0;
    let ringY = 0;
    let frame = 0;
    let visible = false;
    let textTarget = null;
    let linkTarget = null;

    const moveDot = () => { dot.style.transform = `translate3d(${x}px, ${y}px, 0)`; };
    const moveRing = () => { ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0)`; };

    function tick() {
      frame = 0;
      const dx = x - ringX;
      const dy = y - ringY;
      if (reduced && reduced.matches) {
        ringX = x;
        ringY = y;
      } else {
        ringX += dx * 0.22;
        ringY += dy * 0.22;
      }
      moveRing();
      if (Math.abs(x - ringX) + Math.abs(y - ringY) > 0.1) frame = window.requestAnimationFrame(tick);
    }

    function onMove(event) {
      if (event.pointerType === 'touch') return;
      x = event.clientX;
      y = event.clientY;
      if (!visible) {
        visible = true;
        ringX = x;
        ringY = y;
        html.classList.add('has-art-cursor');
        layer.classList.add('is-visible');
        moveRing();
      }
      moveDot();

      const target = event.target instanceof Element ? event.target : null;
      const nextText = target ? target.closest('input, textarea, select, [contenteditable="true"]') : null;
      if (nextText !== textTarget) {
        textTarget = nextText;
        layer.classList.toggle('is-text', Boolean(textTarget));
      }
      const nextLink = target ? target.closest('a, button, [role="button"], label, summary') : null;
      if (nextLink !== linkTarget) {
        linkTarget = nextLink;
        layer.classList.toggle('is-link', Boolean(linkTarget));
      }

      if (!frame && !(reduced && reduced.matches)) frame = window.requestAnimationFrame(tick);
      else if (reduced && reduced.matches) { ringX = x; ringY = y; moveRing(); }
    }

    function hide() {
      visible = false;
      layer.classList.remove('is-visible');
      layer.classList.remove('is-down');
    }

    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerdown', () => layer.classList.add('is-down'), { passive: true });
    document.addEventListener('pointerup', () => layer.classList.remove('is-down'), { passive: true });
    document.documentElement.addEventListener('mouseleave', hide);
    window.addEventListener('blur', hide);
    document.addEventListener('visibilitychange', () => { if (document.hidden) hide(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
