'use client';
import { useEffect, useState } from 'react';
import { Camera, Sparkles, Check, Loader2, ArrowLeft, RotateCcw } from 'lucide-react';

// Achica la imagen antes de mandarla (más barato y rápido para la IA).
async function resizeImage(file: File, maxDim = 1500, quality = 0.7): Promise<{ dataUrl: string; mediaType: string }> {
  const url = URL.createObjectURL(file);
  const img = document.createElement('img');
  await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(); img.src = url; });
  let { width, height } = img;
  if (Math.max(width, height) > maxDim) {
    const scale = maxDim / Math.max(width, height);
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')!.drawImage(img, 0, 0, width, height);
  URL.revokeObjectURL(url);
  return { dataUrl: canvas.toDataURL('image/jpeg', quality), mediaType: 'image/jpeg' };
}

const NOMBRE_KEY = 'milettis_cargador_nombre';

export default function CargarGastoPage() {
  const [token, setToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [quien, setQuien] = useState('');

  const [preview, setPreview] = useState<string | null>(null);
  const [imgData, setImgData] = useState<{ dataUrl: string; mediaType: string } | null>(null);
  const [texto, setTexto] = useState('');
  const [step, setStep] = useState<'input' | 'loading' | 'review' | 'done'>('input');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [tipo, setTipo] = useState('');
  const [monto, setMonto] = useState('');
  const [fecha, setFecha] = useState('');
  const [detalle, setDetalle] = useState('');
  const [ultimo, setUltimo] = useState('');

  useEffect(() => {
    const k = new URLSearchParams(window.location.search).get('k');
    setToken(k);
    setReady(true);
    try { setQuien(localStorage.getItem(NOMBRE_KEY) || ''); } catch { /* ignore */ }
  }, []);

  function guardarNombre(v: string) {
    setQuien(v);
    try { localStorage.setItem(NOMBRE_KEY, v); } catch { /* ignore */ }
  }

  async function onFile(file: File) {
    setError('');
    try {
      const r = await resizeImage(file);
      setImgData(r);
      setPreview(r.dataUrl);
    } catch {
      setError('No se pudo leer la imagen');
    }
  }

  async function leer() {
    setError('');
    if (!imgData && !texto.trim()) { setError('Sacá una foto o escribí el gasto'); return; }
    setStep('loading');
    try {
      const res = await fetch('/api/gastos/publico', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, action: 'leer', image: imgData?.dataUrl, mediaType: imgData?.mediaType, texto }),
      });
      const d = await res.json();
      if (!res.ok) { setError(d.error || 'No se pudo leer'); setStep('input'); return; }
      setTipo(d.tipo || 'Varios');
      setMonto(String(d.monto || ''));
      setFecha(d.fecha || new Date().toISOString().slice(0, 10));
      setDetalle([d.comercio, d.descripcion].filter(Boolean).join(' · '));
      setStep('review');
    } catch {
      setError('Error de conexión'); setStep('input');
    }
  }

  async function guardar() {
    setError('');
    if (!tipo.trim()) { setError('Falta el tipo'); return; }
    if (!monto || Number(monto) <= 0) { setError('Falta el monto'); return; }
    setBusy(true);
    try {
      const res = await fetch('/api/gastos/publico', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, action: 'crear', tipo: tipo.trim(), monto: Number(monto), fecha, detalle: detalle.trim(), quien }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { setError(d.error || 'No se pudo guardar'); return; }
      setUltimo(`$${Number(monto).toLocaleString('es-AR')} en ${tipo.trim()}`);
      setStep('done');
    } finally { setBusy(false); }
  }

  function reset() {
    setPreview(null); setImgData(null); setTexto('');
    setTipo(''); setMonto(''); setFecha(''); setDetalle('');
    setError(''); setStep('input');
  }

  if (!ready) {
    return <div className="flex min-h-screen items-center justify-center text-gray-400"><Loader2 className="animate-spin" /></div>;
  }
  if (!token) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6 text-center">
        <div>
          <p className="text-lg font-semibold text-gray-800">Link inválido</p>
          <p className="mt-1 text-sm text-gray-500">Pedile a Milettis el link correcto para cargar gastos.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto min-h-screen max-w-md bg-white px-4 py-6">
      <div className="mb-5 text-center">
        <h1 className="text-xl font-bold text-gray-900">Cargar gasto</h1>
        <p className="text-sm text-gray-500">Sacá una foto de la factura y listo.</p>
      </div>

      {error && <div className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

      {step === 'input' && (
        <div className="space-y-4">
          <div>
            <label className="text-xs text-gray-500">¿Quién sos? (opcional)</label>
            <input value={quien} onChange={e => guardarNombre(e.target.value)} placeholder="Tu nombre"
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
          </div>

          <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-gray-300 p-8 text-center active:border-amber-400">
            {preview ? (
              <img src={preview} alt="factura" className="max-h-56 rounded" />
            ) : (
              <>
                <Camera className="text-amber-500" size={32} />
                <span className="text-sm font-medium text-gray-700">Sacar o subir foto de la factura</span>
              </>
            )}
            <input type="file" accept="image/*" capture="environment" className="hidden"
              onChange={e => e.target.files?.[0] && onFile(e.target.files[0])} />
          </label>

          <div className="text-center text-xs text-gray-400">o escribilo</div>
          <textarea value={texto} onChange={e => setTexto(e.target.value)} rows={2}
            placeholder='Ej: "verdulería 3500"'
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />

          <button onClick={leer}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-3 font-semibold text-white active:bg-amber-600">
            <Sparkles size={18} /> Leer con IA
          </button>
        </div>
      )}

      {step === 'loading' && (
        <div className="flex flex-col items-center gap-3 py-16 text-gray-500">
          <Loader2 className="animate-spin text-amber-500" size={30} />
          <p className="text-sm">Leyendo el comprobante…</p>
        </div>
      )}

      {step === 'review' && (
        <div className="space-y-3">
          <p className="text-xs text-gray-500">Revisá los datos y corregí si hace falta.</p>
          <div>
            <label className="text-xs text-gray-500">Tipo de gasto</label>
            <input value={tipo} onChange={e => setTipo(e.target.value)}
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-gray-500">Monto</label>
              <input type="number" value={monto} onChange={e => setMonto(e.target.value)}
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs text-gray-500">Fecha</label>
              <input type="date" value={fecha} onChange={e => setFecha(e.target.value)}
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="text-xs text-gray-500">Detalle (qué es exactamente)</label>
            <input value={detalle} onChange={e => setDetalle(e.target.value)} placeholder="Ej: Claude, Netflix, factura de luz…"
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex gap-2 pt-1">
            <button onClick={() => setStep('input')}
              className="inline-flex items-center gap-1 rounded-xl border border-gray-300 px-4 py-3 text-sm text-gray-600 active:bg-gray-50">
              <ArrowLeft size={16} /> Volver
            </button>
            <button onClick={guardar} disabled={busy}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-500 py-3 font-semibold text-white active:bg-amber-600 disabled:opacity-50">
              <Check size={18} /> {busy ? 'Guardando…' : 'Cargar gasto'}
            </button>
          </div>
        </div>
      )}

      {step === 'done' && (
        <div className="flex flex-col items-center gap-4 py-12 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <Check size={32} />
          </div>
          <div>
            <p className="text-lg font-semibold text-gray-900">¡Gasto cargado!</p>
            <p className="mt-1 text-sm text-gray-500">{ultimo}</p>
          </div>
          <button onClick={reset}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-3 font-semibold text-white active:bg-amber-600">
            <RotateCcw size={18} /> Cargar otro
          </button>
        </div>
      )}

      <p className="mt-8 text-center text-[11px] text-gray-300">Milettis · carga de gastos</p>
    </div>
  );
}
