/**
 * CastipIn Main Catalog Application Controller (ES Module Entry Point)
 */

import { Api } from './services/api.js';
import { CastipInDropdown } from './components/dropdown.js';
import { FilterManager } from './components/filters.js';
import { config } from './config/config.js';
import { escapeHtml, safeImageUrl, optimizeImageUrl, formatFloorLabel } from './utils/sanitize.js';

function initApp() {
  // --- DOM Elements ---
  const siteHeader = document.getElementById('siteHeader');
  const searchInput = document.getElementById('searchInput');
  const searchClear = document.getElementById('searchClear');
  const searchInputMobile = document.getElementById('searchInputMobile');
  const searchClearMobile = document.getElementById('searchClearMobile');
  const btnMobileFilterTrigger = document.getElementById('btnMobileFilterTrigger');
  const mobileFilterBadge = document.getElementById('mobileFilterBadge');
  const headerRow2 = document.getElementById('headerRow2');
  const mobileSheetClose = document.getElementById('mobileSheetClose');
  const mobileResetBtn = document.getElementById('mobileResetBtn');
  const mobileApplyBtn = document.getElementById('mobileApplyBtn');
  const headerResetBtn = document.getElementById('headerResetBtn');
  const headerRow2Right = document.getElementById('headerRow2Right');

  const catalogGrid = document.getElementById('catalogGrid');
  const resultsSummary = document.getElementById('resultsSummary');
  const catalogSentinel = document.getElementById('catalogSentinel');
  const scrollLoadingIndicator = document.getElementById('scrollLoadingIndicator');
  const loadMoreBtn = document.getElementById('loadMoreBtn');
  const loadMoreContainer = document.getElementById('loadMoreContainer');
  const mobilePagination = document.getElementById('mobilePagination');
  const noticeToast = document.getElementById('noticeToast');
  const noticeToastText = document.getElementById('noticeToastText');

  // Modal elements
  const detailModal = document.getElementById('detailModal');
  const backdropOverlay = document.getElementById('backdropOverlay');
  const modalClose = document.getElementById('modalClose');
  const modalImg = document.getElementById('modalImg');
  const modalCategory = document.getElementById('modalCategory');
  const modalTitle = document.getElementById('modalTitle');
  const modalStore = document.getElementById('modalStore');
  const modalLocation = document.getElementById('modalLocation');
  const modalDesc = document.getElementById('modalDesc');
  const modalPrice = document.getElementById('modalPrice');
  const modalWaBtn = document.getElementById('modalWaBtn');

  // --- State Variables ---
  const MOBILE_PAGE_SIZE = 20;
  let totalItems = 0;
  let loadedItems = [];
  let isFetching = false;
  let latestRequestId = 0;
  let searchDebounceTimer = null;
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function isMobilePaginationMode() {
    // ponytail: pagination 20 item per halaman aktif di semua ukuran layar (desktop & mobile)
    return true;
  }

  let wasMobilePagination = isMobilePaginationMode();

  function getGridColumnCount() {
    if (catalogGrid) {
      const tpl = window.getComputedStyle(catalogGrid).gridTemplateColumns;
      if (tpl && tpl !== 'none') {
        const count = tpl.split(' ').filter((c) => c.trim().length > 0).length;
        if (count > 0) return count;
      }
    }
    const w = window.innerWidth;
    if (w < 640) return 2;
    if (w < 1024) return 2;
    if (w < 1440) return 3;
    if (w < 1800) return 4;
    if (w < 2560) return 5;
    return 8;
  }

  function getInitialBatchSize() {
    const cols = getGridColumnCount();
    const cardHeight = window.innerWidth < 640 ? 290 : 425;
    const availH = Math.max(320, window.innerHeight - 150);
    const visibleRows = Math.max(2, Math.ceil(availH / cardHeight) + 1);
    return Math.min(20, Math.max(8, cols * visibleRows));
  }

  function getScrollBatchSize() {
    const cols = getGridColumnCount();
    return Math.max(8, cols * 2);
  }

  // --- Helper Functions ---
  function showToast(message) {
    if (!noticeToast || !noticeToastText) return;
    noticeToastText.textContent = message;
    noticeToast.classList.add('show');
    setTimeout(() => {
      noticeToast.classList.remove('show');
    }, 3500);
  }

  function formatPrice(val) {
    if (!val || isNaN(val)) return 'Tanya Admin';
    return `± Rp ${Number(val).toLocaleString('id-ID')}`;
  }

  function generateWhatsAppLink(item) {
    const phone = config.WHATSAPP_PHONE || '6281234567890';
    const storeName = item.store ? item.store.name : '-';
    const mallName = item.mall ? item.mall.name : '-';
    const floorText = formatFloorLabel(item.floor) || 'Lokasi belum tersedia';
    const priceText = item.price_estimate ? formatPrice(item.price_estimate) : 'Sesuai struk toko';

    const text =
      `Halo CastipIn, saya mau jastip barang ini:\n\n` +
      `*Nama Barang:* ${item.name}\n` +
      `*Toko:* ${storeName}\n` +
      `*Lokasi:* ${mallName}, ${floorText}\n` +
      `*Estimasi Harga:* ${priceText}\n\n` +
      `Mohon info ketersediaan dan ongkos jastipnya ya. Terima kasih!`;

    return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
  }

  // --- Initialize Filter Manager ---
  const filterManager = new FilterManager({
    onFilterChange: () => {
      fetchCatalog(false);
      fetchOptions();
    }
  });

  // --- Initialize 4 Accessible Dropdowns ---
  const ddMall = new CastipInDropdown({
    containerId: 'ddMall',
    label: 'Mall',
    defaultText: 'Semua Mall',
    onChange: (val) => {
      const selected = ddMall.options.find((o) => String(o.id) === String(val));
      filterManager.setFilter('mall', val, selected ? selected.name : '');
    }
  });

  const ddCategory = new CastipInDropdown({
    containerId: 'ddCategory',
    label: 'Kategori',
    defaultText: 'Semua Kategori',
    onChange: (val) => {
      const selected = ddCategory.options.find((o) => String(o.id) === String(val));
      filterManager.setFilter('category', val, selected ? selected.name : '');
    }
  });

  const ddFloor = new CastipInDropdown({
    containerId: 'ddFloor',
    label: 'Lantai',
    defaultText: 'Semua Lantai',
    onChange: (val) => {
      filterManager.setFilter('floor', val, val ? formatFloorLabel(val) : '');
    }
  });

  const ddStore = new CastipInDropdown({
    containerId: 'ddStore',
    label: 'Toko',
    defaultText: 'Semua Toko',
    onOpen: () => {
      loadStoreOptions();
    },
    onChange: (val) => {
      const selected = ddStore.options.find((o) => String(o.id) === String(val));
      filterManager.setFilter('store', val, selected ? selected.name : '');
    }
  });

  // --- Search Input Synchronization & Handling ---
  function syncSearchValue(val) {
    if (searchInput && searchInput.value !== val) searchInput.value = val;
    if (searchInputMobile && searchInputMobile.value !== val) searchInputMobile.value = val;
    if (searchClear) searchClear.classList.toggle('visible', val.length > 0);
    if (searchClearMobile) searchClearMobile.classList.toggle('visible', val.length > 0);
  }

  function handleSearchInput(e) {
    const val = e.target.value;
    syncSearchValue(val);
    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(() => {
      filterManager.setSearch(val);
    }, 250);
  }

  function handleSearchClear() {
    syncSearchValue('');
    filterManager.setSearch('');
    const target = window.innerWidth >= 1024 ? searchInput : searchInputMobile;
    if (target) target.focus();
  }

  if (searchInput) {
    if (filterManager.state.q) searchInput.value = filterManager.state.q;
    searchInput.addEventListener('input', handleSearchInput);
  }
  if (searchInputMobile) {
    if (filterManager.state.q) searchInputMobile.value = filterManager.state.q;
    searchInputMobile.addEventListener('input', handleSearchInput);
  }
  if (searchClear) searchClear.addEventListener('click', handleSearchClear);
  if (searchClearMobile) searchClearMobile.addEventListener('click', handleSearchClear);

  if (filterManager.state.q) {
    syncSearchValue(filterManager.state.q);
  }

  // Keyboard shortcut '/' to focus search
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
      e.preventDefault();
      const target = window.innerWidth >= 1024 ? searchInput : searchInputMobile;
      if (target) target.focus();
    }
  });

  // Sticky Header scroll shadow (zero layout shift)
  if (siteHeader) {
    window.addEventListener('scroll', () => {
      siteHeader.classList.toggle('scrolled', window.scrollY > 10);
    }, { passive: true });
  }

  // --- Mobile Filter Bottom Sheet Controls ---
  function openMobileFilterSheet() {
    if (!headerRow2) return;
    if (headerRow2.parentElement !== document.body) {
      document.body.appendChild(headerRow2);
    }
    // Force layout recalculation so transform transition animates smoothly
    void headerRow2.offsetHeight;
    headerRow2.classList.add('sheet-open');
    if (backdropOverlay) {
      backdropOverlay.classList.add('open');
      backdropOverlay.onclick = closeMobileFilterSheet;
    }
    document.body.style.overflow = 'hidden';
  }

  function closeMobileFilterSheet() {
    if (!headerRow2) return;
    headerRow2.classList.remove('sheet-open');
    [ddMall, ddCategory, ddFloor, ddStore].forEach((dd) => {
      if (dd.isOpen) dd.close();
    });
    if (backdropOverlay && !detailModal?.classList.contains('open')) {
      backdropOverlay.classList.remove('open');
      backdropOverlay.onclick = null;
    }
    if (!detailModal?.classList.contains('open')) {
      document.body.style.overflow = '';
    }
    setTimeout(() => {
      if (!headerRow2.classList.contains('sheet-open') && siteHeader && headerRow2.parentElement !== siteHeader) {
        siteHeader.appendChild(headerRow2);
      }
    }, 280);
  }

  window.addEventListener('resize', () => {
    if (window.innerWidth >= 640 && headerRow2 && siteHeader && headerRow2.parentElement !== siteHeader) {
      headerRow2.classList.remove('sheet-open');
      siteHeader.appendChild(headerRow2);
      if (backdropOverlay && !detailModal?.classList.contains('open')) {
        backdropOverlay.classList.remove('open');
      }
      if (!detailModal?.classList.contains('open')) {
        document.body.style.overflow = '';
      }
    }

    const nowMobilePagination = isMobilePaginationMode();
    if (nowMobilePagination !== wasMobilePagination) {
      wasMobilePagination = nowMobilePagination;
      fetchCatalog(false);
    }
  }, { passive: true });

  if (btnMobileFilterTrigger) {
    btnMobileFilterTrigger.addEventListener('click', openMobileFilterSheet);
  }
  if (mobileSheetClose) {
    mobileSheetClose.addEventListener('click', closeMobileFilterSheet);
  }
  if (mobileApplyBtn) {
    mobileApplyBtn.addEventListener('click', closeMobileFilterSheet);
  }
  if (mobileResetBtn) {
    mobileResetBtn.addEventListener('click', () => {
      resetAllUI();
    });
  }
  if (headerResetBtn) {
    headerResetBtn.addEventListener('click', () => {
      resetAllUI();
    });
  }

  // --- Fetch Faceted Dropdown Options ---
  // Daftar toko (payload besar) tidak ikut diambil di sini. Daftar toko dimuat
  // saat dropdown Toko dibuka, dan semua hasil disimpan di cache singkat.
  const OPTIONS_CACHE_TTL = 60 * 1000;
  const optionsCache = new Map();
  const storeCache = new Map();
  const optionsInFlight = new Map();
  let storesLoaded = false;
  let initialLabelsApplied = false;

  function filterCacheKey(state) {
    return [state.mall || '', state.category || '', state.floor || '', state.store || '', state.q || ''].join('|');
  }

  function cachedOptionsFetch(cache, key, loader) {
    const hit = cache.get(key);
    if (hit && Date.now() - hit.ts < OPTIONS_CACHE_TTL) {
      return Promise.resolve(hit.data);
    }
    if (optionsInFlight.has(key)) return optionsInFlight.get(key);
    const promise = loader()
      .then((data) => {
        cache.set(key, { ts: Date.now(), data });
        return data;
      })
      .finally(() => {
        optionsInFlight.delete(key);
      });
    optionsInFlight.set(key, promise);
    return promise;
  }

  function applyInitialLabels() {
    if (initialLabelsApplied) return;
    initialLabelsApplied = true;
    const state = filterManager.getState();
    if (state.mall) {
      const match = ddMall.options.find((o) => String(o.id) === String(state.mall));
      if (match) ddMall.setValue(state.mall, match.name, false);
    }
    if (state.category) {
      const match = ddCategory.options.find((o) => String(o.id) === String(state.category));
      if (match) ddCategory.setValue(state.category, match.name, false);
    }
    if (state.floor) {
      ddFloor.setValue(state.floor, formatFloorLabel(state.floor), false);
    }
  }

  async function loadStoreOptions() {
    try {
      const state = filterManager.getState();
      const stores = await cachedOptionsFetch(storeCache, filterCacheKey(state), () =>
        Api.getStoreOptions(state)
      );

      const prevStore = ddStore.getValue();
      storesLoaded = true;
      ddStore.setOptions(stores);

      // Label awal dari URL (?toko=...)
      if (!ddStore.getValue() && state.store) {
        const match = stores.find((o) => String(o.id) === String(state.store));
        if (match) ddStore.setValue(state.store, match.name, false);
      }

      // Pilihan toko direset karena tidak cocok dengan mall/lantai/kategori saat ini
      if (prevStore && !ddStore.getValue() && state.store) {
        filterManager.setFilter('store', null, '');
        showToast('Pilihan toko direset karena tidak cocok dengan mall/lantai saat ini.');
      }
    } catch (err) {
      console.warn('Error fetching store options:', err);
    }
  }

  async function fetchOptions() {
    try {
      const state = filterManager.getState();
      const options = await cachedOptionsFetch(optionsCache, filterCacheKey(state), () =>
        Api.getFilterOptions({ ...state, includeStores: false })
      );

      const prevFloor = ddFloor.getValue();

      ddMall.setOptions(options.malls);
      ddCategory.setOptions(options.categories);
      const floorOptions = (options.floors || [])
        .filter((f) => String(f.label || '').toLowerCase() !== 'belum terverifikasi')
        .map((f) => ({ ...f, id: f.label, name: formatFloorLabel(f.label) || f.label }));
      ddFloor.setOptions(floorOptions);
      applyInitialLabels();

      if (storesLoaded || state.store) {
        loadStoreOptions();
      }

      // Pilihan lantai direset karena tidak ada di mall yang dipilih
      if (prevFloor && !ddFloor.getValue() && state.floor) {
        filterManager.setFilter('floor', null, '');
        showToast('Pilihan lantai direset karena tidak ada di mall yang dipilih.');
      }
    } catch (err) {
      console.warn('Error fetching filter options:', err);
    }
  }

  // --- Scroll-Reveal Observer for Ordered Row Stagger (Bidirectional) ---
  let revealRafId = 0;
  const REVEAL_BOTTOM_OFFSET = 48;

  function sortCardsByGridPosition(cards) {
    return [...cards].sort((a, b) => {
      const rectA = a.getBoundingClientRect();
      const rectB = b.getBoundingClientRect();
      const rowDiff = Math.round(rectA.top / 24) - Math.round(rectB.top / 24);
      return rowDiff !== 0 ? rowDiff : rectA.left - rectB.left;
    });
  }

  function revealCardsOrdered(cards) {
    if (!cards.length) return;
    const sorted = sortCardsByGridPosition(cards);

    let currentRowKey = null;
    let rowIdx = -1;
    let colIdx = 0;

    sorted.forEach((card) => {
      const rect = card.getBoundingClientRect();
      const rowKey = Math.round(rect.top / 24);
      if (rowKey !== currentRowKey) {
        currentRowKey = rowKey;
        rowIdx += 1;
        colIdx = 0;
      } else {
        colIdx += 1;
      }

      if (card._revealTimer) {
        clearTimeout(card._revealTimer);
        card._revealTimer = 0;
      }

      // Cards already scrolled completely above the viewport reveal instantly
      if (rect.bottom < 0) {
        card.style.transitionDelay = '';
        card.classList.remove('reveal-pending');
        return;
      }

      const delay = Math.min((colIdx * 45) + (rowIdx * 35), 240);
      card.style.transitionDelay = `${delay}ms`;
      card.classList.remove('reveal-pending');
      card._revealTimer = setTimeout(() => {
        card.style.transitionDelay = '';
        card._revealTimer = 0;
      }, 480);
    });
  }

  function hideCardsOrdered(cards) {
    if (!cards.length) return;
    const sorted = sortCardsByGridPosition(cards);

    let currentRowKey = null;
    let colIdx = 0;

    sorted.forEach((card) => {
      const rect = card.getBoundingClientRect();
      const rowKey = Math.round(rect.top / 24);
      if (rowKey !== currentRowKey) {
        currentRowKey = rowKey;
        colIdx = 0;
      } else {
        colIdx += 1;
      }

      if (card._revealTimer) {
        clearTimeout(card._revealTimer);
        card._revealTimer = 0;
      }

      const vh = window.innerHeight || document.documentElement.clientHeight;
      const delay = rect.top > vh + 40 ? 0 : Math.min(colIdx * 25, 100);
      card.style.transitionDelay = delay ? `${delay}ms` : '';
      card.classList.add('reveal-pending');
      if (delay) {
        card._revealTimer = setTimeout(() => {
          card.style.transitionDelay = '';
          card._revealTimer = 0;
        }, 360);
      }
    });
  }

  function sweepCardsOnScroll() {
    revealRafId = 0;
    if (!catalogGrid) return;
    const cards = catalogGrid.querySelectorAll('.catalog-card');
    if (!cards.length) return;
    const vh = window.innerHeight || document.documentElement.clientHeight;
    const bottomCutoff = vh - REVEAL_BOTTOM_OFFSET;

    const toReveal = [];
    const toHide = [];

    cards.forEach((card) => {
      if (card.classList.contains('animate-in')) return;
      const rect = card.getBoundingClientRect();
      const isPending = card.classList.contains('reveal-pending');

      if (isPending && rect.top < bottomCutoff) {
        toReveal.push(card);
      } else if (!isPending && rect.top >= bottomCutoff) {
        toHide.push(card);
      }
    });

    if (toReveal.length) revealCardsOrdered(toReveal);
    if (toHide.length) hideCardsOrdered(toHide);
  }

  const revealObserver = !prefersReducedMotion && 'IntersectionObserver' in window
    ? new IntersectionObserver((entries) => {
        const vh = window.innerHeight || document.documentElement.clientHeight;
        const bottomCutoff = vh - REVEAL_BOTTOM_OFFSET;

        const toReveal = [];
        const toHide = [];

        entries.forEach((entry) => {
          const card = entry.target;
          if (card.classList.contains('animate-in')) return;
          const rect = entry.boundingClientRect;
          const isPending = card.classList.contains('reveal-pending');

          if (isPending && (entry.isIntersecting || rect.top < bottomCutoff)) {
            toReveal.push(card);
          } else if (!isPending && !entry.isIntersecting && rect.top >= bottomCutoff) {
            toHide.push(card);
          }
        });

        if (toReveal.length || toHide.length) {
          requestAnimationFrame(() => {
            if (toReveal.length) revealCardsOrdered(toReveal);
            if (toHide.length) hideCardsOrdered(toHide);
          });
        }
      }, {
        threshold: 0.02,
        rootMargin: `0px 0px -${REVEAL_BOTTOM_OFFSET}px 0px`
      })
    : null;

  if (revealObserver) {
    window.addEventListener('scroll', () => {
      if (!revealRafId) {
        revealRafId = requestAnimationFrame(sweepCardsOnScroll);
      }
    }, { passive: true });
  }

  // --- Render Skeletons ---
  function renderSkeletons(count = 8) {
    if (!catalogGrid) return;
    catalogGrid.innerHTML = '';
    for (let i = 0; i < count; i++) {
      const sk = document.createElement('div');
      sk.className = 'skeleton-card';
      sk.innerHTML = `
        <div class="skeleton-img skeleton-box"></div>
        <div style="padding: 1rem; flex: 1; display: flex; flex-direction: column; gap: 0.5rem;">
          <div class="skeleton-text skeleton-box" style="width: 40%;"></div>
          <div class="skeleton-text skeleton-box" style="width: 80%; height: 20px;"></div>
          <div class="skeleton-text skeleton-box" style="width: 60%;"></div>
          <div class="skeleton-text skeleton-box" style="width: 50%; margin-top: auto;"></div>
        </div>
      `;
      catalogGrid.appendChild(sk);
    }
  }

  function getMobilePageTokens(currentPage, totalPages) {
    const start = Math.max(1, currentPage - 1);
    const end = Math.min(totalPages, currentPage + 2);
    const pages = [];
    for (let p = start; p <= end; p++) pages.push(p);
    if (end < totalPages - 1) pages.push('...');
    if (end < totalPages) pages.push(totalPages);
    return pages;
  }

  function goToMobilePage(targetPage) {
    const totalPages = Math.max(1, Math.ceil(totalItems / MOBILE_PAGE_SIZE));
    const nextPage = Math.min(Math.max(1, targetPage), totalPages);
    if (nextPage === filterManager.getState().page) return;
    filterManager.setPage(nextPage, false);
    fetchCatalog(false);
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? 'auto' : 'smooth'
    });
  }

  function renderMobilePagination(currentPage, totalPages, total) {
    if (!mobilePagination) return;
    if (!isMobilePaginationMode() || total <= 0) {
      mobilePagination.style.display = 'none';
      mobilePagination.innerHTML = '';
      return;
    }

    const tokens = getMobilePageTokens(currentPage, totalPages);

    mobilePagination.innerHTML = '';

    const controlsEl = document.createElement('div');
    controlsEl.className = 'pagination-controls';

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'pagination-btn pagination-nav';
    prevBtn.disabled = currentPage <= 1;
    prevBtn.setAttribute('aria-label', 'Halaman sebelumnya');
    prevBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>`;
    prevBtn.addEventListener('click', () => goToMobilePage(currentPage - 1));
    controlsEl.appendChild(prevBtn);

    tokens.forEach((token) => {
      if (token === '...') {
        const dots = document.createElement('span');
        dots.className = 'pagination-ellipsis';
        dots.setAttribute('aria-hidden', 'true');
        dots.textContent = '…';
        controlsEl.appendChild(dots);
        return;
      }

      const pageBtn = document.createElement('button');
      pageBtn.type = 'button';
      pageBtn.className = `pagination-btn${token === currentPage ? ' active' : ''}`;
      pageBtn.textContent = String(token);
      pageBtn.setAttribute('aria-label', `Halaman ${token}`);
      if (token === currentPage) {
        pageBtn.setAttribute('aria-current', 'page');
      }
      pageBtn.addEventListener('click', () => goToMobilePage(token));
      controlsEl.appendChild(pageBtn);
    });

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'pagination-btn pagination-nav';
    nextBtn.disabled = currentPage >= totalPages;
    nextBtn.setAttribute('aria-label', 'Halaman berikutnya');
    nextBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>`;
    nextBtn.addEventListener('click', () => goToMobilePage(currentPage + 1));
    controlsEl.appendChild(nextBtn);

    mobilePagination.appendChild(controlsEl);
    mobilePagination.style.display = 'flex';
  }

  function maybeAutoLoadMore() {
    if (isMobilePaginationMode()) return;
    if (isFetching || loadedItems.length >= totalItems) return;
    if (!catalogSentinel) return;
    const rect = catalogSentinel.getBoundingClientRect();
    if (rect.top <= window.innerHeight + 280) {
      fetchCatalog(true);
    }
  }

  // --- Fetch Catalog Items ---
  async function fetchCatalog(isLoadMore = false) {
    if (!catalogGrid) return;
    const mobileMode = isMobilePaginationMode();
    if (mobileMode && isLoadMore) return;
    if (isLoadMore && (isFetching || loadedItems.length >= totalItems)) return;

    const reqId = ++latestRequestId;
    isFetching = true;

    const state = filterManager.getState();
    const currentPage = mobileMode ? Math.max(1, state.page || 1) : 1;
    const limit = mobileMode
      ? MOBILE_PAGE_SIZE
      : (isLoadMore ? getScrollBatchSize() : getInitialBatchSize());
    const offset = mobileMode
      ? (currentPage - 1) * MOBILE_PAGE_SIZE
      : (isLoadMore ? loadedItems.length : 0);

    if (!isLoadMore) {
      if (revealObserver) revealObserver.disconnect();
      loadedItems = [];
      totalItems = 0;
      renderSkeletons(mobileMode ? MOBILE_PAGE_SIZE : Math.min(limit, 12));
      if (loadMoreContainer) loadMoreContainer.style.display = 'none';
      if (scrollLoadingIndicator) scrollLoadingIndicator.style.display = 'none';
      if (mobilePagination) mobilePagination.style.display = 'none';
    } else {
      if (loadMoreContainer) loadMoreContainer.style.display = 'none';
      if (scrollLoadingIndicator) scrollLoadingIndicator.style.display = 'flex';
    }

    try {
      const res = await Api.searchItems({
        mall: state.mall,
        category: state.category,
        floor: state.floor,
        store: state.store,
        q: state.q,
        limit,
        offset
      });

      if (reqId !== latestRequestId) return;

      totalItems = res.total || 0;
      const items = res.items || [];

      if (mobileMode && totalItems > 0) {
        const totalPages = Math.max(1, Math.ceil(totalItems / MOBILE_PAGE_SIZE));
        if (currentPage > totalPages) {
          filterManager.setPage(totalPages, false);
          isFetching = false;
          return fetchCatalog(false);
        }
      }

      if (isLoadMore) {
        loadedItems = loadedItems.concat(items);
      } else {
        loadedItems = items;
        catalogGrid.innerHTML = '';
      }

      renderCatalog(items, isLoadMore);
      updateStatusBar();

      if (mobileMode) {
        if (scrollLoadingIndicator) scrollLoadingIndicator.style.display = 'none';
        if (loadMoreContainer) loadMoreContainer.style.display = 'none';
        const totalPages = Math.max(1, Math.ceil(totalItems / MOBILE_PAGE_SIZE));
        renderMobilePagination(currentPage, totalPages, totalItems);
      } else {
        if (mobilePagination) {
          mobilePagination.style.display = 'none';
          mobilePagination.innerHTML = '';
        }
        const hasMore = loadedItems.length < totalItems;
        if (scrollLoadingIndicator) scrollLoadingIndicator.style.display = 'none';
        if (loadMoreContainer) {
          loadMoreContainer.style.display = hasMore && !('IntersectionObserver' in window) ? 'flex' : 'none';
        }

        if (hasMore && 'IntersectionObserver' in window) {
          requestAnimationFrame(maybeAutoLoadMore);
        }
      }
    } catch (err) {
      if (reqId !== latestRequestId) return;
      console.error('Fetch catalog error:', err);
      if (scrollLoadingIndicator) scrollLoadingIndicator.style.display = 'none';
      if (mobilePagination) mobilePagination.style.display = 'none';
      if (isLoadMore) {
        if (loadMoreContainer) loadMoreContainer.style.display = 'flex';
        showToast('Gagal memuat barang berikutnya. Ketuk Muat Lebih Banyak.');
      } else {
        renderErrorState(err);
      }
    } finally {
      if (reqId === latestRequestId) {
        isFetching = false;
      }
    }
  }

  // --- Render Catalog Grid Cards ---
  function renderCatalog(items, isAppend) {
    if (!catalogGrid) return;
    if (!isAppend && items.length === 0) {
      catalogGrid.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
          </div>
          <h3 class="empty-title">Belum ada barang yang cocok</h3>
          <p class="empty-desc">Coba ubah kata kunci pencarian atau sesuaikan pilihan filter untuk menemukan barang jastip lainnya.</p>
          <button type="button" class="btn-primary" id="btnEmptyReset" style="margin-top:0.5rem">
            Reset Semua Filter
          </button>
        </div>
      `;
      const btnReset = document.getElementById('btnEmptyReset');
      if (btnReset) {
        btnReset.addEventListener('click', () => {
          resetAllUI();
        });
      }
      return;
    }

    const cols = Math.max(1, getGridColumnCount());
    const immediateCount = !isAppend ? cols * 2 : 0;

    items.forEach((item, index) => {
      const card = document.createElement('article');
      const shouldRevealOnScroll = revealObserver && (isAppend || index >= immediateCount);

      if (shouldRevealOnScroll) {
        card.className = 'catalog-card reveal-pending';
      } else if (!prefersReducedMotion) {
        card.className = 'catalog-card animate-in';
        const colDelay = (index % cols) * 45;
        const rowDelay = Math.floor(index / cols) * 35;
        card.style.animationDelay = `${colDelay + rowDelay}ms`;
        card.addEventListener('animationend', () => {
          card.classList.remove('animate-in');
          card.style.animationDelay = '';
          if (revealObserver) revealObserver.observe(card);
        }, { once: true });
      } else {
        card.className = 'catalog-card';
      }

      card.tabIndex = 0;
      card.setAttribute('role', 'button');
      card.setAttribute('aria-label', `Lihat detail ${item.name}`);

      const imgUrl = (item.image && (item.image.thumb || item.image.medium)) || item.image_path || '/placeholder.svg';
      const categoryName = item.category ? item.category.name : 'Jastip';
      const storeName = item.store ? item.store.name : 'Toko';
      const mallName = item.mall ? item.mall.name : '';
      const floorText = formatFloorLabel(item.floor);
      const locationFull = [mallName, floorText].filter(Boolean).join(' • ');
      const priceText = item.price_estimate ? formatPrice(item.price_estimate) : 'Tanya Harga';
      const waLink = generateWhatsAppLink(item);
      const isInitialVisibleImg = !isAppend && index < 4;
      const imgLoadingAttr = isInitialVisibleImg ? 'eager' : 'lazy';
      const imgPriorityAttr = isInitialVisibleImg ? ' fetchpriority="high"' : '';

      const safeImg = optimizeImageUrl(imgUrl);
      const rawFallbackImg = safeImageUrl(imgUrl);
      const safeAlt = escapeHtml(item.name);

      card.innerHTML = `
        <div class="card-image-box">
          <img src="${safeImg}" data-fallback="${rawFallbackImg}" alt="${safeAlt}" loading="${imgLoadingAttr}" decoding="async"${imgPriorityAttr} width="400" height="300">
          <span class="card-badge-category">${escapeHtml(categoryName)}</span>
          ${!item.is_available ? '<span class="card-badge-status">Habis</span>' : ''}
        </div>
        <div class="card-content">
          <h3 class="card-title">${escapeHtml(item.name)}</h3>
          <div class="card-store">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
            <span>${escapeHtml(storeName)}</span>
          </div>
          <div class="card-location">${escapeHtml(locationFull)}</div>
          <div class="card-footer">
            <div>
              <span class="card-price-label">Estimasi Harga</span>
              <span class="card-price">${escapeHtml(priceText)}</span>
            </div>
            <a href="${escapeHtml(waLink)}" target="_blank" rel="noopener noreferrer" class="btn-wa-card">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-5.46-4.45-9.91-9.91-9.91z"/></svg>
              <span>Titip via WA</span>
            </a>
          </div>
        </div>
      `;

      // Fallback gambar tanpa inline onerror (patuh CSP script-src 'self')
      const cardImg = card.querySelector('.card-image-box img');
      if (cardImg) {
        cardImg.addEventListener('error', () => {
          const fallback = cardImg.dataset.fallback;
          const current = cardImg.getAttribute('src');
          if (current === '/placeholder.svg') return;
          if (!cardImg.dataset.retried && fallback && current !== fallback) {
            cardImg.dataset.retried = '1';
            cardImg.src = fallback;
          } else {
            cardImg.src = '/placeholder.svg';
          }
        });
      }

      // Open detail modal on card click or keyboard Enter/Space
      // Klik tombol WA tidak boleh ikut membuka modal.
      card.addEventListener('click', (e) => {
        if (e.target.closest('.btn-wa-card')) return;
        openDetailModal(item);
      });
      card.addEventListener('keydown', (e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('.btn-wa-card')) {
          e.preventDefault();
          openDetailModal(item);
        }
      });

      catalogGrid.appendChild(card);
      if (shouldRevealOnScroll) {
        revealObserver.observe(card);
      }
    });
  }

  // --- Render Error State (FE-12 / Supabase Paused Friendly Message) ---
  function renderErrorState(err) {
    if (!catalogGrid) return;
    const isPaused = err.isNetworkOrPaused;
    const title = isPaused ? 'Koneksi Database Sedang Istirahat' : 'Gagal Memuat Data';
    const message = isPaused
      ? 'Layanan database Supabase gratis masuk mode tidur (paused) karena lama tidak dibuka, atau terjadi gangguan jaringan lokal. Silakan buka dashboard Supabase atau klik Coba Lagi.'
      : (err.message || 'Terjadi kesalahan sistem saat mengambil data katalog.');

    catalogGrid.innerHTML = `
      <div class="empty-state" style="border-color: var(--danger-bg-hover);">
        <div class="empty-icon" style="background-color: var(--danger-bg); color: var(--danger-text);">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
        </div>
        <h3 class="empty-title">${escapeHtml(title)}</h3>
        <p class="empty-desc">${escapeHtml(message)}</p>
        <button type="button" class="btn-primary" id="btnRetryFetch" style="margin-top:0.5rem">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/></svg>
          Coba Lagi
        </button>
      </div>
    `;

    const retryBtn = document.getElementById('btnRetryFetch');
    if (retryBtn) {
      retryBtn.addEventListener('click', () => {
        fetchCatalog(false);
        fetchOptions();
      });
    }
  }

  // --- Update Filter Reset Button & Mobile Badge ---
  function updateStatusBar() {
    const state = filterManager.getState();
    const hasFilter = !!(state.mall || state.category || state.floor || state.store);
    const hasActive = hasFilter || !!state.q;

    if (headerResetBtn) {
      headerResetBtn.style.display = hasActive ? 'inline-flex' : 'none';
    }
    if (headerRow2Right) {
      headerRow2Right.classList.toggle('is-empty', !hasActive);
    }

    if (resultsSummary) {
      if (hasActive && totalItems > 0) {
        resultsSummary.innerHTML = `Ditemukan <strong>${totalItems.toLocaleString('id-ID')}</strong> toko`;
        resultsSummary.style.display = 'flex';
      } else {
        resultsSummary.style.display = 'none';
        resultsSummary.textContent = '';
      }
    }

    if (mobileFilterBadge) {
      let filterCount = 0;
      if (state.mall) filterCount++;
      if (state.category) filterCount++;
      if (state.floor) filterCount++;
      if (state.store) filterCount++;

      mobileFilterBadge.style.display = filterCount > 0 ? 'inline-flex' : 'none';
      mobileFilterBadge.textContent = filterCount;
    }
  }

  function resetAllUI() {
    ddMall.reset(false);
    ddCategory.reset(false);
    ddFloor.reset(false);
    ddStore.reset(false);
    syncSearchValue('');
    filterManager.resetAll();
    closeMobileFilterSheet();
  }

  // --- Product Detail Modal ---
  function openDetailModal(item) {
    if (!detailModal) return;

    const imgUrl = (item.image && (item.image.medium || item.image.thumb)) || item.image_path || '/placeholder.svg';
    const storeName = item.store ? item.store.name : '-';
    const mallName = item.mall ? item.mall.name : '';
    const floorText = formatFloorLabel(item.floor);
    const locationFull = [mallName, floorText].filter(Boolean).join(' • ');

    if (modalImg) {
      delete modalImg.dataset.retried;
      modalImg.dataset.fallback = safeImageUrl(imgUrl);
      modalImg.src = optimizeImageUrl(imgUrl);
    }
    if (modalCategory) modalCategory.textContent = item.category ? item.category.name : 'Jastip';
    if (modalTitle) modalTitle.textContent = item.name;
    if (modalStore) modalStore.textContent = storeName;
    if (modalLocation) modalLocation.textContent = locationFull;
    if (modalDesc) modalDesc.textContent = item.description || 'Tidak ada deskripsi tambahan.';
    if (modalPrice) modalPrice.textContent = item.price_estimate ? formatPrice(item.price_estimate) : 'Tanya Admin';

    if (modalWaBtn) {
      modalWaBtn.href = generateWhatsAppLink(item);
    }

    detailModal.classList.add('open');
    if (backdropOverlay) {
      backdropOverlay.classList.add('open');
      backdropOverlay.onclick = closeDetailModal;
    }
    document.body.style.overflow = 'hidden';
  }

  function closeDetailModal() {
    if (!detailModal) return;
    detailModal.classList.remove('open');
    if (backdropOverlay) backdropOverlay.classList.remove('open');
    document.body.style.overflow = '';
  }

  if (modalClose) {
    modalClose.addEventListener('click', closeDetailModal);
  }

  // Fallback gambar modal (tanpa inline handler, patuh CSP)
  if (modalImg) {
    modalImg.addEventListener('error', () => {
      const fallback = modalImg.dataset.fallback;
      const current = modalImg.getAttribute('src');
      if (current === '/placeholder.svg') return;
      if (!modalImg.dataset.retried && fallback && current !== fallback) {
        modalImg.dataset.retried = '1';
        modalImg.src = fallback;
      } else {
        modalImg.src = '/placeholder.svg';
      }
    });
  }

  // Keyboard Escape to close modal or mobile filter sheet
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (headerRow2 && headerRow2.classList.contains('sheet-open')) {
        closeMobileFilterSheet();
      } else if (detailModal && detailModal.classList.contains('open')) {
        closeDetailModal();
      }
    }
  });

  // --- Automatic Infinite Scroll Sentinel + Fallback Button ---
  if (catalogSentinel && 'IntersectionObserver' in window) {
    const sentinelObserver = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        maybeAutoLoadMore();
      }
    }, {
      rootMargin: '280px 0px'
    });
    sentinelObserver.observe(catalogSentinel);
  }

  if (loadMoreBtn) {
    loadMoreBtn.addEventListener('click', () => {
      fetchCatalog(true);
    });
  }

  // --- Initial Boot ---
  // Item katalog dan opsi filter diambil paralel; label filter dari URL dipasang
  // setelah opsi filter selesai dimuat (lihat applyInitialLabels).
  fetchCatalog(false);
  fetchOptions();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
