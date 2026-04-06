import { requireAuth } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';
import { ImpresadSchema } from '@/lib/validation';

export async function GET(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();

    const { data, error } = await supabase
      .from('impresoras_config')
      .select('*')
      .eq('negocio_id', negocioId)
      .order('nombre');

    if (error) throw error;

    return NextResponse.json(data || []);
  } catch (error) {
    console.error('Error fetching impresoras:', error);
    return NextResponse.json({ error: 'Error al cargar impresoras' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const body = await req.json();

    // Validate request
    const validated = ImpresadSchema.parse(body);

    // Check if impresora name already exists
    const { data: existing } = await supabase
      .from('impresoras_config')
      .select('id')
      .eq('negocio_id', negocioId)
      .eq('nombre', validated.nombre)
      .single();

    if (existing) {
      return NextResponse.json(
        { error: `Impresora "${validated.nombre}" ya existe` },
        { status: 400 }
      );
    }

    // Insert new impresora
    const { data, error } = await supabase
      .from('impresoras_config')
      .insert({
        negocio_id: negocioId,
        nombre: validated.nombre,
        tipo: validated.tipo,
        puerto_usb: validated.puerto_usb || null,
        ip_red: validated.ip_red || null,
        puerto_red: validated.puerto_red || 9100,
        activa: true,
      })
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json(
      { ...data, conectada: false, message: 'Impresora registrada. Haz un test para verificar la conexión.' },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('Error creating impresora:', error);
    if (error.name === 'ZodError') {
      return NextResponse.json(
        { error: error.errors[0].message || 'Datos inválidos' },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: 'Error al crear impresora' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'ID requerido' }, { status: 400 });
    }

    const impresora_id = parseInt(id);
    if (isNaN(impresora_id)) {
      return NextResponse.json({ error: 'ID inválido' }, { status: 400 });
    }

    const { error } = await supabase
      .from('impresoras_config')
      .delete()
      .eq('negocio_id', negocioId)
      .eq('id', impresora_id);

    if (error) throw error;

    return NextResponse.json({ success: true, message: 'Impresora eliminada' });
  } catch (error) {
    console.error('Error deleting impresora:', error);
    return NextResponse.json({ error: 'Error al eliminar impresora' }, { status: 500 });
  }
}
