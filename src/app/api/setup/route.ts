import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';

export async function POST() {
  try {
    const { supabase, negocioId } = await requireAuth();

    // Check if insumos already exist (not just categories)
    const { data: existingInsumos } = await supabase.from('insumos').select('id').eq('negocio_id', negocioId).limit(1);
    if (existingInsumos && existingInsumos.length > 0) {
      return NextResponse.json({ message: 'Already seeded' });
    }

    // Get or create categories
    const catNames = [
      { nombre: 'Harinas y Secos', emoji: '🌾' },
      { nombre: 'Lácteos', emoji: '🥛' },
      { nombre: 'Huevos', emoji: '🥚' },
      { nombre: 'Carnes y Fiambres', emoji: '🍖' },
      { nombre: 'Verduras y Frutas', emoji: '🥕' },
      { nombre: 'Aceites y Condimentos', emoji: '🫙' },
      { nombre: 'Envases', emoji: '📦' },
      { nombre: 'Mezclas y Bases', emoji: '🧪' },
    ];

    const { data: existingCats } = await supabase.from('categorias').select('*').eq('negocio_id', negocioId);
    const catMap: Record<string, number> = {};

    if (existingCats && existingCats.length > 0) {
      // Use existing categories
      for (const c of existingCats) catMap[c.nombre] = c.id;
    } else {
      // Create categories
      const { data: cats, error: catError } = await supabase.from('categorias')
        .insert(catNames.map(c => ({ ...c, negocio_id: negocioId })))
        .select();
      if (catError) return NextResponse.json({ error: 'Error creating categories', details: catError }, { status: 500 });
      for (const c of cats!) catMap[c.nombre] = c.id;
    }

    // Check we have all needed categories
    for (const cn of catNames) {
      if (!catMap[cn.nombre]) {
        const { data: newCat } = await supabase.from('categorias')
          .insert({ nombre: cn.nombre, emoji: cn.emoji, negocio_id: negocioId })
          .select().single();
        if (newCat) catMap[cn.nombre] = newCat.id;
      }
    }

    // Seed insumos
    const insumosData: [string, string, string, number, string, number][] = [
      ['Harinas y Secos','Harina de arroz','Bolsa 1 kg',25,'kg',32500],
      ['Harinas y Secos','Almidon','Bolsa 1 kg',25,'kg',42604],
      ['Harinas y Secos','Azúcar','Bolsa 500 g',1000,'g',1000],
      ['Harinas y Secos','Sal fina','Paquete 500 g',500,'g',0],
      ['Harinas y Secos','Levadura seca','Sobre 500 g',500,'g',9000],
      ['Harinas y Secos','Sarraceno','Bolsa 1 kg',1,'kg',8300],
      ['Harinas y Secos','Polvo de hornear','Bolsa 1 kg',1,'kg',6100],
      ['Harinas y Secos','Cacao en polvo','Paquete 200 g',200,'g',0],
      ['Harinas y Secos','Goma Xantica','Bolsa 1 kg',1,'kg',18450],
      ['Harinas y Secos','Psyllium','Bolsa 100 g',200,'g',4904],
      ['Harinas y Secos','Mandioca','Bolsa 1 kg',25,'kg',45000],
      ['Lácteos','Manteca','Paquete 5 kg',5,'kg',65000],
      ['Lácteos','Leche entera','Sachet 1 litro',1,'l',1500],
      ['Lácteos','Queso crema','Pote 1 kg',3.5,'kg',36700],
      ['Lácteos','Queso cremoso','Horma 1 kg',1,'kg',0],
      ['Lácteos','Queso rallado','Paquete 100 g',100,'g',0],
      ['Lácteos','Ricota','Pote 500 g',500,'g',0],
      ['Lácteos','Yogur natural','Pote 190 g',190,'g',0],
      ['Lácteos','Dulce de leche','Pote 400 g',400,'g',0],
      ['Huevos','Huevo','Maple x 30 u',30,'u',6000],
      ['Huevos','Clara de huevo','Unidad',1,'u',0],
      ['Carnes y Fiambres','Pechuga de pollo','Por kg',1,'kg',0],
      ['Carnes y Fiambres','Muslo de pollo','Por kg',1,'kg',0],
      ['Carnes y Fiambres','Carne picada','Por kg',1,'kg',0],
      ['Carnes y Fiambres','Jamón cocido','Por kg',1,'kg',0],
      ['Carnes y Fiambres','Queso en fetas','Paquete 150 g',150,'g',0],
      ['Carnes y Fiambres','Salchicha','Paquete 500 g',500,'g',0],
      ['Verduras y Frutas','Tomate','Por kg',1,'kg',0],
      ['Verduras y Frutas','Cebolla','Por kg',1,'kg',0],
      ['Verduras y Frutas','Lechuga','Unidad',1,'u',0],
      ['Verduras y Frutas','Zanahoria','Por kg',1,'kg',0],
      ['Verduras y Frutas','Morrón','Por kg',1,'kg',0],
      ['Verduras y Frutas','Zapallo','Por kg',1,'kg',0],
      ['Verduras y Frutas','Limón','Por unidad',1,'u',500],
      ['Verduras y Frutas','Manzana','Por kg',1,'kg',0],
      ['Aceites y Condimentos','Aceite girasol','Botella 1,5 ml',1500,'ml',5000],
      ['Aceites y Condimentos','Aceite de oliva','Botella 500 ml',500,'ml',0],
      ['Aceites y Condimentos','Miel','Frasco 250 g',250,'g',3000],
      ['Aceites y Condimentos','Esencia de vainilla','Frasco 60 ml',60,'ml',0],
      ['Aceites y Condimentos','Orégano','Sobrecito 25 g',25,'g',0],
      ['Aceites y Condimentos','Pimienta','Sobre 50 g',50,'g',0],
      ['Aceites y Condimentos','Almendras','Bolsa 100 g',100,'g',8000],
      ['Aceites y Condimentos','Cerezas','Frasco',330,'g',7000],
      ['Aceites y Condimentos','Mayonesa','Paquete 1 kg',1000,'g',2000],
      ['Envases','Bolsa de panadería','Paquete x 100 u',100,'u',0],
      ['Envases','Caja individual','Unidad',1,'u',0],
      ['Envases','Bandeja descartable','Paquete x 25 u',25,'u',0],
      ['Envases','Film/Papel manteca','Rollo',1,'u',0],
      ['Envases','Papel madera','Hoja',1,'u',0],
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
    if (insError) return NextResponse.json({ error: 'Error creating insumos', details: insError }, { status: 500 });

    const insMap: Record<string, number> = {};
    for (const i of insumos!) insMap[i.nombre] = i.id;

    // Premezcla
    const almidonPrecioG = 42604 / 25 / 1000;
    const harinaPrecioG = 32500 / 25 / 1000;
    const mandiocaPrecioG = 45000 / 25 / 1000;
    const totalCosto = 4000 * almidonPrecioG + 3000 * harinaPrecioG + 2000 * mandiocaPrecioG;
    const costoPorG = totalCosto / 9000;

    const { data: premezclaIns } = await supabase.from('insumos').insert({
      categoria_id: catMap['Mezclas y Bases'],
      nombre: 'Premezcla',
      presentacion: 'Por kg (mezcla)',
      cantidad: 1,
      unidad: 'kg',
      precio_presentacion: costoPorG,
      proveedor: '',
      notas: '',
      es_mezcla: true,
      negocio_id: negocioId,
      updated_at: new Date().toISOString(),
    }).select().single();

    insMap['Premezcla'] = premezclaIns!.id;

    const { data: mezcla } = await supabase.from('mezclas').insert({
      nombre: 'Premezcla',
      insumo_id: premezclaIns!.id,
      negocio_id: negocioId,
    }).select().single();

    await supabase.from('mezcla_componentes').insert([
      { mezcla_id: mezcla!.id, insumo_id: insMap['Almidon'], gramos: 4000, negocio_id: negocioId },
      { mezcla_id: mezcla!.id, insumo_id: insMap['Harina de arroz'], gramos: 3000, negocio_id: negocioId },
      { mezcla_id: mezcla!.id, insumo_id: insMap['Mandioca'], gramos: 2000, negocio_id: negocioId },
    ]);

    // Recetas
    const recetasData: { nombre: string; envase: number; otros: number; venta: number; rinde: number; vendDia: number; ings: [string, number, string][] }[] = [
      { nombre: 'Rosca de Pascua', envase: 0, otros: 0, venta: 17000, rinde: 1, vendDia: 0, ings: [
        ['Premezcla',290,'g'],['Azúcar',1000,'g'],['Polvo de hornear',2,'g'],
        ['Goma Xantica',2,'g'],['Psyllium',7,'g'],['Levadura seca',10,'g'],
        ['Queso crema',40,'g'],['Huevo',2,'u'],['Leche entera',130,'g'],
        ['Limón',1,'u'],['Miel',10,'g'],['Manteca',60,'g'],
        ['Almendras',10,'g'],['Cerezas',20,'g'],
      ]},
      { nombre: 'Pepas', envase: 0, otros: 0, venta: 0, rinde: 1, vendDia: 0, ings: [
        ['Premezcla',250,'g'],['Goma Xantica',4,'g'],['Polvo de hornear',4,'g'],
        ['Sal fina',2,'g'],['Azúcar',125,'g'],['Manteca',125,'g'],
        ['Huevo',1,'u'],['Esencia de vainilla',5,'g'],
      ]},
      { nombre: 'Pan de molde blanco', envase: 0, otros: 115, venta: 13000, rinde: 1, vendDia: 0, ings: [
        ['Premezcla',600,'g'],['Goma Xantica',7,'g'],['Polvo de hornear',2,'g'],
        ['Psyllium',5,'g'],['Sal fina',12,'g'],['Levadura seca',12,'g'],
        ['Mayonesa',20,'g'],['Miel',12,'g'],['Huevo',1,'u'],['Aceite girasol',20,'g'],
      ]},
      { nombre: 'Pan de molde integral', envase: 0, otros: 0, venta: 0, rinde: 1, vendDia: 0, ings: [
        ['Premezcla',300,'g'],['Sarraceno',300,'g'],['Goma Xantica',7,'g'],
        ['Polvo de hornear',2,'g'],['Psyllium',5,'g'],['Sal fina',12,'g'],
        ['Levadura seca',12,'g'],['Mayonesa',20,'g'],['Miel',12,'g'],
        ['Huevo',1,'u'],['Aceite girasol',20,'ml'],
      ]},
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

      const ingredientes = r.ings
        .filter(([name]) => insMap[name])
        .map(([name, cant, uni]) => ({
          receta_id: receta!.id,
          insumo_id: insMap[name],
          cantidad: cant,
          unidad: uni,
          negocio_id: negocioId,
        }));

      if (ingredientes.length > 0) {
        await supabase.from('receta_ingredientes').insert(ingredientes);
      }
    }

    // Seed default gastos categories (only if missing)
    const { data: existingGastosCats } = await supabase.from('gastos_categorias').select('id').eq('negocio_id', negocioId).limit(1);
    if (!existingGastosCats || existingGastosCats.length === 0) {
      await supabase.from('gastos_categorias').insert([
        { nombre: 'Alquiler', emoji: '🏠', orden: 1, negocio_id: negocioId },
        { nombre: 'Seguro', emoji: '🛡️', orden: 2, negocio_id: negocioId },
        { nombre: 'Luz', emoji: '💡', orden: 3, negocio_id: negocioId },
        { nombre: 'Gas', emoji: '🔥', orden: 4, negocio_id: negocioId },
        { nombre: 'Agua', emoji: '💧', orden: 5, negocio_id: negocioId },
        { nombre: 'Internet / Teléfono', emoji: '📶', orden: 6, negocio_id: negocioId },
        { nombre: 'Sueldos', emoji: '👷', orden: 7, negocio_id: negocioId },
        { nombre: 'Impuestos / Monotributo', emoji: '🏛️', orden: 8, negocio_id: negocioId },
        { nombre: 'Mantenimiento / Reparaciones', emoji: '🔧', orden: 9, negocio_id: negocioId },
        { nombre: 'Transporte / Delivery', emoji: '🚚', orden: 10, negocio_id: negocioId },
        { nombre: 'Limpieza', emoji: '🧹', orden: 11, negocio_id: negocioId },
        { nombre: 'Marketing / Publicidad', emoji: '📣', orden: 12, negocio_id: negocioId },
        { nombre: 'Otros', emoji: '📋', orden: 13, negocio_id: negocioId },
      ]);
    }

    // Seed default ingresos categories (only if missing)
    const { data: existingIngresosCats } = await supabase.from('ingresos_categorias').select('id').eq('negocio_id', negocioId).limit(1);
    if (!existingIngresosCats || existingIngresosCats.length === 0) {
      await supabase.from('ingresos_categorias').insert([
        { nombre: 'Ventas en Local', emoji: '🏪', orden: 1, negocio_id: negocioId },
        { nombre: 'PedidosYa', emoji: '🟡', orden: 2, negocio_id: negocioId },
        { nombre: 'Rappi', emoji: '🟠', orden: 3, negocio_id: negocioId },
        { nombre: 'Ventas por WhatsApp', emoji: '💬', orden: 4, negocio_id: negocioId },
        { nombre: 'Otros Ingresos', emoji: '📋', orden: 5, negocio_id: negocioId },
      ]);
    }

    return NextResponse.json({
      message: 'Database seeded successfully',
      stats: { categorias: Object.keys(catMap).length, insumos: insumosData.length + 1, recetas: recetasData.length }
    });
  } catch (e) {
    return NextResponse.json({ error: 'Not authenticated', details: String(e) }, { status: 401 });
  }
}

export async function GET() {
  return NextResponse.json({ message: 'Use POST /api/setup to seed the database (requires authentication)' });
}
