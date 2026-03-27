import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { requireAuth } from '@/lib/auth';

// Create a Supabase client using an explicit access token (for post-registration)
function createSupabaseWithToken(accessToken: string) {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { global: { headers: { Authorization: `Bearer ${accessToken}` } } }
  );
}

export async function POST(req: NextRequest) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let supabase: any;
    let negocioId: number;

    // Try explicit token first (from registration), then fall back to cookies
    const authHeader = req.headers.get('authorization');
    if (authHeader?.startsWith('Bearer ')) {
      const token = authHeader.slice(7);
      supabase = createSupabaseWithToken(token);

      // Get user from token
      const { data: { user }, error: userError } = await supabase.auth.getUser(token);
      if (userError || !user) {
        return NextResponse.json({ error: 'Invalid token', details: userError?.message }, { status: 401 });
      }

      // Find or create negocio
      const { data: existingNegocio } = await supabase
        .from('negocios')
        .select('id')
        .eq('owner_id', user.id)
        .single();

      if (existingNegocio) {
        negocioId = existingNegocio.id;
      } else {
        // Get business name from request body if available
        let nombreNegocio = 'Mi Negocio';
        try {
          const body = await req.clone().json();
          if (body?.nombreNegocio) nombreNegocio = body.nombreNegocio;
        } catch { /* no body */ }

        const { data: newNegocio, error: negError } = await supabase
          .from('negocios')
          .insert({ nombre: nombreNegocio, owner_id: user.id })
          .select()
          .single();

        if (negError || !newNegocio) {
          return NextResponse.json({ error: 'Could not create negocio', details: negError?.message }, { status: 500 });
        }
        negocioId = newNegocio.id;
      }
    } else {
      // Fall back to cookie-based auth
      const auth = await requireAuth();
      supabase = auth.supabase as unknown as ReturnType<typeof createClient>;
      negocioId = auth.negocioId;
    }

    // Check if already seeded
    const { data: existingInsumos } = await supabase.from('insumos').select('id').eq('negocio_id', negocioId).limit(1);
    if (existingInsumos && existingInsumos.length > 0) {
      return NextResponse.json({ message: 'Already seeded' });
    }

    // Create categories
    const catNames = [
      { nombre: 'Harinas y Secos', emoji: '🌾' },
      { nombre: 'Lacteos', emoji: '🥛' },
      { nombre: 'Huevos', emoji: '🥚' },
      { nombre: 'Carnes y Fiambres', emoji: '🍖' },
      { nombre: 'Verduras y Frutas', emoji: '🥕' },
      { nombre: 'Aceites y Condimentos', emoji: '🫙' },
      { nombre: 'Envases', emoji: '📦' },
    ];

    const { data: existingCats } = await supabase.from('categorias').select('*').eq('negocio_id', negocioId);
    const catMap: Record<string, number> = {};

    if (existingCats && existingCats.length > 0) {
      for (const c of existingCats) catMap[c.nombre] = c.id;
    } else {
      const { data: cats, error: catError } = await supabase.from('categorias')
        .insert(catNames.map(c => ({ ...c, negocio_id: negocioId })))
        .select();
      if (catError) return NextResponse.json({ error: 'Error creating categories', details: catError.message }, { status: 500 });
      for (const c of cats!) catMap[c.nombre] = c.id;
    }

    // Ensure all categories exist
    for (const cn of catNames) {
      if (!catMap[cn.nombre]) {
        const { data: newCat } = await supabase.from('categorias')
          .insert({ nombre: cn.nombre, emoji: cn.emoji, negocio_id: negocioId })
          .select().single();
        if (newCat) catMap[cn.nombre] = newCat.id;
      }
    }

    // Generic gastronomy insumos
    const insumosData: [string, string, string, number, string, number][] = [
      ['Harinas y Secos', 'Harina 000', 'Bolsa 1 kg', 1, 'kg', 1200],
      ['Harinas y Secos', 'Harina integral', 'Bolsa 1 kg', 1, 'kg', 1800],
      ['Harinas y Secos', 'Harina de arroz', 'Bolsa 1 kg', 1, 'kg', 2500],
      ['Harinas y Secos', 'Almidon de maiz', 'Bolsa 1 kg', 1, 'kg', 1600],
      ['Harinas y Secos', 'Azucar', 'Bolsa 1 kg', 1, 'kg', 1200],
      ['Harinas y Secos', 'Sal fina', 'Paquete 500 g', 500, 'g', 600],
      ['Harinas y Secos', 'Levadura seca', 'Sobre 100 g', 100, 'g', 1800],
      ['Harinas y Secos', 'Polvo de hornear', 'Lata 200 g', 200, 'g', 1500],
      ['Harinas y Secos', 'Cacao en polvo', 'Paquete 200 g', 200, 'g', 3200],
      ['Harinas y Secos', 'Avena arrollada', 'Paquete 500 g', 500, 'g', 1400],
      ['Lacteos', 'Manteca', 'Pan 200 g', 200, 'g', 2800],
      ['Lacteos', 'Leche entera', 'Sachet 1 litro', 1, 'l', 1500],
      ['Lacteos', 'Crema de leche', 'Brick 200 ml', 200, 'ml', 2200],
      ['Lacteos', 'Queso crema', 'Pote 300 g', 300, 'g', 3500],
      ['Lacteos', 'Queso rallado', 'Paquete 100 g', 100, 'g', 2000],
      ['Lacteos', 'Dulce de leche', 'Pote 400 g', 400, 'g', 3600],
      ['Lacteos', 'Yogur natural', 'Pote 190 g', 190, 'g', 1200],
      ['Huevos', 'Huevo', 'Maple x 30 u', 30, 'u', 6000],
      ['Carnes y Fiambres', 'Jamon cocido', 'Por kg', 1, 'kg', 12000],
      ['Carnes y Fiambres', 'Queso en fetas', 'Paquete 150 g', 150, 'g', 3200],
      ['Carnes y Fiambres', 'Carne picada', 'Por kg', 1, 'kg', 8500],
      ['Carnes y Fiambres', 'Pechuga de pollo', 'Por kg', 1, 'kg', 7500],
      ['Verduras y Frutas', 'Tomate', 'Por kg', 1, 'kg', 3000],
      ['Verduras y Frutas', 'Cebolla', 'Por kg', 1, 'kg', 1500],
      ['Verduras y Frutas', 'Morron', 'Por kg', 1, 'kg', 5000],
      ['Verduras y Frutas', 'Zanahoria', 'Por kg', 1, 'kg', 2000],
      ['Verduras y Frutas', 'Limon', 'Por unidad', 1, 'u', 500],
      ['Verduras y Frutas', 'Manzana', 'Por kg', 1, 'kg', 3500],
      ['Verduras y Frutas', 'Banana', 'Por kg', 1, 'kg', 2500],
      ['Aceites y Condimentos', 'Aceite girasol', 'Botella 900 ml', 900, 'ml', 2800],
      ['Aceites y Condimentos', 'Aceite de oliva', 'Botella 500 ml', 500, 'ml', 6500],
      ['Aceites y Condimentos', 'Miel', 'Frasco 500 g', 500, 'g', 5000],
      ['Aceites y Condimentos', 'Esencia de vainilla', 'Frasco 60 ml', 60, 'ml', 1800],
      ['Aceites y Condimentos', 'Canela', 'Sobre 25 g', 25, 'g', 800],
      ['Aceites y Condimentos', 'Oregano', 'Sobre 25 g', 25, 'g', 500],
      ['Aceites y Condimentos', 'Chocolate cobertura', 'Tableta 1 kg', 1, 'kg', 12000],
      ['Aceites y Condimentos', 'Dulce de membrillo', 'Barra 500 g', 500, 'g', 2500],
      ['Envases', 'Bolsa de papel', 'Paquete x 100 u', 100, 'u', 3500],
      ['Envases', 'Caja individual', 'Unidad', 1, 'u', 350],
      ['Envases', 'Bandeja descartable', 'Paquete x 25 u', 25, 'u', 2800],
      ['Envases', 'Film transparente', 'Rollo', 1, 'u', 3200],
      ['Envases', 'Papel manteca', 'Rollo', 1, 'u', 2500],
    ];

    const insumosToInsert = insumosData.map(([cat, nombre, pres, cant, uni, precio]) => ({
      categoria_id: catMap[cat],
      nombre,
      presentacion: pres,
      cantidad: cant,
      unidad: uni,
      precio_presentacion: precio,
      proveedor: '',
      notas: '',
      es_mezcla: false,
      negocio_id: negocioId,
      updated_at: new Date().toISOString(),
    }));

    const { data: insumos, error: insError } = await supabase.from('insumos').insert(insumosToInsert).select();
    if (insError) return NextResponse.json({ error: 'Error creating insumos', details: insError.message }, { status: 500 });

    const insMap: Record<string, number> = {};
    for (const i of insumos!) insMap[i.nombre] = i.id;

    // Sample recipes
    const recetasData = [
      { nombre: 'Medialunas', envase: 0, otros: 0, venta: 5000, rinde: 12, vendDia: 3, ings: [
        ['Harina 000', 500, 'g'], ['Manteca', 200, 'g'], ['Azucar', 80, 'g'],
        ['Levadura seca', 10, 'g'], ['Huevo', 2, 'u'], ['Leche entera', 100, 'ml'],
        ['Sal fina', 5, 'g'], ['Esencia de vainilla', 5, 'ml'],
      ] as [string, number, string][] },
      { nombre: 'Budin de limon', envase: 350, otros: 0, venta: 8000, rinde: 1, vendDia: 2, ings: [
        ['Harina 000', 250, 'g'], ['Azucar', 200, 'g'], ['Huevo', 3, 'u'],
        ['Manteca', 100, 'g'], ['Leche entera', 100, 'ml'], ['Limon', 2, 'u'],
        ['Polvo de hornear', 10, 'g'],
      ] as [string, number, string][] },
      { nombre: 'Tarta de jamon y queso', envase: 0, otros: 0, venta: 12000, rinde: 8, vendDia: 1, ings: [
        ['Harina 000', 300, 'g'], ['Manteca', 150, 'g'], ['Huevo', 3, 'u'],
        ['Jamon cocido', 200, 'g'], ['Queso crema', 200, 'g'], ['Queso rallado', 50, 'g'],
        ['Sal fina', 5, 'g'],
      ] as [string, number, string][] },
      { nombre: 'Brownie', envase: 0, otros: 0, venta: 6000, rinde: 12, vendDia: 2, ings: [
        ['Chocolate cobertura', 200, 'g'], ['Manteca', 100, 'g'], ['Azucar', 150, 'g'],
        ['Huevo', 3, 'u'], ['Harina 000', 80, 'g'], ['Cacao en polvo', 30, 'g'],
      ] as [string, number, string][] },
    ];

    for (const r of recetasData) {
      const { data: receta } = await supabase.from('recetas').insert({
        nombre: r.nombre,
        costo_envase: r.envase,
        otros_costos: r.otros,
        precio_venta: r.venta,
        unidades_rinde: r.rinde,
        unidades_vendidas_dia: r.vendDia,
        negocio_id: negocioId,
      }).select().single();

      if (!receta) continue;

      const ingredientes = r.ings
        .filter(([name]) => insMap[name])
        .map(([name, cant, uni]) => ({
          receta_id: receta.id,
          insumo_id: insMap[name],
          cantidad: cant,
          unidad: uni,
          negocio_id: negocioId,
        }));

      if (ingredientes.length > 0) {
        await supabase.from('receta_ingredientes').insert(ingredientes);
      }
    }

    // Seed gastos categories
    const { data: existingGastosCats } = await supabase.from('gastos_categorias').select('id').eq('negocio_id', negocioId).limit(1);
    if (!existingGastosCats || existingGastosCats.length === 0) {
      await supabase.from('gastos_categorias').insert([
        { nombre: 'Alquiler', emoji: '🏠', orden: 1, negocio_id: negocioId },
        { nombre: 'Seguro', emoji: '🛡️', orden: 2, negocio_id: negocioId },
        { nombre: 'Luz', emoji: '💡', orden: 3, negocio_id: negocioId },
        { nombre: 'Gas', emoji: '🔥', orden: 4, negocio_id: negocioId },
        { nombre: 'Agua', emoji: '💧', orden: 5, negocio_id: negocioId },
        { nombre: 'Internet / Telefono', emoji: '📶', orden: 6, negocio_id: negocioId },
        { nombre: 'Sueldos', emoji: '👷', orden: 7, negocio_id: negocioId },
        { nombre: 'Impuestos / Monotributo', emoji: '🏛️', orden: 8, negocio_id: negocioId },
        { nombre: 'Mantenimiento', emoji: '🔧', orden: 9, negocio_id: negocioId },
        { nombre: 'Transporte / Delivery', emoji: '🚚', orden: 10, negocio_id: negocioId },
        { nombre: 'Limpieza', emoji: '🧹', orden: 11, negocio_id: negocioId },
        { nombre: 'Marketing / Publicidad', emoji: '📣', orden: 12, negocio_id: negocioId },
        { nombre: 'Otros', emoji: '📋', orden: 13, negocio_id: negocioId },
      ]);
    }

    // Seed ingresos categories
    const { data: existingIngresosCats } = await supabase.from('ingresos_categorias').select('id').eq('negocio_id', negocioId).limit(1);
    if (!existingIngresosCats || existingIngresosCats.length === 0) {
      await supabase.from('ingresos_categorias').insert([
        { nombre: 'Ventas en Local', emoji: '🏪', orden: 1, negocio_id: negocioId },
        { nombre: 'Delivery Apps', emoji: '📱', orden: 2, negocio_id: negocioId },
        { nombre: 'Ventas por WhatsApp', emoji: '💬', orden: 3, negocio_id: negocioId },
        { nombre: 'Ventas Mayoristas', emoji: '📦', orden: 4, negocio_id: negocioId },
        { nombre: 'Otros Ingresos', emoji: '📋', orden: 5, negocio_id: negocioId },
      ]);
    }

    return NextResponse.json({
      message: 'Database seeded successfully',
      stats: { categorias: Object.keys(catMap).length, insumos: insumosData.length, recetas: recetasData.length }
    });
  } catch (e) {
    return NextResponse.json({ error: 'Setup failed', details: String(e) }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({ message: 'Use POST /api/setup to seed the database (requires authentication)' });
}
