-- Patch 2026-12-27: kurangi payload get_filter_options (107 KB -> ~beberapa KB)
-- dan tambah RPC get_store_options untuk memuat daftar toko saat dropdown dibuka.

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
