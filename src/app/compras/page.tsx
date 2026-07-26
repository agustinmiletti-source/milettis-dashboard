'use client';
import { useEffect, useMemo, useState } from 'react';
import { ShoppingBag, Share2, Loader2, Package, Check, ChefHat } from 'lucide-react';
import { toast } from 'sonner';

interface Insumo {
  id: number; nombre: string; unidad: string; proveedor: string | null;
  categoria_nombre: string | null; categoria_emoji: string | null;
  stock_actual: number; stock_minimo: number; punto_reorden: number;
  precio_presentacion: number; cantidad: number;
  status: 'critico' | 'bajo' | 'ok';
}
interface Aviso {
  id: string; nombre: string; proveedor: string | null;
  nivel: 'poco' | 'agotado'; nota: string | null; created_at: string;
}

function fmt(n: number) {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(Math.round(n));
}
function haceCuanto(iso: string) {
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return 'recién';
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  return `hace ${Math.floor(h / 24)} d`;
}
function sugerido(i: Insumo) {
  const objetivo = i.punto_reorden > 0 ? i.punto_reorden : (i.stock_minimo > 0 ? i.stock_minimo * 2 : 0);
  return Math.max(objetivo - i.stock_actual, 0);
}
function precioUnit(i: Insumo) {
  return i.cantidad > 0 ? i.precio_presentacion / i.cantidad : 0;
}

export default function ComprasPage() {
  const [insumos, setInsumos] = useState<Insumo[]>([]);
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const [loading, setLoading] = useState(true);
  const [comprados, setComprados] = useState<Set<number>>(new Set());

  function cargar() {
    setLoading(true);
    Promise.all([
      fetch('/api/reposicion').then(r => (r.ok ? r.json() : { avisos: [] })),
      fetch('/api/inventario').then(r => (r.ok ? r.json() : { insumos: [] })),
    ]).then(([rep, inv]) => {
      setAvisos(rep.avisos || []);
      setInsumos(inv.insumos || []);
    }).finally(() => setLoading(false));
  }
  useEffect(() => { cargar(); }, []);

  // Avisos de cocina ordenados: agotado primero
  const avisosOrd = useMemo(
    () => [...avisos].sort((a, b) => (a.nivel === b.nivel ? 0 : a.nivel === 'agotado' ? -1 : 1)),
    [avisos],
  );
  const faltantes = useMemo(() => insumos.filter(i => i.status !== 'ok'), [insumos]);
  // Agrupado por rubro / categoría (Materia prima, Papelera, Limpieza, etc.)
  const grupos = useMemo(() => {
    const map = new Map<string, Insumo[]>();
    for (const i of faltantes) {
      const cat = (i.categoria_nombre || '').trim() || 'Sin categoría';
      if (!map.has(cat)) map.set(cat, []);
      map.get(cat)!.push(i);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [faltantes]);
  const totalEstimado = useMemo(
    () => faltantes.filter(i => !comprados.has(i.id)).reduce((s, i) => s + sugerido(i) * precioUnit(i), 0),
    [faltantes, comprados],
  );

  const vacio = !loading && avisos.length === 0 && faltantes.length === 0;

  async function marcarComprado(id: string) {
    setAvisos(prev => prev.filter(a => a.id !== id)); // optimista
    const res = await fetch('/api/reposicion', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }),
    });
    if (!res.ok) { toast.error('No se pudo marcar'); cargar(); }
  }
  function toggleStock(id: number) {
    setComprados(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }

  function textoLista() {
    const hoy = new Date().toLocaleDateString('es-AR');
    let t = `🛒 Lista de compras — Milettis (${hoy})\n`;
    if (avisosOrd.length) {
      t += `\n👨‍🍳 Pedidos de la cocina:\n`;
      for (const a of avisosOrd) t += `- ${a.nombre}${a.nivel === 'agotado' ? ' (agotado)' : ''}\n`;
    }
    for (const [cat, items] of grupos) {
      const pend = items.filter(i => !comprados.has(i.id));
      if (!pend.length) continue;
      t += `\n${cat}\n`;
      for (const i of pend) { const q = sugerido(i); t += `- ${i.nombre}: ${q > 0 ? `${q} ${i.unidad}` : 'reponer'}\n`; }
    }
    if (totalEstimado > 0) t += `\nEstimado stock: ${fmt(totalEstimado)}`;
    return t;
  }
  async function compartir() {
    const texto = textoLista();
    try {
      if (navigator.share) await navigator.share({ text: texto });
      else { await navigator.clipboard.writeText(texto); toast.success('Lista copiada — pegala en WhatsApp'); }
    } catch { /* cancelado */ }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900">
            <ShoppingBag className="text-amber-600" size={24} /> Lista de compras
          </h1>
          <p className="text-sm text-gray-500">Lo que la cocina marcó que falta y lo que está bajo el mínimo.</p>
        </div>
        {!vacio && !loading && (
          <button onClick={compartir}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 font-medium text-white hover:bg-amber-600">
            <Share2 size={16} /> Compartir lista
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex h-40 items-center justify-center"><Loader2 className="animate-spin text-amber-500" /></div>
      ) : vacio ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-gray-200 bg-white py-16 text-center text-gray-500">
          <Package size={40} className="text-emerald-500" />
          <p className="font-medium text-gray-700">Todo en orden 🎉</p>
          <p className="text-sm">La cocina no marcó faltantes y no hay stock bajo el mínimo.</p>
        </div>
      ) : (
        <>
          {/* Pedidos de la cocina */}
          {avisosOrd.length > 0 && (
            <div className="rounded-xl border border-gray-200 bg-white">
              <div className="flex items-center gap-2 border-b border-gray-100 px-4 py-3">
                <ChefHat size={17} className="text-amber-600" />
                <h2 className="font-semibold text-gray-800">Pedidos de la cocina</h2>
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">{avisosOrd.length}</span>
              </div>
              <div>
                {avisosOrd.map(a => (
                  <div key={a.id} className="flex items-center gap-3 border-b border-gray-50 px-4 py-3 last:border-0">
                    <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${a.nivel === 'agotado' ? 'bg-red-500' : 'bg-amber-400'}`} />
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-gray-800">{a.nombre}</div>
                      <div className="text-xs text-gray-400">
                        {a.nivel === 'agotado' ? 'Se acabó' : 'Por acabarse'}
                        {a.proveedor ? ` · ${a.proveedor}` : ''} · {haceCuanto(a.created_at)}
                      </div>
                    </div>
                    <button onClick={() => marcarComprado(a.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100">
                      <Check size={14} /> Comprado
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Por stock bajo */}
          {faltantes.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-sm font-semibold text-gray-600">Detectado por stock bajo</h2>
                <span className="text-xs text-gray-400">estimado {fmt(totalEstimado)}</span>
              </div>
              {grupos.map(([cat, items]) => {
                const subtotal = items.filter(i => !comprados.has(i.id)).reduce((s, i) => s + sugerido(i) * precioUnit(i), 0);
                const emoji = items.find(i => i.categoria_emoji)?.categoria_emoji || '📦';
                return (
                  <div key={cat} className="rounded-xl border border-gray-200 bg-white">
                    <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2.5">
                      <span className="flex items-center gap-2 font-semibold text-gray-800"><span>{emoji}</span> {cat}</span>
                      <span className="text-sm text-gray-500">{fmt(subtotal)}</span>
                    </div>
                    <div>
                      {items.map(i => {
                        const q = sugerido(i);
                        const done = comprados.has(i.id);
                        return (
                          <button key={i.id} onClick={() => toggleStock(i.id)}
                            className={`flex w-full items-center gap-3 border-b border-gray-50 px-4 py-2.5 text-left last:border-0 ${done ? 'opacity-40' : ''}`}>
                            <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${done ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-gray-300'}`}>
                              {done && <Check size={13} />}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className={`font-medium text-gray-800 ${done ? 'line-through' : ''}`}>{i.nombre}</div>
                              <div className="text-xs text-gray-400">
                                hay {i.stock_actual} · mín {i.stock_minimo} {i.unidad}
                                {i.proveedor ? ` · ${i.proveedor}` : ''}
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
          )}
        </>
      )}
    </div>
  );
}
