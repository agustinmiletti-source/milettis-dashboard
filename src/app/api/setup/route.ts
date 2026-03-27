import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function POST() {
  // Create tables using Supabase's RPC or direct SQL
  // We'll use the REST API to create tables by inserting data
  // First, let's check if tables exist by trying to query categorias

  const { error: checkError } = await supabase.from('categorias').select('id').limit(1);

  if (checkError && checkError.code === '42P01') {
    // Tables don't exist - user needs to create them via Supabase dashboard
    return NextResponse.json({
      error: 'Tables not created yet. Please run the SQL setup in Supabase dashboard.',
      sql: getSetupSQL()
    }, { status: 400 });
  }

  // Check if already seeded
  const { data: existingCats } = await supabase.from('categorias').select('id').limit(1);
  if (existingCats && existingCats.length > 0) {
    return NextResponse.json({ message: 'Already seeded' });
  }

  // Seed categories
  const catData = [
    { nombre: 'Harinas y Secos', emoji: '🌾' },
    { nombre: 'Lácteos', emoji: '🥛' },
    { nombre: 'Huevos', emoji: '🥚' },
    { nombre: 'Carnes y Fiambres', emoji: '🍖' },
    { nombre: 'Verduras y Frutas', emoji: '🥕' },
    { nombre: 'Aceites y Condimentos', emoji: '🫙' },
    { nombre: 'Envases', emoji: '📦' },
    { nombre: 'Mezclas y Bases', emoji: '🧪' },
  ];

  const { data: cats, error: catError } = await supabase.from('categorias').insert(catData).select();
  if (catError) return NextResponse.json({ error: 'Error creating categories', details: catError }, { status: 500 });

  const catMap: Record<string, number> = {};
  for (const c of cats!) catMap[c.nombre] = c.id;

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
    updated_at: new Date().toISOString(),
  }).select().single();

  insMap['Premezcla'] = premezclaIns!.id;

  const { data: mezcla } = await supabase.from('mezclas').insert({
    nombre: 'Premezcla',
    insumo_id: premezclaIns!.id,
  }).select().single();

  await supabase.from('mezcla_componentes').insert([
    { mezcla_id: mezcla!.id, insumo_id: insMap['Almidon'], gramos: 4000 },
    { mezcla_id: mezcla!.id, insumo_id: insMap['Harina de arroz'], gramos: 3000 },
    { mezcla_id: mezcla!.id, insumo_id: insMap['Mandioca'], gramos: 2000 },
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
    }).select().single();

    const ingredientes = r.ings
      .filter(([name]) => insMap[name])
      .map(([name, cant, uni]) => ({
        receta_id: receta!.id,
        insumo_id: insMap[name],
        cantidad: cant,
        unidad: uni,
      }));

    if (ingredientes.length > 0) {
      await supabase.from('receta_ingredientes').insert(ingredientes);
    }
  }

  return NextResponse.json({
    message: 'Database seeded successfully',
    stats: { categorias: catData.length, insumos: insumosData.length + 1, recetas: recetasData.length }
  });
}

function getSetupSQL(): string {
  return `
-- Run this SQL in Supabase SQL Editor (supabase.com > your project > SQL Editor)

CREATE TABLE categorias (
  id BIGSERIAL PRIMARY KEY,
  nombre TEXT NOT NULL,
  emoji TEXT DEFAULT ''
);

CREATE TABLE insumos (
  id BIGSERIAL PRIMARY KEY,
  categoria_id BIGINT REFERENCES categorias(id),
  nombre TEXT NOT NULL,
  presentacion TEXT DEFAULT '',
  cantidad NUMERIC DEFAULT 1,
  unidad TEXT DEFAULT 'g',
  precio_presentacion NUMERIC DEFAULT 0,
  proveedor TEXT DEFAULT '',
  notas TEXT DEFAULT '',
  es_mezcla BOOLEAN DEFAULT false,
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE mezclas (
  id BIGSERIAL PRIMARY KEY,
  nombre TEXT NOT NULL,
  insumo_id BIGINT REFERENCES insumos(id)
);

CREATE TABLE mezcla_componentes (
  id BIGSERIAL PRIMARY KEY,
  mezcla_id BIGINT REFERENCES mezclas(id) ON DELETE CASCADE,
  insumo_id BIGINT REFERENCES insumos(id),
  gramos NUMERIC DEFAULT 0
);

CREATE TABLE recetas (
  id BIGSERIAL PRIMARY KEY,
  nombre TEXT NOT NULL,
  costo_envase NUMERIC DEFAULT 0,
  otros_costos NUMERIC DEFAULT 0,
  precio_venta NUMERIC DEFAULT 0,
  unidades_rinde NUMERIC DEFAULT 1,
  unidades_vendidas_dia NUMERIC DEFAULT 0
);

CREATE TABLE receta_ingredientes (
  id BIGSERIAL PRIMARY KEY,
  receta_id BIGINT REFERENCES recetas(id) ON DELETE CASCADE,
  insumo_id BIGINT REFERENCES insumos(id),
  cantidad NUMERIC DEFAULT 0,
  unidad TEXT DEFAULT 'g'
);

CREATE TABLE precio_historial (
  id BIGSERIAL PRIMARY KEY,
  insumo_id BIGINT REFERENCES insumos(id),
  precio_anterior NUMERIC DEFAULT 0,
  precio_nuevo NUMERIC DEFAULT 0,
  fecha TIMESTAMPTZ DEFAULT now()
);

-- Enable Row Level Security but allow all operations (we'll tighten later)
ALTER TABLE categorias ENABLE ROW LEVEL SECURITY;
ALTER TABLE insumos ENABLE ROW LEVEL SECURITY;
ALTER TABLE mezclas ENABLE ROW LEVEL SECURITY;
ALTER TABLE mezcla_componentes ENABLE ROW LEVEL SECURITY;
ALTER TABLE recetas ENABLE ROW LEVEL SECURITY;
ALTER TABLE receta_ingredientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE precio_historial ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all on categorias" ON categorias FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all on insumos" ON insumos FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all on mezclas" ON mezclas FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all on mezcla_componentes" ON mezcla_componentes FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all on recetas" ON recetas FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all on receta_ingredientes" ON receta_ingredientes FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all on precio_historial" ON precio_historial FOR ALL USING (true) WITH CHECK (true);
  `.trim();
}

export async function GET() {
  return NextResponse.json({ sql: getSetupSQL() });
}
