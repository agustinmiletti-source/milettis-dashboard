import { requireAuth } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { searchParams } = new URL(req.url);
    const tipo = searchParams.get('tipo') || 'diario';

    // Get current date
    const now = new Date();
    const hoy = now.toISOString().split('T')[0];
    let fechaInicio = hoy;

    // Determine date range based on tipo
    if (tipo === 'semanal') {
      const hace7dias = new Date(now);
      hace7dias.setDate(hace7dias.getDate() - 7);
      fechaInicio = hace7dias.toISOString().split('T')[0];
    } else if (tipo === 'mensual') {
      fechaInicio = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
    }

    // Get sales from ventas table
    const { data: ventas, error } = await supabase
      .from('ventas')
      .select('fecha_hora, monto_total')
      .eq('negocio_id', negocioId)
      .gte('fecha_hora', `${fechaInicio}T00:00:00`)
      .lte('fecha_hora', `${hoy}T23:59:59`);

    if (error) throw error;

    // Group by hour
    const ventasPorHora: Record<string, number> = {};

    // Initialize all hours
    for (let i = 0; i < 24; i++) {
      const hora = String(i).padStart(2, '0') + ':00';
      ventasPorHora[hora] = 0;
    }

    // Aggregate sales by hour
    if (ventas && ventas.length > 0) {
      ventas.forEach((venta: any) => {
        const fecha = new Date(venta.fecha_hora);
        const hora = String(fecha.getHours()).padStart(2, '0') + ':00';
        ventasPorHora[hora] = (ventasPorHora[hora] || 0) + (venta.monto_total || 0);
      });
    }

    // Format response
    const resultado = Object.entries(ventasPorHora).map(([hora, venta]) => ({
      hora,
      venta: Math.round(venta),
    }));

    return NextResponse.json(resultado);
  } catch (error) {
    console.error('Error fetching ventas por hora:', error);
    return NextResponse.json([], { status: 200 }); // Return empty array on error
  }
}
