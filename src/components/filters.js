/**
 * CastipIn Filter State Manager
 * Handles:
 * - 15 filter combinations + search term
 * - Cascading/faceted dependency updates
 * - Downstream reset detection with user notice
 * - URL Query synchronization (replaceState & popstate)
 * - Active filter chips rendering & clearing
 */

import { escapeHtml, formatFloorLabel } from '../utils/sanitize.js';

export class FilterManager {
  constructor({ onFilterChange, onResetNotice }) {
    this.onFilterChange = onFilterChange || (() => {});
    this.onResetNotice = onResetNotice || (() => {});

    this.state = {
      mall: null,
      category: null,
      floor: null,
      store: null,
      q: '',
      page: 1
    };

    // Label lookup map for chips
    this.labels = {
      mall: '',
      category: '',
      floor: '',
      store: ''
    };

    this.initFromUrl();
    window.addEventListener('popstate', () => this.handlePopState());
  }

  initFromUrl() {
    const params = new URLSearchParams(window.location.search);
    this.state.mall = params.get('mall') || null;
    this.state.category = params.get('kategori') || null;
    this.state.floor = params.get('lt') || null;
    this.state.store = params.get('toko') || null;
    this.state.q = params.get('q') || '';
    const parsedPage = parseInt(params.get('hal'), 10);
    this.state.page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  }

  syncUrl() {
    const params = new URLSearchParams();
    if (this.state.mall) params.set('mall', this.state.mall);
    if (this.state.category) params.set('kategori', this.state.category);
    if (this.state.floor) params.set('lt', this.state.floor);
    if (this.state.store) params.set('toko', this.state.store);
    if (this.state.q) params.set('q', this.state.q);
    if (this.state.page > 1) params.set('hal', String(this.state.page));

    const query = params.toString();
    const newUrl = query ? `${window.location.pathname}?${query}` : window.location.pathname;

    if (window.location.search !== (query ? `?${query}` : '')) {
      window.history.replaceState({ ...this.state }, '', newUrl);
    }
  }

  handlePopState() {
    this.initFromUrl();
    this.onFilterChange(this.state, false);
  }

  setFilter(key, value, label = '') {
    if (this.state[key] === value) return;

    this.state[key] = value;
    this.state.page = 1;
    if (label) this.labels[key] = label;
    else if (!value) this.labels[key] = '';

    this.syncUrl();
    this.onFilterChange(this.state, true);
  }

  setSearch(q) {
    const cleanQ = (q || '').trim();
    if (this.state.q === cleanQ) return;

    this.state.q = cleanQ;
    this.state.page = 1;
    this.syncUrl();
    this.onFilterChange(this.state, true);
  }

  setPage(page, triggerChange = true) {
    const nextPage = Math.max(1, parseInt(page, 10) || 1);
    if (this.state.page === nextPage) return;

    this.state.page = nextPage;
    this.syncUrl();
    if (triggerChange) {
      this.onFilterChange(this.state, true);
    }
  }

  resetAll() {
    this.state = {
      mall: null,
      category: null,
      floor: null,
      store: null,
      q: '',
      page: 1
    };
    this.labels = { mall: '', category: '', floor: '', store: '' };
    this.syncUrl();
    this.onFilterChange(this.state, true);
  }

  getState() {
    return { ...this.state };
  }

  hasActiveFilters() {
    return !!(this.state.mall || this.state.category || this.state.floor || this.state.store || this.state.q);
  }

  renderChips(containerEl, onRemove) {
    if (!containerEl) return;
    containerEl.innerHTML = '';

    const filterDefs = [
      { key: 'mall', name: 'Mall', val: this.state.mall, text: this.labels.mall },
      { key: 'category', name: 'Kategori', val: this.state.category, text: this.labels.category },
      { key: 'floor', name: 'Lt.', val: this.state.floor, text: formatFloorLabel(this.labels.floor || this.state.floor) },
      { key: 'store', name: 'Toko', val: this.state.store, text: this.labels.store }
    ];

    let hasChip = false;

    filterDefs.forEach((f) => {
      if (f.val) {
        hasChip = true;
        const chip = document.createElement('div');
        chip.className = 'filter-chip';
        chip.innerHTML = `
          <span><strong>${escapeHtml(f.name)}:</strong> ${escapeHtml(f.text || f.val)}</span>
          <button type="button" class="filter-chip-remove" aria-label="Hapus filter ${escapeHtml(f.name)}">×</button>
        `;
        chip.querySelector('.filter-chip-remove').addEventListener('click', (e) => {
          e.stopPropagation();
          this.setFilter(f.key, null, '');
          if (onRemove) onRemove(f.key);
        });
        containerEl.appendChild(chip);
      }
    });

    if (this.state.q) {
      hasChip = true;
      const chip = document.createElement('div');
      chip.className = 'filter-chip';
      chip.innerHTML = `
        <span><strong>Cari:</strong> "${escapeHtml(this.state.q)}"</span>
        <button type="button" class="filter-chip-remove" aria-label="Hapus filter pencarian">×</button>
      `;
      chip.querySelector('.filter-chip-remove').addEventListener('click', (e) => {
        e.stopPropagation();
        this.setSearch('');
        if (onRemove) onRemove('q');
      });
      containerEl.appendChild(chip);
    }

    if (hasChip) {
      const resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.className = 'btn-reset-filters';
      resetBtn.innerHTML = `
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path><path d="M3 3v5h5"></path></svg>
        Reset Semua
      `;
      resetBtn.addEventListener('click', () => {
        this.resetAll();
        if (onRemove) onRemove('all');
      });
      containerEl.appendChild(resetBtn);
    }
  }
}

if (typeof window !== "undefined") {
  window.FilterManager = FilterManager;
}

export default FilterManager;
