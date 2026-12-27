-- ====================================================================
-- CastipIn Katalog: Setup Lengkap (jalankan sekali di Supabase SQL Editor)
-- Urutan: schema -> functions -> policies -> seed (10 item)
-- ====================================================================
-- ====================================================================
-- CastipIn Katalog: Database Schema
-- Supabase Postgres (Free Tier)
-- ====================================================================

-- 1. Enable required extensions
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- 2. Table: malls
CREATE TABLE IF NOT EXISTS public.malls (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  slug VARCHAR(120) NOT NULL UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 3. Table: categories
CREATE TABLE IF NOT EXISTS public.categories (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  slug VARCHAR(120) NOT NULL UNIQUE,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 4. Table: stores
CREATE TABLE IF NOT EXISTS public.stores (
  id SERIAL PRIMARY KEY,
  mall_id INT NOT NULL REFERENCES public.malls(id) ON DELETE CASCADE,
  floor_label VARCHAR(50) NOT NULL,
  floor_sort INT NOT NULL DEFAULT 0,
  name VARCHAR(120) NOT NULL,
  slug VARCHAR(150) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT stores_mall_floor_name_key UNIQUE (mall_id, floor_label, name)
);

-- 5. Table: items
CREATE TABLE IF NOT EXISTS public.items (
  id SERIAL PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  image_path TEXT,
  category_id INT NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  store_id INT NOT NULL REFERENCES public.stores(id) ON DELETE RESTRICT,
  description TEXT,
  price_estimate NUMERIC(12, 2),
  is_available BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 6. Table: admins (list of authenticated users allowed to manage data)
CREATE TABLE IF NOT EXISTS public.admins (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 7. Triggers for updated_at
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = timezone('utc'::text, now());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_items_updated_at ON public.items;
CREATE TRIGGER set_items_updated_at
  BEFORE UPDATE ON public.items
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- 8. Indexes for performance and faceted filtering
CREATE INDEX IF NOT EXISTS idx_items_category_id ON public.items(category_id);
CREATE INDEX IF NOT EXISTS idx_items_store_id ON public.items(store_id);
CREATE INDEX IF NOT EXISTS idx_items_is_available ON public.items(is_available);
CREATE INDEX IF NOT EXISTS idx_stores_mall_id_floor ON public.items(store_id);
CREATE INDEX IF NOT EXISTS idx_stores_mall_floor_sort ON public.stores(mall_id, floor_sort);
CREATE INDEX IF NOT EXISTS idx_stores_is_active ON public.stores(is_active);
CREATE INDEX IF NOT EXISTS idx_malls_is_active ON public.malls(is_active);

-- Trigram index for fast ILIKE text search
CREATE INDEX IF NOT EXISTS idx_items_name_trgm ON public.items USING gin (name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_stores_name_trgm ON public.stores USING gin (name gin_trgm_ops);


-- ====================================================================
-- CastipIn Katalog: RPC Functions (search_items & get_filter_options)
-- ====================================================================

-- Function 1: search_items
-- Retrieves paginated items filtered by mall, category, floor, store, and free text search.
CREATE OR REPLACE FUNCTION public.search_items(
  p_mall INT DEFAULT NULL,
  p_category INT DEFAULT NULL,
  p_floor TEXT DEFAULT NULL,
  p_store INT DEFAULT NULL,
  p_q TEXT DEFAULT NULL,
  p_limit INT DEFAULT 24,
  p_offset INT DEFAULT 0
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_limit INT := LEAST(GREATEST(COALESCE(p_limit, 24), 1), 60);
  v_offset INT := GREATEST(COALESCE(p_offset, 0), 0);
  v_q TEXT := TRIM(COALESCE(p_q, ''));
  v_total INT := 0;
  v_items JSONB := '[]'::jsonb;
BEGIN
  -- Count total matching items
  SELECT COUNT(i.id)
  INTO v_total
  FROM public.items i
  JOIN public.stores s ON i.store_id = s.id AND s.is_active = true
  JOIN public.malls m ON s.mall_id = m.id AND m.is_active = true
  JOIN public.categories c ON i.category_id = c.id
  WHERE
    (p_mall IS NULL OR s.mall_id = p_mall)
    AND (p_category IS NULL OR i.category_id = p_category)
    AND (p_floor IS NULL OR s.floor_label = p_floor)
    AND (p_store IS NULL OR i.store_id = p_store)
    AND (
      v_q = '' OR (
        i.name ILIKE '%' || v_q || '%' OR
        s.name ILIKE '%' || v_q || '%' OR
        m.name ILIKE '%' || v_q || '%' OR
        c.name ILIKE '%' || v_q || '%'
      )
    );

  -- Fetch item rows
  SELECT COALESCE(jsonb_agg(item_row), '[]'::jsonb)
  INTO v_items
  FROM (
    SELECT
      jsonb_build_object(
        'id', i.id,
        'name', i.name,
        'image_path', i.image_path,
        'image', jsonb_build_object(
          'thumb', CASE
            WHEN i.image_path IS NULL OR i.image_path = '' THEN ''
            WHEN i.image_path LIKE 'http%' THEN i.image_path
            WHEN i.image_path LIKE '%-960.%' THEN REPLACE(i.image_path, '-960.', '-480.')
            ELSE i.image_path
          END,
          'medium', CASE
            WHEN i.image_path IS NULL OR i.image_path = '' THEN ''
            WHEN i.image_path LIKE 'http%' THEN i.image_path
            WHEN i.image_path LIKE '%-480.%' THEN REPLACE(i.image_path, '-480.', '-960.')
            ELSE i.image_path
          END
        ),
        'category', jsonb_build_object('id', c.id, 'name', c.name),
        'store', jsonb_build_object('id', s.id, 'name', s.name),
        'mall', jsonb_build_object('id', m.id, 'name', m.name),
        'floor', s.floor_label,
        'description', COALESCE(i.description, ''),
        'price_estimate', i.price_estimate,
        'is_available', i.is_available,
        'created_at', i.created_at
      ) AS item_row
    FROM public.items i
    JOIN public.stores s ON i.store_id = s.id AND s.is_active = true
    JOIN public.malls m ON s.mall_id = m.id AND m.is_active = true
    JOIN public.categories c ON i.category_id = c.id
    WHERE
      (p_mall IS NULL OR s.mall_id = p_mall)
      AND (p_category IS NULL OR i.category_id = p_category)
      AND (p_floor IS NULL OR s.floor_label = p_floor)
      AND (p_store IS NULL OR i.store_id = p_store)
      AND (
        v_q = '' OR (
          i.name ILIKE '%' || v_q || '%' OR
          s.name ILIKE '%' || v_q || '%' OR
          m.name ILIKE '%' || v_q || '%' OR
          c.name ILIKE '%' || v_q || '%'
        )
      )
    ORDER BY i.created_at DESC, i.id DESC
    LIMIT v_limit OFFSET v_offset
  ) sub;

  RETURN jsonb_build_object(
    'items', v_items,
    'total', v_total
  );
END;
$$;


-- Function 2: get_filter_options
-- Computes faceted options for all 4 dropdowns.
-- Each dropdown's options are computed by applying the other 3 filters,
-- ensuring that no option produces 0 results and users can switch options freely.
DROP FUNCTION IF EXISTS public.get_filter_options(INT, INT, TEXT, INT, TEXT);

CREATE OR REPLACE FUNCTION public.get_filter_options(
  p_mall INT DEFAULT NULL,
  p_category INT DEFAULT NULL,
  p_floor TEXT DEFAULT NULL,
  p_store INT DEFAULT NULL,
  p_q TEXT DEFAULT NULL,
  p_include_stores BOOLEAN DEFAULT TRUE
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_q TEXT := TRIM(COALESCE(p_q, ''));
  v_malls JSONB := '[]'::jsonb;
  v_categories JSONB := '[]'::jsonb;
  v_floors JSONB := '[]'::jsonb;
  v_stores JSONB := '[]'::jsonb;
BEGIN
  -- 1. MALLS (Filter by Category, Floor, Store, Search - ignore p_mall)
  SELECT COALESCE(jsonb_agg(m_opt ORDER BY m_opt->>'name' ASC), '[]'::jsonb)
  INTO v_malls
  FROM (
    SELECT jsonb_build_object(
      'id', m.id,
      'name', m.name,
      'count', COUNT(i.id)
    ) AS m_opt
    FROM public.malls m
    JOIN public.stores s ON s.mall_id = m.id AND s.is_active = true
    JOIN public.items i ON i.store_id = s.id
    JOIN public.categories c ON i.category_id = c.id
    WHERE m.is_active = true
      AND (p_category IS NULL OR i.category_id = p_category)
      AND (p_floor IS NULL OR s.floor_label = p_floor)
      AND (p_store IS NULL OR i.store_id = p_store)
      AND (
        v_q = '' OR (
          i.name ILIKE '%' || v_q || '%' OR
          s.name ILIKE '%' || v_q || '%' OR
          m.name ILIKE '%' || v_q || '%' OR
          c.name ILIKE '%' || v_q || '%'
        )
      )
    GROUP BY m.id, m.name
    HAVING COUNT(i.id) > 0
  ) sub_m;

  -- 2. CATEGORIES (Filter by Mall, Floor, Store, Search - ignore p_category)
  SELECT COALESCE(jsonb_agg(c_opt ORDER BY (c_opt->>'sort_order')::int ASC, c_opt->>'name' ASC), '[]'::jsonb)
  INTO v_categories
  FROM (
    SELECT jsonb_build_object(
      'id', c.id,
      'name', c.name,
      'sort_order', c.sort_order,
      'count', COUNT(i.id)
    ) AS c_opt
    FROM public.categories c
    JOIN public.items i ON i.category_id = c.id
    JOIN public.stores s ON i.store_id = s.id AND s.is_active = true
    JOIN public.malls m ON s.mall_id = m.id AND m.is_active = true
    WHERE
      (p_mall IS NULL OR s.mall_id = p_mall)
      AND (p_floor IS NULL OR s.floor_label = p_floor)
      AND (p_store IS NULL OR i.store_id = p_store)
      AND (
        v_q = '' OR (
          i.name ILIKE '%' || v_q || '%' OR
          s.name ILIKE '%' || v_q || '%' OR
          m.name ILIKE '%' || v_q || '%' OR
          c.name ILIKE '%' || v_q || '%'
        )
      )
    GROUP BY c.id, c.name, c.sort_order
    HAVING COUNT(i.id) > 0
  ) sub_c;

  -- 3. FLOORS (Filter by Mall, Category, Store, Search - ignore p_floor)
  SELECT COALESCE(jsonb_agg(f_opt ORDER BY (f_opt->>'floor_sort')::int ASC, f_opt->>'label' ASC), '[]'::jsonb)
  INTO v_floors
  FROM (
    SELECT jsonb_build_object(
      'label', s.floor_label,
      'floor_sort', MIN(s.floor_sort),
      'count', COUNT(i.id)
    ) AS f_opt
    FROM public.stores s
    JOIN public.malls m ON s.mall_id = m.id AND m.is_active = true
    JOIN public.items i ON i.store_id = s.id
    JOIN public.categories c ON i.category_id = c.id
    WHERE s.is_active = true
      AND (p_mall IS NULL OR s.mall_id = p_mall)
      AND (p_category IS NULL OR i.category_id = p_category)
      AND (p_store IS NULL OR i.store_id = p_store)
      AND (
        v_q = '' OR (
          i.name ILIKE '%' || v_q || '%' OR
          s.name ILIKE '%' || v_q || '%' OR
          m.name ILIKE '%' || v_q || '%' OR
          c.name ILIKE '%' || v_q || '%'
        )
      )
    GROUP BY s.floor_label
    HAVING COUNT(i.id) > 0
  ) sub_f;

  -- 4. STORES (opsional; hanya dikirim bila p_include_stores = true)
  IF COALESCE(p_include_stores, TRUE) THEN
    SELECT COALESCE(jsonb_agg(s_opt ORDER BY s_opt->>'name' ASC), '[]'::jsonb)
    INTO v_stores
    FROM (
      SELECT jsonb_build_object(
        'id', s.id,
        'name', s.name,
        'floor_label', s.floor_label,
        'mall_id', s.mall_id,
        'count', COUNT(i.id)
      ) AS s_opt
      FROM public.stores s
      JOIN public.malls m ON s.mall_id = m.id AND m.is_active = true
      JOIN public.items i ON i.store_id = s.id
      JOIN public.categories c ON i.category_id = c.id
      WHERE s.is_active = true
        AND (p_mall IS NULL OR s.mall_id = p_mall)
        AND (p_category IS NULL OR i.category_id = p_category)
        AND (p_floor IS NULL OR s.floor_label = p_floor)
        AND (
          v_q = '' OR (
            i.name ILIKE '%' || v_q || '%' OR
            s.name ILIKE '%' || v_q || '%' OR
            m.name ILIKE '%' || v_q || '%' OR
            c.name ILIKE '%' || v_q || '%'
          )
        )
      GROUP BY s.id, s.name, s.floor_label, s.mall_id
      HAVING COUNT(i.id) > 0
    ) sub_s;
  END IF;

  RETURN jsonb_build_object(
    'malls', v_malls,
    'categories', v_categories,
    'floors', v_floors,
    'stores', v_stores
  );
END;
$$;

-- Daftar toko (faceted) untuk dropdown Toko. Dipanggil saat dropdown dibuka.
CREATE OR REPLACE FUNCTION public.get_store_options(
  p_mall INT DEFAULT NULL,
  p_category INT DEFAULT NULL,
  p_floor TEXT DEFAULT NULL,
  p_q TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_q TEXT := TRIM(COALESCE(p_q, ''));
  v_stores JSONB := '[]'::jsonb;
BEGIN
  SELECT COALESCE(jsonb_agg(s_opt ORDER BY s_opt->>'name' ASC), '[]'::jsonb)
  INTO v_stores
  FROM (
    SELECT jsonb_build_object(
      'id', s.id,
      'name', s.name,
      'floor_label', s.floor_label,
      'mall_id', s.mall_id,
      'count', COUNT(i.id)
    ) AS s_opt
    FROM public.stores s
    JOIN public.malls m ON s.mall_id = m.id AND m.is_active = true
    JOIN public.items i ON i.store_id = s.id
    JOIN public.categories c ON i.category_id = c.id
    WHERE s.is_active = true
      AND (p_mall IS NULL OR s.mall_id = p_mall)
      AND (p_category IS NULL OR i.category_id = p_category)
      AND (p_floor IS NULL OR s.floor_label = p_floor)
      AND (
        v_q = '' OR (
          i.name ILIKE '%' || v_q || '%' OR
          s.name ILIKE '%' || v_q || '%' OR
          m.name ILIKE '%' || v_q || '%' OR
          c.name ILIKE '%' || v_q || '%'
        )
      )
    GROUP BY s.id, s.name, s.floor_label, s.mall_id
    HAVING COUNT(i.id) > 0
  ) sub_s;

  RETURN v_stores;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_filter_options(INT, INT, TEXT, INT, TEXT, BOOLEAN) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_store_options(INT, INT, TEXT, TEXT) TO anon, authenticated;


-- ====================================================================
-- CastipIn Katalog: Row Level Security (RLS) & Storage Policies
-- ====================================================================

-- 1. Enable RLS on all tables
ALTER TABLE public.malls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;

-- 2. Helper function to check if current user is admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.admins
    WHERE user_id = auth.uid()
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 3. Policies for 'malls'
DROP POLICY IF EXISTS "Public can view active malls" ON public.malls;
CREATE POLICY "Public can view active malls"
  ON public.malls FOR SELECT
  USING (is_active = true OR public.is_admin());

DROP POLICY IF EXISTS "Admins can insert malls" ON public.malls;
CREATE POLICY "Admins can insert malls"
  ON public.malls FOR INSERT
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update malls" ON public.malls;
CREATE POLICY "Admins can update malls"
  ON public.malls FOR UPDATE
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete malls" ON public.malls;
CREATE POLICY "Admins can delete malls"
  ON public.malls FOR DELETE
  USING (public.is_admin());

-- 4. Policies for 'categories'
DROP POLICY IF EXISTS "Public can view categories" ON public.categories;
CREATE POLICY "Public can view categories"
  ON public.categories FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admins can insert categories" ON public.categories;
CREATE POLICY "Admins can insert categories"
  ON public.categories FOR INSERT
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update categories" ON public.categories;
CREATE POLICY "Admins can update categories"
  ON public.categories FOR UPDATE
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete categories" ON public.categories;
CREATE POLICY "Admins can delete categories"
  ON public.categories FOR DELETE
  USING (public.is_admin());

-- 5. Policies for 'stores'
DROP POLICY IF EXISTS "Public can view active stores" ON public.stores;
CREATE POLICY "Public can view active stores"
  ON public.stores FOR SELECT
  USING (is_active = true OR public.is_admin());

DROP POLICY IF EXISTS "Admins can insert stores" ON public.stores;
CREATE POLICY "Admins can insert stores"
  ON public.stores FOR INSERT
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update stores" ON public.stores;
CREATE POLICY "Admins can update stores"
  ON public.stores FOR UPDATE
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete stores" ON public.stores;
CREATE POLICY "Admins can delete stores"
  ON public.stores FOR DELETE
  USING (public.is_admin());

-- 6. Policies for 'items'
DROP POLICY IF EXISTS "Public can view items" ON public.items;
CREATE POLICY "Public can view items"
  ON public.items FOR SELECT
  USING (is_available = true OR public.is_admin());

DROP POLICY IF EXISTS "Admins can insert items" ON public.items;
CREATE POLICY "Admins can insert items"
  ON public.items FOR INSERT
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update items" ON public.items;
CREATE POLICY "Admins can update items"
  ON public.items FOR UPDATE
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete items" ON public.items;
CREATE POLICY "Admins can delete items"
  ON public.items FOR DELETE
  USING (public.is_admin());

-- 7. Policies for 'admins'
DROP POLICY IF EXISTS "Admins can view admins list" ON public.admins;
CREATE POLICY "Admins can view admins list"
  ON public.admins FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin());

-- 8. Storage bucket setup and policies
-- Note: Create bucket 'item-images' in Supabase Dashboard with public read access
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'item-images',
  'item-images',
  true,
  5242880, -- 5 MB limit
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

-- Storage RLS: Public read access for item-images
DROP POLICY IF EXISTS "Public can read item images" ON storage.objects;
CREATE POLICY "Public can read item images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'item-images');

-- Storage RLS: Only admins can upload/modify images
DROP POLICY IF EXISTS "Admins can upload item images" ON storage.objects;
CREATE POLICY "Admins can upload item images"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'item-images'
    AND public.is_admin()
  );

DROP POLICY IF EXISTS "Admins can update item images" ON storage.objects;
CREATE POLICY "Admins can update item images"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'item-images'
    AND public.is_admin()
  );

DROP POLICY IF EXISTS "Admins can delete item images" ON storage.objects;
CREATE POLICY "Admins can delete item images"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'item-images'
    AND public.is_admin()
  );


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
  (10, 'BBW A Thousand Wishes Fine Fragrance Mist', 'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?auto=format&fit=crop&w=800&q=80', 4, 11, 'Body mist wangi manis anggun perpaduan prosecco, peony merah muda, dan amber.', 340000, true)
ON CONFLICT (id) DO NOTHING;

-- Reset sequence for items
SELECT setval('items_id_seq', (SELECT MAX(id) FROM public.items));


-- Selesai. Lanjut bikin user admin di Authentication > Users, lalu jalankan:
-- INSERT INTO public.admins (user_id) SELECT id FROM auth.users WHERE email = 'EMAIL_ADMIN';
