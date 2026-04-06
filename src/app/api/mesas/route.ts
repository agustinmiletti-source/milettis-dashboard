import { requireAuth } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';
import { MesaSchema } from '@/lib/validation';

export async function GET(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { searchParams } = new URL(req.url);
    const estado = searchParams.get('estado');

    let query = supabase
      .from('mesas')
      .select('*')
      .eq('negocio_id', negocioId)
      .order('numero');

    if (estado) {
      query = query.eq('estado', estado);
    }

    const { data, error } = await query;

    if (error) throw error;

    return NextResponse.json(data || []);
  } catch (error) {
    console.error('Error fetching mesas:', error);
    return NextResponse.json({ error: 'Error al cargar mesas' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const body = await req.json();

    // Validate request
    const validated = MesaSchema.parse(body);

    // Check if mesa number already exists
    const { data: existing } = await supabase
      .from('mesas')
      .select('id')
      .eq('negocio_id', negocioId)
      .eq('numero', validated.numero)
      .single();

    if (existing) {
      return NextResponse.json(
        { error: `Mesa ${validated.numero} ya existe` },
        { status: 400 }
      );
    }

    // Insert new mesa
    const { data, error } = await supabase
      .from('mesas')
      .insert({
        negocio_id: negocioId,
        numero: validated.numero,
        capacidad: validated.capacidad,
        estado: 'libre',
        items: [],
        total_consumido: 0,
      })
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json(data, { status: 201 });
  } catch (error: any) {
    console.error('Error creating mesa:', error);
    if (error.name === 'ZodError') {
      return NextResponse.json({ error: 'Datos inválidos' }, { status: 400 });
    }
    return NextResponse.json({ error: 'Error al crear mesa' }, { status: 500 });
  }
}
