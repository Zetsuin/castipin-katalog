/**
 * CastipIn Main Catalog Application Controller (ES Module Entry Point)
 */

import { Api } from './services/api.js';
import { CastipInDropdown } from './components/dropdown.js';
import { FilterManager } from './components/filters.js';
import { config } from './config/config.js';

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
  const headerResultsCount = document.getElementById('headerResultsCount');
  const mobileResultsCount = document.getElementById('mobileResultsCount');

  const catalogGrid = document.getElementById('catalogGrid');
  const loadMoreBtn = document.getElementById('loadMoreBtn');
  const loadMoreContainer = document.getElementById('loadMoreContainer');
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
  let currentPage = 0;
  const PAGE_SIZE = 24;
  let totalItems = 0;
  let loadedItems = [];
  let isFetching = false;
  let searchDebounceTimer = null;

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
    const floor = item.floor || '-';
    const priceText = item.price_estimate ? formatPrice(item.price_estimate) : 'Sesuai struk toko';

    const text =
      `Halo CastipIn, saya mau jastip barang ini:\n\n` +
      `*Nama Barang:* ${item.name}\n` +
      `*Toko:* ${storeName}\n` +
      `*Lokasi:* ${mallName}, Lt. ${floor}\n` +
      `*Estimasi Harga:* ${priceText}\n\n` +
      `Mohon info ketersediaan dan ongkos jastipnya ya. Terima kasih!`;

    return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
  }

  // --- Initialize Filter Manager ---
  const filterManager = new FilterManager({
    onFilterChange: (state, isUserAction) => {
      currentPage = 0;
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
      filterManager.setFilter('floor', val, val ? `Lt. ${val}` : '');
    }
  });

  const ddStore = new CastipInDropdown({
    containerId: 'ddStore',
    label: 'Toko',
    defaultText: 'Semua Toko',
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
  async function fetchOptions() {
    try {
      const state = filterManager.getState();
      const options = await Api.getFilterOptions(state);

      // Check for automatic downstream resets
      const prevStore = ddStore.getValue();
      const prevFloor = ddFloor.getValue();

      ddMall.setOptions(options.malls);
      ddCategory.setOptions(options.categories);
      ddFloor.setOptions(options.floors);
      ddStore.setOptions(options.stores);

      // Detect if store or floor was cleared due to upstream change
      if (prevStore && !ddStore.getValue() && state.store) {
        filterManager.setFilter('store', null, '');
        showToast('Pilihan toko direset karena tidak cocok dengan mall/lantai saat ini.');
      }
      if (prevFloor && !ddFloor.getValue() && state.floor) {
        filterManager.setFilter('floor', null, '');
        showToast('Pilihan lantai direset karena tidak ada di mall yang dipilih.');
      }
    } catch (err) {
      console.warn('Error fetching filter options:', err);
    }
  }

  // --- Render Skeletons ---
  function renderSkeletons() {
    if (!catalogGrid) return;
    catalogGrid.innerHTML = '';
    for (let i = 0; i < 12; i++) {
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

  // --- Fetch Catalog Items ---
  async function fetchCatalog(isLoadMore = false) {
    if (isFetching || !catalogGrid) return;
    isFetching = true;

    if (!isLoadMore) {
      renderSkeletons();
      if (loadMoreContainer) loadMoreContainer.style.display = 'none';
    }

    const state = filterManager.getState();
    const offset = currentPage * PAGE_SIZE;

    try {
      const res = await Api.searchItems({
        mall: state.mall,
        category: state.category,
        floor: state.floor,
        store: state.store,
        q: state.q,
        limit: PAGE_SIZE,
        offset: offset
      });

      totalItems = res.total || 0;
      const items = res.items || [];

      if (isLoadMore) {
        loadedItems = loadedItems.concat(items);
      } else {
        loadedItems = items;
        catalogGrid.innerHTML = '';
      }

      renderCatalog(items, isLoadMore);
      updateStatusBar();

      // Show/hide Load More button
      if (loadMoreContainer) {
        const hasMore = loadedItems.length < totalItems;
        loadMoreContainer.style.display = hasMore ? 'flex' : 'none';
      }
    } catch (err) {
      console.error('Fetch catalog error:', err);
      renderErrorState(err);
    } finally {
      isFetching = false;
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

    items.forEach((item, index) => {
      const card = document.createElement('article');
      card.className = 'catalog-card animate-in';
      card.style.animationDelay = `${Math.min(index, 8) * 35}ms`;

      const imgUrl = (item.image && (item.image.thumb || item.image.medium)) || item.image_path || 'https://placehold.co/400x300/FFF1E6/2F5FA7?text=CastipIn';
      const categoryName = item.category ? item.category.name : 'Jastip';
      const storeName = item.store ? item.store.name : 'Toko';
      const mallName = item.mall ? item.mall.name : '';
      const floorText = item.floor ? `Lt. ${item.floor}` : '';
      const locationFull = [mallName, floorText].filter(Boolean).join(' • ');
      const priceText = item.price_estimate ? formatPrice(item.price_estimate) : 'Tanya Harga';
      const waLink = generateWhatsAppLink(item);

      card.innerHTML = `
        <div class="card-image-box">
          <img src="${imgUrl}" alt="${item.name}" loading="lazy" width="400" height="300" onerror="this.src='https://placehold.co/400x300/FFF1E6/2F5FA7?text=CastipIn'">
          <span class="card-badge-category">${categoryName}</span>
          ${!item.is_available ? '<span class="card-badge-status">Habis</span>' : ''}
        </div>
        <div class="card-content">
          <h3 class="card-title">${item.name}</h3>
          <div class="card-store">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
            <span>${storeName}</span>
          </div>
          <div class="card-location">${locationFull}</div>
          <div class="card-footer">
            <div>
              <span class="card-price-label">Estimasi Harga</span>
              <span class="card-price">${priceText}</span>
            </div>
            <a href="${waLink}" target="_blank" rel="noopener noreferrer" class="btn-wa-card" onclick="event.stopPropagation()">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-5.46-4.45-9.91-9.91-9.91z"/></svg>
              <span>Titip via WA</span>
            </a>
          </div>
        </div>
      `;

      // Open detail modal on card click
      card.addEventListener('click', () => {
        openDetailModal(item);
      });

      catalogGrid.appendChild(card);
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
      <div class="empty-state" style="border-color: #F87171;">
        <div class="empty-icon" style="background-color: #FEE2E2; color: #DC2626;">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
        </div>
        <h3 class="empty-title">${title}</h3>
        <p class="empty-desc">${message}</p>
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

  // --- Update Status Bar, Reset Button, and Count ---
  function updateStatusBar() {
    const shownCount = loadedItems.length;
    const countHtml = `Menampilkan <strong>${shownCount}</strong> dari <strong>${totalItems}</strong> barang`;

    if (headerResultsCount) {
      headerResultsCount.innerHTML = countHtml;
    }
    if (mobileResultsCount) {
      mobileResultsCount.innerHTML = countHtml;
    }

    const state = filterManager.getState();
    const hasFilter = !!(state.mall || state.category || state.floor || state.store);
    const hasActive = hasFilter || !!state.q;

    if (headerResetBtn) {
      headerResetBtn.style.display = hasActive ? 'inline-flex' : 'none';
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

    const imgUrl = (item.image && (item.image.medium || item.image.thumb)) || item.image_path || 'https://placehold.co/400x300/FFF1E6/2F5FA7?text=CastipIn';
    const storeName = item.store ? item.store.name : '-';
    const mallName = item.mall ? item.mall.name : '';
    const floorText = item.floor ? `Lt. ${item.floor}` : '';
    const locationFull = [mallName, floorText].filter(Boolean).join(' • ');

    if (modalImg) modalImg.src = imgUrl;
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

  // --- Load More Button Listener ---
  if (loadMoreBtn) {
    loadMoreBtn.addEventListener('click', () => {
      currentPage += 1;
      fetchCatalog(true);
    });
  }

  // --- Initial Boot ---
  fetchOptions().then(() => {
    // If URL has existing filters, apply labels to dropdowns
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
      ddFloor.setValue(state.floor, `Lt. ${state.floor}`, false);
    }
    if (state.store) {
      const match = ddStore.options.find((o) => String(o.id) === String(state.store));
      if (match) ddStore.setValue(state.store, match.name, false);
    }
    fetchCatalog(false);
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
