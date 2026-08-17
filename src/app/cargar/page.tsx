'use client';
import { useEffect, useState } from 'react';
import { Camera, Sparkles, Check, Loader2, ArrowLeft, RotateCcw, Package } from 'lucide-react';

async function resizeImage(file: File, maxDim = 1500, quality = 0.7): Promise<{ dataUrl: string; mediaType: string }> {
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
function fmt(n: number) {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(Math.round(n));
}
function norm(s: string) { return s.toLowerCase().replace(/\s+/g, ' ').trim(); }

const NOMBRE_KEY = 'milettis_cargador_nombre';

interface ItemFactura { nombre: string; cantidad: number; unidad: string; precio_unitario: number; precio_total: number; }
interface InsumoMini { id: number; nombre: string; precio_presentacion: number; }
interface CategoriaMini { id: number; nombre: string; emoji: string; }
interface Match {
  nombre: string; cantidad: number; unidad: string; precio: number;
  target: string; categoria_id: string; nuevoPrecio: string; sumarStock: boolean;
}

export default function CargarGastoPage() {
  const [token, setToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [quien, setQuien] = useState('');

  // gasto
  const [preview, setPreview] = useState<string | null>(null);
  const [imgData, setImgData] = useState<{ dataUrl: string; mediaType: string } | null>(null);
  const [texto, setTexto] = useState('');
  const [tipo, setTipo] = useState('');
  const [clasif, setClasif] = useState<'fijo' | 'variable'>('variable');
  const [monto, setMonto] = useState('');
  const [fecha, setFecha] = useState('');
  const [detalle, setDetalle] = useState('');

  // mercadería
  const [mercaImg, setMercaImg] = useState<{ dataUrl: string; mediaType: string } | null>(null);
  const [mercaPreview, setMercaPreview] = useState<string | null>(null);
  const [insumos, setInsumos] = useState<InsumoMini[]>([]);
  const [categorias, setCategorias] = useState<CategoriaMini[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);

  const [step, setStep] = useState<'input' | 'loading' | 'review' | 'merca' | 'done'>('input');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [ultimo, setUltimo] = useState('');
  const [doneTitle, setDoneTitle] = useState('¡Listo!');

  useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get('k'));
    setReady(true);
    try { setQuien(localStorage.getItem(NOMBRE_KEY) || ''); } catch { /* ignore */ }
  }, []);

  function guardarNombre(v: string) {
    setQuien(v);
    try { localStorage.setItem(NOMBRE_KEY, v); } catch { /* ignore */ }
  }

  async function onFile(file: File, cual: 'gasto' | 'merca') {
    setError('');
    try {
      const r = await resizeImage(file);
      if (cual === 'gasto') { setImgData(r); setPreview(r.dataUrl); }
      else { setMercaImg(r); setMercaPreview(r.dataUrl); }
    } catch { setError('No se pudo leer la imagen'); }
  }

  // --- Gasto ---
  async function leer() {
    setError('');
    if (!imgData && !texto.trim()) { setError('Sacá una foto o escribí el gasto'); return; }
    setStep('loading');
    try {
      const res = await fetch('/api/gastos/publico', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, action: 'leer', image: imgData?.dataUrl, mediaType: imgData?.mediaType, texto }),
      });
      const d = await res.json();
      if (!res.ok) { setError(d.error || 'No se pudo leer'); setStep('input'); return; }
      setTipo(d.tipo || 'Varios');
      setMonto(String(d.monto || ''));
      setFecha(d.fecha || new Date().toISOString().slice(0, 10));
      setDetalle([d.comercio, d.descripcion].filter(Boolean).join(' · '));
      setStep('review');
    } catch { setError('Error de conexión'); setStep('input'); }
  }

  async function guardar() {
    setError('');
    if (!tipo.trim()) { setError('Falta el tipo'); return; }
    if (!monto || Number(monto) <= 0) { setError('Falta el monto'); return; }
    setBusy(true);
    try {
      const res = await fetch('/api/gastos/publico', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, action: 'crear', tipo: tipo.trim(), clasificacion: clasif, monto: Number(monto), fecha, detalle: detalle.trim(), quien }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { setError(d.error || 'No se pudo guardar'); return; }
      setDoneTitle('¡Gasto cargado!');
      setUltimo(`$${Number(monto).toLocaleString('es-AR')} en ${tipo.trim()}`);
      setStep('done');
    } finally { setBusy(false); }
  }

  // --- Mercadería ---
  async function leerMerca() {
    setError('');
    if (!mercaImg) { setError('Sacá la foto del ticket'); return; }
    setStep('loading');
    try {
      const [leerRes, catRes] = await Promise.all([
        fetch('/api/gastos/publico', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token, action: 'leer', image: mercaImg.dataUrl, mediaType: mercaImg.mediaType }),
        }).then(r => r.json()),
        fetch('/api/gastos/publico', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token, action: 'catalogo' }),
        }).then(r => r.json()),
      ]);
      const items: ItemFactura[] = Array.isArray(leerRes?.items) ? leerRes.items : [];
      if (!items.length) { setError('No detecté productos en el ticket. Probá con una foto más clara.'); setStep('input'); return; }
      const insArr: InsumoMini[] = Array.isArray(catRes?.insumos) ? catRes.insumos : [];
      setInsumos(insArr);
      setCategorias(Array.isArray(catRes?.categorias) ? catRes.categorias : []);
      setMatches(items.map(it => {
        const n = norm(it.nombre);
        const m = insArr.find(i => { const x = norm(i.nombre); return x && (n.includes(x) || x.includes(n)); });
        const precio = it.precio_unitario || it.precio_total || 0;
        return { nombre: it.nombre, cantidad: it.cantidad, unidad: it.unidad, precio, target: m ? String(m.id) : '', categoria_id: '', nuevoPrecio: String(precio), sumarStock: false };
      }));
      setStep('merca');
    } catch { setError('Error de conexión'); setStep('input'); }
  }

  function updMatch(i: number, patch: Partial<Match>) {
    setMatches(prev => prev.map((m, idx) => (idx === i ? { ...m, ...patch } : m)));
  }

  async function aplicarMerca() {
    const payload = matches.filter(m => m.target !== '').map(m => ({
      insumo_id: m.target !== 'new' ? Number(m.target) : undefined,
      crear: m.target === 'new',
      categoria_id: m.target === 'new' && m.categoria_id ? Number(m.categoria_id) : undefined,
      nombre: m.nombre, cantidad: m.cantidad, unidad: m.unidad, precio: Number(m.nuevoPrecio) || 0, sumarStock: m.sumarStock,
    }));
    if (!payload.length) { setError('Elegí al menos un producto'); return; }
    setBusy(true);
    try {
      const res = await fetch('/api/gastos/publico', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, action: 'mercaderia', items: payload }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { setError(d.error || 'No se pudo actualizar'); return; }
      setDoneTitle('¡Mercadería actualizada!');
      setUltimo(`${d.actualizados || 0} precios · ${d.creados || 0} nuevos`);
      setStep('done');
    } finally { setBusy(false); }
  }

  function reset() {
    setPreview(null); setImgData(null); setTexto('');
    setTipo(''); setClasif('variable'); setMonto(''); setFecha(''); setDetalle('');
    setMercaImg(null); setMercaPreview(null); setMatches([]);
    setError(''); setStep('input');
  }

  if (!ready) return <div className="flex min-h-screen items-center justify-center text-gray-400"><Loader2 className="animate-spin" /></div>;
  if (!token) return (
    <div className="flex min-h-screen items-center justify-center p-6 text-center">
      <div>
        <p className="text-lg font-semibold text-gray-800">Link inválido</p>
        <p className="mt-1 text-sm text-gray-500">Pedile a Milettis el link correcto.</p>
      </div>
    </div>
  );

  return (
    <div className="mx-auto min-h-screen max-w-md bg-white px-4 py-6">
      <div className="mb-5 text-center">
        <h1 className="text-xl font-bold text-gray-900">Milettis</h1>
        <p className="text-sm text-gray-500">Cargá gastos o actualizá precios con una foto.</p>
      </div>

      {error && <div className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

      {step === 'input' && (
        <div className="space-y-6">
          <div>
            <label className="text-xs text-gray-500">¿Quién sos? (opcional)</label>
            <input value={quien} onChange={e => guardarNombre(e.target.value)} placeholder="Tu nombre"
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
          </div>

          {/* Opción 1: gasto */}
          <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/50 p-4">
            <p className="text-sm font-semibold text-amber-800">1 · Cargar un gasto</p>
            <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-amber-300 bg-white p-6 text-center active:border-amber-500">
              {preview ? <img src={preview} alt="factura" className="max-h-48 rounded" /> : (
                <>
                  <Camera className="text-amber-500" size={28} />
                  <span className="text-sm font-medium text-gray-700">Foto de la factura</span>
                </>
              )}
              <input type="file" accept="image/*" capture="environment" className="hidden"
                onChange={e => e.target.files?.[0] && onFile(e.target.files[0], 'gasto')} />
            </label>
            <textarea value={texto} onChange={e => setTexto(e.target.value)} rows={1}
              placeholder='o escribilo: "verdulería 3500"'
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
            <button onClick={leer}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-2.5 font-semibold text-white active:bg-amber-600">
              <Sparkles size={16} /> Leer y cargar gasto
            </button>
          </div>

          {/* Opción 2: mercadería */}
          <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
            <p className="text-sm font-semibold text-emerald-800">2 · Actualizar precios de mercadería</p>
            <p className="text-xs text-gray-500">Subí el ticket y actualizá los precios de tus insumos sin cargar cada uno a mano.</p>
            <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-emerald-300 bg-white p-6 text-center active:border-emerald-500">
              {mercaPreview ? <img src={mercaPreview} alt="ticket" className="max-h-48 rounded" /> : (
                <>
                  <Package className="text-emerald-500" size={28} />
                  <span className="text-sm font-medium text-gray-700">Foto del ticket de compra</span>
                </>
              )}
              <input type="file" accept="image/*" capture="environment" className="hidden"
                onChange={e => e.target.files?.[0] && onFile(e.target.files[0], 'merca')} />
            </label>
            <button onClick={leerMerca}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 font-semibold text-white active:bg-emerald-700">
              <Sparkles size={16} /> Leer ticket
            </button>
          </div>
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
            <input value={tipo} onChange={e => setTipo(e.target.value)} className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-xs text-gray-500">¿Es un gasto fijo o variable?</label>
            <div className="mt-1 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setClasif('fijo')}
                className={`rounded-md border px-3 py-2 text-sm font-medium ${clasif === 'fijo' ? 'border-slate-700 bg-slate-700 text-white' : 'border-gray-300 bg-white text-gray-600'}`}>
                🏠 Fijo
              </button>
              <button type="button" onClick={() => setClasif('variable')}
                className={`rounded-md border px-3 py-2 text-sm font-medium ${clasif === 'variable' ? 'border-amber-500 bg-amber-500 text-white' : 'border-gray-300 bg-white text-gray-600'}`}>
                🛒 Variable
              </button>
            </div>
            <p className="mt-1 text-[11px] text-gray-400">Fijo = todos los meses igual (alquiler, sueldos, servicios). Variable = cambia según las ventas (mercadería, packaging).</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-gray-500">Monto</label>
              <input type="number" value={monto} onChange={e => setMonto(e.target.value)} className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs text-gray-500">Fecha</label>
              <input type="date" value={fecha} onChange={e => setFecha(e.target.value)} className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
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

      {step === 'merca' && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-gray-800">
            <Package size={16} className="text-emerald-600" /> Productos del ticket
          </div>
          <p className="text-xs text-gray-500">Emparejá cada producto con un insumo (o creá uno nuevo) y confirmá el precio.</p>
          {matches.map((m, i) => {
            const insumo = insumos.find(x => String(x.id) === m.target);
            return (
              <div key={i} className="rounded-lg border border-gray-200 p-3">
                <div className="text-sm font-medium text-gray-800">{m.nombre}</div>
                <div className="mb-2 text-xs text-gray-400">{m.cantidad} {m.unidad} · detectado {fmt(m.precio)}</div>
                <select value={m.target} onChange={e => updMatch(i, { target: e.target.value })}
                  className="w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm">
                  <option value="">— Omitir —</option>
                  <option value="new">➕ Crear insumo nuevo</option>
                  {insumos.map(x => <option key={x.id} value={String(x.id)}>{x.nombre}</option>)}
                </select>
                {m.target === 'new' && (
                  <select value={m.categoria_id} onChange={e => updMatch(i, { categoria_id: e.target.value })}
                    className="mt-2 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm">
                    <option value="">Categoría…</option>
                    {categorias.map(c => <option key={c.id} value={String(c.id)}>{c.emoji} {c.nombre}</option>)}
                  </select>
                )}
                {m.target !== '' && (
                  <div className="mt-2 flex items-center gap-3">
                    <div className="flex-1">
                      <label className="text-[11px] text-gray-500">Precio {insumo ? `(actual ${fmt(insumo.precio_presentacion)})` : ''}</label>
                      <input type="number" value={m.nuevoPrecio} onChange={e => updMatch(i, { nuevoPrecio: e.target.value })}
                        className="mt-0.5 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm" />
                    </div>
                    <label className="mt-4 inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-gray-600">
                      <input type="checkbox" checked={m.sumarStock} onChange={e => updMatch(i, { sumarStock: e.target.checked })} className="rounded" /> sumar stock
                    </label>
                  </div>
                )}
              </div>
            );
          })}
          <div className="flex gap-2 pt-1">
            <button onClick={() => setStep('input')}
              className="inline-flex items-center gap-1 rounded-xl border border-gray-300 px-4 py-3 text-sm text-gray-600 active:bg-gray-50">
              <ArrowLeft size={16} /> Volver
            </button>
            <button onClick={aplicarMerca} disabled={busy}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 font-semibold text-white active:bg-emerald-700 disabled:opacity-50">
              <Check size={18} /> {busy ? 'Aplicando…' : 'Actualizar mercadería'}
            </button>
          </div>
        </div>
      )}

      {step === 'done' && (
        <div className="flex flex-col items-center gap-4 py-12 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600"><Check size={32} /></div>
          <div>
            <p className="text-lg font-semibold text-gray-900">{doneTitle}</p>
            <p className="mt-1 text-sm text-gray-500">{ultimo}</p>
          </div>
          <button onClick={reset}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-3 font-semibold text-white active:bg-amber-600">
            <RotateCcw size={18} /> Cargar otro
          </button>
        </div>
      )}

      <p className="mt-8 text-center text-[11px] text-gray-300">Milettis</p>
    </div>
  );
}
