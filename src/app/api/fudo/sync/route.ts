import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { z } from 'zod';

const SyncRequestSchema = z.object({
  mes: z.string().regex(/^\d{4}-\d{2}$/), // YYYY-MM format
  fuerza_resync: z.boolean().optional().default(false),
});

type SyncRequest = z.infer<typeof SyncRequestSchema>;

/**
 * POST /api/fudo/sync
 * Synchronizes unsynchronized FUDO sales to ingresos_mensuales
 * Groups ventas_fudo by month and creates/updates income entries
 */
export async function POST(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();

    // Parse request
    const body = await req.json();
    const { mes, fuerza_resync } = SyncRequestSchema.parse(body);

    // Extract year and month
    const [year, month] = mes.split('-').map(Number);

    // Get unsynchronized sales for the month
    let query = supabase
      .from('ventas_fudo')
      .select('*')
      .eq('negocio_id', negocioId)
      .gte('fecha_venta', `${mes}-01`)
      .lt('fecha_venta', `${year}-${month === 12 ? '01' : String(month + 1).padStart(2, '0')}-01`);

    // If not forcing resync, only get unsynchronized sales
    if (!fuerza_resync) {
      query = query.eq('sincronizado_a_ingresos', false);
    }

    const { data: sales, error: fetchError } = await query;

    if (fetchError) {
      throw new Error(`Failed to fetch sales: ${fetchError.message}`);
    }

    if (!sales || sales.length === 0) {
      return NextResponse.json({
        sincronizadas: 0,
        monto_total: 0,
        detalles: [],
        mensaje: 'No sales found for this month',
      });
    }

    // Calculate total
    const monto_total = sales.reduce((sum, sale) => sum + sale.monto_total, 0);

    // Get or create FUDO income category
    const { data: category, error: catError } = await supabase
      .from('ingresos_categorias')
      .select('id')
      .eq('negocio_id', negocioId)
      .eq('nombre', 'FUDO')
      .maybeSingle();

    if (catError || !category) {
      return NextResponse.json(
        { error: 'FUDO income category not found' },
        { status: 500 }
      );
    }

    // Check if income entry already exists for this month
    const { data: existing, error: existingError } = await supabase
      .from('ingresos_mensuales')
      .select('id')
      .eq('negocio_id', negocioId)
      .eq('ingreso_categoria_id', category.id)
      .eq('mes', mes)
      .maybeSingle();

    if (existingError) {
      throw new Error(`Failed to check existing entry: ${existingError.message}`);
    }

    // Upsert income entry
    if (existing) {
      // Update existing
      const { error: updateError } = await supabase
        .from('ingresos_mensuales')
        .update({
          monto: monto_total,
          updated_at: new Date().toISOString(),
        })
        .eq('id', existing.id)
        .eq('negocio_id', negocioId);

      if (updateError) {
        throw new Error(`Failed to update income: ${updateError.message}`);
      }
    } else {
      // Create new
      const { error: insertError } = await supabase
        .from('ingresos_mensuales')
        .insert({
          negocio_id: negocioId,
          ingreso_categoria_id: category.id,
          mes,
          monto: monto_total,
          notas: `Sincronizado desde FUDO (${sales.length} tickets)`,
        });

      if (insertError) {
        throw new Error(`Failed to insert income: ${insertError.message}`);
      }
    }

    // Mark sales as synchronized
    const { error: markError } = await supabase
      .from('ventas_fudo')
      .update({
        sincronizado_a_ingresos: true,
        updated_at: new Date().toISOString(),
      })
      .in('id', sales.map((s) => s.id))
      .eq('negocio_id', negocioId);

    if (markError) {
      throw new Error(`Failed to mark sales as synchronized: ${markError.message}`);
    }

    return NextResponse.json({
      sincronizadas: sales.length,
      monto_total,
      detalles: sales.map((s) => ({
        ticket_id: s.fudo_ticket_id,
        monto: s.monto_total,
        items_count: Array.isArray(s.items) ? s.items.length : 0,
      })),
      mensaje: `Successfully synchronized ${sales.length} sales from FUDO`,
    });
  } catch (error) {
    console.error('Sync error:', error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid request', details: error.errors },
        { status: 400 }
      );
    }

    if (error instanceof Error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { error: 'Synchronization failed' },
      { status: 500 }
    );
  }
}
