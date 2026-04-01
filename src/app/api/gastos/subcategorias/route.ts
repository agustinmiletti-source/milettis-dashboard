import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';

/**
 * GET /api/gastos/subcategorias?categoria_id=:id
 * Returns subcategories for a given expense category
 */
export async function GET(req: NextRequest) {
  try {
    const { supabase } = await requireAuth();
    const { searchParams } = new URL(req.url);
    const categoriaId = searchParams.get('categoria_id');

    if (!categoriaId) {
      return NextResponse.json(
        { error: 'categoria_id is required' },
        { status: 400 }
      );
    }

    const { data: subcategorias, error } = await supabase
      .from('gasto_subcategorias')
      .select('*')
      .eq('gasto_categoria_id', parseInt(categoriaId))
      .order('orden', { ascending: true });

    if (error) {
      throw new Error(`Failed to fetch subcategories: ${error.message}`);
    }

    return NextResponse.json({ subcategorias: subcategorias || [] });
  } catch (error) {
    console.error('GET /api/gastos/subcategorias error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch subcategories' },
      { status: 500 }
    );
  }
}
