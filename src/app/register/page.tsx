'use client';
import { useState } from 'react';
import { createSupabaseBrowser } from '@/lib/supabase-browser';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function RegisterPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nombreNegocio, setNombreNegocio] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    if (password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres');
      setLoading(false);
      return;
    }

    const supabase = createSupabaseBrowser();

    // 1. Register user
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
      setError('');
      setLoading(false);
      alert('Te enviamos un email de confirmación. Revisá tu bandeja de entrada y después iniciá sesión.');
      router.push('/login');
      return;
    }

    // 2. Create negocio
    const { data: negocio, error: negError } = await supabase.from('negocios').insert({
      nombre: nombreNegocio || 'Mi Negocio',
      owner_id: authData.user.id,
    }).select().single();

    if (negError) {
      setError('Error al crear el negocio: ' + negError.message);
      setLoading(false);
      return;
    }

    // 3. Seed default categories
    const negocioId = negocio.id;
    await seedDefaults(supabase, negocioId);

    router.push('/');
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 to-orange-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">OpsBite</h1>
          <p className="text-gray-500">Operaciones gastronómicas en un solo lugar</p>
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
                placeholder="Ej: Mi Panadería"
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
              <label className="text-sm font-medium text-gray-700 block mb-1">Contraseña</label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
                placeholder="Mínimo 6 caracteres"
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
              {loading ? 'Creando cuenta...' : 'Crear cuenta'}
            </button>
          </form>

          <p className="text-center text-sm text-gray-500 mt-6">
            ¿Ya tenés cuenta?{' '}
            <Link href="/login" className="text-amber-600 hover:text-amber-700 font-medium">Iniciá sesión</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

async function seedDefaults(supabase: ReturnType<typeof createSupabaseBrowser>, negocioId: number) {
  // Default insumo categories
  const catData = [
    { nombre: 'Harinas y Secos', emoji: '🌾', negocio_id: negocioId },
    { nombre: 'Lácteos', emoji: '🥛', negocio_id: negocioId },
    { nombre: 'Huevos', emoji: '🥚', negocio_id: negocioId },
    { nombre: 'Carnes y Fiambres', emoji: '🍖', negocio_id: negocioId },
    { nombre: 'Verduras y Frutas', emoji: '🥕', negocio_id: negocioId },
    { nombre: 'Aceites y Condimentos', emoji: '🫙', negocio_id: negocioId },
    { nombre: 'Envases', emoji: '📦', negocio_id: negocioId },
    { nombre: 'Mezclas y Bases', emoji: '🧪', negocio_id: negocioId },
  ];
  await supabase.from('categorias').insert(catData);

  // Default gastos categories
  const gastosData = [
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
  ];
  await supabase.from('gastos_categorias').insert(gastosData);

  // Default ingresos categories
  const ingresosData = [
    { nombre: 'Ventas en Local', emoji: '🏪', orden: 1, negocio_id: negocioId },
    { nombre: 'PedidosYa', emoji: '🟡', orden: 2, negocio_id: negocioId },
    { nombre: 'Rappi', emoji: '🟠', orden: 3, negocio_id: negocioId },
    { nombre: 'Ventas por WhatsApp', emoji: '💬', orden: 4, negocio_id: negocioId },
    { nombre: 'Otros Ingresos', emoji: '📋', orden: 5, negocio_id: negocioId },
  ];
  await supabase.from('ingresos_categorias').insert(ingresosData);
}
