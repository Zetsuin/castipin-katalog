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
