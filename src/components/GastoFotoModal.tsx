'use client';
import { useState } from 'react';
import { Camera, Sparkles, X, Save, ArrowLeft, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

interface Extraido {
  monto: number;
  fecha: string;
  comercio: string;
  tipo: string;
  descripcion: string;
  confianza: string;
}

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

export function GastoFotoModal({ onClose, onAdded }: { onClose: () => void; onAdded: () => void }) {
  const [preview, setPreview] = useState<string | null>(null);
  const [imgData, setImgData] = useState<{ dataUrl: string; mediaType: string } | null>(null);
  const [texto, setTexto] = useState('');
  const [step, setStep] = useState<'input' | 'loading' | 'review'>('input');
  const [busy, setBusy] = useState(false);

  const [tipo, setTipo] = useState('');
  const [monto, setMonto] = useState('');
  const [fecha, setFecha] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [comercio, setComercio] = useState('');
  const [confianza, setConfianza] = useState('');

  async function onFile(file: File) {
    try {
      const r = await resizeImage(file);
      setImgData(r);
      setPreview(r.dataUrl);
    } catch {
      toast.error('No se pudo leer la imagen');
    }
  }

  async function leer() {
    if (!imgData && !texto.trim()) { toast.error('Sacá una foto o escribí el gasto'); return; }
    setStep('loading');
    try {
      const res = await fetch('/api/gastos/foto', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: imgData?.dataUrl, mediaType: imgData?.mediaType, texto }),
      });
      const d = await res.json();
      if (!res.ok) { toast.error(d.error || 'No se pudo leer'); setStep('input'); return; }
      const e = d as Extraido;
      setTipo(e.tipo || 'Varios');
      setMonto(String(e.monto || ''));
      setFecha(e.fecha);
      setDescripcion(e.descripcion || '');
      setComercio(e.comercio || '');
      setConfianza(e.confianza || '');
      setStep('review');
    } catch {
      toast.error('Error al leer el comprobante');
      setStep('input');
    }
  }

  async function guardar() {
    if (!tipo.trim()) { toast.error('Falta el tipo'); return; }
    if (!monto || Number(monto) <= 0) { toast.error('Falta el monto'); return; }
    setBusy(true);
    try {
      const notas = [comercio, descripcion].filter(Boolean).join(' — ');
      const res = await fetch('/api/gastos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ categoria_nombre: tipo.trim(), monto: Number(monto), fecha, notas }),
      });
      if (!res.ok) { const d = await res.json().catch(() => ({})); toast.error(d.error || 'No se pudo guardar'); return; }
      toast.success('Gasto cargado');
      onAdded();
      onClose();
    } finally { setBusy(false); }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-xl bg-white p-5" onClick={e => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-lg font-semibold text-gray-900">
            <Sparkles size={18} className="text-amber-500" /> Escanear ticket
          </h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>

        {step === 'input' && (
          <div className="space-y-3">
            <label className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed border-gray-300 p-6 text-center hover:border-amber-400">
              {preview ? (
                <img src={preview} alt="ticket" className="max-h-40 rounded" />
              ) : (
                <>
                  <Camera className="text-amber-500" size={26} />
                  <span className="text-sm font-medium text-gray-700">Sacar o subir foto del ticket</span>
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
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 py-2.5 font-medium text-white hover:bg-amber-600">
              <Sparkles size={16} /> Leer con IA
            </button>
          </div>
        )}

        {step === 'loading' && (
          <div className="flex flex-col items-center gap-3 py-10 text-gray-500">
            <Loader2 className="animate-spin text-amber-500" size={28} />
            <p className="text-sm">Leyendo el comprobante…</p>
          </div>
        )}

        {step === 'review' && (
          <div className="space-y-3">
            <p className="text-xs text-gray-500">
              Revisá lo que detectó la IA y corregí si hace falta.
              {confianza && <span className={`ml-2 rounded-full px-2 py-0.5 text-[11px] font-medium ${confianza === 'alta' ? 'bg-green-100 text-green-700' : confianza === 'media' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'}`}>confianza {confianza}</span>}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="text-xs text-gray-500">Tipo</label>
                <input value={tipo} onChange={e => setTipo(e.target.value)}
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
              </div>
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
              <div className="col-span-2">
                <label className="text-xs text-gray-500">Detalle {comercio && `· ${comercio}`}</label>
                <input value={descripcion} onChange={e => setDescripcion(e.target.value)}
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
              </div>
            </div>
            <div className="flex gap-2 pt-1">
              <button onClick={() => setStep('input')}
                className="inline-flex items-center gap-1 rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-600 hover:bg-gray-50">
                <ArrowLeft size={16} /> Volver
              </button>
              <button onClick={guardar} disabled={busy}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-amber-500 py-2 font-medium text-white hover:bg-amber-600 disabled:opacity-50">
                <Save size={16} /> {busy ? 'Guardando…' : 'Guardar gasto'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
