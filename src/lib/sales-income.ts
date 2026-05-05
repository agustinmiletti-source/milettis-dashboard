type SupabaseLike = {
  from: (table: string) => any;
};

type SaleIncomeInput = {
  negocioId: number;
  fechaVenta: string;
  montoTotal: number;
  canal?: string | null;
};

function getSalesCategoryName(canal?: string | null) {
  return canal === 'online' || canal === 'delivery' ? 'Ventas Online' : 'Ventas en Local';
}

async function getOrCreateIncomeCategory(
  supabase: SupabaseLike,
  negocioId: number,
  categoryName: string
) {
  const { data: existing, error: existingError } = await supabase
    .from('ingresos_categorias')
    .select('id')
    .eq('negocio_id', negocioId)
    .eq('nombre', categoryName)
    .maybeSingle();

  if (existingError) {
    throw existingError;
  }

  if (existing) {
    return existing.id;
  }

  const { data: maxOrden } = await supabase
    .from('ingresos_categorias')
    .select('orden')
    .eq('negocio_id', negocioId)
    .order('orden', { ascending: false })
    .limit(1);

  const orden = (maxOrden?.[0]?.orden || 0) + 1;
  const emoji = categoryName === 'Ventas Online' ? '🛒' : '🏪';

  const { data: created, error: createError } = await supabase
    .from('ingresos_categorias')
    .insert({ nombre: categoryName, emoji, orden, negocio_id: negocioId })
    .select('id')
    .single();

  if (createError) {
    throw createError;
  }

  return created.id;
}

export async function addSaleToMonthlyIncome(
  supabase: SupabaseLike,
  { negocioId, fechaVenta, montoTotal, canal }: SaleIncomeInput
) {
  if (!fechaVenta || !montoTotal) return;

  const mes = fechaVenta.substring(0, 7);
  const categoryName = getSalesCategoryName(canal);
  const categoriaId = await getOrCreateIncomeCategory(supabase, negocioId, categoryName);

  const { data: ingresoExistente, error: ingresoError } = await supabase
    .from('ingresos_mensuales')
    .select('id, monto')
    .eq('mes', mes)
    .eq('negocio_id', negocioId)
    .eq('ingreso_categoria_id', categoriaId)
    .maybeSingle();

  if (ingresoError) {
    throw ingresoError;
  }

  if (ingresoExistente) {
    const nuevoMonto = Math.max(0, (ingresoExistente.monto || 0) + montoTotal);
    const { error } = await supabase
      .from('ingresos_mensuales')
      .update({ monto: nuevoMonto })
      .eq('id', ingresoExistente.id)
      .eq('negocio_id', negocioId);

    if (error) throw error;
    return;
  }

  if (montoTotal <= 0) return;

  const { error } = await supabase
    .from('ingresos_mensuales')
    .insert({
      mes,
      negocio_id: negocioId,
      ingreso_categoria_id: categoriaId,
      monto: montoTotal,
    });

  if (error) throw error;
}

export async function removeSaleFromMonthlyIncome(
  supabase: SupabaseLike,
  input: SaleIncomeInput
) {
  await addSaleToMonthlyIncome(supabase, { ...input, montoTotal: -input.montoTotal });
}
