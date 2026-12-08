(() => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  // Limit the context menu on images, including thumbnails and enlarged artwork.
  // This discourages casual saving; it does not make public images private.
  document.addEventListener('contextmenu', event => {
    if (!(event.target instanceof Element)) return;
    if (event.target.closest('img, picture, .art-image-link, .journal-thumb, [data-lightbox]')) {
      event.preventDefault();
    }
  });


  const nav = $('#site-nav');
  const menu = $('#menu-toggle');
  menu?.addEventListener('click', () => {
    const open = menu.getAttribute('aria-expanded') !== 'true';
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
    nav.classList.toggle('open', open);
  });
  $$('.site-nav a.active').forEach(a => a.setAttribute('aria-current', 'page'));
  $('#back-to-top')?.addEventListener('click', () => window.scrollTo({top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'}));

  const cards = $$('.art-card, .journal-card');
  const filterButtons = $$('[data-filter]');
  const inlineSearch = $('#journal-search');
  const requestedFilter = new URLSearchParams(window.location.search).get('category');
  let activeFilter = filterButtons.some(button => button.dataset.filter === requestedFilter) ? requestedFilter : 'all';
  const updateFilterButtons = () => filterButtons.forEach(button => {
    const active = button.dataset.filter === activeFilter;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  const applyFilters = () => {
    const query = (inlineSearch?.value || '').trim().toLocaleLowerCase();
    let visible = 0;
    for (const card of cards) {
      const category = card.dataset.category || '';
      const data = `${card.dataset.title || ''} ${card.dataset.tags || ''} ${card.textContent}`.toLocaleLowerCase();
      const show = (activeFilter === 'all' || category === activeFilter || (card.dataset.tags || '').split(',').includes(activeFilter)) && (!query || data.includes(query));
      card.hidden = !show;
      if (show) visible++;
    }
    const count = $('#result-count') || $('#filter-count');
    if (count) count.textContent = `${visible}개의 ${$('.gallery') ? '그림' : '글'}`;
    const empty = $('#filter-empty');
    if (empty) empty.hidden = visible > 0;
  };
  filterButtons.forEach(button => button.addEventListener('click', () => {
    activeFilter = button.dataset.filter;
    updateFilterButtons();
    const url = new URL(window.location.href);
    if (activeFilter === 'all') url.searchParams.delete('category');
    else url.searchParams.set('category', activeFilter);
    history.replaceState(null, '', url);
    applyFilters();
  }));
  inlineSearch?.addEventListener('input', applyFilters);
  updateFilterButtons();
  if (cards.length) applyFilters();

  const searchDialog = $('#search-dialog');
  const searchInput = $('#site-search');
  const results = $('#search-results');
  const searchStatus = $('#search-status');
  let searchEntries = [];
  try { searchEntries = JSON.parse($('#search-data')?.textContent || '[]'); } catch { searchEntries = []; }
  const renderSearch = () => {
    const query = searchInput.value.trim().toLocaleLowerCase();
    results.replaceChildren();
    if (!query) { searchStatus.textContent = '찾고 싶은 단어를 입력해 주세요.'; return; }
    const matches = searchEntries.filter(entry => `${entry.title} ${entry.description || entry.summary || ''} ${entry.text || entry.body || ''} ${(entry.tags || []).join(' ')}`.toLocaleLowerCase().includes(query));
    searchStatus.textContent = matches.length ? `${matches.length}개의 기록을 찾았어요.` : '일치하는 기록이 없어요. 다른 단어로 검색해 보세요.';
    for (const entry of matches.slice(0, 40)) {
      const a = document.createElement('a'); a.className = 'search-result';
      const href = entry.url || entry.href || '';
      if (!href || /^(?:javascript|data|vbscript):/i.test(href.trim())) continue;
      a.href = href;
      const meta = document.createElement('div'); meta.className = 'search-result-meta'; meta.textContent = `${entry.type === 'journal' ? 'blog' : 'DRAWING · 그림'}${entry.date ? ' / ' + entry.date : ''}`;
      const title = document.createElement('div'); title.className = 'search-result-title'; title.textContent = entry.title;
      const excerpt = document.createElement('div'); excerpt.className = 'search-result-excerpt'; excerpt.textContent = entry.description || entry.summary || '';
      a.append(meta, title, excerpt); results.append(a);
    }
  };
  const openSearch = () => {
    if (!searchDialog || searchDialog.open) return;
    searchDialog.showModal(); document.body.style.overflow = 'hidden'; searchInput.focus(); renderSearch();
  };
  const closeSearch = () => searchDialog?.close();
  $$('[data-open-search]').forEach(button => button.addEventListener('click', openSearch));
  $('[data-close-search]')?.addEventListener('click', closeSearch);
  searchDialog?.addEventListener('close', () => { document.body.style.overflow = ''; });
  searchDialog?.addEventListener('click', event => { if (event.target === searchDialog) {const rect=searchDialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)closeSearch();} });
  searchInput?.addEventListener('input', renderSearch);
  document.addEventListener('keydown', event => {
    if ((event.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !document.activeElement.isContentEditable) || ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k')) {
      if ($('#lightbox')?.open) return;
      event.preventDefault(); openSearch();
    }
  });

  const lightbox = $('#lightbox');
  const imageButtons = $$('[data-lightbox]');
  let selected = 0;
  let lastImageTrigger = null;
  const updateLightbox = () => {
    const button = imageButtons[selected];
    const source = button.dataset.src || button.querySelector('img')?.src;
    const caption = button.dataset.caption || button.querySelector('img')?.alt || '';
    $('#lightbox-image').src = source;
    $('#lightbox-image').alt = caption;
    $('#lightbox-caption').textContent = caption;
    $('#lightbox-count').textContent = `${selected + 1} / ${imageButtons.length}`;
    $('#lightbox-prev').disabled = selected === 0;
    $('#lightbox-next').disabled = selected === imageButtons.length - 1;
  };
  const shiftLightbox = step => { selected = Math.max(0, Math.min(imageButtons.length - 1, selected + step)); updateLightbox(); };
  imageButtons.forEach((button, index) => button.addEventListener('click', event => {
    if (!lightbox) return;
    event.preventDefault(); selected = index; lastImageTrigger = button; updateLightbox(); lightbox.showModal(); document.body.style.overflow = 'hidden'; $('#lightbox-close').focus();
  }));
  $('#lightbox-close')?.addEventListener('click', () => lightbox.close());
  $('#lightbox-prev')?.addEventListener('click', () => shiftLightbox(-1));
  $('#lightbox-next')?.addEventListener('click', () => shiftLightbox(1));
  lightbox?.addEventListener('close', () => { document.body.style.overflow = ''; lastImageTrigger?.focus(); });
  lightbox?.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') { event.preventDefault(); shiftLightbox(-1); }
    if (event.key === 'ArrowRight') { event.preventDefault(); shiftLightbox(1); }
  });
})();
