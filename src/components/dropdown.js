/**
 * CastipIn Custom Accessible Dropdown Component
 * Features:
 * - Desktop: smooth absolute popover
 * - Mobile (<640px): bottom sheet with backdrop overlay
 * - Full ARIA keyboard navigation (Up, Down, Enter, Escape)
 * - Persistent label display (label doesn't vanish upon selection)
 * - Faceted option count display
 */

import { escapeHtml } from '../utils/sanitize.js';

export class CastipInDropdown {
  static instances = new Set();

  constructor({ containerId, label, defaultText, onChange, onOpen }) {
    this.container = document.getElementById(containerId);
    if (!this.container) return;

    CastipInDropdown.instances.add(this);

    this.label = label;
    this.defaultText = defaultText;
    this.onChange = onChange || (() => {});
    this.onOpen = onOpen || null;
    this.options = [];
    this.selectedValue = null;
    this.selectedLabel = defaultText;
    this.isOpen = false;
    this.focusedIndex = -1;

    this.init();
  }

  init() {
    this.container.classList.add('dropdown-wrapper');

    // Create trigger button
    this.trigger = document.createElement('button');
    this.trigger.type = 'button';
    this.trigger.className = 'dropdown-trigger';
    this.trigger.setAttribute('aria-haspopup', 'listbox');
    this.trigger.setAttribute('aria-expanded', 'false');

    this.trigger.innerHTML = `
      <div class="dropdown-info">
        <span class="dropdown-label">${this.label}</span>
        <span class="dropdown-value">${this.defaultText}</span>
      </div>
      <svg class="dropdown-caret" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="6 9 12 15 18 9"></polyline>
      </svg>
    `;

    // Create menu list
    this.menu = document.createElement('div');
    this.menu.className = 'dropdown-menu';
    this.menu.setAttribute('role', 'listbox');
    this.menu.tabIndex = -1;

    this.container.appendChild(this.trigger);
    this.container.appendChild(this.menu);

    // Event listeners
    this.trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggle();
    });

    // Keyboard navigation on trigger
    this.trigger.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this.open();
        this.focusFirstOption();
      } else if (e.key === 'Escape' && this.isOpen) {
        e.preventDefault();
        this.close();
      }
    });

    // Keyboard navigation within menu
    this.menu.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        this.focusNextOption();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        this.focusPrevOption();
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this.selectFocusedOption();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        this.close();
        this.trigger.focus();
      }
    });

    // Close on click outside (desktop)
    document.addEventListener('click', (e) => {
      if (this.isOpen && !this.container.contains(e.target) && !this.menu.contains(e.target)) {
        this.close();
      }
    });

    // Restore menu to container if resized from mobile to desktop
    window.addEventListener('resize', () => {
      if (window.innerWidth >= 640 && this.menu.parentElement !== this.container) {
        this.container.appendChild(this.menu);
      }
    }, { passive: true });
  }

  setOptions(options, preserveSelection = true) {
    this.options = options || [];
    this.renderMenu();

    if (preserveSelection && this.selectedValue !== null) {
      const match = this.options.find((opt) => String(opt.id || opt.label) === String(this.selectedValue));
      if (match) {
        this.setValue(this.selectedValue, match.name || match.label, false);
      } else {
        // Option is no longer valid in faceted chain
        this.reset(false);
      }
    } else if (!preserveSelection) {
      this.reset(false);
    }
  }

  renderMenu() {
    this.menu.innerHTML = '';

    // Mobile sheet header (visible only on mobile via CSS)
    const sheetHeader = document.createElement('div');
    sheetHeader.className = 'sheet-header';
    sheetHeader.innerHTML = `
      <div style="flex:1">
        <div class="sheet-handle"></div>
        <div class="sheet-title" style="margin-top:0.75rem">Pilih ${this.label}</div>
      </div>
    `;
    this.menu.appendChild(sheetHeader);

    // Default "Semua ..." option
    const defaultOpt = document.createElement('div');
    defaultOpt.className = `dropdown-option ${this.selectedValue === null ? 'selected' : ''}`;
    defaultOpt.setAttribute('role', 'option');
    defaultOpt.setAttribute('aria-selected', this.selectedValue === null ? 'true' : 'false');
    defaultOpt.innerHTML = `
      <span>${this.defaultText}</span>
    `;
    defaultOpt.addEventListener('click', () => {
      this.setValue(null, this.defaultText, true);
      this.close();
    });
    this.menu.appendChild(defaultOpt);

    // List options
    this.options.forEach((opt) => {
      const optVal = opt.id !== undefined ? String(opt.id) : opt.label;
      const optText = opt.name || opt.label;
      const isSelected = String(this.selectedValue) === String(optVal);

      const el = document.createElement('div');
      el.className = `dropdown-option ${isSelected ? 'selected' : ''}`;
      el.setAttribute('role', 'option');
      el.setAttribute('aria-selected', isSelected ? 'true' : 'false');

      const countBadge = opt.count !== undefined ? `<span class="option-badge">${escapeHtml(opt.count)}</span>` : '';
      el.innerHTML = `
        <span>${escapeHtml(optText)}</span>
        ${countBadge}
      `;

      el.addEventListener('click', () => {
        this.setValue(optVal, optText, true);
        this.close();
      });

      this.menu.appendChild(el);
    });
  }

  setValue(value, text, triggerChange = true) {
    this.selectedValue = value;
    this.selectedLabel = text || this.defaultText;

    const valueEl = this.trigger.querySelector('.dropdown-value');
    if (valueEl) valueEl.textContent = this.selectedLabel;

    if (value !== null) {
      this.trigger.classList.add('has-value');
    } else {
      this.trigger.classList.remove('has-value');
    }

    // Update selected class in DOM
    const optionEls = this.menu.querySelectorAll('.dropdown-option');
    optionEls.forEach((el, index) => {
      if (index === 0 && value === null) {
        el.classList.add('selected');
        el.setAttribute('aria-selected', 'true');
      } else if (index > 0 && this.options[index - 1]) {
        const itemVal = String(this.options[index - 1].id !== undefined ? this.options[index - 1].id : this.options[index - 1].label);
        const isMatch = String(value) === itemVal;
        el.classList.toggle('selected', isMatch);
        el.setAttribute('aria-selected', isMatch ? 'true' : 'false');
      } else {
        el.classList.remove('selected');
        el.setAttribute('aria-selected', 'false');
      }
    });

    if (triggerChange) {
      this.onChange(this.selectedValue);
    }
  }

  getValue() {
    return this.selectedValue;
  }

  reset(triggerChange = true) {
    this.setValue(null, this.defaultText, triggerChange);
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  open() {
    // Close other dropdowns
    CastipInDropdown.instances.forEach((inst) => {
      if (inst !== this && inst.isOpen) {
        inst.close();
      }
    });
    document.querySelectorAll('.dropdown-menu.open').forEach((m) => m.classList.remove('open'));
    document.querySelectorAll('.dropdown-trigger[aria-expanded="true"]').forEach((t) => t.setAttribute('aria-expanded', 'false'));

    const isMobile = window.innerWidth < 640;
    if (isMobile && this.menu.parentElement !== document.body) {
      document.body.appendChild(this.menu);
      void this.menu.offsetHeight;
    }

    this.isOpen = true;
    this.trigger.setAttribute('aria-expanded', 'true');
    this.menu.classList.add('open');

    if (typeof this.onOpen === 'function') this.onOpen(this);

    // Show backdrop for mobile
    const backdrop = document.getElementById('backdropOverlay');
    if (backdrop && isMobile) {
      backdrop.classList.add('open');
      backdrop.onclick = () => this.close();
      document.body.style.overflow = 'hidden';
    }
  }

  close() {
    this.isOpen = false;
    this.trigger.setAttribute('aria-expanded', 'false');
    this.menu.classList.remove('open');
    this.focusedIndex = -1;
    this.clearFocusHighlight();

    if (this.menu.parentElement !== this.container) {
      setTimeout(() => {
        if (!this.isOpen && this.menu.parentElement !== this.container) {
          this.container.appendChild(this.menu);
        }
      }, 240);
    }

    const backdrop = document.getElementById('backdropOverlay');
    if (backdrop) {
      const filterSheetOpen = document.querySelector('#headerRow2.sheet-open');
      const modalOpen = document.querySelector('#detailModal.open');
      if (filterSheetOpen) {
        backdrop.classList.add('open');
        backdrop.onclick = () => document.getElementById('mobileSheetClose')?.click();
        document.body.style.overflow = 'hidden';
      } else if (!modalOpen) {
        backdrop.classList.remove('open');
        backdrop.onclick = null;
        document.body.style.overflow = '';
      }
    }
  }

  focusFirstOption() {
    const opts = this.menu.querySelectorAll('.dropdown-option');
    if (opts.length > 0) {
      this.focusedIndex = 0;
      this.highlightOption(opts[0]);
    }
  }

  focusNextOption() {
    const opts = this.menu.querySelectorAll('.dropdown-option');
    if (opts.length === 0) return;
    this.focusedIndex = (this.focusedIndex + 1) % opts.length;
    this.highlightOption(opts[this.focusedIndex]);
  }

  focusPrevOption() {
    const opts = this.menu.querySelectorAll('.dropdown-option');
    if (opts.length === 0) return;
    this.focusedIndex = (this.focusedIndex - 1 + opts.length) % opts.length;
    this.highlightOption(opts[this.focusedIndex]);
  }

  highlightOption(el) {
    this.clearFocusHighlight();
    if (el) {
      el.classList.add('focused');
      el.scrollIntoView({ block: 'nearest' });
    }
  }

  clearFocusHighlight() {
    this.menu.querySelectorAll('.dropdown-option.focused').forEach((el) => el.classList.remove('focused'));
  }

  selectFocusedOption() {
    const opts = this.menu.querySelectorAll('.dropdown-option');
    if (this.focusedIndex >= 0 && opts[this.focusedIndex]) {
      opts[this.focusedIndex].click();
    }
  }
}

if (typeof window !== "undefined") {
  window.CastipInDropdown = CastipInDropdown;
}

export default CastipInDropdown;
