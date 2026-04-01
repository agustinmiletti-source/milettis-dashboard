import { requireAuth } from '@/lib/auth';

export async function DELETE(
  req: Request,
  { params }: { params: { id: string } }
) {
  const { supabase, negocioId } = await requireAuth();

  try {
    const { error } = await supabase
      .from('gastos_mensuales')
      .delete()
      .eq('id', params.id)
      .eq('negocio_id', negocioId);

    if (error) throw error;

    return Response.json({ success: true });
  } catch (error) {
    console.error('Error:', error);
    return Response.json({ error: 'Error al eliminar gasto' }, { status: 500 });
  }
}
