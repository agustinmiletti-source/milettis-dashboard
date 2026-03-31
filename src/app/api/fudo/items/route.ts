import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { z } from 'zod';

const ItemsRequestSchema = z.object({
  fecha: z.string().optional(), // YYYY-MM-DD or YYYY-MM
  mes: z.string().regex(/^\d{4}-\d{2}$/).optional(), // YYYY-MM format
});

type ItemsRequest = z.infer<typeof ItemsRequestSchema>;

/**
 * GET /api/fudo/items?fecha=2026-03-31 or ?mes=2026-03
 * Returns a breakdown of items sold from FUDO sales
 */
export async function GET(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { searchParams } = new URL(req.url);

    // Get query parameters
    const fecha = searchParams.get('fecha');
    const mes = searchParams.get('mes');

    if (!fecha && !mes) {
      return NextResponse.json(
        { error: 'Either fecha (YYYY-MM-DD) or mes (YYYY-MM) is required' },
        { status: 400 }
      );
    }

    let query = supabase
      .from('ventas_fudo')
      .select('items, monto_total, fecha_venta, fudo_ticket_id')
      .eq('negocio_id', negocioId);

    if (fecha) {
      // Filter by specific date
      const [year, month, day] = fecha.split('-').map(Number);
      const startOfDay = new Date(year, month - 1, day);
      const endOfDay = new Date(year, month - 1, day + 1);

      query = query
        .gte('fecha_venta', startOfDay.toISOString())
        .lt('fecha_venta', endOfDay.toISOString());
    } else if (mes) {
      // Filter by month
      const [year, month] = mes.split('-').map(Number);
      const nextMonth = month === 12 ? 1 : month + 1;
      const nextYear = month === 12 ? year + 1 : year;

      const startOfMonth = new Date(year, month - 1, 1);
      const endOfMonth = new Date(nextYear, nextMonth - 1, 1);

      query = query
        .gte('fecha_venta', startOfMonth.toISOString())
        .lt('fecha_venta', endOfMonth.toISOString());
    }

    const { data: sales, error } = await query.order('fecha_venta', {
      ascending: false,
    });

    if (error) {
      throw new Error(`Failed to fetch sales: ${error.message}`);
    }

    if (!sales || sales.length === 0) {
      return NextResponse.json({
        items: [],
        total: 0,
        sales_count: 0,
        detalles: [],
      });
    }

    // Aggregate items
    const itemsMap = new Map<string, { nombre: string; cantidad: number; precio_total: number }>();
    let totalAmount = 0;

    for (const sale of sales) {
      totalAmount += sale.monto_total || 0;

      if (Array.isArray(sale.items)) {
        for (const item of sale.items) {
          const key = item.nombre.toLowerCase();
          const existing = itemsMap.get(key) || {
            nombre: item.nombre,
            cantidad: 0,
            precio_total: 0,
          };

          existing.cantidad += item.cantidad || 1;
          existing.precio_total += (item.precio_unitario || 0) * (item.cantidad || 1);

          itemsMap.set(key, existing);
        }
      }
    }

    // Convert to array and sort by quantity descending
    const items = Array.from(itemsMap.values())
      .sort((a, b) => b.cantidad - a.cantidad)
      .map((item) => ({
        nombre: item.nombre,
        cantidad: item.cantidad,
        precio_total: item.precio_total,
        precio_promedio: item.cantidad > 0 ? Math.round(item.precio_total / item.cantidad) : 0,
      }));

    return NextResponse.json({
      items,
      total: totalAmount,
      sales_count: sales.length,
      detalles: {
        periodo: fecha ? `Día ${fecha}` : `Mes ${mes}`,
        items_unicos: items.length,
        total_vendido: totalAmount,
        promedio_por_venta: sales.length > 0 ? Math.round(totalAmount / sales.length) : 0,
      },
    });
  } catch (error) {
    console.error('Items error:', error);

    if (error instanceof Error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to fetch items' },
      { status: 500 }
    );
  }
}
