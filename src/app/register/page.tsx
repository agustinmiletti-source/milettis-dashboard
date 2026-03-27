'use client';
import { useState } from 'react';
import { createSupabaseBrowser } from '@/lib/supabase-browser';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

const SEED_STEPS = [
  'Creando tu cuenta...',
  'Configurando tu negocio...',
  'Cargando insumos de ejemplo...',
  'Creando recetas de ejemplo...',
  'Configurando categorías de gastos...',
  '¡Listo! Entrando al sistema...',
];

export default function RegisterPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nombreNegocio, setNombreNegocio] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(0);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const router = useRouter();

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    setStep(0);

    if (password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres');
      setLoading(false);
      return;
    }

    const supabase = createSupabaseBrowser();

    // Step 1: Register user
    const { data: authData, error: authError } = await supabase.auth.signUp({ email, password });

    if (authError) {
      setError(authError.message);
      setLoading(false);
      return;
    }

    if (!authData.user) {
      setError('Error al crear la cuenta');
      setLoading(false);
      return;
    }

    // If email confirmation is required
    if (!authData.session) {
      setShowConfirmation(true);
      setLoading(false);
      return;
    }

    // Step 2: Create negocio
    setStep(1);
    const { data: negocio, error: negError } = await supabase.from('negocios').insert({
      nombre: nombreNegocio.trim() || 'Mi Negocio',
      owner_id: authData.user.id,
    }).select().single();

    if (negError || !negocio) {
      setError('Error al crear el negocio: ' + (negError?.message || 'desconocido'));
      setLoading(false);
      return;
    }

    const negocioId = negocio.id;

    try {
      // Step 3: Seed insumos
      setStep(2);
      await seedInsumos(supabase, negocioId);

      // Step 4: Seed recetas
      setStep(3);
      // Recetas are seeded inside seedInsumos for simplicity

      // Step 5: Seed gastos/ingresos categories
      setStep(4);
      await seedCategorias(supabase, negocioId);

    } catch (seedErr) {
      console.error('Seed error:', seedErr);
      // Non-fatal: user can still use the app, just without sample data
    }

    // Step 6: Done!
    setStep(5);
    await new Promise(r => setTimeout(r, 500));
    router.push('/');
    router.refresh();
  }

  if (showConfirmation) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-amber-50 to-orange-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold text-gray-900 mb-2">OpsBite</h1>
          </div>
          <div className="bg-white rounded-2xl shadow-xl p-8 text-center">
            <div className="text-5xl mb-4">📧</div>
            <h2 className="text-xl font-semibold text-gray-900 mb-3">Revisa tu email</h2>
            <p className="text-gray-600 mb-2">
              Te enviamos un enlace de confirmacion a <strong>{email}</strong>
            </p>
            <p className="text-gray-500 text-sm mb-6">
              Hace click en el enlace del email para activar tu cuenta. Despues volve a iniciar sesion.
            </p>
            <Link
              href="/login"
              className="inline-block bg-amber-600 hover:bg-amber-700 text-white font-medium px-6 py-2.5 rounded-lg transition"
            >
              Ir a Iniciar Sesion
            </Link>
            <p className="text-xs text-gray-400 mt-4">
              ¿No recibiste el email? Revisa tu carpeta de spam.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-amber-50 to-orange-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold text-gray-900 mb-2">OpsBite</h1>
            <p className="text-gray-500">Preparando tu espacio de trabajo</p>
          </div>
          <div className="bg-white rounded-2xl shadow-xl p-8">
            <div className="space-y-3">
              {SEED_STEPS.map((label, i) => (
                <div key={i} className={`flex items-center gap-3 text-sm transition-all duration-300 ${
                  i < step ? 'text-green-600' : i === step ? 'text-amber-700 font-medium' : 'text-gray-300'
                }`}>
                  {i < step ? (
                    <div className="w-5 h-5 rounded-full bg-green-100 flex items-center justify-center shrink-0">
                      <svg className="w-3 h-3 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                    </div>
                  ) : i === step ? (
                    <div className="w-5 h-5 shrink-0"><div className="animate-spin rounded-full h-5 w-5 border-b-2 border-amber-600" /></div>
                  ) : (
                    <div className="w-5 h-5 rounded-full bg-gray-100 shrink-0" />
                  )}
                  <span>{label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 to-orange-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">OpsBite</h1>
          <p className="text-gray-500">Operaciones gastronomicas en un solo lugar</p>
        </div>

        <div className="bg-white rounded-2xl shadow-xl p-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">Registro</h2>

          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label className="text-sm font-medium text-gray-700 block mb-1">Nombre del negocio</label>
              <input
                type="text"
                value={nombreNegocio}
                onChange={e => setNombreNegocio(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
                placeholder="Ej: Mi Panaderia"
                required
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 block mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
                placeholder="tu@email.com"
                required
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 block mb-1">Contrasena</label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
                placeholder="Minimo 6 caracteres"
                required
                minLength={6}
              />
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">{error}</div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-amber-600 hover:bg-amber-700 text-white font-medium py-2.5 rounded-lg transition disabled:opacity-50"
            >
              Crear cuenta
            </button>
          </form>

          <p className="text-center text-sm text-gray-500 mt-6">
            ¿Ya tenes cuenta?{' '}
            <Link href="/login" className="text-amber-600 hover:text-amber-700 font-medium">Inicia sesion</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

// ---- Client-side seeding functions ----

type SupabaseClient = ReturnType<typeof createSupabaseBrowser>;

async function seedInsumos(supabase: SupabaseClient, negocioId: number) {
  // Create categories
  const catNames = [
    { nombre: 'Harinas y Secos', emoji: '🌾' },
    { nombre: 'Lacteos', emoji: '🥛' },
    { nombre: 'Huevos', emoji: '🥚' },
    { nombre: 'Carnes y Fiambres', emoji: '🍖' },
    { nombre: 'Verduras y Frutas', emoji: '🥕' },
    { nombre: 'Aceites y Condimentos', emoji: '🫙' },
    { nombre: 'Envases', emoji: '📦' },
    { nombre: 'Mezclas y Bases', emoji: '🧪' },
  ];

  const { data: cats } = await supabase.from('categorias')
    .insert(catNames.map(c => ({ ...c, negocio_id: negocioId })))
    .select();
  if (!cats) return;

  const catMap: Record<string, number> = {};
  for (const c of cats) catMap[c.nombre] = c.id;

  // Generic bakery/gastronomy insumos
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
    ['Verduras y Frutas', 'Morrón', 'Por kg', 1, 'kg', 5000],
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
    ['Aceites y Condimentos', 'Nuez moscada', 'Sobre 25 g', 25, 'g', 900],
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

  const { data: insumos } = await supabase.from('insumos').insert(insumosToInsert).select();
  if (!insumos) return;

  const insMap: Record<string, number> = {};
  for (const i of insumos) insMap[i.nombre] = i.id;

  // Recetas de ejemplo genericas
  const recetasData = [
    { nombre: 'Medialunas', envase: 0, otros: 0, venta: 5000, rinde: 12, vendDia: 3, ings: [
      ['Harina 000', 500, 'g'], ['Manteca', 200, 'g'], ['Azucar', 80, 'g'],
      ['Levadura seca', 10, 'g'], ['Huevo', 2, 'u'], ['Leche entera', 100, 'ml'],
      ['Sal fina', 5, 'g'], ['Esencia de vainilla', 5, 'ml'],
    ]},
    { nombre: 'Budin de limon', envase: 350, otros: 0, venta: 8000, rinde: 1, vendDia: 2, ings: [
      ['Harina 000', 250, 'g'], ['Azucar', 200, 'g'], ['Huevo', 3, 'u'],
      ['Manteca', 100, 'g'], ['Leche entera', 100, 'ml'], ['Limon', 2, 'u'],
      ['Polvo de hornear', 10, 'g'],
    ]},
    { nombre: 'Tarta de jamon y queso', envase: 0, otros: 0, venta: 12000, rinde: 8, vendDia: 1, ings: [
      ['Harina 000', 300, 'g'], ['Manteca', 150, 'g'], ['Huevo', 3, 'u'],
      ['Jamon cocido', 200, 'g'], ['Queso crema', 200, 'g'], ['Queso rallado', 50, 'g'],
      ['Sal fina', 5, 'g'],
    ]},
    { nombre: 'Brownie', envase: 0, otros: 0, venta: 6000, rinde: 12, vendDia: 2, ings: [
      ['Chocolate cobertura', 200, 'g'], ['Manteca', 100, 'g'], ['Azucar', 150, 'g'],
      ['Huevo', 3, 'u'], ['Harina 000', 80, 'g'], ['Cacao en polvo', 30, 'g'],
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

    if (!receta) continue;

    const ingredientes = r.ings
      .filter(([name]) => insMap[name as string])
      .map(([name, cant, uni]) => ({
        receta_id: receta.id,
        insumo_id: insMap[name as string],
        cantidad: cant as number,
        unidad: uni as string,
        negocio_id: negocioId,
      }));

    if (ingredientes.length > 0) {
      await supabase.from('receta_ingredientes').insert(ingredientes);
    }
  }
}

async function seedCategorias(supabase: SupabaseClient, negocioId: number) {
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

  await supabase.from('ingresos_categorias').insert([
    { nombre: 'Ventas en Local', emoji: '🏪', orden: 1, negocio_id: negocioId },
    { nombre: 'Delivery Apps', emoji: '📱', orden: 2, negocio_id: negocioId },
    { nombre: 'Ventas por WhatsApp', emoji: '💬', orden: 3, negocio_id: negocioId },
    { nombre: 'Ventas Mayoristas', emoji: '📦', orden: 4, negocio_id: negocioId },
    { nombre: 'Otros Ingresos', emoji: '📋', orden: 5, negocio_id: negocioId },
  ]);
}
