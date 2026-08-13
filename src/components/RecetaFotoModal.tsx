'use client';
import { useEffect, useState } from 'react';
import { Camera, Sparkles, X, Check, Loader2, ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';

interface InsumoMini { id: number; nombre: string; }
interface CategoriaMini { id: number; nombre: string; emoji?: string; }
interface IngAI { nombre: string; cantidad: number; unidad: string; }
interface Extraida {
  nombre: string; categoria: string; rinde_cantidad: number; rinde_unidad: string;
  ingredientes: IngAI[]; confianza: string;
}
interface Match { nombre: string; cantidad: string; unidad: string; insumo_id: string; }

function norm(s: string) { return s.toLowerCase().replace(/\s+/g, ' ').trim(); }

async function resizeImage(file: File, maxDim = 1600, quality = 0.75): Promise<{ dataUrl: string; mediaType: string }> {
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

export function RecetaFotoModal({ onClose, onCreated, insumos, categorias }: {
  onClose: () => void; onCreated: () => void; insumos: InsumoMini[]; categorias: CategoriaMini[];
}) {
  const [step, setStep] = useState<'input' | 'loading' | 'review'>('input');
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);

  const [nombre, setNombre] = useState('');
  const [categoriaId, setCategoriaId] = useState('');
  const [rinde, setRinde] = useState('1');
  const [rindeUnidad, setRindeUnidad] = useState('unidades');
  const [confianza, setConfianza] = useState('');
  const [matches, setMatches] = useState<Match[]>([]);

  useEffect(() => {
    if (step !== 'input') return;
    function onPaste(e: ClipboardEvent) {
      const items = e.clipboardData ? Array.from(e.clipboardData.items) : [];
      for (const it of items) { if (it.type.startsWith('image/')) { const f = it.getAsFile(); if (f) { onFile(f); break; } } }
    }
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  async function onFile(file: File) {
    setStep('loading');
    try {
      const { dataUrl, mediaType } = await resizeImage(file);
      const res = await fetch('/api/recetas/foto', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: dataUrl, mediaType }),
      });
      const d = await res.json();
      if (!res.ok) { toast.error(d.error || 'No se pudo leer'); setStep('input'); return; }
      const e = d as Extraida;
      setNombre(e.nombre || '');
      setRinde(String(e.rinde_cantidad || 1));
      setRindeUnidad(e.rinde_unidad || 'unidades');
      setConfianza(e.confianza || '');
      const catMatch = categorias.find(c => norm(c.nombre) === norm(e.categoria));
      setCategoriaId(catMatch ? String(catMatch.id) : '');
      setMatches((e.ingredientes || []).map(ing => {
        const n = norm(ing.nombre);
        const m = insumos.find(i => { const x = norm(i.nombre); return x && (n.includes(x) || x.includes(n)); });
        return { nombre: ing.nombre, cantidad: String(ing.cantidad || ''), unidad: ing.unidad || 'g', insumo_id: m ? String(m.id) : '' };
      }));
      setStep('review');
    } catch { toast.error('Error al leer la receta'); setStep('input'); }
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault(); setDragging(false);
    const f = e.dataTransfer.files?.[0];
    if (f && f.type.startsWith('image/')) onFile(f); else toast.error('Arrastrá una imagen');
  }
  function upd(i: number, patch: Partial<Match>) {
    setMatches(prev => prev.map((m, idx) => (idx === i ? { ...m, ...patch } : m)));
  }

  async function crear() {
    if (!nombre.trim()) { toast.error('Falta el nombre'); return; }
    const ings = matches.filter(m => m.insumo_id).map(m => ({ insumo_id: Number(m.insumo_id), cantidad: Number(m.cantidad) || 0, unidad: m.unidad }));
    if (!ings.length) { toast.error('Emparejá al menos un ingrediente con un insumo'); return; }
    setBusy(true);
    try {
      const res = await fetch('/api/recetas', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre: nombre.trim(), tipo: 'simple',
          categoria_id: categoriaId ? Number(categoriaId) : null,
          costo_envase: 0, otros_costos: 0, precio_venta: 0,
          unidades_rinde: Math.max(1, Number(rinde) || 1), unidades_vendidas_dia: 0,
          ingredientes: ings, composiciones: [],
        }),
      });
      if (!res.ok) { const d = await res.json().catch(() => ({})); toast.error(d.error || 'No se pudo crear'); return; }
      const sinMatch = matches.filter(m => !m.insumo_id).length;
      toast.success(`Receta creada${sinMatch ? ` · ${sinMatch} ingrediente(s) sin insumo, cargalos en Mercadería` : ''}`);
      onCreated(); onClose();
    } finally { setBusy(false); }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-5" onClick={e => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-lg font-semibold text-gray-900">
            <Sparkles size={18} className="text-emerald-500" /> Cargar receta con foto
          </h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>

        {step === 'input' && (
          <label
            onDragOver={e => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed p-8 text-center transition-colors ${dragging ? 'border-emerald-500 bg-emerald-50' : 'border-gray-300 hover:border-emerald-400'}`}>
            <Camera className="text-emerald-500" size={30} />
            <span className="text-sm font-medium text-gray-700">Arrastrá, pegá (Ctrl+V) o sacá foto de la receta</span>
            <span className="text-xs text-gray-400">Manuscrita o impresa</span>
            <input type="file" accept="image/*" capture="environment" className="hidden"
              onChange={e => e.target.files?.[0] && onFile(e.target.files[0])} />
          </label>
        )}

        {step === 'loading' && (
          <div className="flex flex-col items-center gap-3 py-12 text-gray-500">
            <Loader2 className="animate-spin text-emerald-500" size={28} />
            <p className="text-sm">Leyendo la receta…</p>
          </div>
        )}

        {step === 'review' && (
          <div className="space-y-3">
            <p className="text-xs text-gray-500">
              Revisá y emparejá cada ingrediente con tu insumo (para que tenga costo).
              {confianza && <span className={`ml-2 rounded-full px-2 py-0.5 text-[11px] font-medium ${confianza === 'alta' ? 'bg-green-100 text-green-700' : confianza === 'media' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'}`}>confianza {confianza}</span>}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="text-xs text-gray-500">Nombre</label>
                <input value={nombre} onChange={e => setNombre(e.target.value)} className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="text-xs text-gray-500">Categoría</label>
                <select value={categoriaId} onChange={e => setCategoriaId(e.target.value)} className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm">
                  <option value="">— Sin categoría —</option>
                  {categorias.map(c => <option key={c.id} value={String(c.id)}>{c.emoji} {c.nombre}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-500">Rinde</label>
                <div className="mt-1 flex gap-2">
                  <input type="number" min="1" value={rinde} onChange={e => setRinde(e.target.value)} className="w-20 rounded-md border border-gray-300 px-2 py-2 text-sm" />
                  <input value={rindeUnidad} onChange={e => setRindeUnidad(e.target.value)} placeholder="facturas" className="min-w-0 flex-1 rounded-md border border-gray-300 px-2 py-2 text-sm" />
                </div>
              </div>
            </div>

            <div>
              <p className="mb-1 text-xs font-medium text-gray-500">Ingredientes</p>
              <div className="space-y-2">
                {matches.map((m, i) => (
                  <div key={i} className="rounded-lg border border-gray-200 p-2">
                    <div className="mb-1 text-sm font-medium text-gray-800">{m.nombre}</div>
                    <div className="flex items-center gap-2">
                      <input type="number" value={m.cantidad} onChange={e => upd(i, { cantidad: e.target.value })} className="w-20 rounded-md border border-gray-300 px-2 py-1.5 text-sm" />
                      <input value={m.unidad} onChange={e => upd(i, { unidad: e.target.value })} className="w-16 rounded-md border border-gray-300 px-2 py-1.5 text-sm" />
                      <select value={m.insumo_id} onChange={e => upd(i, { insumo_id: e.target.value })}
                        className="min-w-0 flex-1 rounded-md border border-gray-300 px-2 py-1.5 text-sm">
                        <option value="">— sin insumo —</option>
                        {insumos.map(x => <option key={x.id} value={String(x.id)}>{x.nombre}</option>)}
                      </select>
                    </div>
                  </div>
                ))}
                {matches.length === 0 && <p className="text-sm text-gray-400">No se detectaron ingredientes.</p>}
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <button onClick={() => setStep('input')}
                className="inline-flex items-center gap-1 rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-600 hover:bg-gray-50">
                <ArrowLeft size={16} /> Volver
              </button>
              <button onClick={crear} disabled={busy}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-600 py-2 font-medium text-white hover:bg-emerald-700 disabled:opacity-50">
                <Check size={16} /> {busy ? 'Creando…' : 'Crear receta'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
