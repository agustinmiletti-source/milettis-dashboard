'use client';
import { useEffect, useMemo, useState } from 'react';
import { Upload, Loader2, Check, FileText, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';

function fmt(n: number) {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(Math.round(n));
}

interface Item {
  fecha: string; descripcion: string; destinatario: string; monto: number; id: string;
  patron: string; tipo: string; ignorar: boolean; tieneRegla: boolean; yaImportado: boolean;
  recordar: boolean;
}

const getMes = () => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`; };

export default function ImportarMPPage() {
  const [step, setStep] = useState<'upload' | 'loading' | 'review' | 'done'>('upload');
  const [items, setItems] = useState<Item[]>([]);
  const [tipos, setTipos] = useState<string[]>([]);
  const [result, setResult] = useState<{ creados: number; ignorados: number; duplicados: number } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch(`/api/gastos?mes=${getMes()}`)
      .then(r => (r.ok ? r.json() : null))
      .then(d => { if (d?.categorias) setTipos(d.categorias.map((c: { nombre: string }) => c.nombre)); })
      .catch(() => {});
  }, []);

  async function onFile(file: File) {
    setStep('loading');
    try {
      const dataUrl: string = await new Promise((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(String(r.result));
        r.onerror = () => rej();
        r.readAsDataURL(file);
      });
      const res = await fetch('/api/gastos/importar-mp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'leer', pdf: dataUrl }),
      });
      const d = await res.json();
      if (!res.ok) { toast.error(d.error || 'No se pudo leer'); setStep('upload'); return; }
      setItems((d.items || []).map((it: Item) => ({ ...it, recordar: true })));
      setStep('review');
    } catch {
      toast.error('Error al leer el archivo'); setStep('upload');
    }
  }

  function upd(i: number, patch: Partial<Item>) {
    setItems(prev => prev.map((x, idx) => (idx === i ? { ...x, ...patch } : x)));
  }

  const pendientes = useMemo(() => items.filter(it => !it.yaImportado), [items]);
  const aImportar = useMemo(() => pendientes.filter(it => !it.ignorar && it.tipo.trim()), [pendientes]);
  const sinTipo = useMemo(() => pendientes.filter(it => !it.ignorar && !it.tipo.trim()).length, [pendientes]);
  const totalImportar = useMemo(() => aImportar.reduce((s, it) => s + it.monto, 0), [aImportar]);

  async function importar() {
    setBusy(true);
    try {
      const res = await fetch('/api/gastos/importar-mp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'crear', items: pendientes }),
      });
      const d = await res.json();
      if (!res.ok) { toast.error(d.error || 'No se pudo importar'); return; }
      setResult(d);
      setStep('done');
    } finally { setBusy(false); }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900">
          <FileText className="text-sky-600" size={24} /> Importar gastos de Mercado Pago
        </h1>
        <p className="text-sm text-gray-500">Subí el <b>Resumen de cuenta</b> (PDF). Lee las salidas, las clasifica y aprende tus proveedores.</p>
      </div>

      {step === 'upload' && (
        <label className="flex cursor-pointer flex-col items-center gap-3 rounded-xl border-2 border-dashed border-gray-300 p-10 text-center hover:border-sky-400">
          <Upload className="text-sky-500" size={34} />
          <span className="text-sm font-medium text-gray-700">Subir el PDF del Resumen de cuenta de MP</span>
          <span className="text-xs text-gray-400">Solo se cargan las salidas (gastos). Los ingresos se ignoran.</span>
          <input type="file" accept="application/pdf" className="hidden"
            onChange={e => e.target.files?.[0] && onFile(e.target.files[0])} />
        </label>
      )}

      {step === 'loading' && (
        <div className="flex flex-col items-center gap-3 py-16 text-gray-500">
          <Loader2 className="animate-spin text-sky-500" size={30} />
          <p className="text-sm">Leyendo el resumen… (puede tardar unos segundos)</p>
        </div>
      )}

      {step === 'review' && (
        <>
          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-gray-200 bg-white p-4 text-sm">
            <span><b>{aImportar.length}</b> a importar · <b>{fmt(totalImportar)}</b></span>
            {sinTipo > 0 && <span className="flex items-center gap-1 text-amber-600"><AlertCircle size={14} /> {sinTipo} sin clasificar</span>}
            <span className="text-gray-400">{items.filter(i => i.yaImportado).length} ya cargados · {pendientes.filter(i => i.ignorar).length} a ignorar</span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-left text-xs uppercase text-gray-400">
                  <th className="px-3 py-2">Fecha</th>
                  <th className="px-3 py-2">Detalle</th>
                  <th className="px-3 py-2 text-right">Monto</th>
                  <th className="px-3 py-2">Tipo de gasto</th>
                  <th className="px-3 py-2 text-center">Ignorar</th>
                  <th className="px-3 py-2 text-center">Recordar</th>
                </tr>
              </thead>
              <tbody>
                {items.map((it, i) => (
                  <tr key={`${it.id}-${i}`} className={`border-b border-gray-100 last:border-0 ${it.yaImportado ? 'opacity-40' : ''}`}>
                    <td className="whitespace-nowrap px-3 py-2 text-gray-500">{it.fecha.slice(8, 10)}/{it.fecha.slice(5, 7)}</td>
                    <td className="px-3 py-2">
                      <div className="font-medium text-gray-800">{it.destinatario || '—'}</div>
                      <div className="text-xs text-gray-400">{it.descripcion}</div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right font-semibold text-gray-900">{fmt(it.monto)}</td>
                    <td className="px-3 py-2">
                      {it.yaImportado ? (
                        <span className="text-xs text-gray-400">ya cargado</span>
                      ) : (
                        <input list="tipos-mp" value={it.tipo} disabled={it.ignorar}
                          onChange={e => upd(i, { tipo: e.target.value })}
                          placeholder="Ej: Verdulería"
                          className="w-40 rounded-md border border-gray-300 px-2 py-1.5 text-sm disabled:bg-gray-100" />
                      )}
                    </td>
                    <td className="px-3 py-2 text-center">
                      {!it.yaImportado && (
                        <input type="checkbox" checked={it.ignorar} onChange={e => upd(i, { ignorar: e.target.checked })} className="rounded" />
                      )}
                    </td>
                    <td className="px-3 py-2 text-center">
                      {!it.yaImportado && (
                        <input type="checkbox" checked={it.recordar} onChange={e => upd(i, { recordar: e.target.checked })} className="rounded" />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <datalist id="tipos-mp">{tipos.map(t => <option key={t} value={t} />)}</datalist>
          </div>

          <div className="flex items-center gap-3">
            <button onClick={() => { setStep('upload'); setItems([]); }}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-600 hover:bg-gray-50">Cancelar</button>
            <button onClick={importar} disabled={busy || aImportar.length === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-5 py-2 font-medium text-white hover:bg-sky-700 disabled:opacity-50">
              <Check size={16} /> {busy ? 'Importando…' : `Importar ${aImportar.length} gastos`}
            </button>
          </div>
          <p className="text-xs text-gray-400">
            &quot;Recordar&quot; guarda la regla: la próxima vez ese proveedor se clasifica solo (o se ignora solo). Marcá &quot;Ignorar&quot; para movimientos personales o transferencias a tu banco.
          </p>
        </>
      )}

      {step === 'done' && result && (
        <div className="flex flex-col items-center gap-4 py-12 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600"><Check size={32} /></div>
          <div>
            <p className="text-lg font-semibold text-gray-900">Importación lista</p>
            <p className="mt-1 text-sm text-gray-500">
              {result.creados} gastos cargados · {result.ignorados} ignorados{result.duplicados ? ` · ${result.duplicados} ya estaban` : ''}
            </p>
          </div>
          <button onClick={() => { setStep('upload'); setItems([]); setResult(null); }}
            className="rounded-lg bg-sky-600 px-6 py-2 font-medium text-white hover:bg-sky-700">Importar otro</button>
        </div>
      )}
    </div>
  );
}
