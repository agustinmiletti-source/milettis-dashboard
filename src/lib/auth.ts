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

  const { data } = await supabase
    .from('negocios')
    .select('id')
    .eq('owner_id', user.id)
    .single();

  if (!data) throw new Error('No negocio found');

  return { supabase, userId: user.id, negocioId: data.id };
}
