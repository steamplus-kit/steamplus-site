/* SteamPlus /products/ filtering, search, URL sync & copy feedback. Cards are pre-rendered in HTML. */
(() => {
  'use strict';

  const grid = document.getElementById('productGrid');
  const cards = grid ? Array.from(grid.querySelectorAll('.product-card')) : [];
  const catButtons = Array.from(document.querySelectorAll('.cat-btn[data-cat]'));
  const searchInput = document.getElementById('productSearch');
  const clearBtn = document.getElementById('searchClear');
  const resetBtn = document.getElementById('resetFilters');
  const emptyState = document.getElementById('emptyState');
  const emptyResetBtn = document.getElementById('emptyResetBtn');
  const statusEl = document.getElementById('filterStatus');
  const validCats = new Set(catButtons.map(b => b.dataset.cat));

  let activeCat = 'all';
  let query = '';

  function readUrl() {
    const params = new URLSearchParams(window.location.search);
    const cat = params.get('cat');
    activeCat = cat && validCats.has(cat) ? cat : 'all';
    query = (params.get('q') || '').slice(0, 120);
    if (searchInput) searchInput.value = query;
  }

  function syncUrl() {
    if (!window.history || !window.history.replaceState) return;
    const params = new URLSearchParams(window.location.search);
    if (activeCat && activeCat !== 'all') params.set('cat', activeCat);
    else params.delete('cat');
    if (query) params.set('q', query);
    else params.delete('q');
    const qs = params.toString();
    const url = window.location.pathname + (qs ? '?' + qs : '') + window.location.hash;
    window.history.replaceState(null, '', url);
  }

  function applyFilter(updateUrl = true) {
    const q = query.trim().toLowerCase();
    let visible = 0;
    cards.forEach(card => {
      const inCat = activeCat === 'all' || card.dataset.category === activeCat;
      const hay = (card.dataset.search || '').toLowerCase();
      const inQuery = !q || hay.includes(q) || card.id.toLowerCase().includes(q);
      const show = inCat && inQuery;
      card.hidden = !show;
      if (show) visible++;
    });

    catButtons.forEach(btn => {
      btn.setAttribute('aria-pressed', btn.dataset.cat === activeCat ? 'true' : 'false');
    });
    if (clearBtn) clearBtn.hidden = !query;
    if (resetBtn) resetBtn.hidden = activeCat === 'all' && !query;
    if (emptyState) emptyState.hidden = visible !== 0;
    if (statusEl) {
      statusEl.textContent = (activeCat === 'all' && !q)
        ? `正在显示全部 ${cards.length} 个公开仓库`
        : `已筛选出 ${visible} / ${cards.length} 个仓库`;
    }
    if (updateUrl) syncUrl();
  }

  function resetAll() {
    activeCat = 'all';
    query = '';
    if (searchInput) {
      searchInput.value = '';
      searchInput.focus({ preventScroll: true });
    }
    applyFilter();
  }

  catButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      activeCat = btn.dataset.cat || 'all';
      applyFilter();
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', () => {
      query = searchInput.value;
      applyFilter();
    });
    searchInput.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (query) {
          query = '';
          searchInput.value = '';
          applyFilter();
        } else {
          searchInput.blur();
        }
      }
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      query = '';
      if (searchInput) {
        searchInput.value = '';
        searchInput.focus();
      }
      applyFilter();
    });
  }
  if (resetBtn) resetBtn.addEventListener('click', resetAll);
  if (emptyResetBtn) emptyResetBtn.addEventListener('click', resetAll);

  // Copy buttons: site.js handles clipboard + toast via data-copy-text; here update button label feedback.
  document.querySelectorAll('.pc-copy').forEach(btn => {
    btn.addEventListener('click', () => {
      const original = btn.dataset.originalLabel || btn.textContent;
      btn.dataset.originalLabel = original;
      btn.textContent = '已复制 ✓';
      setTimeout(() => { btn.textContent = original; }, 1800);
    });
  });

  window.addEventListener('popstate', () => { readUrl(); applyFilter(false); });
  readUrl();
  applyFilter(false);

  // Highlight deep-linked card gently without overriding native anchor jump
  function highlightHashTarget() {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return;
    const target = document.getElementById(id);
    if (target && target.classList.contains('product-card') && target.hidden) {
      // Ensure deep-linked card is never hidden by stale URL filters
      activeCat = 'all';
      query = '';
      if (searchInput) searchInput.value = '';
      applyFilter();
    }
  }
  window.addEventListener('hashchange', highlightHashTarget);
  highlightHashTarget();
})();
