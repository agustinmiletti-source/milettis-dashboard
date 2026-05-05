import { cookies } from 'next/headers';
import { createSupabaseServer } from './supabase-server';
import {
  getActiveNegocioForUser,
  type ActiveNegocio,
  type NegocioMembership,
  type NegocioRole,
} from './permissions';

type SupabaseServerClient = Awaited<ReturnType<typeof createSupabaseServer>>;
export const ACTIVE_NEGOCIO_COOKIE = 'opsbite_active_negocio_id';

export interface RequireAuthResult {
  supabase: SupabaseServerClient;
  userId: string;
  negocioId: number;
  role: NegocioRole;
  memberships: NegocioMembership[];
  activeNegocio: ActiveNegocio;
}

export async function getUser() {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

export async function getNegocioId(): Promise<number | null> {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const preferredNegocioId = await getPreferredNegocioIdFromCookie();
  const active = await getActiveNegocioForUser(supabase, user.id, preferredNegocioId).catch(() => null);
  if (active) return active.membership.negocio_id;

  const ownerFallback = await getOwnerFallbackMembership(supabase, user.id);
  return ownerFallback?.negocio_id || null;
}

export async function requireAuth(options?: { negocioId?: number }): Promise<RequireAuthResult> {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) throw new Error('Not authenticated');

  const preferredNegocioId = options?.negocioId ?? await getPreferredNegocioIdFromCookie();
  const active = await getActiveNegocioForUser(supabase, user.id, preferredNegocioId).catch(() => null);

  if (active) {
    const { membership, memberships } = active;
    return {
      supabase,
      userId: user.id,
      negocioId: membership.negocio_id,
      role: membership.role,
      memberships,
      activeNegocio: membership.negocio || { id: membership.negocio_id },
    };
  }

  // Compatibility fallback for deployments where the membership backfill has not
  // been applied yet. This does not create a negocio; setup/seed owns creation.
  const ownerFallback = await getOwnerFallbackMembership(supabase, user.id);
  if (ownerFallback) {
    return {
      supabase,
      userId: user.id,
      negocioId: ownerFallback.negocio_id,
      role: 'owner',
      memberships: [ownerFallback],
      activeNegocio: ownerFallback.negocio || { id: ownerFallback.negocio_id },
    };
  }

  throw new Error('No active negocio membership found');
}

async function getPreferredNegocioIdFromCookie(): Promise<number | undefined> {
  try {
    const cookieStore = await cookies();
    const rawValue = cookieStore.get(ACTIVE_NEGOCIO_COOKIE)?.value;
    if (!rawValue) return undefined;

    const negocioId = Number(rawValue);
    if (!Number.isInteger(negocioId) || negocioId <= 0) return undefined;

    return negocioId;
  } catch {
    return undefined;
  }
}

async function getOwnerFallbackMembership(
  supabase: SupabaseServerClient,
  userId: string
): Promise<NegocioMembership | null> {
  const { data } = await supabase
    .from('negocios')
    .select('id, nombre, owner_id')
    .eq('owner_id', userId)
    .order('id', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (!data) return null;

  return {
    id: 0,
    negocio_id: Number(data.id),
    user_id: userId,
    role: 'owner',
    status: 'active',
    invited_by: null,
    created_at: '',
    updated_at: '',
    negocio: {
      id: Number(data.id),
      nombre: data.nombre,
      owner_id: data.owner_id,
    },
  };
}
