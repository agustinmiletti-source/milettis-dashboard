'use client';
import { useState } from 'react';
import { createSupabaseBrowser } from '@/lib/supabase-browser';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

const SEED_STEPS = [
  'Creando tu cuenta...',
  'Configurando tu negocio...',
  'Cargando insumos y recetas de ejemplo...',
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
      setError('La contrasena debe tener al menos 6 caracteres');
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

    // Step 2: Setup negocio
    setStep(1);
    const accessToken = authData.session.access_token;

    // Step 3: Call server-side setup with explicit token
    setStep(2);
    try {
      const setupRes = await fetch('/api/setup', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ nombreNegocio: nombreNegocio.trim() || 'Mi Negocio' }),
      });
      const setupData = await setupRes.json();
      if (!setupRes.ok) {
        // Show error to user for debugging
        setLoading(false);
        setError(`Error al configurar: ${JSON.stringify(setupData)}`);
        return;
      }
    } catch (err) {
      setLoading(false);
      setError(`Error de conexion: ${String(err)}`);
      return;
    }

    // Step 4: Done!
    setStep(3);
    await new Promise(r => setTimeout(r, 500));
    router.push('/cliente');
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
            <div className="space-y-4">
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
