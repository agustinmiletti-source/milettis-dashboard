import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';

export async function GET() {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { data } = await supabase
      .from('negocios')
      .select('onboarding_done')
      .eq('id', negocioId)
      .single();

    return NextResponse.json({ done: data?.onboarding_done === true });
  } catch {
    return NextResponse.json({ done: false });
  }
}

export async function POST() {
  try {
    const { supabase, negocioId } = await requireAuth();
    await supabase
      .from('negocios')
      .update({ onboarding_done: true })
      .eq('id', negocioId);

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}
