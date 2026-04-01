import { NextRequest, NextResponse } from 'next/server';

/**
 * GET /api/recetas/categorias
 * Returns all recipe categories
 */
export async function GET(req: NextRequest) {
  try {
    const { createSupabaseServer } = await import('@/lib/supabase-server');
    const supabase = await createSupabaseServer();

    const { data: categorias, error } = await supabase
      .from('receta_categorias')
      .select('*')
      .order('orden', { ascending: true });

    if (error) {
      throw new Error(`Failed to fetch categories: ${error.message}`);
    }

    return NextResponse.json({ categorias: categorias || [] });
  } catch (error) {
    console.error('GET /api/recetas/categorias error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch categories' },
      { status: 500 }
    );
  }
}
