import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { requireAuth } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let supabase: any;
    let userId: string;
    let nombreNegocio = 'Mi Negocio';

    // Try to get body
    try {
      const body = await req.json();
      if (body?.nombreNegocio) nombreNegocio = body.nombreNegocio;
    } catch { /* no body */ }

    // Try explicit token first (from registration), then fall back to cookies
    const authHeader = req.headers.get('authorization');
    if (authHeader?.startsWith('Bearer ')) {
      const token = authHeader.slice(7);
      supabase = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        { global: { headers: { Authorization: `Bearer ${token}` } } }
      );
      const { data: { user }, error: userError } = await supabase.auth.getUser(token);
      if (userError || !user) {
        return NextResponse.json({ error: 'Invalid token', details: userError?.message }, { status: 401 });
      }
      userId = user.id;
    } else {
      const auth = await requireAuth();
      supabase = auth.supabase;
      userId = auth.userId;
    }

    // Call the database function that bypasses RLS
    const { data, error } = await supabase.rpc('seed_new_user', {
      p_user_id: userId,
      p_negocio_name: nombreNegocio,
    });

    if (error) {
      return NextResponse.json({ error: 'Seed failed', details: error.message }, { status: 500 });
    }

    return NextResponse.json(data || { message: 'Seeded' });
  } catch (e) {
    return NextResponse.json({ error: 'Setup failed', details: String(e) }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({ message: 'Use POST /api/setup to seed the database' });
}
