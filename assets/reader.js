(() => {
  'use strict';
  const $ = (selector, parent = document) => parent.querySelector(selector);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const compare = $('.compare');
  if (compare) {
    function setCompare(enabled) {
      document.documentElement.classList.toggle('with-en', enabled);
      compare.setAttribute('aria-pressed', String(enabled));
      compare.textContent = enabled ? '关闭英文对照' : '显示英文对照';
    }
    let initial = false;
    try { initial = localStorage.getItem('wef2027-english') === 'yes'; } catch (_) {}
    setCompare(initial);
    compare.addEventListener('click', () => {
      const on = compare.getAttribute('aria-pressed') !== 'true';
      setCompare(on);
      try { localStorage.setItem('wef2027-english', on ? 'yes' : 'no'); } catch (_) {}
    });
  }
  const filter = $('.filters');
  if (filter) {
    const input = $('input', filter);
    const select = $('select', filter);
    const cards = all('[data-search]');
    const fold = s => s.trim().toLocaleLowerCase().replace(/\s+/g, '');
    function update() {
      const term = fold(input.value);
      let visible = 0;
      for (const card of cards) {
        const match = (!select.value || card.dataset.group === select.value) && fold(card.dataset.search).includes(term);
        card.hidden = !match;
        if (match) visible++;
      }
      for (const group of all('.catalog-group')) group.hidden = !group.querySelector('[data-search]:not([hidden])');
      $('.result-count').textContent = '显示 ' + visible + ' / ' + cards.length + ' ' + filter.dataset.unit;
      $('.no-result').hidden = visible !== 0;
    }
    input.addEventListener('input', update);
    select.addEventListener('change', update);
    filter.addEventListener('submit', e => { e.preventDefault(); update(); });
    const preset = new URLSearchParams(window.readerQuery ?? location.search).get('group');
    if (preset && Array.from(select.options).some(o => o.value === preset)) select.value = preset;
    update();
  }
  const localNav = $('.localnav');
  if (localNav) {
    localNav.addEventListener('click', event => {
      if (event.target.closest('a[href^="#"]')) localNav.open = false;
    });
    localNav.addEventListener('keydown', event => {
      if (event.key === 'Escape' && localNav.open) {
        localNav.open = false;
        $('summary', localNav).focus();
      }
    });
  }

  if ('ResizeObserver' in window) {
    for (const [index, container] of all('.table-scroll').entries()) {
      const hint = document.createElement('p');
      hint.id = 'table-scroll-hint-' + index;
      hint.className = 'table-hint';
      hint.textContent = '左右滑动可查看完整表格';
      hint.hidden = true;
      container.before(hint);
      const observer = new ResizeObserver(() => {
        const canScroll = container.clientWidth > 0 && container.scrollWidth > container.clientWidth + 1;
        hint.hidden = !canScroll;
        if (canScroll) {
          container.tabIndex = 0;
          container.setAttribute('role', 'region');
          container.setAttribute('aria-label', '可横向滚动的表格');
          container.setAttribute('aria-describedby', hint.id);
        } else {
          for (const name of ['tabindex', 'role', 'aria-label', 'aria-describedby']) container.removeAttribute(name);
        }
      });
      observer.observe(container);
    }
  }

  const dialog = $('#figure-view');
  if (dialog && typeof dialog.showModal === 'function') {
    const img = $('.view-canvas img', dialog);
    const canvas = $('.view-canvas', dialog);
    const minus = $('[data-scale="-1"]',dialog);
    const plus = $('[data-scale="1"]',dialog);
    let scale = 1;
    let sourceLink;
    function resize() {
      img.style.width = (scale * 100) + '%';
      $('.scale-read', dialog).textContent = Math.round(scale * 100) + '%';
      minus.disabled = scale <= 0.5; plus.disabled = scale >= 5;
    }
    function imagePoint(x, y) {
      const bounds = img.getBoundingClientRect();
      return {
        x: bounds.width ? (x - bounds.left) / bounds.width : 0.5,
        y: bounds.height ? (y - bounds.top) / bounds.height : 0.5
      };
    }
    function zoomAt(value, x, y, point) {
      scale = Math.max(0.5, Math.min(5, value));
      resize();
      const bounds = img.getBoundingClientRect();
      canvas.scrollLeft += bounds.left + point.x * bounds.width - x;
      canvas.scrollTop += bounds.top + point.y * bounds.height - y;
    }
    function stepZoom(delta) {
      const view = canvas.getBoundingClientRect();
      const x = view.left + canvas.clientWidth / 2;
      const y = view.top + canvas.clientHeight / 2;
      zoomAt(scale + delta, x, y, imagePoint(x, y));
    }
    function touchPair(touches) {
      const a = touches[0];
      const b = touches[1];
      return {
        x: (a.clientX + b.clientX) / 2,
        y: (a.clientY + b.clientY) / 2,
        distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
      };
    }
    let pinch = null;
    canvas.addEventListener('touchstart', event => {
      if (event.touches.length !== 2) return;
      const start = touchPair(event.touches);
      if (!start.distance) return;
      event.preventDefault();
      pinch = {scale, distance: start.distance, point: imagePoint(start.x, start.y)};
    }, {passive: false});
    canvas.addEventListener('touchmove', event => {
      if (!pinch || event.touches.length !== 2) return;
      event.preventDefault();
      const current = touchPair(event.touches);
      zoomAt(pinch.scale * current.distance / pinch.distance, current.x, current.y, pinch.point);
    }, {passive: false});
    const finishPinch = event => {
      if (event.touches.length < 2) pinch = null;
    };
    canvas.addEventListener('touchend', finishPinch);
    canvas.addEventListener('touchcancel', finishPinch);
    document.addEventListener('click', event => {
      const link = event.target.closest('a.zoom');
      if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      sourceLink = link;
      img.src = link.href;
      img.alt = link.dataset.title;
      $('#figure-view-title').textContent = link.dataset.title;
      const dl = $('.save-vector', dialog);
      dl.href = link.href; dl.download = link.dataset.filename || link.href.split('/').pop();
      scale = 1; resize();
      dialog.showModal(); canvas.scrollTo(0, 0);
      $('.dismiss',dialog).focus();
    });
    minus.addEventListener('click', () => stepZoom(-0.5));
    plus.addEventListener('click', () => stepZoom(0.5));
    $('.dismiss', dialog).addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', e => { if(e.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => {
      pinch = null;
      img.removeAttribute('src');
      if (sourceLink) sourceLink.focus({preventScroll: true});
    });
  }
})();
