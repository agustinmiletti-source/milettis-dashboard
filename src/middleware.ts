import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

const PUBLIC_PATHS = ['/login', '/register', '/auth/callback', '/forgot-password', '/reset-password'];
const ACTIVE_NEGOCIO_COOKIE = 'opsbite_active_negocio_id';
const CONSULTANT_ROLES = ['consultant', 'analyst', 'admin'];
const ADVANCED_ROUTE_PREFIXES = [
  '/',
  '/agency',
  '/analytics',
  '/insumos',
  '/mezclas',
  '/recetas',
  '/resumen',
  '/reportes',
  '/notas',
];
const CLIENT_DEFAULT_ROUTE = '/cliente';

function isAdvancedRoute(pathname: string) {
  return ADVANCED_ROUTE_PREFIXES.some(prefix => (
    prefix === '/' ? pathname === '/' : pathname === prefix || pathname.startsWith(`${prefix}/`)
  ));
}

export async function middleware(request: NextRequest) {
  const isPublicPath = PUBLIC_PATHS.some(p => request.nextUrl.pathname.startsWith(p));
  const isApiPath = request.nextUrl.pathname.startsWith('/api/');

  if (isPublicPath || isApiPath) {
    return NextResponse.next();
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return request.cookies.getAll(); },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Refresh session
  const { data: { user } } = await supabase.auth.getUser();

  // If not logged in and trying to access protected page, redirect to login
  if (!user) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    return NextResponse.redirect(url);
  }

  if (isAdvancedRoute(request.nextUrl.pathname)) {
    const preferredNegocioId = Number(request.cookies.get(ACTIVE_NEGOCIO_COOKIE)?.value);
    let activeRole: string | undefined;

    if (Number.isInteger(preferredNegocioId) && preferredNegocioId > 0) {
      const { data: preferredMembership } = await supabase
        .from('negocio_members')
        .select('role')
        .eq('user_id', user.id)
        .eq('status', 'active')
        .eq('negocio_id', preferredNegocioId)
        .maybeSingle();

      activeRole = preferredMembership?.role;
    }

    if (!activeRole) {
      const { data: memberships } = await supabase
        .from('negocio_members')
        .select('role')
        .eq('user_id', user.id)
        .eq('status', 'active')
        .order('created_at', { ascending: true })
        .limit(1);

      activeRole = memberships?.[0]?.role;
    }

    if (!CONSULTANT_ROLES.includes(activeRole || '')) {
      const url = request.nextUrl.clone();
      url.pathname = CLIENT_DEFAULT_ROUTE;
      return NextResponse.redirect(url);
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
};
