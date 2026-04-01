import { requireAuth } from '@/lib/auth';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const mes = searchParams.get('mes');
  const categoriaId = searchParams.get('categoria_id');

  if (!mes || !categoriaId) {
    return Response.json({ error: 'Faltan parámetros' }, { status: 400 });
  }

  const { supabase, negocioId } = await requireAuth();

  try {
    const catId = parseInt(categoriaId);
    if (isNaN(catId)) {
      return Response.json({ error: 'Categoría inválida' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('gastos_mensuales')
      .select('id, monto, notas')
      .eq('negocio_id', negocioId)
      .eq('mes', mes)
      .eq('gasto_categoria_id', catId);

    if (error) throw error;

    return Response.json({ gastos: data || [] });
  } catch (error) {
    console.error('Error en /api/gastos/items:', error);
    return Response.json({ error: 'Error al cargar gastos', details: String(error) }, { status: 500 });
  }
}
