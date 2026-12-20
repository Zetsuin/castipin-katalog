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
