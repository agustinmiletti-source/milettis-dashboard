import { createSupabaseAdmin } from '@/lib/supabase-admin';

type Admin = ReturnType<typeof createSupabaseAdmin>;

// Negocio en modo single-business: por env WHATSAPP_NEGOCIO_ID o el primero de la tabla.
export async function getNegocioId(admin: Admin): Promise<number> {
  let negocioId = Number(process.env.WHATSAPP_NEGOCIO_ID) || 0;
  if (!negocioId) {
    const { data } = await admin.from('negocios').select('id').order('id').limit(1).maybeSingle();
    negocioId = data?.id ? Number(data.id) : 0;
  }
  return negocioId;
}

// Busca o crea la categoría por nombre y guarda el gasto con su fecha (service role, sin login).
export async function cargarGastoAdmin(
  admin: Admin,
  negocioId: number,
  g: { tipo: string; monto: number; fecha: string },
  notas: string,
  clasificacion?: 'fijo' | 'variable',
): Promise<void> {
  let categoriaId: number | null = null;
  const { data: existentes } = await admin
    .from('gastos_categorias')
    .select('id')
    .eq('negocio_id', negocioId)
    .ilike('nombre', g.tipo)
    .limit(1);
  if (existentes && existentes.length) {
    categoriaId = existentes[0].id;
  } else {
    const { data: maxOrden } = await admin
      .from('gastos_categorias')
      .select('orden')
      .eq('negocio_id', negocioId)
      .order('orden', { ascending: false })
      .limit(1);
    const orden = (maxOrden?.[0]?.orden || 0) + 1;
    const { data: creada } = await admin
      .from('gastos_categorias')
      .insert({ nombre: g.tipo, emoji: '📋', orden, negocio_id: negocioId })
      .select('id')
      .single();
    categoriaId = creada?.id ?? null;
  }

  // Clasificación fijo/variable (a nivel categoría), si la persona la indicó.
  if (categoriaId && (clasificacion === 'fijo' || clasificacion === 'variable')) {
    await admin.from('gastos_categorias').update({ tipo: clasificacion }).eq('id', categoriaId).eq('negocio_id', negocioId);
  }

  await admin.from('gastos_mensuales').insert({
    negocio_id: negocioId,
    mes: g.fecha.substring(0, 7),
    fecha: g.fecha,
    gasto_categoria_id: categoriaId,
    monto: g.monto,
    notas,
  });
}
