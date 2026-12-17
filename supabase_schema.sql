-- ============================================================================
-- IO SONO MARKETPLACE - ESQUEMA OFICIAL SUPABASE
-- Ejecutá este script completo en: Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. Tabla de Usuarios (Marcas e Influencers)
CREATE TABLE IF NOT EXISTS public.usuarios (
  id TEXT PRIMARY KEY,
  nombre TEXT,
  email TEXT UNIQUE,
  rol TEXT DEFAULT 'marca',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Tabla de Influencers (Catálogo público + Media Kit + Tarifas + Redes)
CREATE TABLE IF NOT EXISTS public.influencers (
  id TEXT PRIMARY KEY,
  usuario_id TEXT,
  name TEXT NOT NULL,
  handle TEXT,
  niche TEXT,
  zone TEXT,
  foto_url TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Tabla de Campañas (Escrow, Borradores, Chat, Disputas y Reseñas)
CREATE TABLE IF NOT EXISTS public.campanas (
  id TEXT PRIMARY KEY,
  marca_id TEXT,
  marca_nombre TEXT,
  influencer_id TEXT,
  influencer_usuario_id TEXT,
  estado TEXT NOT NULL DEFAULT 'propuesta_pendiente',
  monto NUMERIC DEFAULT 0,
  moneda TEXT DEFAULT 'USD',
  servicio_nombre TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Bucket de Storage para fotos de perfil y videos borradores HD
INSERT INTO storage.buckets (id, name, public)
VALUES ('fotos-perfil', 'fotos-perfil', true)
ON CONFLICT (id) DO NOTHING;

-- 5. Políticas de acceso (RLS) para funcionamiento fluido
ALTER TABLE public.usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.influencers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campanas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "usuarios_all_mvp" ON public.usuarios;
CREATE POLICY "usuarios_all_mvp" ON public.usuarios
  FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "influencers_all_mvp" ON public.influencers;
CREATE POLICY "influencers_all_mvp" ON public.influencers
  FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "campanas_all_mvp" ON public.campanas;
CREATE POLICY "campanas_all_mvp" ON public.campanas
  FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "storage_public_read" ON storage.objects;
CREATE POLICY "storage_public_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'fotos-perfil');

DROP POLICY IF EXISTS "storage_public_insert" ON storage.objects;
CREATE POLICY "storage_public_insert" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'fotos-perfil');

DROP POLICY IF EXISTS "storage_public_update" ON storage.objects;
CREATE POLICY "storage_public_update" ON storage.objects
  FOR UPDATE USING (bucket_id = 'fotos-perfil');
