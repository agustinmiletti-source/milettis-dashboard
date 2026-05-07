import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { createSupabaseAdmin } from '@/lib/supabase-admin';

const CONSULTANT_ROLES = ['consultant', 'analyst', 'admin'];
const STORAGE_BUCKET = 'comprobantes';

type ComprobanteRow = {
  id: number;
  negocio_id: number;
  user_id: string | null;
  provider: string | null;
  provider_message_id: string | null;
  storage_path: string | null;
  file_hash: string | null;
  tipo: string | null;
  estado: string;
  proveedor_nombre: string | null;
  fecha_emision: string | null;
  total: number | null;
  created_at: string;
  updated_at: string | null;
  negocios?: { id: number; nombre: string | null } | { id: number; nombre: string | null }[] | null;
};

function normalizeNegocio(row: ComprobanteRow) {
  const negocio = Array.isArray(row.negocios) ? row.negocios[0] : row.negocios;
  return negocio ? { id: Number(negocio.id), nombre: negocio.nombre } : null;
}

async function createSignedUrl(storagePath: string | null) {
  if (!storagePath) return null;

  try {
    const supabaseAdmin = createSupabaseAdmin();
    const { data, error } = await supabaseAdmin
      .storage
      .from(STORAGE_BUCKET)
      .createSignedUrl(storagePath, 60 * 10);

    if (error) {
      console.error('Could not create comprobante signed URL:', error.message);
      return null;
    }

    return data?.signedUrl || null;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown signed URL error';
    console.error('Could not create comprobante signed URL:', message);
    return null;
  }
}

export async function GET() {
  try {
    const { supabase, negocioId, memberships, role } = await requireAuth();
    const activeMemberships = memberships.filter(m => m.status === 'active');
    const negocioIds = CONSULTANT_ROLES.includes(role)
      ? activeMemberships.map(m => m.negocio_id)
      : [negocioId];

    if (negocioIds.length === 0) {
      return NextResponse.json({ comprobantes: [], categorias: [] });
    }

    const { data: comprobantesData, error: comprobantesError } = await supabase
      .from('comprobantes')
      .select(`
        id,
        negocio_id,
        user_id,
        provider,
        provider_message_id,
        storage_path,
        file_hash,
        tipo,
        estado,
        proveedor_nombre,
        fecha_emision,
        total,
        created_at,
        updated_at,
        negocios(id, nombre)
      `)
      .in('negocio_id', negocioIds)
      .order('created_at', { ascending: false })
      .limit(100);

    if (comprobantesError) {
      throw new Error(comprobantesError.message);
    }

    const { data: categoriasData, error: categoriasError } = await supabase
      .from('gastos_categorias')
      .select('id, negocio_id, nombre, emoji')
      .in('negocio_id', negocioIds)
      .order('nombre', { ascending: true });

    if (categoriasError) {
      throw new Error(categoriasError.message);
    }

    const rows = (comprobantesData || []) as ComprobanteRow[];
    const comprobantes = await Promise.all(rows.map(async row => ({
      id: Number(row.id),
      negocio_id: Number(row.negocio_id),
      negocio: normalizeNegocio(row),
      provider: row.provider,
      provider_message_id: row.provider_message_id,
      storage_path: row.storage_path,
      signed_url: await createSignedUrl(row.storage_path),
      file_hash: row.file_hash,
      tipo: row.tipo,
      estado: row.estado,
      proveedor_nombre: row.proveedor_nombre,
      fecha_emision: row.fecha_emision,
      total: row.total,
      created_at: row.created_at,
      updated_at: row.updated_at,
    })));

    return NextResponse.json({
      comprobantes,
      categorias: (categoriasData || []).map(c => ({
        id: Number(c.id),
        negocio_id: Number(c.negocio_id),
        nombre: c.nombre,
        emoji: c.emoji,
      })),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not load comprobantes';
    console.error('GET /api/comprobantes failed:', message);
    return NextResponse.json({ error: 'No se pudieron cargar los comprobantes' }, { status: 500 });
  }
}
