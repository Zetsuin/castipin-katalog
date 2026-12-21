/**
 * CastipIn API Client
 * Pure Vanilla Fetch (No heavy client libraries, < 30 KB)
 * Connects directly to Supabase PostgREST & RPC endpoints.
 * Includes automatic Mock Mode if Supabase credentials are not configured yet,
 * and friendly error detection for paused projects (FE-12).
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

  // --- Mock Database for Immediate Local Testing & Verification ---
  const mockDb = {
    malls: [
      { id: 1, name: "Grand Indonesia", slug: "grand-indonesia", is_active: true },
      { id: 2, name: "Senayan City", slug: "senayan-city", is_active: true },
      { id: 3, name: "Kota Kasablanka", slug: "kota-kasablanka", is_active: true },
      { id: 4, name: "Pondok Indah Mall", slug: "pondok-indah-mall", is_active: true }
    ],
    categories: [
      { id: 1, name: "Fashion & Pakaian", slug: "fashion-pakaian", sort_order: 1 },
      { id: 2, name: "Sepatu & Sandal", slug: "sepatu-sandal", sort_order: 2 },
      { id: 3, name: "Tas & Dompet", slug: "tas-dompet", sort_order: 3 },
      { id: 4, name: "Kecantikan & Skincare", slug: "kecantikan-skincare", sort_order: 4 },
      { id: 5, name: "Aksesoris & Jam Tangan", slug: "aksesoris-jam-tangan", sort_order: 5 },
      { id: 6, name: "Makanan, Snack & Kopi", slug: "makanan-snack-kopi", sort_order: 6 },
      { id: 7, name: "Gadget & Lifestyle", slug: "gadget-lifestyle", sort_order: 7 }
    ],
    stores: [
      { id: 1, mall_id: 1, floor_label: "G", floor_sort: 0, name: "Sephora", slug: "sephora-gi", is_active: true },
      { id: 2, mall_id: 1, floor_label: "1", floor_sort: 1, name: "Zara", slug: "zara-gi", is_active: true },
      { id: 3, mall_id: 1, floor_label: "1", floor_sort: 1, name: "Onitsuka Tiger", slug: "onitsuka-tiger-gi", is_active: true },
      { id: 4, mall_id: 1, floor_label: "2", floor_sort: 2, name: "Uniqlo", slug: "uniqlo-gi", is_active: true },
      { id: 5, mall_id: 1, floor_label: "3", floor_sort: 3, name: "iBox", slug: "ibox-gi", is_active: true },
      { id: 6, mall_id: 1, floor_label: "LG", floor_sort: -1, name: "Djournal Coffee & Snack", slug: "djournal-gi", is_active: true },

      { id: 7, mall_id: 2, floor_label: "G", floor_sort: 0, name: "Sephora", slug: "sephora-senci", is_active: true },
      { id: 8, mall_id: 2, floor_label: "1", floor_sort: 1, name: "Charles & Keith", slug: "charles-keith-senci", is_active: true },
      { id: 9, mall_id: 2, floor_label: "2", floor_sort: 2, name: "iBox", slug: "ibox-senci", is_active: true },
      { id: 10, mall_id: 2, floor_label: "1", floor_sort: 1, name: "Pull & Bear", slug: "pull-bear-senci", is_active: true },

      { id: 11, mall_id: 3, floor_label: "G", floor_sort: 0, name: "Bath & Body Works", slug: "bbw-kokas", is_active: true },
      { id: 12, mall_id: 3, floor_label: "1", floor_sort: 1, name: "Uniqlo", slug: "uniqlo-kokas", is_active: true },
      { id: 13, mall_id: 3, floor_label: "1", floor_sort: 1, name: "Charles & Keith", slug: "charles-keith-kokas", is_active: true },
      { id: 14, mall_id: 3, floor_label: "2", floor_sort: 2, name: "Miniso", slug: "miniso-kokas", is_active: true },
      { id: 15, mall_id: 3, floor_label: "LG", floor_sort: -1, name: "Krispy Kreme Doughnuts", slug: "krispy-kreme-kokas", is_active: true },

      { id: 16, mall_id: 4, floor_label: "1", floor_sort: 1, name: "Onitsuka Tiger", slug: "onitsuka-tiger-pim", is_active: true },
      { id: 17, mall_id: 4, floor_label: "2", floor_sort: 2, name: "Adidas Originals", slug: "adidas-pim", is_active: true },
      { id: 18, mall_id: 4, floor_label: "G", floor_sort: 0, name: "Sephora", slug: "sephora-pim", is_active: true },
      { id: 19, mall_id: 4, floor_label: "1", floor_sort: 1, name: "Zara", slug: "zara-pim", is_active: true }
    ],
    items: [
      { id: 1, name: "Onitsuka Tiger Mexico 66 White/Blue", image_path: "https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=800&q=80", category_id: 2, store_id: 3, description: "Sepatu sneakers klasik kulit asli warna putih list biru/merah, sangat nyaman untuk jalan santai.", price_estimate: 1999000, is_available: true, created_at: "2026-11-20T10:00:00Z" },
      { id: 2, name: "Zara Oversized Linen Shirt", image_path: "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=800&q=80", category_id: 1, store_id: 2, description: "Kemeja santai linen premium warna beige/krem natural, bahan adem cocok untuk iklim tropis.", price_estimate: 699900, is_available: true, created_at: "2026-11-20T09:30:00Z" },
      { id: 3, name: "Uniqlo Airism Cotton Oversized T-Shirt", image_path: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=800&q=80", category_id: 1, store_id: 4, description: "Kaos favorit katun AIRism lembut dan sejuk. Beragam pilihan warna netral.", price_estimate: 199000, is_available: true, created_at: "2026-11-20T09:00:00Z" },
      { id: 4, name: "Dior Lip Glow Oil - Shade 001 Pink", image_path: "https://images.unsplash.com/photo-1586495777744-4413f21062fa?auto=format&fit=crop&w=800&q=80", category_id: 4, store_id: 1, description: "Lip oil mewah yang melembapkan bibir dan memberikan kilau alami bernuansa rosy.", price_estimate: 635000, is_available: true, created_at: "2026-11-20T08:30:00Z" },
      { id: 5, name: "Apple AirPods Pro (2nd Gen) USB-C", image_path: "https://images.unsplash.com/photo-1600294037681-c80b4cb5b434?auto=format&fit=crop&w=800&q=80", category_id: 7, store_id: 5, description: "Earphone wireless ANC terbaik dengan port pengisian daya USB-C resmi iBox.", price_estimate: 3999000, is_available: true, created_at: "2026-11-20T08:00:00Z" },
      { id: 6, name: "Djournal Blend Artisan Coffee Beans 250g", image_path: "https://images.unsplash.com/photo-1559056199-641a0ac8b55e?auto=format&fit=crop&w=800&q=80", category_id: 6, store_id: 6, description: "Biji kopi pilihan roasted medium dengan notes cokelat dan kacang karamel.", price_estimate: 125000, is_available: true, created_at: "2026-11-20T07:30:00Z" },
      { id: 7, name: "Charles & Keith Gabine Saddle Bag Black", image_path: "https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=800&q=80", category_id: 3, store_id: 8, description: "Tas selempang model saddle ikonik buckle emas, muat barang esensial harian.", price_estimate: 1099000, is_available: true, created_at: "2026-11-20T07:00:00Z" },
      { id: 8, name: "Fenty Beauty Gloss Bomb Universal Lip", image_path: "https://images.unsplash.com/photo-1625093742435-6fa192b6fb10?auto=format&fit=crop&w=800&q=80", category_id: 4, store_id: 7, description: "Lip gloss viral dengan kilau intens wangi peach vanilla tanpa rasa lengket.", price_estimate: 420000, is_available: true, created_at: "2026-11-20T06:30:00Z" },
      { id: 9, name: "Pull & Bear Loose Fit Denim Jacket", image_path: "https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=800&q=80", category_id: 1, store_id: 10, description: "Jaket jeans warna light wash potongan loose fit casual kekinian.", price_estimate: 699900, is_available: true, created_at: "2026-11-20T06:00:00Z" },
      { id: 10, name: "BBW A Thousand Wishes Fine Fragrance Mist", image_path: "https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?auto=format&fit=crop&w=800&q=80", category_id: 4, store_id: 11, description: "Body mist wangi manis anggun perpaduan prosecco, peony merah muda, dan amber.", price_estimate: 340000, is_available: true, created_at: "2026-11-20T05:30:00Z" },
      { id: 11, name: "Uniqlo Round Mini Shoulder Bag", image_path: "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=800&q=80", category_id: 3, store_id: 12, description: "Tas selempang bulan sabit ringan viral yang muat banyak barang bawaan.", price_estimate: 149000, is_available: true, created_at: "2026-11-20T05:00:00Z" },
      { id: 12, name: "Krispy Kreme Half Dozen Assorted Doughnuts", image_path: "https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=800&q=80", category_id: 6, store_id: 15, description: "6 pcs donat fresh mix Original Glazed dan aneka topping favorit.", price_estimate: 85000, is_available: true, created_at: "2026-11-20T04:30:00Z" },
      { id: 13, name: "Charles & Keith Metallic Buckle Loafers", image_path: "https://images.unsplash.com/photo-1533867617858-e7b97e060509?auto=format&fit=crop&w=800&q=80", category_id: 2, store_id: 13, description: "Sepatu loafer elegan aksen metalik, cocok untuk kantor atau outfit semi-formal.", price_estimate: 999000, is_available: true, created_at: "2026-11-20T04:00:00Z" },
      { id: 14, name: "Adidas Samba Classic White/Black", image_path: "https://images.unsplash.com/photo-1584735935682-2f2b69dff9d2?auto=format&fit=crop&w=800&q=80", category_id: 2, store_id: 17, description: "Sepatu streetwear legendaris sol gum retro yang sangat digemari saat ini.", price_estimate: 2200000, is_available: true, created_at: "2026-11-20T03:30:00Z" },
      { id: 15, name: "Onitsuka Tiger GSM Cream/Navy", image_path: "https://images.unsplash.com/photo-1607522370275-f14206abe5d3?auto=format&fit=crop&w=800&q=80", category_id: 2, store_id: 16, description: "Sneakers vintage tennis look warna cream bertekstur suede lembut.", price_estimate: 1699000, is_available: true, created_at: "2026-11-20T03:00:00Z" },
      { id: 16, name: "Zara Structured Tote Bag", image_path: "https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=800&q=80", category_id: 3, store_id: 19, description: "Tote bag kokoh dengan kompartemen luas untuk laptop kerja atau hangout.", price_estimate: 799900, is_available: true, created_at: "2026-11-20T02:30:00Z" },
      { id: 17, name: "Sephora Rare Beauty Soft Pinch Blush", image_path: "https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=800&q=80", category_id: 4, store_id: 1, description: "Liquid blush super pigmented dengan hasil akhir dewy natural tahan lama.", price_estimate: 465000, is_available: true, created_at: "2026-11-20T02:00:00Z" },
      { id: 18, name: "Uniqlo Ultra Light Down Jacket", image_path: "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=800&q=80", category_id: 1, store_id: 4, description: "Jaket bulu angsa ultra ringan yang mudah dilipat untuk traveling.", price_estimate: 999000, is_available: true, created_at: "2026-11-20T01:45:00Z" },
      { id: 19, name: "iBox Apple Watch Series 10 42mm", image_path: "https://images.unsplash.com/photo-1579586337278-3befd40fd17a?auto=format&fit=crop&w=800&q=80", category_id: 5, store_id: 5, description: "Smartwatch tipis dengan layar OLED luas dan fitur kesehatan lengkap garansi resmi.", price_estimate: 7299000, is_available: true, created_at: "2026-11-20T01:30:00Z" },
      { id: 20, name: "Djournal Cold Brew Bottle 250ml", image_path: "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=800&q=80", category_id: 6, store_id: 6, description: "Kopi cold brew botol kemasan dingin siap minum, rasa smooth dan seimbang.", price_estimate: 55000, is_available: true, created_at: "2026-11-20T01:15:00Z" },
      { id: 21, name: "Charles & Keith Quilted Chain Wallet", image_path: "https://images.unsplash.com/photo-1566150905458-1bf1fc113f0d?auto=format&fit=crop&w=800&q=80", category_id: 3, store_id: 8, description: "Dompet rantai quilted elegan yang ringkas untuk acara makan malam.", price_estimate: 749000, is_available: true, created_at: "2026-11-20T01:00:00Z" },
      { id: 22, name: "iBox MagSafe Charger 25W USB-C", image_path: "https://images.unsplash.com/photo-1583394838336-acd977736f90?auto=format&fit=crop&w=800&q=80", category_id: 7, store_id: 9, description: "Charger nirkabel magnetik resmi Apple dengan pengisian cepat untuk iPhone.", price_estimate: 799000, is_available: true, created_at: "2026-11-20T00:45:00Z" },
      { id: 23, name: "Pull & Bear Cargo Parachute Pants", image_path: "https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?auto=format&fit=crop&w=800&q=80", category_id: 1, store_id: 10, description: "Celana cargo parachute ringan warna olive dengan tali serut adjustable.", price_estimate: 599900, is_available: true, created_at: "2026-11-20T00:30:00Z" },
      { id: 24, name: "BBW Japanese Cherry Blossom Candle 3-Wick", image_path: "https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&w=800&q=80", category_id: 7, store_id: 11, description: "Lilin aromaterapi 3 sumbu wangi floral lembut untuk ruangan relaksasi.", price_estimate: 460000, is_available: true, created_at: "2026-11-20T00:15:00Z" },
      { id: 25, name: "Miniso Sanrio Plush Keychain", image_path: "https://images.unsplash.com/photo-1558679908-541bcf1249ff?auto=format&fit=crop&w=800&q=80", category_id: 5, store_id: 14, description: "Gantungan kunci boneka karakter Sanrio resmi edisi terbaru bahan lembut.", price_estimate: 99900, is_available: true, created_at: "2026-11-19T23:45:00Z" },
      { id: 26, name: "Krispy Kreme Original Glazed Dozen", image_path: "https://images.unsplash.com/photo-1514517220017-8ce97a34a7b6?auto=format&fit=crop&w=800&q=80", category_id: 6, store_id: 15, description: "1 lusin donat klasik Original Glazed hangat dan empuk langsung dari gerai.", price_estimate: 145000, is_available: true, created_at: "2026-11-19T23:30:00Z" },
      { id: 27, name: "Adidas Gazelle Indoor Collegiate Green", image_path: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=80", category_id: 2, store_id: 17, description: "Sneakers suede klasik warna hijau dengan gum sole transparan.", price_estimate: 1900000, is_available: true, created_at: "2026-11-19T23:15:00Z" },
      { id: 28, name: "Sephora Laneige Lip Sleeping Mask Berry", image_path: "https://images.unsplash.com/photo-1571781926291-c477ebfd024b?auto=format&fit=crop&w=800&q=80", category_id: 4, store_id: 18, description: "Masker bibir malam aroma berry untuk melembapkan bibir kering.", price_estimate: 310000, is_available: true, created_at: "2026-11-19T23:00:00Z" },
      { id: 29, name: "Zara Satin Midi Slip Skirt", image_path: "https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?auto=format&fit=crop&w=800&q=80", category_id: 1, store_id: 2, description: "Rok midi satin jatuh elegan warna champagne cocok untuk kasual hingga formal.", price_estimate: 659900, is_available: true, created_at: "2026-11-19T22:45:00Z" },
      { id: 30, name: "Onitsuka Tiger Tokuten Birch/Black", image_path: "https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?auto=format&fit=crop&w=800&q=80", category_id: 2, store_id: 3, description: "Siluet court retro T-toe suede warna netral mudah dipadukan.", price_estimate: 1850000, is_available: true, created_at: "2026-11-19T22:30:00Z" },
      { id: 31, name: "Uniqlo Pleated Wide Pants Navy", image_path: "https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?auto=format&fit=crop&w=800&q=80", category_id: 1, store_id: 12, description: "Celana panjang wide-fit lipit rapi, nyaman dipakai seharian.", price_estimate: 499000, is_available: true, created_at: "2026-11-19T22:15:00Z" },
      { id: 32, name: "Charles & Keith Strappy Block Heels", image_path: "https://images.unsplash.com/photo-1543163521-1bf539c55dd2?auto=format&fit=crop&w=800&q=80", category_id: 2, store_id: 13, description: "Sandal hak kotak 5cm warna cream yang stabil dan nyaman untuk pesta.", price_estimate: 849000, is_available: true, created_at: "2026-11-19T22:00:00Z" },
      { id: 33, name: "Sephora Sol de Janeiro Mist 62", image_path: "https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=800&q=80", category_id: 4, store_id: 7, description: "Fragrance mist ikonik aroma pistachio dan salted caramel tahan lama.", price_estimate: 445000, is_available: true, created_at: "2026-11-19T21:45:00Z" },
      { id: 34, name: "iBox Apple AirTag 4-Pack", image_path: "https://images.unsplash.com/photo-1616348436168-de43ad0db179?auto=format&fit=crop&w=800&q=80", category_id: 7, store_id: 5, description: "Pelacak pintar resmi untuk koper, kunci, dan tas melalui aplikasi Find My.", price_estimate: 1699000, is_available: true, created_at: "2026-11-19T21:30:00Z" },
      { id: 35, name: "Miniso Insulated Stainless Tumbler 500ml", image_path: "https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&w=800&q=80", category_id: 7, store_id: 14, description: "Tumbler vacuum stainless tahan panas/dingin 8 jam warna pastel matte.", price_estimate: 159900, is_available: true, created_at: "2026-11-19T21:15:00Z" },
      { id: 36, name: "Djournal Matcha Latte Powder Tin 200g", image_path: "https://images.unsplash.com/photo-1515823064-d6e0c04616a7?auto=format&fit=crop&w=800&q=80", category_id: 6, store_id: 6, description: "Bubuk matcha premix premium untuk seduhan latte panas maupun dingin.", price_estimate: 135000, is_available: true, created_at: "2026-11-19T21:00:00Z" },
      { id: 37, name: "Pull & Bear Retro Polarized Sunglasses", image_path: "https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=800&q=80", category_id: 5, store_id: 10, description: "Kacamata hitam frame oval retro dengan perlindungan UV400.", price_estimate: 299900, is_available: true, created_at: "2026-11-19T20:45:00Z" },
      { id: 38, name: "BBW Champagne Toast Gentle Foaming Soap", image_path: "https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=800&q=80", category_id: 4, store_id: 11, description: "Sabun cuci tangan busa lembut wangi sparkling berries dan tangerine.", price_estimate: 165000, is_available: true, created_at: "2026-11-19T20:30:00Z" },
      { id: 39, name: "Adidas Originals Adicolor Classics Cap", image_path: "https://images.unsplash.com/photo-1588850561407-ed78c282e89b?auto=format&fit=crop&w=800&q=80", category_id: 5, store_id: 17, description: "Topi baseball katun twill hitam dengan bordir trefoil klasik.", price_estimate: 350000, is_available: true, created_at: "2026-11-19T20:15:00Z" },
      { id: 40, name: "Zara Ribbed Knit Cardigan Cream", image_path: "https://images.unsplash.com/photo-1434389677669-e08b4cac3105?auto=format&fit=crop&w=800&q=80", category_id: 1, store_id: 19, description: "Cardigan rajut lembut kancing mutiara cocok untuk layering ruangan ber-AC.", price_estimate: 599900, is_available: true, created_at: "2026-11-19T20:00:00Z" },
      { id: 41, name: "Onitsuka Tiger Serrano Black/White", image_path: "https://images.unsplash.com/photo-1460353581641-37baddab0fa2?auto=format&fit=crop&w=800&q=80", category_id: 2, store_id: 16, description: "Sneakers lari retro ringan dengan sol tipis fleksibel untuk aktivitas harian.", price_estimate: 1499000, is_available: false, created_at: "2026-11-19T19:45:00Z" },
      { id: 42, name: "Sephora Summer Fridays Lip Butter Balm", image_path: "https://images.unsplash.com/photo-1619451334792-150fd785ee74?auto=format&fit=crop&w=800&q=80", category_id: 4, store_id: 18, description: "Lip balm vegan bernutrisi dengan aroma vanilla beige yang menenangkan.", price_estimate: 430000, is_available: true, created_at: "2026-11-19T19:30:00Z" },
      { id: 43, name: "Uniqlo Nylon Messenger Crossbody Bag", image_path: "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=800&q=80", category_id: 3, store_id: 4, description: "Tas selempang nilon water-repellent dengan banyak saku praktis.", price_estimate: 399000, is_available: true, created_at: "2026-11-19T19:15:00Z" },
      { id: 44, name: "iBox USB-C to Lightning Braided Cable 2m", image_path: "https://images.unsplash.com/photo-1588508065123-287b28e013da?auto=format&fit=crop&w=800&q=80", category_id: 7, store_id: 9, description: "Kabel data dan fast charging resmi berbalut nylon tahan tekukan.", price_estimate: 499000, is_available: true, created_at: "2026-11-19T19:00:00Z" },
      { id: 45, name: "Charles & Keith Faux Leather Cardholder", image_path: "https://images.unsplash.com/photo-1627123424574-724758594e93?auto=format&fit=crop&w=800&q=80", category_id: 3, store_id: 8, description: "Cardholder slim 6 slot kartu dengan resleting koin praktis.", price_estimate: 399000, is_available: true, created_at: "2026-11-19T18:45:00Z" },
      { id: 46, name: "Krispy Kreme Cinnamon Apple Filled Box", image_path: "https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=800&q=80", category_id: 6, store_id: 15, description: "Isi 4 donat spesial selai apel kayu manis dengan taburan gula halus.", price_estimate: 68000, is_available: true, created_at: "2026-11-19T18:30:00Z" },
      { id: 47, name: "Miniso Minimalist Desk Lamp Rechargeable", image_path: "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=800&q=80", category_id: 7, store_id: 14, description: "Lampu meja LED sentuh 3 tingkat kecerahan dengan baterai isi ulang USB-C.", price_estimate: 179900, is_available: true, created_at: "2026-11-19T18:15:00Z" },
      { id: 48, name: "Zara Gold Plated Hoop Earrings Set", image_path: "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=800&q=80", category_id: 5, store_id: 2, description: "Set 3 pasang anting hoop lapis emas ringan untuk tampilan harian.", price_estimate: 359900, is_available: true, created_at: "2026-11-19T18:00:00Z" }
    ]
  };

  // Helper to format mock item row to contract
  function formatMockItem(item) {
    const store = mockDb.stores.find((s) => s.id === item.store_id) || {};
    const mall = mockDb.malls.find((m) => m.id === store.mall_id) || {};
    const category = mockDb.categories.find((c) => c.id === item.category_id) || {};

    return {
      id: item.id,
      name: item.name,
      image_path: item.image_path,
      image: {
        thumb: item.image_path,
        medium: item.image_path
      },
      category: { id: category.id, name: category.name },
      store: { id: store.id, name: store.name },
      mall: { id: mall.id, name: mall.name },
      floor: store.floor_label || "-",
      description: item.description || "",
      price_estimate: item.price_estimate,
      is_available: item.is_available,
      created_at: item.created_at
    };
  }

  // --- API Functions ---

  /**
   * Search Items via RPC
   */
  async function searchItems({ mall, category, floor, store, q, limit = 24, offset = 0 }) {
    if (!isConfigured()) {
      // Mock search logic
      const qLower = (q || "").trim().toLowerCase();
      const filtered = mockDb.items.filter((item) => {
        const s = mockDb.stores.find((x) => x.id === item.store_id);
        const m = s ? mockDb.malls.find((x) => x.id === s.mall_id) : null;
        const c = mockDb.categories.find((x) => x.id === item.category_id);

        if (mall && (!s || s.mall_id !== parseInt(mall))) return false;
        if (category && item.category_id !== parseInt(category)) return false;
        if (floor && (!s || s.floor_label !== floor)) return false;
        if (store && item.store_id !== parseInt(store)) return false;

        if (qLower) {
          const matchName = item.name.toLowerCase().includes(qLower);
          const matchStore = s && s.name.toLowerCase().includes(qLower);
          const matchMall = m && m.name.toLowerCase().includes(qLower);
          const matchCategory = c && c.name.toLowerCase().includes(qLower);
          if (!matchName && !matchStore && !matchMall && !matchCategory) return false;
        }

        return true;
      });

      const paginated = filtered.slice(offset, offset + limit).map(formatMockItem);
      return {
        items: paginated,
        total: filtered.length
      };
    }

    try {
      const res = await fetch(`${cfg.SUPABASE_URL}/rest/v1/rpc/search_items`, {
        method: "POST",
        headers: getHeaders(),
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
  async function getFilterOptions({ mall, category, floor, store, q }) {
    if (!isConfigured()) {
      const qLower = (q || "").trim().toLowerCase();

      // Helper to test if item passes filters
      function passes(item, ignoreFilter) {
        const s = mockDb.stores.find((x) => x.id === item.store_id);
        const m = s ? mockDb.malls.find((x) => x.id === s.mall_id) : null;
        const c = mockDb.categories.find((x) => x.id === item.category_id);

        if (ignoreFilter !== "mall" && mall && (!s || s.mall_id !== parseInt(mall))) return false;
        if (ignoreFilter !== "category" && category && item.category_id !== parseInt(category)) return false;
        if (ignoreFilter !== "floor" && floor && (!s || s.floor_label !== floor)) return false;
        if (ignoreFilter !== "store" && store && item.store_id !== parseInt(store)) return false;

        if (qLower) {
          const matchName = item.name.toLowerCase().includes(qLower);
          const matchStore = s && s.name.toLowerCase().includes(qLower);
          const matchMall = m && m.name.toLowerCase().includes(qLower);
          const matchCategory = c && c.name.toLowerCase().includes(qLower);
          if (!matchName && !matchStore && !matchMall && !matchCategory) return false;
        }

        return true;
      }

      // Malls (ignore mall filter)
      const malls = mockDb.malls
        .map((m) => {
          const count = mockDb.items.filter((i) => {
            const s = mockDb.stores.find((x) => x.id === i.store_id);
            return s && s.mall_id === m.id && passes(i, "mall");
          }).length;
          return { id: m.id, name: m.name, count };
        })
        .filter((m) => m.count > 0);

      // Categories (ignore category filter)
      const categories = mockDb.categories
        .map((c) => {
          const count = mockDb.items.filter((i) => i.category_id === c.id && passes(i, "category")).length;
          return { id: c.id, name: c.name, count };
        })
        .filter((c) => c.count > 0);

      // Floors (ignore floor filter)
      const floorMap = {};
      mockDb.stores.forEach((s) => {
        if (!floorMap[s.floor_label]) {
          floorMap[s.floor_label] = { label: s.floor_label, floor_sort: s.floor_sort, count: 0 };
        }
      });
      mockDb.items.forEach((i) => {
        if (passes(i, "floor")) {
          const s = mockDb.stores.find((x) => x.id === i.store_id);
          if (s && floorMap[s.floor_label]) {
            floorMap[s.floor_label].count += 1;
          }
        }
      });
      const floors = Object.values(floorMap)
        .filter((f) => f.count > 0)
        .sort((a, b) => a.floor_sort - b.floor_sort);

      // Stores (ignore store filter)
      const stores = mockDb.stores
        .map((s) => {
          const count = mockDb.items.filter((i) => i.store_id === s.id && passes(i, "store")).length;
          return { id: s.id, name: s.name, floor_label: s.floor_label, mall_id: s.mall_id, count };
        })
        .filter((s) => s.count > 0);

      return { malls, categories, floors, stores };
    }

    try {
      const res = await fetch(`${cfg.SUPABASE_URL}/rest/v1/rpc/get_filter_options`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          p_mall: mall ? parseInt(mall) : null,
          p_category: category ? parseInt(category) : null,
          p_floor: floor || null,
          p_store: store ? parseInt(store) : null,
          p_q: q || null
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
   * Admin Authentication (Email + Password)
   */
  async function adminLogin(email, password) {
    if (!isConfigured()) {
      // Mock login hanya untuk demo lokal (localhost/127.0.0.1).
      const isLocal = typeof location !== "undefined" && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
      if (isLocal && email === "admin@castipin.com" && password === "admin123") {
        const mockSession = {
          access_token: "mock_jwt_token_" + Date.now(),
          user: { id: "admin-uuid", email: "admin@castipin.com" }
        };
        setSession(mockSession);
        return mockSession;
      }
      throw new Error("Email atau kata sandi salah");
    }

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
    if (isConfigured() && session && session.access_token && !String(session.access_token).startsWith("mock_jwt_token_")) {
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
    if (!isConfigured()) {
      // In mock mode, return a data URL
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.readAsDataURL(blob);
      });
    }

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
    if (!isConfigured()) {
      const newItem = {
        id: mockDb.items.length ? Math.max(...mockDb.items.map((i) => i.id)) + 1 : 1,
        ...itemData,
        created_at: new Date().toISOString()
      };
      mockDb.items.unshift(newItem);
      return newItem;
    }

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
    if (!isConfigured()) {
      const idx = mockDb.items.findIndex((i) => i.id === parseInt(id));
      if (idx !== -1) {
        mockDb.items[idx] = { ...mockDb.items[idx], ...itemData };
        return mockDb.items[idx];
      }
      throw new Error("Item tidak ditemukan");
    }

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
    if (!isConfigured()) {
      mockDb.items = mockDb.items.filter((i) => i.id !== parseInt(id));
      return true;
    }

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
    if (!isConfigured()) {
      return {
        malls: [...mockDb.malls],
        categories: [...mockDb.categories],
        stores: [...mockDb.stores]
      };
    }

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
    if (!isConfigured()) {
      const newMall = { id: mockDb.malls.length + 1, name, slug, is_active: true };
      mockDb.malls.push(newMall);
      return newMall;
    }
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
    if (!isConfigured()) {
      const newCat = { id: mockDb.categories.length + 1, name, slug, sort_order: mockDb.categories.length + 1 };
      mockDb.categories.push(newCat);
      return newCat;
    }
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

    if (!isConfigured()) {
      const newStore = { id: mockDb.stores.length + 1, mall_id: parseInt(mall_id), floor_label, floor_sort, name, slug, is_active: true };
      mockDb.stores.push(newStore);
      return newStore;
    }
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
   * Admin: Export all catalog items for backup (JSON/CSV)
   */
  async function adminExportAll() {
    if (!isConfigured()) {
      return mockDb.items.map(formatMockItem);
    }
    const res = await searchItems({ limit: 5000, offset: 0 });
    return res.items || [];
  }

  return {
    isConfigured,
    getSession,
    setSession,
    searchItems,
    getFilterOptions,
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
