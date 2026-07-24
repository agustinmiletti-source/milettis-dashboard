'use client';
import { useEffect, useMemo, useState } from 'react';
import { ShoppingBag, Share2, Loader2, Package, Check } from 'lucide-react';
import { toast } from 'sonner';

interface Insumo {
  id: number; nombre: string; unidad: string; proveedor: string | null;
  stock_actual: number; stock_minimo: number; punto_reorden: number;
  precio_presentacion: number; cantidad: number;
  status: 'critico' | 'bajo' | 'ok';
}

function fmt(n: number) {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(Math.round(n));
}

// Cuánto comprar: objetivo = punto de reorden (o el doble del mínimo) menos lo que hay.
function sugerido(i: Insumo) {
  const objetivo = i.punto_reorden > 0 ? i.punto_reorden : (i.stock_minimo > 0 ? i.stock_minimo * 2 : 0);
  return Math.max(objetivo - i.stock_actual, 0);
}
function precioUnit(i: Insumo) {
  return i.cantidad > 0 ? i.precio_presentacion / i.cantidad : 0;
}

export default function ComprasPage() {
  const [insumos, setInsumos] = useState<Insumo[]>([]);
  const [loading, setLoading] = useState(true);
  const [comprados, setComprados] = useState<Set<number>>(new Set());

  useEffect(() => {
    fetch('/api/inventario')
      .then(r => (r.ok ? r.json() : null))
      .then(d => { if (d) setInsumos(d.insumos || []); })
      .finally(() => setLoading(false));
  }, []);

  const faltantes = useMemo(() => insumos.filter(i => i.status !== 'ok'), [insumos]);

  // Agrupado por proveedor
  const grupos = useMemo(() => {
    const map = new Map<string, Insumo[]>();
    for (const i of faltantes) {
      const prov = (i.proveedor || '').trim() || 'Sin proveedor';
      if (!map.has(prov)) map.set(prov, []);
      map.get(prov)!.push(i);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [faltantes]);

  const totalEstimado = useMemo(
    () => faltantes.filter(i => !comprados.has(i.id)).reduce((s, i) => s + sugerido(i) * precioUnit(i), 0),
    [faltantes, comprados],
  );

  function toggle(id: number) {
    setComprados(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }

  function textoLista() {
    const hoy = new Date().toLocaleDateString('es-AR');
    let t = `🛒 Lista de compras — Milettis (${hoy})\n`;
    for (const [prov, items] of grupos) {
      const pend = items.filter(i => !comprados.has(i.id));
      if (!pend.length) continue;
      t += `\n📦 ${prov}\n`;
      for (const i of pend) {
        const q = sugerido(i);
        t += `- ${i.nombre}: ${q > 0 ? `${q} ${i.unidad}` : 'reponer'}\n`;
      }
    }
    t += `\nTotal estimado: ${fmt(totalEstimado)}`;
    return t;
  }

  async function compartir() {
    const texto = textoLista();
    try {
      if (navigator.share) {
        await navigator.share({ text: texto });
      } else {
        await navigator.clipboard.writeText(texto);
        toast.success('Lista copiada — pegala en WhatsApp');
      }
    } catch { /* usuario canceló */ }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900">
            <ShoppingBag className="text-amber-600" size={24} /> Lista de compras
          </h1>
          <p className="text-sm text-gray-500">Lo que está por debajo del mínimo, agrupado por proveedor.</p>
        </div>
        {faltantes.length > 0 && (
          <button onClick={compartir}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 font-medium text-white hover:bg-amber-600">
            <Share2 size={16} /> Compartir lista
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex h-40 items-center justify-center"><Loader2 className="animate-spin text-amber-500" /></div>
      ) : faltantes.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-gray-200 bg-white py-16 text-center text-gray-500">
          <Package size={40} className="text-emerald-500" />
          <p className="font-medium text-gray-700">Todo en orden 🎉</p>
          <p className="text-sm">No hay insumos por debajo del mínimo.</p>
          <p className="max-w-sm text-xs text-gray-400">Si esperabas ver faltantes, revisá que tus insumos tengan un <b>stock mínimo</b> definido en Stock.</p>
        </div>
      ) : (
        <>
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm">
            <span className="font-semibold text-amber-800">{faltantes.filter(i => !comprados.has(i.id)).length} insumos</span>
            <span className="text-amber-700"> a comprar · estimado </span>
            <span className="font-semibold text-amber-800">{fmt(totalEstimado)}</span>
          </div>

          <div className="space-y-4">
            {grupos.map(([prov, items]) => {
              const subtotal = items.filter(i => !comprados.has(i.id)).reduce((s, i) => s + sugerido(i) * precioUnit(i), 0);
              return (
                <div key={prov} className="rounded-xl border border-gray-200 bg-white">
                  <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2.5">
                    <span className="flex items-center gap-2 font-semibold text-gray-800"><Package size={15} className="text-gray-400" /> {prov}</span>
                    <span className="text-sm text-gray-500">{fmt(subtotal)}</span>
                  </div>
                  <div>
                    {items.map(i => {
                      const q = sugerido(i);
                      const done = comprados.has(i.id);
                      return (
                        <button key={i.id} onClick={() => toggle(i.id)}
                          className={`flex w-full items-center gap-3 border-b border-gray-50 px-4 py-2.5 text-left last:border-0 ${done ? 'opacity-40' : ''}`}>
                          <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${done ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-gray-300'}`}>
                            {done && <Check size={13} />}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className={`font-medium text-gray-800 ${done ? 'line-through' : ''}`}>{i.nombre}</div>
                            <div className="text-xs text-gray-400">
                              hay {i.stock_actual} · mín {i.stock_minimo} {i.unidad}
                              {i.status === 'critico' && <span className="ml-2 rounded-full bg-red-100 px-1.5 py-0.5 text-[10px] font-medium text-red-600">crítico</span>}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="font-semibold text-gray-900">{q > 0 ? `${q} ${i.unidad}` : 'reponer'}</div>
                            {q > 0 && precioUnit(i) > 0 && <div className="text-xs text-gray-400">~{fmt(q * precioUnit(i))}</div>}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-gray-400">Tocá un insumo para marcarlo como comprado (se saca del total). El costo es estimado según el último precio cargado.</p>
        </>
      )}
    </div>
  );
}
