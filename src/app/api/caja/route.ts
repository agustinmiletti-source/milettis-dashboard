import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';

type SB = Awaited<ReturnType<typeof requireAuth>>['supabase'];

const hoyISO = () => new Date().toISOString().substring(0, 10);
const intMonto = (v: unknown) => Math.max(0, Math.round(Number(v) || 0));

// Suma de ventas de un día (total y solo efectivo).
async function ventasDelDia(supabase: SB, negocioId: number, fecha: string) {
  const { data } = await supabase
    .from('ventas')
    .select('monto_total, metodo_pago')
    .eq('negocio_id', negocioId)
    .eq('fecha_venta', fecha);
  const rows = (data || []) as { monto_total: number; metodo_pago: string | null }[];
  const efectivo = rows.filter(r => r.metodo_pago === 'Efectivo').reduce((s, r) => s + (r.monto_total || 0), 0);
  const total = rows.reduce((s, r) => s + (r.monto_total || 0), 0);
  return { efectivo, total };
}

// GET: caja abierta (si hay) + efectivo/total del día + historial de cierres.
export async function GET() {
  try {
    const { supabase, negocioId } = await requireAuth();

    const { data: abierta } = await supabase
      .from('cierres_caja')
      .select('*')
      .eq('negocio_id', negocioId)
      .eq('estado', 'abierto')
      .order('id', { ascending: false })
      .limit(1)
      .maybeSingle();

    const fecha = abierta?.fecha || hoyISO();
    const { efectivo, total } = await ventasDelDia(supabase, negocioId, fecha);

    const { data: historial } = await supabase
      .from('cierres_caja')
      .select('*')
      .eq('negocio_id', negocioId)
      .eq('estado', 'cerrado')
      .order('cerrado_at', { ascending: false })
      .limit(10);

    return NextResponse.json({
      cajaAbierta: abierta || null,
      ventasEfectivo: efectivo,
      totalVentas: total,
      historial: historial || [],
    });
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}

// POST: abrir caja con un fondo inicial.
export async function POST(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const body = await req.json();

    const { data: yaAbierta } = await supabase
      .from('cierres_caja')
      .select('id')
      .eq('negocio_id', negocioId)
      .eq('estado', 'abierto')
      .limit(1)
      .maybeSingle();
    if (yaAbierta) {
      return NextResponse.json({ error: 'Ya hay una caja abierta. Cerrala primero.' }, { status: 400 });
    }

    const fecha = typeof body.fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.fecha) ? body.fecha : hoyISO();

    const { data, error } = await supabase
      .from('cierres_caja')
      .insert({
        negocio_id: negocioId,
        fecha,
        fondo_inicial: intMonto(body.fondo_inicial),
        estado: 'abierto',
      })
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}

// PUT: cerrar la caja abierta (arqueo).
export async function PUT(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const body = await req.json();

    const { data: abierta } = await supabase
      .from('cierres_caja')
      .select('*')
      .eq('negocio_id', negocioId)
      .eq('estado', 'abierto')
      .order('id', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!abierta) {
      return NextResponse.json({ error: 'No hay ninguna caja abierta' }, { status: 400 });
    }

    const { efectivo, total } = await ventasDelDia(supabase, negocioId, abierta.fecha);
    const retiros = intMonto(body.retiros);
    const contado = intMonto(body.efectivo_contado);
    const esperado = Number(abierta.fondo_inicial) + efectivo - retiros;
    const diferencia = contado - esperado;

    const { data, error } = await supabase
      .from('cierres_caja')
      .update({
        estado: 'cerrado',
        cerrado_at: new Date().toISOString(),
        ventas_efectivo: efectivo,
        total_ventas: total,
        retiros,
        efectivo_esperado: esperado,
        efectivo_contado: contado,
        diferencia,
        notas: typeof body.notas === 'string' ? body.notas : '',
      })
      .eq('id', abierta.id)
      .eq('negocio_id', negocioId)
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}
