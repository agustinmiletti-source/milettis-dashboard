'use client';
import { useEffect, useState } from 'react';
import { Upload, Loader2, Check, TrendingUp } from 'lucide-react';
import { toast } from 'sonner';

function fmt(n: number) {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(Math.round(n));
}
async function resizeImage(file: File, maxDim = 1500, quality = 0.75): Promise<{ dataUrl: string; mediaType: string }> {
  const url = URL.createObjectURL(file);
  const img = document.createElement('img');
  await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(); img.src = url; });
  let { width, height } = img;
  if (Math.max(width, height) > maxDim) {
    const scale = maxDim / Math.max(width, height);
    width = Math.round(width * scale); height = Math.round(height * scale);
  }
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  canvas.getContext('2d')!.drawImage(img, 0, 0, width, height);
  URL.revokeObjectURL(url);
  return { dataUrl: canvas.toDataURL('image/jpeg', quality), mediaType: 'image/jpeg' };
}

export default function ImportarIngresosPage() {
  const [step, setStep] = useState<'input' | 'loading' | 'review' | 'done'>('input');
  const [busy, setBusy] = useState(false);
  const [canal, setCanal] = useState('');
  const [mes, setMes] = useState('');
  const [neto, setNeto] = useState('');
  const [efectivo, setEfectivo] = useState('');
  const [actual, setActual] = useState(0);
  const [modo, setModo] = useState<'sumar' | 'reemplazar'>('sumar');
  const [confianza, setConfianza] = useState('');
  const [dragging, setDragging] = useState(false);

  const monto = (Number(neto) || 0) + (Number(efectivo) || 0);

  // Pegar imagen con Ctrl+V (solo en la pantalla de carga).
  useEffect(() => {
    if (step !== 'input') return;
    function onPaste(e: ClipboardEvent) {
      const items = e.clipboardData ? Array.from(e.clipboardData.items) : [];
      for (const it of items) {
        if (it.type.startsWith('image/')) {
          const f = it.getAsFile();
          if (f) { onFile(f); break; }
        }
      }
    }
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files?.[0];
    if (f && f.type.startsWith('image/')) onFile(f);
    else toast.error('Arrastrá una imagen');
  }

  async function onFile(file: File) {
    setStep('loading');
    try {
      const { dataUrl, mediaType } = await resizeImage(file);
      const res = await fetch('/api/ingresos/importar', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'leer', image: dataUrl, mediaType }),
      });
      const d = await res.json();
      if (!res.ok) { toast.error(d.error || 'No se pudo leer'); setStep('input'); return; }
      setCanal(d.canal || '');
      setMes(d.mes || new Date().toISOString().slice(0, 7));
      setNeto(String(d.neto || ''));
      setEfectivo(String(d.efectivo || 0));
      setActual(d.actual || 0);
      setConfianza(d.confianza || '');
      setStep('review');
    } catch { toast.error('Error al leer la captura'); setStep('input'); }
  }

  async function guardar() {
    if (!canal.trim()) { toast.error('Falta el canal'); return; }
    if (monto <= 0) { toast.error('Falta el monto'); return; }
    setBusy(true);
    try {
      const res = await fetch('/api/ingresos/importar', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'crear', canal: canal.trim(), mes, monto, modo }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { toast.error(d.error || 'No se pudo guardar'); return; }
      toast.success('Ingreso cargado');
      setStep('done');
    } finally { setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900">
          <TrendingUp className="text-emerald-600" size={24} /> Importar ingresos
        </h1>
        <p className="text-sm text-gray-500">Subí la captura de PedidosYa o Tienda Nube y se carga en su categoría de ingresos.</p>
      </div>

      {step === 'input' && (
        <label
          onDragOver={e => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={`flex cursor-pointer flex-col items-center gap-3 rounded-xl border-2 border-dashed p-10 text-center transition-colors ${dragging ? 'border-emerald-500 bg-emerald-50' : 'border-gray-300 hover:border-emerald-400'}`}>
          <Upload className="text-emerald-500" size={32} />
          <span className="text-sm font-medium text-gray-700">Arrastrá, pegá (Ctrl+V) o subí la captura</span>
          <span className="text-xs text-gray-400">PedidosYa (liquidación) o Tienda Nube (total del período)</span>
          <input type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && onFile(e.target.files[0])} />
        </label>
      )}

      {step === 'loading' && (
        <div className="flex flex-col items-center gap-3 py-16 text-gray-500">
          <Loader2 className="animate-spin text-emerald-500" size={30} />
          <p className="text-sm">Leyendo la captura…</p>
        </div>
      )}

      {step === 'review' && (
        <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-5">
          <p className="text-xs text-gray-500">
            Revisá y confirmá.
            {confianza && <span className={`ml-2 rounded-full px-2 py-0.5 text-[11px] font-medium ${confianza === 'alta' ? 'bg-green-100 text-green-700' : confianza === 'media' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'}`}>confianza {confianza}</span>}
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-gray-500">Canal</label>
              <input value={canal} onChange={e => setCanal(e.target.value)} className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs text-gray-500">Mes</label>
              <input type="month" value={mes} onChange={e => setMes(e.target.value)} className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs text-gray-500">Neto depositado</label>
              <input type="number" value={neto} onChange={e => setNeto(e.target.value)} className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs text-gray-500">Efectivo cobrado en local</label>
              <input type="number" value={efectivo} onChange={e => setEfectivo(e.target.value)} className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
            </div>
          </div>

          <div className="rounded-lg bg-emerald-50 px-4 py-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-emerald-800">Ingreso a registrar</span>
              <span className="text-lg font-bold text-emerald-700">{fmt(monto)}</span>
            </div>
            <p className="mt-1 text-xs text-emerald-700">Neto {fmt(Number(neto) || 0)} + efectivo {fmt(Number(efectivo) || 0)}</p>
          </div>

          {actual > 0 && (
            <div className="space-y-2">
              <p className="text-xs text-gray-500">Ya registrado en <b>{canal}</b> este mes: <b>{fmt(actual)}</b></p>
              <div className="inline-flex rounded-lg border border-gray-300 p-0.5 text-sm">
                <button onClick={() => setModo('sumar')} className={`rounded-md px-3 py-1.5 ${modo === 'sumar' ? 'bg-emerald-500 text-white' : 'text-gray-600'}`}>Sumar</button>
                <button onClick={() => setModo('reemplazar')} className={`rounded-md px-3 py-1.5 ${modo === 'reemplazar' ? 'bg-emerald-500 text-white' : 'text-gray-600'}`}>Reemplazar</button>
              </div>
              <p className="text-xs text-gray-400">{modo === 'sumar' ? `Va a quedar ${fmt(actual + monto)}` : `Va a quedar ${fmt(monto)}`}</p>
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <button onClick={() => setStep('input')} className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-600 hover:bg-gray-50">Cancelar</button>
            <button onClick={guardar} disabled={busy}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-600 py-2 font-medium text-white hover:bg-emerald-700 disabled:opacity-50">
              <Check size={16} /> {busy ? 'Guardando…' : 'Cargar ingreso'}
            </button>
          </div>
        </div>
      )}

      {step === 'done' && (
        <div className="flex flex-col items-center gap-4 py-12 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600"><Check size={32} /></div>
          <div>
            <p className="text-lg font-semibold text-gray-900">Ingreso cargado</p>
            <p className="mt-1 text-sm text-gray-500">{fmt(monto)} en {canal} · {mes}</p>
          </div>
          <button onClick={() => { setStep('input'); setNeto(''); setEfectivo(''); setCanal(''); }}
            className="rounded-lg bg-emerald-600 px-6 py-2 font-medium text-white hover:bg-emerald-700">Importar otro</button>
        </div>
      )}
    </div>
  );
}
