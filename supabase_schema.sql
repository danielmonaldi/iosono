-- ============================================================================
-- IO SONO MARKETPLACE - ESQUEMA DE SINCRONIZACIÓN SUPABASE (APLICADO)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.creator_profiles (
  id TEXT PRIMARY KEY,
  usuario_id TEXT,
  name TEXT NOT NULL,
  handle TEXT,
  niche TEXT,
  zone TEXT,
  foto_url TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_creator_profiles_usuario_id ON public.creator_profiles (usuario_id);
CREATE INDEX IF NOT EXISTS idx_creator_profiles_updated_at ON public.creator_profiles (updated_at DESC);

CREATE TABLE IF NOT EXISTS public.marketplace_campaigns (
  id TEXT PRIMARY KEY,
  marca_id TEXT,
  marca_nombre TEXT,
  influencer_id TEXT,
  influencer_usuario_id TEXT,
  estado TEXT NOT NULL DEFAULT 'propuesta_pendiente',
  monto NUMERIC(12, 2) NOT NULL DEFAULT 0,
  moneda TEXT NOT NULL DEFAULT 'USD',
  servicio_nombre TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_marketplace_campaigns_marca_id ON public.marketplace_campaigns (marca_id);
CREATE INDEX IF NOT EXISTS idx_marketplace_campaigns_influencer_id ON public.marketplace_campaigns (influencer_id);
CREATE INDEX IF NOT EXISTS idx_marketplace_campaigns_estado ON public.marketplace_campaigns (estado);
CREATE INDEX IF NOT EXISTS idx_marketplace_campaigns_created_at ON public.marketplace_campaigns (created_at DESC);

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.creator_profiles TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.marketplace_campaigns TO anon, authenticated;

ALTER TABLE public.creator_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketplace_campaigns ENABLE ROW LEVEL SECURITY;

CREATE POLICY "creator_profiles_select" ON public.creator_profiles
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "creator_profiles_insert" ON public.creator_profiles
  FOR INSERT TO anon, authenticated WITH CHECK (true);

CREATE POLICY "creator_profiles_update" ON public.creator_profiles
  FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

CREATE POLICY "marketplace_campaigns_select" ON public.marketplace_campaigns
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "marketplace_campaigns_insert" ON public.marketplace_campaigns
  FOR INSERT TO anon, authenticated WITH CHECK (true);

CREATE POLICY "marketplace_campaigns_update" ON public.marketplace_campaigns
  FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

CREATE POLICY "fotos_perfil_anon_insert" ON storage.objects
  FOR INSERT TO anon, authenticated WITH CHECK (bucket_id = 'fotos-perfil');

CREATE POLICY "fotos_perfil_anon_update" ON storage.objects
  FOR UPDATE TO anon, authenticated USING (bucket_id = 'fotos-perfil') WITH CHECK (bucket_id = 'fotos-perfil');
