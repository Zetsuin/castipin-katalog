/**
 * CastipIn Admin Dashboard Controller (ES Module Entry Point)
 * Meets PRD FE-11, FE-14, FE-15 & BE-11
 */

import { Api } from './services/api.js';
import { ImageResizer } from './services/image-resize.js';
import { config } from './config/config.js';
import { escapeHtml, safeImageUrl } from './utils/sanitize.js';

function initAdmin() {
  // --- Elements ---
  const authContainer = document.getElementById('authContainer');
  const appContainer = document.getElementById('appContainer');
  const loginForm = document.getElementById('loginForm');
  const loginEmail = document.getElementById('loginEmail');
  const loginPassword = document.getElementById('loginPassword');
  const loginError = document.getElementById('loginError');
  const btnLogout = document.getElementById('btnLogout');
  const adminUserEmail = document.getElementById('adminUserEmail');

  // Tabs
  const tabButtons = document.querySelectorAll('.admin-tab');
  const tabContents = document.querySelectorAll('.tab-content');

  // Items table & actions
  const itemsTableBody = document.getElementById('itemsTableBody');
  const adminSearchItems = document.getElementById('adminSearchItems');
  const adminFilterMall = document.getElementById('adminFilterMall');
  const itemsPagination = document.getElementById('itemsPagination');
  const btnOpenAddItem = document.getElementById('btnOpenAddItem');
  const itemModal = document.getElementById('itemModal');
  const itemModalClose = document.getElementById('itemModalClose');
  const itemModalCancel = document.getElementById('itemModalCancel');
  const backdropOverlay = document.getElementById('backdropOverlay');
  const imageUploadBox = document.getElementById('imageUploadBox');
  const itemForm = document.getElementById('itemForm');
  const itemModalTitle = document.getElementById('itemModalTitle');

  // Item form inputs
  const inputItemId = document.getElementById('inputItemId');
  const selectMall = document.getElementById('selectMall');
  const selectCategory = document.getElementById('selectCategory');
  const selectFloor = document.getElementById('selectFloor');
  const selectStore = document.getElementById('selectStore');
  const inputName = document.getElementById('inputName');
  const inputPrice = document.getElementById('inputPrice');
  const inputDesc = document.getElementById('inputDesc');
  const checkAvailable = document.getElementById('checkAvailable');
  const inputImage = document.getElementById('inputImage');
  const imagePreview = document.getElementById('imagePreview');
  const compressStatus = document.getElementById('compressStatus');

  // Master Data forms
  const formAddMall = document.getElementById('formAddMall');
  const inputMallName = document.getElementById('inputMallName');
  const formAddCategory = document.getElementById('formAddCategory');
  const inputCategoryName = document.getElementById('inputCategoryName');
  const formAddStore = document.getElementById('formAddStore');
  const selectStoreMall = document.getElementById('selectStoreMall');
  const inputStoreFloor = document.getElementById('inputStoreFloor');
  const inputStoreName = document.getElementById('inputStoreName');

  // Master data tables
  const mallsList = document.getElementById('mallsList');
  const catsList = document.getElementById('catsList');
  const storesList = document.getElementById('storesList');

  // Export buttons
  const btnExportJson = document.getElementById('btnExportJson');
  const btnExportCsv = document.getElementById('btnExportCsv');

  // --- State ---
  let masterData = { malls: [], categories: [], stores: [] };
  let allCatalogItems = [];
  let pendingImageBlob = null;
  let existingImagePath = null;
  const ITEMS_PAGE_SIZE = 20;
  const itemsView = { page: 1, q: '', mall: null, total: 0 };
  let itemsSearchTimer = null;

  // --- Auth Session Check ---
  function checkSession() {
    const session = Api.getSession();
    if (session && session.access_token) {
      if (authContainer) authContainer.style.display = 'none';
      if (appContainer) appContainer.style.display = 'block';
      if (adminUserEmail && session.user) adminUserEmail.textContent = session.user.email || 'Admin';
      initDashboard();
    } else {
      if (authContainer) authContainer.style.display = 'flex';
      if (appContainer) appContainer.style.display = 'none';
    }
  }

  // --- Login Submit ---
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      loginError.textContent = '';
      const email = loginEmail.value.trim();
      const password = loginPassword.value;

      try {
        await Api.adminLogin(email, password);
        checkSession();
      } catch (err) {
        loginError.textContent = err.message || 'Login gagal.';
      }
    });
  }

  // --- Logout ---
  if (btnLogout) {
    btnLogout.addEventListener('click', async () => {
      await Api.adminLogout();
      checkSession();
    });
  }

  // --- Tab Navigation ---
  tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetTab = btn.getAttribute('data-tab');
      tabButtons.forEach((b) => b.classList.toggle('active', b === btn));
      tabContents.forEach((c) => {
        c.style.display = c.id === targetTab ? 'block' : 'none';
      });
    });
  });

  // --- Load Master Data & Items ---
  async function initDashboard() {
    await loadMasterData();
    await loadCatalogItems();
  }

  async function loadMasterData() {
    try {
      masterData = await Api.adminGetMasterData();
      populateFormDropdowns();
      renderMasterTables();
    } catch (err) {
      console.error('Failed to load master data:', err);
    }
  }

  function populateFormDropdowns() {
    if (!selectMall || !selectCategory) return;

    // Populate Malls
    selectMall.innerHTML = '<option value="">-- Pilih Mall --</option>';
    if (selectStoreMall) selectStoreMall.innerHTML = '<option value="">-- Pilih Mall --</option>';

    masterData.malls.forEach((m) => {
      selectMall.innerHTML += `<option value="${escapeHtml(m.id)}">${escapeHtml(m.name)}</option>`;
      if (selectStoreMall) selectStoreMall.innerHTML += `<option value="${escapeHtml(m.id)}">${escapeHtml(m.name)}</option>`;
    });

    // Populate Categories
    selectCategory.innerHTML = '<option value="">-- Pilih Kategori --</option>';
    masterData.categories.forEach((c) => {
      selectCategory.innerHTML += `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`;
    });

    // Populate filter mall pada tabel item katalog
    if (adminFilterMall) {
      const currentFilter = adminFilterMall.value;
      adminFilterMall.innerHTML = '<option value="">Semua Mall</option>' +
        masterData.malls.map((m) => `<option value="${escapeHtml(m.id)}">${escapeHtml(m.name)}</option>`).join('');
      adminFilterMall.value = currentFilter;
    }

    // Filter Stores and Floors on Mall change
    filterStoresAndFloors();
  }

  function filterStoresAndFloors() {
    if (!selectMall || !selectFloor || !selectStore) return;

    const selectedMallId = parseInt(selectMall.value);
    const selectedFloor = selectFloor.value;

    const availableStores = masterData.stores.filter((s) => {
      if (selectedMallId && s.mall_id !== selectedMallId) return false;
      if (selectedFloor && s.floor_label !== selectedFloor) return false;
      return true;
    });

    // Extract unique floors for current mall
    const mallStores = masterData.stores.filter((s) => !selectedMallId || s.mall_id === selectedMallId);
    const uniqueFloors = [...new Set(mallStores.map((s) => s.floor_label))];

    const currentFloorVal = selectFloor.value;
    selectFloor.innerHTML = '<option value="">-- Pilih Lantai --</option>';
    uniqueFloors.forEach((f) => {
      selectFloor.innerHTML += `<option value="${escapeHtml(f)}">${escapeHtml(f)}</option>`;
    });
    if (uniqueFloors.includes(currentFloorVal)) {
      selectFloor.value = currentFloorVal;
    }

    selectStore.innerHTML = '<option value="">-- Pilih Toko --</option>';
    availableStores.forEach((s) => {
      selectStore.innerHTML += `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)} (${escapeHtml(s.floor_label)})</option>`;
    });
  }

  if (selectMall) selectMall.addEventListener('change', filterStoresAndFloors);
  if (selectFloor) selectFloor.addEventListener('change', filterStoresAndFloors);

  // --- Render Master Data Tables ---
  function renderMasterTables() {
    if (mallsList) {
      mallsList.innerHTML = masterData.malls
        .map((m) => `<li><span>${escapeHtml(m.name)}</span> <span class="option-badge">ID: ${escapeHtml(m.id)}</span></li>`)
        .join('');
    }
    if (catsList) {
      catsList.innerHTML = masterData.categories
        .map((c) => `<li><span>${escapeHtml(c.name)}</span> <span class="option-badge">ID: ${escapeHtml(c.id)}</span></li>`)
        .join('');
    }
    if (storesList) {
      storesList.innerHTML = masterData.stores
        .map((s) => {
          const m = masterData.malls.find((x) => x.id === s.mall_id);
          return `<li><span><strong>${escapeHtml(s.name)}</strong> — ${escapeHtml(m ? m.name : '')} (Lt. ${escapeHtml(s.floor_label)})</span></li>`;
        })
        .join('');
    }
  }

  // --- Master Data Forms Submit ---
  if (formAddMall) {
    formAddMall.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = inputMallName.value.trim();
      if (!name) return;
      await Api.adminCreateMall(name);
      inputMallName.value = '';
      await loadMasterData();
    });
  }

  if (formAddCategory) {
    formAddCategory.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = inputCategoryName.value.trim();
      if (!name) return;
      await Api.adminCreateCategory(name);
      inputCategoryName.value = '';
      await loadMasterData();
    });
  }

  if (formAddStore) {
    formAddStore.addEventListener('submit', async (e) => {
      e.preventDefault();
      const mall_id = selectStoreMall.value;
      const floor_label = inputStoreFloor.value.trim();
      const name = inputStoreName.value.trim();
      if (!mall_id || !floor_label || !name) return;

      await Api.adminCreateStore({ mall_id, floor_label, name });
      inputStoreName.value = '';
      inputStoreFloor.value = '';
      await loadMasterData();
    });
  }

  // --- Load Catalog Items Table (paging + cari + filter mall) ---
  async function loadCatalogItems() {
    if (!itemsTableBody) return;
    try {
      itemsTableBody.innerHTML = '<tr><td colspan="7" class="table-empty-cell">Memuat katalog...</td></tr>';
      const res = await Api.adminSearchItems({
        mall: itemsView.mall,
        q: itemsView.q || null,
        limit: ITEMS_PAGE_SIZE,
        offset: (itemsView.page - 1) * ITEMS_PAGE_SIZE
      });
      const items = res.items || [];
      itemsView.total = res.total || 0;
      const totalPages = Math.max(1, Math.ceil(itemsView.total / ITEMS_PAGE_SIZE));
      if (itemsView.page > totalPages) {
        itemsView.page = totalPages;
        return loadCatalogItems();
      }
      allCatalogItems = items;
      renderItemsTable(allCatalogItems);
      renderItemsPagination(totalPages);
    } catch (err) {
      itemsTableBody.innerHTML = `<tr><td colspan="7" class="table-empty-cell" style="color:var(--danger-text);">Error: ${escapeHtml(err.message)}</td></tr>`;
      if (itemsPagination) itemsPagination.innerHTML = '';
    }
  }

  function renderItemsPagination(totalPages) {
    if (!itemsPagination) return;
    if (itemsView.total === 0) {
      itemsPagination.innerHTML = '';
      return;
    }
    const start = (itemsView.page - 1) * ITEMS_PAGE_SIZE + 1;
    const end = Math.min(itemsView.page * ITEMS_PAGE_SIZE, itemsView.total);
    itemsPagination.innerHTML = `
      <span class="pagination-info">Menampilkan ${start}\u2013${end} dari ${itemsView.total} item</span>
      <div class="pagination-buttons">
        <button type="button" id="itemsPrevPage" class="btn-secondary btn-sm" ${itemsView.page <= 1 ? 'disabled' : ''}>Sebelumnya</button>
        <span class="pagination-info">Halaman ${itemsView.page} / ${totalPages}</span>
        <button type="button" id="itemsNextPage" class="btn-secondary btn-sm" ${itemsView.page >= totalPages ? 'disabled' : ''}>Berikutnya</button>
      </div>
    `;
    const prevBtn = document.getElementById('itemsPrevPage');
    const nextBtn = document.getElementById('itemsNextPage');
    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        if (itemsView.page <= 1) return;
        itemsView.page -= 1;
        loadCatalogItems();
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        if (itemsView.page >= totalPages) return;
        itemsView.page += 1;
        loadCatalogItems();
      });
    }
  }

  if (adminSearchItems) {
    adminSearchItems.addEventListener('input', () => {
      clearTimeout(itemsSearchTimer);
      itemsSearchTimer = setTimeout(() => {
        itemsView.q = adminSearchItems.value.trim();
        itemsView.page = 1;
        loadCatalogItems();
      }, 300);
    });
  }

  if (adminFilterMall) {
    adminFilterMall.addEventListener('change', () => {
      itemsView.mall = adminFilterMall.value || null;
      itemsView.page = 1;
      loadCatalogItems();
    });
  }

  function renderItemsTable(items) {
    if (!itemsTableBody) return;
    if (items.length === 0) {
      const hasFilter = !!(itemsView.q || itemsView.mall);
      const emptyText = hasFilter
        ? 'Tidak ada item yang cocok dengan pencarian/filter.'
        : 'Belum ada item katalog. Klik "Tambah Item Baru" di atas.';
      itemsTableBody.innerHTML = `<tr><td colspan="7" class="table-empty-cell">${emptyText}</td></tr>`;
      return;
    }

    itemsTableBody.innerHTML = items
      .map((item) => {
        const thumbUrl = (item.image && item.image.thumb) || item.image_path || '/placeholder.svg';
        const price = item.price_estimate ? `Rp ${Number(item.price_estimate).toLocaleString('id-ID')}` : '-';
        const storeName = item.store ? item.store.name : '-';
        const mallName = item.mall ? item.mall.name : '-';
        const statusBadge = item.is_available
          ? '<span class="status-badge status-badge-available">Tersedia</span>'
          : '<span class="status-badge status-badge-unavailable">Habis</span>';

        return `
          <tr>
            <td><img src="${safeImageUrl(thumbUrl)}" alt="${escapeHtml(item.name)}" class="admin-table-thumb"></td>
            <td style="font-weight: 700;">${escapeHtml(item.name)}</td>
            <td>${escapeHtml(item.category ? item.category.name : '-')}</td>
            <td>${escapeHtml(storeName)} (${escapeHtml(mallName)}, Lt. ${escapeHtml(item.floor)})</td>
            <td class="admin-table-price">${escapeHtml(price)}</td>
            <td>${statusBadge}</td>
            <td class="admin-table-actions">
              <button type="button" class="btn-secondary btn-sm btn-edit-item" data-id="${escapeHtml(item.id)}">Edit</button>
              <button type="button" class="btn-danger btn-sm btn-delete-item" data-id="${escapeHtml(item.id)}">Hapus</button>
            </td>
          </tr>
        `;
      })
      .join('');

    // Attach listeners
    document.querySelectorAll('.btn-edit-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = parseInt(btn.getAttribute('data-id'));
        const item = allCatalogItems.find((x) => x.id === id);
        if (item) openEditItemModal(item);
      });
    });

    document.querySelectorAll('.btn-delete-item').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = parseInt(btn.getAttribute('data-id'));
        if (confirm('Yakin ingin menghapus item ini dari katalog?')) {
          await Api.adminDeleteItem(id);
          await loadCatalogItems();
        }
      });
    });
  }

  // --- Item Form & Modal (FE-14 Image Resize) ---
  if (btnOpenAddItem) {
    btnOpenAddItem.addEventListener('click', () => {
      openAddItemModal();
    });
  }

  function openItemModal() {
    if (!itemModal) return;
    itemModal.classList.add('open');
    if (backdropOverlay) {
      backdropOverlay.classList.add('open');
      backdropOverlay.onclick = closeItemModal;
    }
    document.body.style.overflow = 'hidden';
  }

  function closeItemModal() {
    if (!itemModal) return;
    itemModal.classList.remove('open');
    if (backdropOverlay) {
      backdropOverlay.classList.remove('open');
      backdropOverlay.onclick = null;
    }
    document.body.style.overflow = '';
  }

  function openAddItemModal() {
    itemModalTitle.textContent = 'Tambah Item Katalog';
    inputItemId.value = '';
    itemForm.reset();
    pendingImageBlob = null;
    existingImagePath = null;
    imagePreview.style.display = 'none';
    compressStatus.textContent = '';
    filterStoresAndFloors();
    openItemModal();
  }

  function openEditItemModal(item) {
    itemModalTitle.textContent = 'Edit Item Katalog';
    inputItemId.value = item.id;
    inputName.value = item.name;
    inputPrice.value = item.price_estimate || '';
    inputDesc.value = item.description || '';
    checkAvailable.checked = item.is_available !== false;

    // Set Mall, Category, Floor, Store
    selectCategory.value = item.category ? item.category.id : '';

    if (item.store) {
      const s = masterData.stores.find((x) => x.id === item.store.id);
      if (s) {
        selectMall.value = s.mall_id;
        filterStoresAndFloors();
        selectFloor.value = s.floor_label;
        filterStoresAndFloors();
        selectStore.value = s.id;
      }
    }

    pendingImageBlob = null;
    existingImagePath = item.image_path || (item.image && item.image.medium);
    if (existingImagePath) {
      imagePreview.src = existingImagePath;
      imagePreview.style.display = 'block';
      compressStatus.textContent = 'Foto saat ini tersimpan.';
    } else {
      imagePreview.style.display = 'none';
      compressStatus.textContent = '';
    }

    openItemModal();
  }

  if (itemModalClose) {
    itemModalClose.addEventListener('click', closeItemModal);
  }
  if (itemModalCancel) {
    itemModalCancel.addEventListener('click', closeItemModal);
  }
  if (imageUploadBox && inputImage) {
    imageUploadBox.addEventListener('click', () => inputImage.click());
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && itemModal && itemModal.classList.contains('open')) {
      closeItemModal();
    }
  });

  // Handle Client-side Image Resize (FE-14)
  if (inputImage) {
    inputImage.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;

      compressStatus.textContent = 'Mengompres foto di browser...';

      try {
        const result = await ImageResizer.processImage(file);
        pendingImageBlob = result.medium.blob;
        imagePreview.src = result.medium.dataUrl;
        imagePreview.style.display = 'block';

        compressStatus.innerHTML = `
          ✅ <strong>Berhasil Dikompres:</strong><br>
          Ukuran: ${result.originalSizeKb} KB → <strong>${result.medium.sizeKb} KB</strong> (${result.format.toUpperCase()})<br>
          Dimensi: ${result.medium.width}×${result.medium.height} px
        `;
      } catch (err) {
        console.error('Image compression error:', err);
        compressStatus.textContent = 'Gagal mengompres foto. Silakan coba file lain.';
      }
    });
  }

  // Submit Item Form
  if (itemForm) {
    itemForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = inputItemId.value;
      const name = inputName.value.trim();
      const categoryId = parseInt(selectCategory.value);
      const storeId = parseInt(selectStore.value);
      const price = inputPrice.value ? parseFloat(inputPrice.value) : null;
      const desc = inputDesc.value.trim();
      const isAvailable = checkAvailable.checked;

      if (!name || !categoryId || !storeId) {
        alert('Mohon lengkapi Mall, Kategori, Toko, dan Nama Barang.');
        return;
      }

      let imagePath = existingImagePath;
      if (pendingImageBlob) {
        compressStatus.textContent = 'Mengunggah foto...';
        imagePath = await Api.adminUploadImage(pendingImageBlob, `item-${Date.now()}`);
      }

      const payload = {
        name,
        category_id: categoryId,
        store_id: storeId,
        price_estimate: price,
        description: desc,
        image_path: imagePath,
        is_available: isAvailable
      };

      try {
        if (id) {
          await Api.adminUpdateItem(id, payload);
        } else {
          await Api.adminCreateItem(payload);
        }
        closeItemModal();
        await loadCatalogItems();
      } catch (err) {
        alert(`Gagal menyimpan: ${err.message}`);
      }
    });
  }

  // --- Export Backup JSON / CSV (FE-15 & BE-11) ---
  if (btnExportJson) {
    btnExportJson.addEventListener('click', async () => {
      const items = await Api.adminExportAll();
      const blob = new Blob([JSON.stringify(items, null, 2)], { type: 'application/json' });
      downloadBlob(blob, `castipin_katalog_backup_${getDatestamp()}.json`);
    });
  }

  if (btnExportCsv) {
    btnExportCsv.addEventListener('click', async () => {
      const items = await Api.adminExportAll();
      const headers = ['id', 'nama_barang', 'kategori', 'mall', 'lantai', 'toko', 'estimasi_harga', 'status', 'deskripsi'];
      const rows = items.map((i) => [
        i.id,
        csvText(i.name),
        csvText(i.category ? i.category.name : ''),
        csvText(i.mall ? i.mall.name : ''),
        csvText(i.floor || ''),
        csvText(i.store ? i.store.name : ''),
        i.price_estimate || 0,
        i.is_available ? 'Tersedia' : 'Habis',
        csvText(i.description || '')
      ]);

      const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      downloadBlob(blob, `castipin_katalog_backup_${getDatestamp()}.csv`);
    });
  }

  // Netralkan formula Excel (CSV injection) dan escape tanda kutip.
  function csvText(value) {
    let s = String(value ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  }

  function getDatestamp() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // Boot
  checkSession();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initAdmin);
} else {
  initAdmin();
}
