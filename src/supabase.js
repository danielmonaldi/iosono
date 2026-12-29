import { createClient } from '@supabase/supabase-js';

const supabaseUrl =
  import.meta.env.VITE_SUPABASE_URL || 'https://whvafphwpkastjkcjrzs.supabase.co';
const supabaseKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_Cv54UnrSd6dQgQN7FYrPqA_fuUj77A5';

export const supabase = createClient(supabaseUrl, supabaseKey);

export async function uploadMediaFile(file, folder = 'media', prefix = 'item') {
  if (!file) return { url: null, isCloud: false };
  const localPreview = URL.createObjectURL(file);
  try {
    const ext = (file.name.split('.').pop() || 'bin').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    const safePrefix = String(prefix).replace(/[^a-zA-Z0-9_-]/g, '');
    const fileName = `${folder}/${safePrefix}_${Date.now()}.${ext}`;

    const { data, error } = await supabase.storage
      .from('fotos-perfil')
      .upload(fileName, file, { upsert: true });

    if (!error && data) {
      const { data: pubData } = supabase.storage.from('fotos-perfil').getPublicUrl(fileName);
      if (pubData?.publicUrl) {
        return { url: pubData.publicUrl, isCloud: true };
      }
    }
  } catch (err) {
    console.warn('Error subiendo archivo a Storage:', err);
  }
  return { url: localPreview, isCloud: false };
}

export async function fetchInfluencersFromCloud() {
  try {
    const { data, error } = await supabase
      .from('creator_profiles')
      .select('*')
      .order('updated_at', { ascending: false });
    if (error || !Array.isArray(data)) return null;
    return data.map((row) => ({
      ...(row.data || {}),
      id: row.id,
      usuarioId: row.usuario_id || row.data?.usuarioId,
      name: row.name || row.data?.name || '',
      handle: row.handle ?? row.data?.handle ?? '',
      niche: row.niche || row.data?.niche || 'Moda & Tendencias',
      zone: row.zone || row.data?.zone || 'Buenos Aires, Argentina',
      fotoUrl: row.foto_url ?? row.data?.fotoUrl ?? null,
    }));
  } catch {
    return null;
  }
}

export async function upsertInfluencerToCloud(inf) {
  if (!inf?.id) return false;
  try {
    const payload = {
      id: String(inf.id),
      usuario_id: inf.usuarioId ? String(inf.usuarioId) : null,
      name: inf.name || 'Creador',
      handle: inf.handle || '',
      niche: inf.niche || 'Moda & Tendencias',
      zone: inf.zone || 'Buenos Aires, Argentina',
      foto_url: inf.fotoUrl || null,
      data: inf,
      updated_at: new Date().toISOString(),
    };
    const { error } = await supabase.from('creator_profiles').upsert(payload, { onConflict: 'id' });
    return !error;
  } catch {
    return false;
  }
}

export async function fetchCampanasFromCloud() {
  try {
    const { data, error } = await supabase
      .from('marketplace_campaigns')
      .select('*')
      .order('created_at', { ascending: false });
    if (error || !Array.isArray(data)) return null;
    return data.map((row) => ({
      ...(row.data || {}),
      id: row.id,
      marca_id: row.marca_id || row.data?.marca_id,
      marca_nombre: row.marca_nombre || row.data?.marca_nombre,
      influencer_id: row.influencer_id || row.data?.influencer_id,
      influencer_usuario_id: row.influencer_usuario_id || row.data?.influencer_usuario_id,
      estado: row.estado || row.data?.estado || 'propuesta_pendiente',
      monto: row.monto != null ? Number(row.monto) : (row.data?.monto || 0),
      moneda: row.moneda || row.data?.moneda || 'USD',
      servicio_nombre: row.servicio_nombre || row.data?.servicio_nombre,
      created_at: row.created_at || row.data?.created_at,
    }));
  } catch {
    return null;
  }
}

export async function upsertCampanaToCloud(camp) {
  if (!camp?.id) return false;
  try {
    const payload = {
      id: String(camp.id),
      marca_id: camp.marca_id ? String(camp.marca_id) : null,
      marca_nombre: camp.marca_nombre || null,
      influencer_id: camp.influencer_id ? String(camp.influencer_id) : null,
      influencer_usuario_id: camp.influencer_usuario_id ? String(camp.influencer_usuario_id) : null,
      estado: camp.estado || 'propuesta_pendiente',
      monto: Number(camp.monto || 0),
      moneda: camp.moneda || 'USD',
      servicio_nombre: camp.servicio_nombre || null,
      data: camp,
      created_at: camp.created_at || new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    const { error } = await supabase.from('marketplace_campaigns').upsert(payload, { onConflict: 'id' });
    return !error;
  } catch {
    return false;
  }
}

export async function upsertUsuarioToCloud({ id, nombre, email, rol }) {
  if (!id || !email) return false;
  try {
    const { error } = await supabase.from('usuarios').upsert(
      {
        id: String(id),
        nombre: nombre || email,
        email: email.toLowerCase(),
        rol: rol || 'marca',
      },
      { onConflict: 'id' }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function fetchUsuariosFromCloud() {
  try {
    const { data, error } = await supabase
      .from('usuarios')
      .select('id, email, nombre, rol, created_at')
      .order('created_at', { ascending: false });
    if (error || !Array.isArray(data)) return null;
    return data;
  } catch {
    return null;
  }
}

export async function fetchMarcasFromCloud() {
  try {
    const { data, error } = await supabase
      .from('marcas')
      .select('id, usuario_id, nombre_marca, rubro, zona, created_at')
      .order('created_at', { ascending: false });
    if (error || !Array.isArray(data)) return null;
    return data;
  } catch {
    return null;
  }
}
