/**
 * CastipIn API Client
 * Pure Vanilla Fetch (No heavy client libraries, < 30 KB)
 * Connects directly to Supabase PostgREST & RPC endpoints.
 * Includes friendly error detection for paused projects (FE-12).
 */

import { config } from '../config/config.js';

export const Api = (() => {
  const cfg = config || (typeof window !== "undefined" ? window.CASTIPIN_CONFIG : {}) || {};

  function isConfigured() {
    return (
      cfg.SUPABASE_URL &&
      !cfg.SUPABASE_URL.includes("your-project-id") &&
      cfg.SUPABASE_ANON_KEY &&
      !cfg.SUPABASE_ANON_KEY.includes("dummy_anon_key")
    );
  }

  function getHeaders(token = null) {
    const headers = {
      "Content-Type": "application/json",
      "apikey": cfg.SUPABASE_ANON_KEY
    };
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    } else {
      headers["Authorization"] = `Bearer ${cfg.SUPABASE_ANON_KEY}`;
    }
    return headers;
  }

  // --- Session Management ---
  const SESSION_KEY = "castipin_admin_session";

  function getSession() {
    try {
      const data = localStorage.getItem(SESSION_KEY);
      return data ? JSON.parse(data) : null;
    } catch (e) {
      return null;
    }
  }

  function setSession(session) {
    if (!session) {
      localStorage.removeItem(SESSION_KEY);
    } else {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    }
  }

  // --- API Functions ---

  /**
   * Search Items via RPC
   */
  async function searchItems({ mall, category, floor, store, q, limit = 24, offset = 0, token = null }) {
    try {
      const res = await fetch(`${cfg.SUPABASE_URL}/rest/v1/rpc/search_items`, {
        method: "POST",
        headers: getHeaders(token),
        body: JSON.stringify({
          p_mall: mall ? parseInt(mall) : null,
          p_category: category ? parseInt(category) : null,
          p_floor: floor || null,
          p_store: store ? parseInt(store) : null,
          p_q: q || null,
          p_limit: limit,
          p_offset: offset
        })
      });

      if (!res.ok) {
        const err = new Error(`Supabase request failed with status ${res.status}`);
        err.status = res.status;
        err.isNetworkOrPaused = res.status >= 500 || res.status === 404;
        throw err;
      }

      return await res.json();
    } catch (e) {
      if (!e.status) e.isNetworkOrPaused = true;
      throw e;
    }
  }

  /**
   * Get Faceted Filter Options via RPC
   */
  async function getFilterOptions({ mall, category, floor, store, q, includeStores = true }) {
    try {
      const res = await fetch(`${cfg.SUPABASE_URL}/rest/v1/rpc/get_filter_options`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          p_mall: mall ? parseInt(mall) : null,
          p_category: category ? parseInt(category) : null,
          p_floor: floor || null,
          p_store: store ? parseInt(store) : null,
          p_q: q || null,
          p_include_stores: includeStores
        })
      });

      if (!res.ok) {
        const err = new Error(`Failed to load filter options (${res.status})`);
        err.isNetworkOrPaused = res.status >= 500 || res.status === 404;
        throw err;
      }

      return await res.json();
    } catch (e) {
      if (!e.status) e.isNetworkOrPaused = true;
      throw e;
    }
  }

  /**
   * Get Faceted Store Options via RPC (dimuat saat dropdown Toko dibuka)
   */
  async function getStoreOptions({ mall, category, floor, q }) {
    try {
      const res = await fetch(`${cfg.SUPABASE_URL}/rest/v1/rpc/get_store_options`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          p_mall: mall ? parseInt(mall) : null,
          p_category: category ? parseInt(category) : null,
          p_floor: floor || null,
          p_q: q || null
        })
      });

      if (!res.ok) {
        const err = new Error(`Failed to load store options (${res.status})`);
        err.isNetworkOrPaused = res.status >= 500 || res.status === 404;
        throw err;
      }

      return await res.json();
    } catch (e) {
      if (!e.status) e.isNetworkOrPaused = true;
      throw e;
    }
  }

  /**
   * Admin Authentication (Email + Password)
   */
  async function adminLogin(email, password) {
    const res = await fetch(`${cfg.SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify({ email, password })
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error_description || data.message || "Gagal masuk admin.");
    }

    setSession(data);
    return data;
  }

  async function adminLogout() {
    const session = getSession();
    // Cabut token di server agar tidak bisa dipakai lagi.
    if (session && session.access_token) {
      try {
        await fetch(`${cfg.SUPABASE_URL}/auth/v1/logout`, {
          method: "POST",
          headers: getHeaders(session.access_token)
        });
      } catch (e) {
        // Tetap hapus sesi lokal walau server tidak bisa dihubungi.
      }
    }
    setSession(null);
  }

  /**
   * Admin: Upload Image Blob to Storage
   */
  async function adminUploadImage(blob, filename) {
    const session = getSession();
    if (!session) throw new Error("Anda belum login sebagai admin");

    const cleanFilename = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}-${filename}`;
    const uploadUrl = `${cfg.SUPABASE_URL}/storage/v1/object/${cfg.STORAGE_BUCKET || 'item-images'}/${cleanFilename}`;

    const res = await fetch(uploadUrl, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${session.access_token}`,
        "apikey": cfg.SUPABASE_ANON_KEY,
        "Content-Type": blob.type
      },
      body: blob
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || "Gagal mengunggah foto ke storage.");
    }

    // Return public URL
    return `${cfg.SUPABASE_URL}/storage/v1/object/public/${cfg.STORAGE_BUCKET || 'item-images'}/${cleanFilename}`;
  }

  /**
   * Admin: Add Catalog Item
   */
  async function adminCreateItem(itemData) {
    const session = getSession();
    if (!session) throw new Error("Akses ditolak: sesi admin diperlukan.");

    const res = await fetch(`${cfg.SUPABASE_URL}/rest/v1/items`, {
      method: "POST",
      headers: {
        ...getHeaders(session.access_token),
        "Prefer": "return=representation"
      },
      body: JSON.stringify(itemData)
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || "Gagal menyimpan item katalog.");
    }

    return await res.json();
  }

  /**
   * Admin: Update Catalog Item
   */
  async function adminUpdateItem(id, itemData) {
    const session = getSession();
    if (!session) throw new Error("Akses ditolak: sesi admin diperlukan.");

    const res = await fetch(`${cfg.SUPABASE_URL}/rest/v1/items?id=eq.${id}`, {
      method: "PATCH",
      headers: {
        ...getHeaders(session.access_token),
        "Prefer": "return=representation"
      },
      body: JSON.stringify(itemData)
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || "Gagal memperbarui item katalog.");
    }

    return await res.json();
  }

  /**
   * Admin: Delete Catalog Item
   */
  async function adminDeleteItem(id) {
    const session = getSession();
    if (!session) throw new Error("Akses ditolak: sesi admin diperlukan.");

    const res = await fetch(`${cfg.SUPABASE_URL}/rest/v1/items?id=eq.${id}`, {
      method: "DELETE",
      headers: getHeaders(session.access_token)
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || "Gagal menghapus item katalog.");
    }

    return true;
  }

  /**
   * Admin: Get All Master Data (Malls, Categories, Stores)
   */
  async function adminGetMasterData() {
    const [mallsRes, catsRes, storesRes] = await Promise.all([
      fetch(`${cfg.SUPABASE_URL}/rest/v1/malls?order=name.asc`, { headers: getHeaders() }),
      fetch(`${cfg.SUPABASE_URL}/rest/v1/categories?order=sort_order.asc`, { headers: getHeaders() }),
      fetch(`${cfg.SUPABASE_URL}/rest/v1/stores?order=name.asc`, { headers: getHeaders() })
    ]);

    return {
      malls: await mallsRes.json(),
      categories: await catsRes.json(),
      stores: await storesRes.json()
    };
  }

  /**
   * Admin: Create Mall
   */
  async function adminCreateMall(name) {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
    const session = getSession();
    if (!session) throw new Error("Akses ditolak: sesi admin diperlukan.");
    const res = await fetch(`${cfg.SUPABASE_URL}/rest/v1/malls`, {
      method: "POST",
      headers: { ...getHeaders(session.access_token), "Prefer": "return=representation" },
      body: JSON.stringify({ name, slug, is_active: true })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || "Gagal menambah mall.");
    }
    return await res.json();
  }

  /**
   * Admin: Create Category
   */
  async function adminCreateCategory(name) {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
    const session = getSession();
    if (!session) throw new Error("Akses ditolak: sesi admin diperlukan.");
    const res = await fetch(`${cfg.SUPABASE_URL}/rest/v1/categories`, {
      method: "POST",
      headers: { ...getHeaders(session.access_token), "Prefer": "return=representation" },
      body: JSON.stringify({ name, slug, sort_order: 10 })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || "Gagal menambah kategori.");
    }
    return await res.json();
  }

  /**
   * Admin: Create Store
   */
  async function adminCreateStore({ mall_id, floor_label, name }) {
    const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${mall_id}`;
    // Approximate floor sort
    let floor_sort = 1;
    if (floor_label.toUpperCase() === 'LG' || floor_label.toUpperCase() === 'B1') floor_sort = -1;
    else if (floor_label.toUpperCase() === 'G' || floor_label.toUpperCase() === 'GF') floor_sort = 0;
    else if (!isNaN(parseInt(floor_label))) floor_sort = parseInt(floor_label);

    const session = getSession();
    if (!session) throw new Error("Akses ditolak: sesi admin diperlukan.");
    const res = await fetch(`${cfg.SUPABASE_URL}/rest/v1/stores`, {
      method: "POST",
      headers: { ...getHeaders(session.access_token), "Prefer": "return=representation" },
      body: JSON.stringify({ mall_id: parseInt(mall_id), floor_label, floor_sort, name, slug, is_active: true })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || "Gagal menambah toko.");
    }
    return await res.json();
  }

  /**
   * Admin: Search catalog items with admin token (termasuk item nonaktif/tidak tersedia)
   */
  async function adminSearchItems(params) {
    const session = getSession();
    return searchItems({ ...params, token: session && session.access_token ? session.access_token : null });
  }

  /**
   * Admin: Export all catalog items for backup (JSON/CSV)
   * search_items membatasi 60 item per panggilan, jadi ambil per halaman sampai habis.
   */
  async function adminExportAll() {
    const PAGE_SIZE = 60;
    const MAX_PAGES = 500;
    const all = [];
    let offset = 0;
    let total = Infinity;

    for (let page = 0; page < MAX_PAGES && all.length < total; page++) {
      const res = await adminSearchItems({ limit: PAGE_SIZE, offset });
      const items = res.items || [];
      total = typeof res.total === "number" ? res.total : items.length;
      if (items.length === 0) break;
      all.push(...items);
      offset += items.length;
    }

    return all;
  }

  return {
    isConfigured,
    getSession,
    setSession,
    searchItems,
    getFilterOptions,
    getStoreOptions,
    adminSearchItems,
    adminLogin,
    adminLogout,
    adminUploadImage,
    adminCreateItem,
    adminUpdateItem,
    adminDeleteItem,
    adminGetMasterData,
    adminCreateMall,
    adminCreateCategory,
    adminCreateStore,
    adminExportAll
  };
})();

if (typeof window !== "undefined") {
  window.Api = Api;
}

export default Api;
