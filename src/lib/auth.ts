import { createSupabaseServer } from './supabase-server';

export async function getUser() {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

export async function getNegocioId(): Promise<number | null> {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from('negocios')
    .select('id')
    .eq('owner_id', user.id)
    .single();

  return data?.id || null;
}

export async function requireAuth(): Promise<{ supabase: Awaited<ReturnType<typeof createSupabaseServer>>; userId: string; negocioId: number }> {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) throw new Error('Not authenticated');

  // Try to find existing negocio
  const { data } = await supabase
    .from('negocios')
    .select('id')
    .eq('owner_id', user.id)
    .single();

  if (data) return { supabase, userId: user.id, negocioId: data.id };

  // Auto-create negocio if missing (handles failed registration or RLS issues)
  const { data: newNegocio, error: createError } = await supabase
    .from('negocios')
    .insert({ nombre: 'Mi Negocio', owner_id: user.id })
    .select()
    .single();

  if (createError || !newNegocio) throw new Error('Could not create negocio: ' + (createError?.message || 'unknown'));

  return { supabase, userId: user.id, negocioId: newNegocio.id };
}
