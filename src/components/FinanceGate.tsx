'use client';
import { useCallback, useEffect, useState } from 'react';
import { Lock, ShieldAlert, X } from 'lucide-react';
import { toast } from 'sonner';

const UNLOCK_KEY = 'milettis_finance_unlocked';

type Status = 'loading' | 'unlocked' | 'locked' | 'setup';

export function FinanceGate({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [pin, setPin] = useState('');
  const [pin2, setPin2] = useState('');
  const [busy, setBusy] = useState(false);
  const [showSetup, setShowSetup] = useState(false);

  const refresh = useCallback(async () => {
    if (typeof window !== 'undefined' && sessionStorage.getItem(UNLOCK_KEY) === '1') {
      setStatus('unlocked');
      return;
    }
    try {
      const res = await fetch('/api/negocio/pin');
      const data = await res.json();
      setStatus(data.has_pin ? 'locked' : 'setup');
    } catch {
      setStatus('locked'); // Ante un error, no exponemos los números.
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  async function handleUnlock() {
    if (!/^\d{4,8}$/.test(pin)) { toast.error('Ingresá tu PIN'); return; }
    setBusy(true);
    try {
      const res = await fetch('/api/negocio/pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin }),
      });
      const data = await res.json();
      if (data.ok) {
        sessionStorage.setItem(UNLOCK_KEY, '1');
        setPin('');
        setStatus('unlocked');
      } else {
        toast.error('PIN incorrecto');
        setPin('');
      }
    } finally { setBusy(false); }
  }

  async function handleSetup() {
    if (!/^\d{4,8}$/.test(pin)) { toast.error('El PIN debe tener entre 4 y 8 dígitos'); return; }
    if (pin !== pin2) { toast.error('Los PIN no coinciden'); return; }
    setBusy(true);
    try {
      const res = await fetch('/api/negocio/pin', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success('PIN configurado. A partir de ahora estas pantallas piden PIN.');
        sessionStorage.setItem(UNLOCK_KEY, '1');
        setPin(''); setPin2(''); setShowSetup(false);
        setStatus('unlocked');
      } else {
        toast.error(data.error || 'No se pudo configurar el PIN');
      }
    } finally { setBusy(false); }
  }

  if (status === 'loading') {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-amber-600" />
      </div>
    );
  }

  // Ya hay PIN y la sesión no está desbloqueada: bloqueo total.
  if (status === 'locked') {
    return (
      <div className="mx-auto flex max-w-sm flex-col items-center justify-center py-16 text-center">
        <div className="mb-4 rounded-full bg-amber-100 p-4 text-amber-700"><Lock size={32} /></div>
        <h2 className="text-xl font-bold text-gray-900">Pantalla protegida</h2>
        <p className="mt-2 mb-6 text-sm text-gray-500">
          Ingresá el PIN del dueño para ver Dashboard, Ingresos, Resumen y Reportes.
        </p>
        <input
          type="password" inputMode="numeric" autoFocus value={pin} maxLength={8}
          onChange={e => setPin(e.target.value.replace(/\D/g, ''))}
          onKeyDown={e => { if (e.key === 'Enter') handleUnlock(); }}
          placeholder="PIN"
          className="w-full rounded-lg border border-gray-300 px-4 py-3 text-center text-lg tracking-widest"
        />
        <button
          onClick={handleUnlock} disabled={busy}
          className="mt-5 w-full rounded-lg bg-amber-500 px-4 py-3 font-medium text-white hover:bg-amber-600 disabled:opacity-50"
        >
          {busy ? 'Verificando...' : 'Desbloquear'}
        </button>
        <p className="mt-4 text-xs text-gray-400">El bloqueo vuelve a activarse al cerrar la app.</p>
      </div>
    );
  }

  // status === 'setup' o 'unlocked': se muestran los números.
  return (
    <div className="space-y-4">
      {status === 'setup' && (
        <div className="flex flex-col gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2 text-sm text-amber-800">
            <ShieldAlert size={18} className="mt-0.5 shrink-0" />
            <span>Estos números los puede ver cualquiera que abra la app. Configurá un PIN de dueño para ocultarlos a tus empleados.</span>
          </div>
          <button
            onClick={() => setShowSetup(true)}
            className="shrink-0 rounded-md bg-amber-500 px-4 py-2 text-sm font-medium text-white hover:bg-amber-600"
          >
            Configurar PIN
          </button>
        </div>
      )}

      {showSetup && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4" onClick={() => setShowSetup(false)}>
          <div className="w-full max-w-sm rounded-xl bg-white p-6" onClick={e => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-900">Crear PIN de dueño</h3>
              <button onClick={() => setShowSetup(false)} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
            </div>
            <input
              type="password" inputMode="numeric" autoFocus value={pin} maxLength={8}
              onChange={e => setPin(e.target.value.replace(/\D/g, ''))}
              placeholder="PIN (4 a 8 dígitos)"
              className="w-full rounded-lg border border-gray-300 px-4 py-3 text-center text-lg tracking-widest"
            />
            <input
              type="password" inputMode="numeric" value={pin2} maxLength={8}
              onChange={e => setPin2(e.target.value.replace(/\D/g, ''))}
              placeholder="Repetir PIN"
              className="mt-3 w-full rounded-lg border border-gray-300 px-4 py-3 text-center text-lg tracking-widest"
            />
            <button
              onClick={handleSetup} disabled={busy}
              className="mt-5 w-full rounded-lg bg-amber-500 px-4 py-3 font-medium text-white hover:bg-amber-600 disabled:opacity-50"
            >
              {busy ? 'Guardando...' : 'Crear PIN'}
            </button>
          </div>
        </div>
      )}

      {children}
    </div>
  );
}
