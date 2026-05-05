import type { SupabaseClient } from '@supabase/supabase-js';

export const NEGOCIO_ROLES = ['owner', 'staff', 'consultant', 'analyst', 'admin'] as const;
export const NEGOCIO_MEMBER_STATUSES = ['active', 'pending', 'disabled'] as const;

export type NegocioRole = (typeof NEGOCIO_ROLES)[number];
export type NegocioMemberStatus = (typeof NEGOCIO_MEMBER_STATUSES)[number];

export interface ActiveNegocio {
  id: number;
  nombre?: string | null;
  owner_id?: string | null;
}

export interface NegocioMembership {
  id: number;
  negocio_id: number;
  user_id: string;
  role: NegocioRole;
  status: NegocioMemberStatus;
  invited_by: string | null;
  created_at: string;
  updated_at: string;
  negocio?: ActiveNegocio | null;
}

type MembershipRow = Omit<NegocioMembership, 'role' | 'status' | 'negocio'> & {
  role: string;
  status: string;
  negocios?: ActiveNegocio | ActiveNegocio[] | null;
};

function normalizeMembership(row: MembershipRow): NegocioMembership {
  const negocio = Array.isArray(row.negocios) ? row.negocios[0] : row.negocios;

  return {
    id: row.id,
    negocio_id: Number(row.negocio_id),
    user_id: row.user_id,
    role: row.role as NegocioRole,
    status: row.status as NegocioMemberStatus,
    invited_by: row.invited_by,
    created_at: row.created_at,
    updated_at: row.updated_at,
    negocio: negocio ? { ...negocio, id: Number(negocio.id) } : null,
  };
}

export async function getUserMemberships(
  supabase: SupabaseClient,
  userId: string
): Promise<NegocioMembership[]> {
  const { data, error } = await supabase
    .from('negocio_members')
    .select('id, negocio_id, user_id, role, status, invited_by, created_at, updated_at, negocios(id, nombre, owner_id)')
    .eq('user_id', userId)
    .order('created_at', { ascending: true });

  if (error) {
    throw new Error(`Could not load negocio memberships: ${error.message}`);
  }

  return ((data || []) as MembershipRow[]).map(normalizeMembership);
}

export async function getActiveNegocioForUser(
  supabase: SupabaseClient,
  userId: string,
  preferredNegocioId?: number
): Promise<{ membership: NegocioMembership; memberships: NegocioMembership[] } | null> {
  const memberships = await getUserMemberships(supabase, userId);
  const activeMemberships = memberships.filter(m => m.status === 'active');

  if (activeMemberships.length === 0) return null;

  const membership = preferredNegocioId
    ? activeMemberships.find(m => m.negocio_id === preferredNegocioId) || activeMemberships[0]
    : activeMemberships[0];

  return { membership, memberships };
}

export function userHasRole(
  membership: Pick<NegocioMembership, 'role' | 'status'> | null | undefined,
  roles: NegocioRole | NegocioRole[]
): boolean {
  if (!membership || membership.status !== 'active') return false;
  const allowedRoles = Array.isArray(roles) ? roles : [roles];
  return allowedRoles.includes(membership.role);
}

export async function canAccessNegocio(
  supabase: SupabaseClient,
  userId: string,
  negocioId: number,
  roles?: NegocioRole | NegocioRole[]
): Promise<boolean> {
  const { data, error } = await supabase
    .from('negocio_members')
    .select('role, status')
    .eq('user_id', userId)
    .eq('negocio_id', negocioId)
    .eq('status', 'active')
    .maybeSingle();

  if (error || !data) return false;
  if (!roles) return true;

  return userHasRole(data as Pick<NegocioMembership, 'role' | 'status'>, roles);
}
