-- ====================================================================
-- CastipIn Katalog: Seed Data
-- ====================================================================

-- 1. Insert Malls
INSERT INTO public.malls (id, name, slug, is_active) VALUES
  (1, 'Grand Indonesia', 'grand-indonesia', true),
  (2, 'Senayan City', 'senayan-city', true),
  (3, 'Kota Kasablanka', 'kota-kasablanka', true),
  (4, 'Pondok Indah Mall', 'pondok-indah-mall', true)
ON CONFLICT (id) DO NOTHING;

-- Reset sequence for malls
SELECT setval('malls_id_seq', (SELECT MAX(id) FROM public.malls));

-- 2. Insert Categories
INSERT INTO public.categories (id, name, slug, sort_order) VALUES
  (1, 'Fashion & Pakaian', 'fashion-pakaian', 1),
  (2, 'Sepatu & Sandal', 'sepatu-sandal', 2),
  (3, 'Tas & Dompet', 'tas-dompet', 3),
  (4, 'Kecantikan & Skincare', 'kecantikan-skincare', 4),
  (5, 'Aksesoris & Jam Tangan', 'aksesoris-jam-tangan', 5),
  (6, 'Makanan, Snack & Kopi', 'makanan-snack-kopi', 6),
  (7, 'Gadget & Lifestyle', 'gadget-lifestyle', 7)
ON CONFLICT (id) DO NOTHING;

-- Reset sequence for categories
SELECT setval('categories_id_seq', (SELECT MAX(id) FROM public.categories));

-- 3. Insert Stores
INSERT INTO public.stores (id, mall_id, floor_label, floor_sort, name, slug, is_active) VALUES
  -- Grand Indonesia (Mall ID: 1)
  (1, 1, 'G', 0, 'Sephora', 'sephora-gi', true),
  (2, 1, '1', 1, 'Zara', 'zara-gi', true),
  (3, 1, '1', 1, 'Onitsuka Tiger', 'onitsuka-tiger-gi', true),
  (4, 1, '2', 2, 'Uniqlo', 'uniqlo-gi', true),
  (5, 1, '3', 3, 'iBox', 'ibox-gi', true),
  (6, 1, 'LG', -1, 'Djournal Coffee & Snack', 'djournal-gi', true),

  -- Senayan City (Mall ID: 2)
  (7, 2, 'G', 0, 'Sephora', 'sephora-senci', true),
  (8, 2, '1', 1, 'Charles & Keith', 'charles-keith-senci', true),
  (9, 2, '2', 2, 'iBox', 'ibox-senci', true),
  (10, 2, '1', 1, 'Pull & Bear', 'pull-bear-senci', true),

  -- Kota Kasablanka (Mall ID: 3)
  (11, 3, 'G', 0, 'Bath & Body Works', 'bbw-kokas', true),
  (12, 3, '1', 1, 'Uniqlo', 'uniqlo-kokas', true),
  (13, 3, '1', 1, 'Charles & Keith', 'charles-keith-kokas', true),
  (14, 3, '2', 2, 'Miniso', 'miniso-kokas', true),
  (15, 3, 'LG', -1, 'Krispy Kreme Doughnuts', 'krispy-kreme-kokas', true),

  -- Pondok Indah Mall (Mall ID: 4)
  (16, 4, '1', 1, 'Onitsuka Tiger', 'onitsuka-tiger-pim', true),
  (17, 4, '2', 2, 'Adidas Originals', 'adidas-pim', true),
  (18, 4, 'G', 0, 'Sephora', 'sephora-pim', true),
  (19, 4, '1', 1, 'Zara', 'zara-pim', true)
ON CONFLICT (id) DO NOTHING;

-- Reset sequence for stores
SELECT setval('stores_id_seq', (SELECT MAX(id) FROM public.stores));

-- 4. Insert Items
INSERT INTO public.items (id, name, image_path, category_id, store_id, description, price_estimate, is_available) VALUES
  -- Grand Indonesia
  (1, 'Onitsuka Tiger Mexico 66 White/Blue', 'https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=800&q=80', 2, 3, 'Sepatu sneakers klasik kulit asli warna putih list biru/merah, sangat nyaman untuk jalan santai.', 1999000, true),
  (2, 'Zara Oversized Linen Shirt', 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=800&q=80', 1, 2, 'Kemeja santai linen premium warna beige/krem natural, bahan adem cocok untuk iklim tropis.', 699900, true),
  (3, 'Uniqlo Airism Cotton Oversized T-Shirt', 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=800&q=80', 1, 4, 'Kaos favorit katun AIRism lembut dan sejuk. Beragam pilihan warna netral.', 199000, true),
  (4, 'Dior Lip Glow Oil - Shade 001 Pink', 'https://images.unsplash.com/photo-1586495777744-4413f21062fa?auto=format&fit=crop&w=800&q=80', 4, 1, 'Lip oil mewah yang melembapkan bibir dan memberikan kilau alami bernuansa rosy.', 635000, true),
  (5, 'Apple AirPods Pro (2nd Gen) USB-C', 'https://images.unsplash.com/photo-1600294037681-c80b4cb5b434?auto=format&fit=crop&w=800&q=80', 7, 5, 'Earphone wireless ANC terbaik dengan port pengisian daya USB-C resmi iBox.', 3999000, true),
  (6, 'Djournal Blend Artisan Coffee Beans 250g', 'https://images.unsplash.com/photo-1559056199-641a0ac8b55e?auto=format&fit=crop&w=800&q=80', 6, 6, 'Biji kopi pilihan roasted medium dengan notes cokelat dan kacang karamel.', 125000, true),

  -- Senayan City
  (7, 'Charles & Keith Gabine Saddle Bag Black', 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=800&q=80', 3, 8, 'Tas selempang model saddle ikonik buckle emas, muat barang esensial harian.', 1099000, true),
  (8, 'Fenty Beauty Gloss Bomb Universal Lip', 'https://images.unsplash.com/photo-1625093742435-6fa192b6fb10?auto=format&fit=crop&w=800&q=80', 4, 7, 'Lip gloss viral dengan kilau intens wangi peach vanilla tanpa rasa lengket.', 420000, true),
  (9, 'Pull & Bear Loose Fit Denim Jacket', 'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=800&q=80', 1, 10, 'Jaket jeans warna light wash potongan loose fit casual kekinian.', 699900, true),

  -- Kota Kasablanka
  (10, 'BBW A Thousand Wishes Fine Fragrance Mist', 'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?auto=format&fit=crop&w=800&q=80', 4, 11, 'Body mist wangi manis anggun perpaduan prosecco, peony merah muda, dan amber.', 340000, true),
  (11, 'Uniqlo Round Mini Shoulder Bag', 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=800&q=80', 3, 12, 'Tas selempang bulan sabit ringan viral yang muat banyak barang bawaan.', 149000, true),
  (12, 'Krispy Kreme Half Dozen Assorted Doughnuts', 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=800&q=80', 6, 15, '6 pcs donat fresh mix Original Glazed dan aneka topping favorit.', 85000, true),
  (13, 'Charles & Keith Metallic Buckle Loafers', 'https://images.unsplash.com/photo-1533867617858-e7b97e060509?auto=format&fit=crop&w=800&q=80', 2, 13, 'Sepatu loafer elegan aksen metalik, cocok untuk kantor atau outfit semi-formal.', 999000, true),

  -- Pondok Indah Mall
  (14, 'Adidas Samba Classic White/Black', 'https://images.unsplash.com/photo-1584735935682-2f2b69dff9d2?auto=format&fit=crop&w=800&q=80', 2, 17, 'Sepatu streetwear legendaris sol gum retro yang sangat digemari saat ini.', 2200000, true),
  (15, 'Onitsuka Tiger GSM Cream/Navy', 'https://images.unsplash.com/photo-1607522370275-f14206abe5d3?auto=format&fit=crop&w=800&q=80', 2, 16, 'Sneakers vintage tennis look warna cream bertekstur suede lembut.', 1699000, true),
  (16, 'Zara Structured Tote Bag', 'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=800&q=80', 3, 19, 'Tote bag kokoh dengan kompartemen luas untuk laptop kerja atau hangout.', 799900, true)
ON CONFLICT (id) DO NOTHING;

-- Reset sequence for items
SELECT setval('items_id_seq', (SELECT MAX(id) FROM public.items));
