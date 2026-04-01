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
    const { data, error } = await supabase
      .from('gastos_mensuales')
      .select('id, monto, notas')
      .eq('negocio_id', negocioId)
      .eq('mes', mes)
      .eq('gasto_categoria_id', parseInt(categoriaId))
      .order('created_at', { ascending: false });

    if (error) throw error;

    return Response.json({ gastos: data || [] });
  } catch (error) {
    console.error('Error:', error);
    return Response.json({ error: 'Error al cargar gastos' }, { status: 500 });
  }
}
