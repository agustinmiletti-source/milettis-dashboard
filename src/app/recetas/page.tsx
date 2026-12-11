'use client';
import { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2, X, Save, ChevronDown, ChevronUp, UtensilsCrossed, Package, Camera, Eye, EyeOff, FlaskConical, Calculator } from 'lucide-react';
import { RecetaFotoModal } from '@/components/RecetaFotoModal';
import MezclasTab from '@/components/MezclasTab';
import CalculadoraTab from '@/components/CalculadoraTab';
import { toast } from 'sonner';
import { RecetaSchema } from '@/lib/validation';
import { useFormValidation } from '@/hooks/useFormValidation';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ResponsiveTable } from '@/components/ResponsiveTable';
import { EmptyState } from '@/components/EmptyState';
import { MercaderiaTab } from '@/components/MercaderiaTab';

interface Ingrediente {
  id: number; insumo_id: number; cantidad: number; unidad: string;
  insumo_nombre: string; precio_unitario: number; costo: number;
}

interface Composicion {
  receta_id: number; receta_nombre: string; cantidad: number; costo_unitario: number;
}

interface Receta {
  id: number; nombre: string; tipo?: string; costo_envase: number; otros_costos: number;
  precio_venta: number; unidades_rinde: number; unidades_vendidas_dia: number;
  equivale_a?: number; producto_base?: string; mostrar_en_ventas?: boolean; subgrupo?: string;
  ingredientes: Ingrediente[]; composiciones?: Composicion[];
  costo_ingredientes: number; costo_total: number;
  costo_por_unidad: number; ganancia: number | null; margen: number | null;
}

interface Insumo { id: number; nombre: string; precio_unitario: number; es_mezcla: number; unidad: string; gramos_totales?: number | null; }

interface Categoria { id: number; nombre: string; emoji: string; orden: number; }

interface GastosResumen { totalGastos: number; totalUnidadesMes: number; costoPorUnidad: number; }

function fmt(n: number) { return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n); }
function fmtDec(n: number) { return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 2 }).format(n); }

export default function RecetasPage() {
  const [recetas, setRecetas] = useState<Receta[]>([]);
  const [insumos, setInsumos] = useState<Insumo[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [gastos, setGastos] = useState<GastosResumen | null>(null);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [editing, setEditing] = useState<Receta | null>(null);
  const [adding, setAdding] = useState(false);
  const [formMain, setFormMain] = useState<{ nombre: string; tipo: 'simple' | 'compuesta'; costo_envase: number; otros_costos: number; precio_venta: number; unidades_rinde: number; unidades_vendidas_dia: number; categoria_id?: number; equivale_a: number; producto_base: string; mostrar_en_ventas: boolean; subgrupo: string }>({ nombre: '', tipo: 'simple', costo_envase: 0, otros_costos: 0, precio_venta: 0, unidades_rinde: 1, unidades_vendidas_dia: 0, equivale_a: 1, producto_base: '', mostrar_en_ventas: true, subgrupo: '' });
  const [formIngs, setFormIngs] = useState<{ insumo_id: number; cantidad: number; unidad: string }[]>([]);
  const [formComps, setFormComps] = useState<{ receta_id: number; cantidad: number }[]>([]);
  const [costoPrevio, setCostoPrevio] = useState<any>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);
  const [loadingMenu, setLoadingMenu] = useState(false);
  const { errors, validate } = useFormValidation(RecetaSchema);
  const [tab, setTab] = useState<'productos' | 'mercaderia' | 'mezclas' | 'calculadora'>('productos');

  // Las mezclas ya no son una pantalla aparte: son una receta base que se usa en
  // otras recetas, así que viven en esta misma ventana. /mezclas redirige acá con
  // ?tab=mezclas; se lee después del montaje para no romper la hidratación.
  useEffect(() => {
    const pedido = new URLSearchParams(window.location.search).get('tab');
    if (pedido === 'mercaderia' || pedido === 'mezclas' || pedido === 'calculadora') setTab(pedido);
  }, []);
  const [showFoto, setShowFoto] = useState(false);

  const loadMenuCafe = useCallback(async () => {
    setLoadingMenu(true);
    try {
      const res = await fetch('/api/recetas/seed-menu-cafe', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        toast.success(`✅ ${data.insertadas} recetas del Menú Café creadas`);
        load();
      } else {
        toast.error(data.error || 'Error al cargar el menú');
      }
    } catch (err) {
      toast.error('Error al cargar el menú café');
    } finally {
      setLoadingMenu(false);
    }
  }, []);

  const load = useCallback(() => {
    fetch('/api/recetas').then(r => { if (r.ok) return r.json(); throw new Error('auth'); }).then(setRecetas).catch(() => {});
    fetch('/api/insumos').then(r => { if (r.ok) return r.json(); throw new Error('auth'); }).then(setInsumos).catch(() => {});
    fetch('/api/recetas/categorias').then(r => { if (r.ok) return r.json(); throw new Error('auth'); }).then(data => setCategorias(data.categorias || [])).catch(() => {});
    fetch('/api/gastos/resumen').then(r => { if (r.ok) return r.json(); throw new Error('auth'); }).then(setGastos).catch(() => {});
  }, []);

  useEffect(() => { load(); }, [load]);

  function startAdd() {
    setAdding(true); setEditing(null);
    setFormMain({ nombre: '', tipo: 'simple', costo_envase: 0, otros_costos: 0, precio_venta: 0, unidades_rinde: 1, unidades_vendidas_dia: 0, equivale_a: 1, producto_base: '', mostrar_en_ventas: true, subgrupo: '' });
    setFormIngs([]);
    setFormComps([]);
    setCostoPrevio(null);
  }

  async function toggleVenta(r: Receta) {
    const nuevo = r.mostrar_en_ventas === false; // si está oculta, mostrarla
    const res = await fetch('/api/recetas', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: r.id, mostrar_en_ventas: nuevo }) });
    if (res.ok) { load(); toast.success(nuevo ? 'Se muestra en Ventas' : 'Oculta de Ventas'); }
    else toast.error('No se pudo cambiar');
  }

  function startEdit(r: Receta) {
    setEditing(r); setAdding(false);
    setFormMain({ nombre: r.nombre, tipo: (r.tipo || 'simple') as 'simple' | 'compuesta', costo_envase: r.costo_envase, otros_costos: r.otros_costos, precio_venta: r.precio_venta, unidades_rinde: r.unidades_rinde, unidades_vendidas_dia: r.unidades_vendidas_dia, categoria_id: (r as any).categoria_id, equivale_a: r.equivale_a || 1, producto_base: r.producto_base || '', mostrar_en_ventas: r.mostrar_en_ventas !== false, subgrupo: r.subgrupo || '' });
    setFormIngs(r.ingredientes.map(i => ({ insumo_id: i.insumo_id, cantidad: i.cantidad, unidad: i.unidad })));
    setFormComps((r.composiciones || []).map(c => ({ receta_id: c.receta_id, cantidad: c.cantidad })));
    setCostoPrevio(null);
  }

  async function calcularCostoComposicion() {
    const compsValidos = formComps.filter(c => c.receta_id > 0);
    const ingsValidos = formIngs.filter(i => i.insumo_id > 0 && i.cantidad > 0);

    if (compsValidos.length === 0 && ingsValidos.length === 0) {
      setCostoPrevio(null);
      return;
    }

    try {
      const res = await fetch('/api/recetas/composiciones', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          componentes: compsValidos,
          ingredientes: ingsValidos,
          costo_envase: formMain.costo_envase,
          otros_costos: formMain.otros_costos,
          unidades_rinde: formMain.unidades_rinde
        })
      });
      if (res.ok) {
        const data = await res.json();
        setCostoPrevio(data);
      }
    } catch {
      // Silently fail on preview calculation
    }
  }

  async function handleSave() {
    try {
      const validIngs = formIngs.filter(i => i.insumo_id && i.cantidad > 0);
      const validComps = formComps.filter(c => c.receta_id > 0 && c.cantidad > 0);
      const tipo = validComps.length > 0 ? 'compuesta' : 'simple';
      const payload = { ...formMain, tipo, ingredientes: validIngs, composiciones: validComps };
      if (!validate(payload)) return;

      const isEdit = !!editing;
      const res = await fetch('/api/recetas', {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(isEdit ? { id: editing!.id, ...payload } : payload)
      });

      if (!res.ok) {
        const data = await res.json();
        if (data.fieldErrors) {
          toast.error('Revisa los errores marcados');
        } else {
          toast.error(data.error || 'Error al guardar');
        }
        return;
      }

      setEditing(null); setAdding(false); load();
      toast.success(isEdit ? 'Receta actualizada' : 'Receta creada');
    } catch {
      toast.error('Error al guardar la receta');
    }
  }

  async function handleDelete() {
    if (deleteConfirm === null) return;
    try {
      const res = await fetch('/api/recetas', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: deleteConfirm }) });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || 'Error al eliminar la receta');
        return;
      }
      setDeleteConfirm(null);
      load();
      toast.success('Receta eliminada');
    } catch (error) {
      toast.error('Error al eliminar la receta');
    }
  }

  const showForm = editing || adding;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Recetas y Costos</h1>
          <p className="text-gray-500 text-sm">
            {tab === 'productos'
              ? `${recetas.length} productos cargados`
              : tab === 'mercaderia'
                ? 'Precios de tu mercadería'
                : tab === 'mezclas'
                  ? 'Mezclas base que después usan otras recetas'
                  : 'Precio de venta por canal, con comisiones e impuestos'}
          </p>
        </div>
        {tab === 'productos' && (
          <div className="flex gap-2">
            <button onClick={loadMenuCafe} disabled={loadingMenu} className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed">
              {loadingMenu ? '⏳ Cargando...' : '🍰 Cargar Menú Café'}
            </button>
            <button onClick={() => setShowFoto(true)} className="flex items-center gap-2 border border-emerald-300 bg-emerald-50 text-emerald-700 px-4 py-2 rounded-lg hover:bg-emerald-100 text-sm font-medium">
              <Camera size={16} /> Cargar con foto
            </button>
            <button onClick={startAdd} className="flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-lg hover:bg-emerald-700 text-sm font-medium">
              <Plus size={16} /> Nueva Receta
            </button>
          </div>
        )}
      </div>

      {/* Pestañas: Productos (recetas + costos), Mercadería (insumos y precios), Mezclas (recetas base) y Calculadora (precio por canal) */}
      <div className="flex gap-1 border-b border-gray-200">
        <button
          onClick={() => setTab('productos')}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition ${
            tab === 'productos' ? 'border-emerald-600 text-emerald-700' : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          <UtensilsCrossed size={16} /> Productos
        </button>
        <button
          onClick={() => setTab('mercaderia')}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition ${
            tab === 'mercaderia' ? 'border-emerald-600 text-emerald-700' : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          <Package size={16} /> Mercadería
        </button>
        <button
          onClick={() => setTab('mezclas')}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition ${
            tab === 'mezclas' ? 'border-emerald-600 text-emerald-700' : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          <FlaskConical size={16} /> Mezclas
        </button>
        <button
          onClick={() => setTab('calculadora')}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition ${
            tab === 'calculadora' ? 'border-emerald-600 text-emerald-700' : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          <Calculator size={16} /> Calculadora de precios
        </button>
      </div>

      {tab === 'mercaderia' && <MercaderiaTab onChanged={load} />}

      {tab === 'mezclas' && <MezclasTab />}

      {tab === 'calculadora' && <CalculadoraTab />}

      {tab === 'productos' && (<>

      {/* Delete confirmation dialog */}
      {deleteConfirm !== null && (
        <ConfirmDialog
          title="Eliminar Receta"
          message="¿Estás seguro de que quieres eliminar esta receta? Esta acción no se puede deshacer."
          confirmText="Eliminar"
          cancelText="Cancelar"
          isDangerous={true}
          onConfirm={handleDelete}
          onCancel={() => setDeleteConfirm(null)}
        />
      )}

      {showFoto && (
        <RecetaFotoModal
          onClose={() => setShowFoto(false)}
          onCreated={load}
          insumos={insumos}
          categorias={categorias}
        />
      )}

      {showForm && (
        <div className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center p-4" onClick={() => { setEditing(null); setAdding(false); }}>
          <div className="bg-white rounded-xl p-4 sm:p-6 w-full max-w-2xl shadow-xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">{editing ? 'Editar Receta' : 'Nueva Receta'}</h3>
              <button onClick={() => { setEditing(null); setAdding(false); }}><X size={20} className="text-gray-400" /></button>
            </div>
            <div className="space-y-4">
              {/* Type toggle */}
              <div className="border-b pb-3">
                <p className="text-xs text-gray-500">Una receta puede tener <b>ingredientes</b>, <b>una masa/base</b>, o <b>las dos cosas</b> (ej: masa + crema pastelera). El costo suma todo automáticamente.</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="text-xs font-medium text-gray-500">Nombre del producto</label>
                  <input value={formMain.nombre} onChange={e => setFormMain({ ...formMain, nombre: e.target.value })} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm mt-1" />
                </div>
                <div className="col-span-2">
                  <label className="text-xs font-medium text-gray-500">Categoría (opcional)</label>
                  <select value={formMain.categoria_id || ''} onChange={e => setFormMain({ ...formMain, categoria_id: e.target.value === '' ? undefined : Number(e.target.value) })} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm mt-1">
                    <option value="">-- Sin categoría --</option>
                    {categorias.map(cat => (
                      <option key={cat.id} value={cat.id}>{cat.emoji} {cat.nombre}</option>
                    ))}
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="text-xs font-medium text-gray-500">Subgrupo en Ventas (opcional)</label>
                  <input list="subgrupos-list" value={formMain.subgrupo} onChange={e => setFormMain({ ...formMain, subgrupo: e.target.value })}
                    placeholder="Ej: Facturas individuales" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm mt-1" />
                  <datalist id="subgrupos-list">
                    {Array.from(new Set(recetas.map(r => r.subgrupo).filter(Boolean))).map(s => <option key={s} value={s as string} />)}
                  </datalist>
                  <p className="mt-1 text-[11px] text-gray-400">Agrupa este producto dentro de su categoría en Ventas (se abre un mini-panel para elegir cantidades). Ej: &quot;Facturas individuales&quot;.</p>
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500">Precio de Venta ($)</label>
                  <input type="number" value={formMain.precio_venta || ''} onChange={e => setFormMain({ ...formMain, precio_venta: e.target.value === '' ? 0 : Number(e.target.value) })} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm mt-1" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500">Unidades que rinde</label>
                  <input type="number" value={formMain.unidades_rinde || ''} onChange={e => setFormMain({ ...formMain, unidades_rinde: e.target.value === '' ? 0 : Number(e.target.value) })} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm mt-1" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500">Costo Envase ($)</label>
                  <input type="number" value={formMain.costo_envase || ''} onChange={e => setFormMain({ ...formMain, costo_envase: e.target.value === '' ? 0 : Number(e.target.value) })} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm mt-1" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500">Otros Costos ($)</label>
                  <input type="number" value={formMain.otros_costos || ''} onChange={e => setFormMain({ ...formMain, otros_costos: e.target.value === '' ? 0 : Number(e.target.value) })} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm mt-1" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500">Unidades vendidas/día</label>
                  <input type="number" value={formMain.unidades_vendidas_dia || ''} onChange={e => setFormMain({ ...formMain, unidades_vendidas_dia: e.target.value === '' ? 0 : Number(e.target.value) })} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm mt-1" />
                </div>
              </div>

              {/* Equivalencia para reportes */}
              <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
                <label className="mb-2 block text-xs font-medium text-gray-500">Equivalencia para reportes (opcional)</label>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-gray-500">Equivale a (unidades)</label>
                    <input type="number" min="1" value={formMain.equivale_a || ''} onChange={e => setFormMain({ ...formMain, equivale_a: e.target.value === '' ? 1 : Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500">Producto base</label>
                    <input value={formMain.producto_base} onChange={e => setFormMain({ ...formMain, producto_base: e.target.value })} placeholder="Ej: Factura" className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm" />
                  </div>
                </div>
                <p className="mt-2 text-[11px] text-gray-400">Ej: &quot;Facturas surtidas&quot; equivale a 6 unidades de &quot;Factura&quot;. En Reportes vas a ver las unidades individuales reales (3 surtidas = 18 facturas).</p>
              </div>

              <label className="flex items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 p-3 text-sm">
                <input type="checkbox" checked={formMain.mostrar_en_ventas} onChange={e => setFormMain({ ...formMain, mostrar_en_ventas: e.target.checked })} className="rounded" />
                <span>Mostrar en <b>Ventas</b> <span className="text-gray-400">(destildá si es una masa/base que no se vende)</span></span>
              </label>

              {/* Ingredientes section - for simple recipes and optionally for composed */}
              {(
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-2 block">Ingredientes (opcional)</label>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {formIngs.map((ing, idx) => {
                      const elegido = insumos.find(i => i.id === ing.insumo_id);
                      const esMasaBase = !!elegido?.es_mezcla;
                      return (
                        <div key={idx}>
                          <div className="flex gap-2 flex-wrap sm:flex-nowrap">
                            <select
                              value={ing.insumo_id}
                              onChange={e => {
                                const n = [...formIngs];
                                const id = Number(e.target.value);
                                n[idx].insumo_id = id;
                                // Una masa base se mide en gramos: su precio es por gramo.
                                if (insumos.find(i => i.id === id)?.es_mezcla) n[idx].unidad = 'g';
                                setFormIngs(n);
                              }}
                              className="flex-1 min-w-[150px] border border-gray-200 rounded-lg px-3 py-2 text-sm"
                            >
                              <option value="">Seleccionar insumo...</option>
                              {insumos.map(i => (
                                <option key={i.id} value={i.id}>
                                  {i.nombre}{i.es_mezcla ? ` · masa base${i.gramos_totales ? ` (${i.gramos_totales} g)` : ''}` : ''}
                                </option>
                              ))}
                            </select>
                            <input type="number" value={ing.cantidad || ''} onChange={e => { const n = [...formIngs]; n[idx].cantidad = e.target.value === '' ? 0 : Number(e.target.value); setFormIngs(n); }} placeholder={esMasaBase ? 'Gramos' : 'Cant.'} className="w-20 border border-gray-200 rounded-lg px-3 py-2 text-sm" />
                            <select
                              value={esMasaBase ? 'g' : ing.unidad}
                              disabled={esMasaBase}
                              title={esMasaBase ? 'Una masa base se carga siempre en gramos' : undefined}
                              onChange={e => { const n = [...formIngs]; n[idx].unidad = e.target.value; setFormIngs(n); }}
                              className={`w-16 border rounded-lg px-3 py-2 text-sm ${esMasaBase ? 'bg-gray-50 text-gray-500 border-gray-200' : 'border-gray-200'}`}
                            >
                              <option value="g">g</option>
                              <option value="kg">kg</option>
                              <option value="ml">ml</option>
                              <option value="l">l</option>
                              <option value="u">u</option>
                            </select>
                            <button onClick={() => setFormIngs(formIngs.filter((_, i) => i !== idx))} className="p-2 hover:bg-red-50 rounded-lg flex-shrink-0"><Trash2 size={14} className="text-red-400" /></button>
                          </div>
                          {esMasaBase && (
                            <p className="mt-1 text-[11px] text-emerald-700">
                              Masa base: rinde {elegido?.gramos_totales ? `${elegido.gramos_totales} g` : 'sin componentes cargados'} · {fmtDec(elegido?.precio_unitario || 0)}/g
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  {formIngs.length < 20 && (
                    <button onClick={() => setFormIngs([...formIngs, { insumo_id: 0, cantidad: 0, unidad: 'g' }])} className="text-sm text-emerald-600 hover:text-emerald-700 font-medium mt-2 block">+ Agregar ingrediente</button>
                  )}
                </div>
              )}

              {/* Composiciones section - for composed recipes */}
              {(
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">Masa / base (opcional)</label>
                  <p className="mb-2 text-[11px] text-gray-400">Elegí la masa y poné cuántas unidades lleva este producto (ej: surtidas = 6, individual = 1). El costo se calcula solo.</p>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {formComps.map((comp, idx) => (
                      <div key={idx} className="flex gap-2 items-center">
                        <select
                          value={comp.receta_id}
                          onChange={e => {
                            const n = [...formComps];
                            n[idx].receta_id = Number(e.target.value);
                            setFormComps(n);
                            setTimeout(calcularCostoComposicion, 100);
                          }}
                          className="flex-1 min-w-[150px] border border-gray-200 rounded-lg px-3 py-2 text-sm"
                        >
                          <option value="">Elegí la masa/base…</option>
                          {recetas
                            .filter(r => (r.tipo || 'simple') === 'simple' && (!editing || r.id !== editing.id))
                            .map(r => (
                              <option key={r.id} value={r.id}>
                                {r.nombre} — rinde {r.unidades_rinde}, {fmt(r.costo_por_unidad)} c/u
                              </option>
                            ))}
                        </select>
                        <input
                          type="number"
                          step="0.1"
                          value={comp.cantidad || ''}
                          onChange={e => {
                            const n = [...formComps];
                            n[idx].cantidad = e.target.value === '' ? 0 : Number(e.target.value);
                            setFormComps(n);
                            setTimeout(calcularCostoComposicion, 100);
                          }}
                          placeholder="Unid."
                          title="Unidades de la masa que lleva este producto"
                          className="w-20 border border-gray-200 rounded-lg px-3 py-2 text-sm"
                        />
                        <button
                          onClick={() => {
                            setFormComps(formComps.filter((_, i) => i !== idx));
                            setTimeout(calcularCostoComposicion, 100);
                          }}
                          className="p-2 hover:bg-red-50 rounded-lg"
                        >
                          <Trash2 size={14} className="text-red-400" />
                        </button>
                      </div>
                    ))}
                  </div>
                  {formComps.length < 5 && (
                    <button
                      onClick={() => {
                        setFormComps([...formComps, { receta_id: 0, cantidad: 1 }]);
                        setTimeout(calcularCostoComposicion, 100);
                      }}
                      className="text-sm text-emerald-600 hover:text-emerald-700 font-medium mt-2 block"
                    >
                      + Agregar otra masa/base
                    </button>
                  )}

                  {/* Cost preview for composed recipe */}
                  {costoPrevio && (
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mt-3">
                      <div className="text-xs text-blue-600 font-medium mb-2">Costo estimado:</div>
                      <div className="space-y-1 text-sm">
                        {costoPrevio.detalles.map((d: any, i: number) => (
                          <div key={i} className="flex justify-between text-gray-600">
                            <span className="text-xs">
                              {d.tipo === 'componente' ? `${d.cantidad}x ${d.receta_nombre}` : `${d.cantidad}${d.unidad} ${d.insumo_nombre}`}
                            </span>
                            <span>{fmt(d.costo_total)}</span>
                          </div>
                        ))}
                        {costoPrevio.costo_envase > 0 && (
                          <div className="flex justify-between text-gray-600 text-xs">
                            <span>Envase:</span>
                            <span>{fmt(costoPrevio.costo_envase)}</span>
                          </div>
                        )}
                        {costoPrevio.otros_costos > 0 && (
                          <div className="flex justify-between text-gray-600 text-xs">
                            <span>Otros:</span>
                            <span>{fmt(costoPrevio.otros_costos)}</span>
                          </div>
                        )}
                        <div className="border-t border-blue-200 pt-1 flex justify-between font-bold text-blue-700">
                          <span>Total por unidad:</span>
                          <span>{fmt(costoPrevio.costo_por_unidad)}</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <button onClick={() => { setEditing(null); setAdding(false); }} className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg">Cancelar</button>
              <button onClick={handleSave} className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700">
                <Save size={16} /> Guardar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Recipe cards or empty state */}
      {recetas.length === 0 ? (
        <EmptyState
          icon={<UtensilsCrossed size={48} />}
          title="Sin recetas creadas"
          description="Crea tu primer producto para calcular costos e ingresos"
          actionLabel="Nueva Receta"
          actionOnClick={startAdd}
          tips={['Define ingredientes, presentación y costos de envase', 'Calcula automáticamente el margen de ganancia', 'Incluye gastos fijos distribuidos por unidad']}
        />
      ) : (
        <div className="space-y-6">
          {/* Group recipes by category */}
          {categorias.map(cat => {
            const recetasEnCategoria = recetas.filter((r: any) => r.categoria_id === cat.id);
            if (recetasEnCategoria.length === 0) return null;

            return (
              <div key={cat.id} className="space-y-3">
                <div className="flex items-center gap-2 px-4 py-2 bg-gray-50 rounded-lg border border-gray-200">
                  <span className="text-xl">{cat.emoji}</span>
                  <h2 className="text-lg font-semibold text-gray-900">{cat.nombre}</h2>
                  <span className="text-xs text-gray-500 ml-auto">({recetasEnCategoria.length})</span>
                </div>

                <div className="space-y-3 ml-2">
                  {recetasEnCategoria.map(r => {
                    const isExpanded = expanded === r.id;
                    const margenColor = r.margen === null ? 'text-gray-400' : r.margen >= 0.6 ? 'text-green-600' : r.margen >= 0.4 ? 'text-amber-600' : 'text-red-600';
                    const estado = r.margen === null ? '⚪ Sin precio' : r.margen >= 0.6 ? '🟢 Excelente' : r.margen >= 0.4 ? '🟡 Aceptable' : '🔴 Revisar';

                    return (
                      <div key={r.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                        <div className="px-4 py-3 flex items-center justify-between cursor-pointer hover:bg-gray-50" onClick={() => setExpanded(isExpanded ? null : r.id)}>
                          <div className="flex items-center gap-4 flex-1">
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <h3 className="font-semibold text-gray-900">{r.nombre}</h3>
                                {r.mostrar_en_ventas === false && <span className="text-xs bg-gray-200 text-gray-600 px-2 py-0.5 rounded">No se vende</span>}
                                {r.tipo === 'compuesta' && r.composiciones && (
                                  <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded">
                                    {r.composiciones.map(c => `${c.cantidad}x ${c.receta_nombre}`).join(', ')}
                                  </span>
                                )}
                              </div>
                              <div className="flex gap-4 text-xs text-gray-500 mt-0.5">
                                <span>Costo: {fmt(r.costo_por_unidad)}</span>
                                <span>Venta: {r.precio_venta ? fmt(r.precio_venta) : '-'}</span>
                                <span className={margenColor}>Margen: {r.margen !== null ? `${(r.margen * 100).toFixed(1)}%` : '-'}</span>
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs whitespace-nowrap">{estado}</span>
                            <div className="flex gap-1">
                              <button onClick={e => { e.stopPropagation(); toggleVenta(r); }} title={r.mostrar_en_ventas === false ? 'Mostrar en Ventas' : 'Ocultar de Ventas'} className="p-1.5 hover:bg-gray-100 rounded-lg">{r.mostrar_en_ventas === false ? <EyeOff size={14} className="text-gray-400" /> : <Eye size={14} className="text-emerald-600" />}</button>
                              <button onClick={e => { e.stopPropagation(); startEdit(r); }} className="p-1.5 hover:bg-gray-100 rounded-lg"><Pencil size={14} className="text-gray-500" /></button>
                              <button onClick={e => { e.stopPropagation(); setDeleteConfirm(r.id); }} className="p-1.5 hover:bg-red-50 rounded-lg"><Trash2 size={14} className="text-red-400" /></button>
                            </div>
                            {isExpanded ? <ChevronUp size={16} className="text-gray-400" /> : <ChevronDown size={16} className="text-gray-400" />}
                          </div>
                        </div>

                        {isExpanded && (() => {
                          const costoFijo = gastos?.costoPorUnidad || 0;
                          const costoRealTotal = r.costo_por_unidad + costoFijo;
                          const gananciaReal = r.precio_venta ? r.precio_venta - costoRealTotal : null;
                          const margenReal = r.precio_venta ? (r.precio_venta - costoRealTotal) / r.precio_venta : null;
                          return (
                          <div className="border-t border-gray-100 p-4">
                            {/* Show composition breakdown if composed recipe */}
                            {r.tipo === 'compuesta' && r.composiciones && r.composiciones.length > 0 && (
                              <>
                                <ResponsiveTable>
                                  <table className="w-full text-sm mb-4">
                                    <thead>
                                      <tr className="text-xs text-gray-500 border-b border-gray-100">
                                        <th className="text-left pb-1.5 font-medium whitespace-nowrap">Componente</th>
                                        <th className="text-right pb-1.5 font-medium whitespace-nowrap">Cantidad</th>
                                        <th className="text-right pb-1.5 font-medium whitespace-nowrap">Costo Unit.</th>
                                        <th className="text-right pb-1.5 font-medium whitespace-nowrap">Costo Total</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {r.composiciones.map((comp, idx) => (
                                        <tr key={idx} className="border-b border-gray-50">
                                          <td className="py-1.5 whitespace-nowrap">{comp.receta_nombre}</td>
                                          <td className="py-1.5 text-right whitespace-nowrap">{comp.cantidad}</td>
                                          <td className="py-1.5 text-right text-gray-500 whitespace-nowrap">{fmtDec(comp.costo_unitario)}</td>
                                          <td className="py-1.5 text-right font-medium whitespace-nowrap">{fmtDec(comp.cantidad * comp.costo_unitario)}</td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </ResponsiveTable>

                                <div className="bg-blue-50 rounded-lg p-3 mb-4">
                                  <div className="text-xs text-blue-600 font-medium">Costo Componentes</div>
                                  <div className="text-lg font-bold text-blue-700">{fmt(r.composiciones.reduce((sum: number, c: any) => sum + (c.cantidad * c.costo_unitario), 0))}</div>
                                </div>
                              </>
                            )}

                            {/* Show ingredients for simple recipes and for composed recipes */}
                            {r.ingredientes.length > 0 && (
                              <>
                                {r.tipo !== 'compuesta' && (
                                  <div className="mb-4">
                                    <h4 className="text-xs font-semibold text-gray-600 mb-2">Ingredientes</h4>
                                  </div>
                                )}
                                {r.tipo === 'compuesta' && (
                                  <div className="mb-4">
                                    <h4 className="text-xs font-semibold text-gray-600 mb-2">Ingredientes sueltos</h4>
                                  </div>
                                )}
                                <ResponsiveTable>
                                  <table className="w-full text-sm mb-4">
                                    <thead>
                                      <tr className="text-xs text-gray-500 border-b border-gray-100">
                                        <th className="text-left pb-1.5 font-medium whitespace-nowrap">Ingrediente</th>
                                        <th className="text-right pb-1.5 font-medium whitespace-nowrap">Cantidad</th>
                                        <th className="text-center pb-1.5 font-medium whitespace-nowrap">Unidad</th>
                                        <th className="text-right pb-1.5 font-medium whitespace-nowrap">Precio Unit.</th>
                                        <th className="text-right pb-1.5 font-medium whitespace-nowrap">Costo</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {r.ingredientes.map(ing => (
                                        <tr key={ing.id} className="border-b border-gray-50">
                                          <td className="py-1.5 whitespace-nowrap">{ing.insumo_nombre}</td>
                                          <td className="py-1.5 text-right whitespace-nowrap">{ing.cantidad}</td>
                                          <td className="py-1.5 text-center text-gray-500 whitespace-nowrap">{ing.unidad}</td>
                                          <td className="py-1.5 text-right text-gray-500 whitespace-nowrap">{fmtDec(ing.precio_unitario)}</td>
                                          <td className="py-1.5 text-right font-medium whitespace-nowrap">{fmtDec(ing.costo)}</td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </ResponsiveTable>
                              </>
                            )}

                            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                              <div className="bg-amber-50 rounded-lg p-3">
                                <div className="text-xs text-amber-600 font-medium">Costo Ingredientes</div>
                                <div className="text-lg font-bold text-amber-700">{fmt(r.costo_ingredientes)}</div>
                              </div>
                              <div className="bg-gray-50 rounded-lg p-3">
                                <div className="text-xs text-gray-500 font-medium">Envase + Otros</div>
                                <div className="text-lg font-bold">{fmt(r.costo_envase + r.otros_costos)}</div>
                              </div>
                              <div className="bg-purple-50 rounded-lg p-3">
                                <div className="text-xs text-purple-600 font-medium">Gastos Fijos/u</div>
                                <div className="text-lg font-bold text-purple-700">{costoFijo > 0 ? fmt(costoFijo) : '—'}</div>
                              </div>
                              <div className="bg-blue-50 rounded-lg p-3">
                                <div className="text-xs text-blue-600 font-medium">Costo Real Total</div>
                                <div className="text-lg font-bold text-blue-700">{fmt(costoFijo > 0 ? costoRealTotal : r.costo_por_unidad)}</div>
                              </div>
                              <div className={`rounded-lg p-3 ${(gananciaReal || 0) >= 0 ? 'bg-green-50' : 'bg-red-50'}`}>
                                <div className={`text-xs font-medium ${(gananciaReal || 0) >= 0 ? 'text-green-600' : 'text-red-600'}`}>Ganancia Real</div>
                                <div className={`text-lg font-bold ${(gananciaReal || 0) >= 0 ? 'text-green-700' : 'text-red-700'}`}>
                                  {gananciaReal !== null ? fmt(gananciaReal) : '-'}
                                  {margenReal !== null && <span className="text-xs ml-1">({(margenReal * 100).toFixed(1)}%)</span>}
                                </div>
                              </div>
                            </div>

                            {r.unidades_rinde > 1 && (
                              <div className="mt-3 bg-gray-50 rounded-lg p-3 text-sm">
                                <span className="text-gray-500">Rinde {r.unidades_rinde} unidades</span> — <span className="font-medium">Costo por unidad: {fmt(r.costo_por_unidad)}</span>
                              </div>
                            )}

                            {costoFijo > 0 && (
                              <div className="mt-2 bg-purple-50 border border-purple-100 rounded-lg p-3 text-xs text-purple-700">
                                💡 El costo real incluye {fmt(costoFijo)} de gastos fijos por unidad (total gastos mes ÷ unidades producidas)
                              </div>
                            )}
                          </div>
                          );
                        })()}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Recipes without category */}
          {recetas.filter((r: any) => !r.categoria_id).length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 px-4 py-2 bg-gray-50 rounded-lg border border-gray-200">
                <span className="text-xl">📋</span>
                <h2 className="text-lg font-semibold text-gray-900">Sin categoría</h2>
                <span className="text-xs text-gray-500 ml-auto">({recetas.filter((r: any) => !r.categoria_id).length})</span>
              </div>

              <div className="space-y-3 ml-2">
                {recetas.filter((r: any) => !r.categoria_id).map(r => {
                  const isExpanded = expanded === r.id;
                  const margenColor = r.margen === null ? 'text-gray-400' : r.margen >= 0.6 ? 'text-green-600' : r.margen >= 0.4 ? 'text-amber-600' : 'text-red-600';
                  const estado = r.margen === null ? '⚪ Sin precio' : r.margen >= 0.6 ? '🟢 Excelente' : r.margen >= 0.4 ? '🟡 Aceptable' : '🔴 Revisar';

                  return (
                    <div key={r.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                      <div className="px-4 py-3 flex items-center justify-between cursor-pointer hover:bg-gray-50" onClick={() => setExpanded(isExpanded ? null : r.id)}>
                        <div className="flex items-center gap-4 flex-1">
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <h3 className="font-semibold text-gray-900">{r.nombre}</h3>
                                {r.mostrar_en_ventas === false && <span className="text-xs bg-gray-200 text-gray-600 px-2 py-0.5 rounded">No se vende</span>}
                              {r.tipo === 'compuesta' && r.composiciones && (
                                <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded">
                                  {r.composiciones.map(c => `${c.cantidad}x ${c.receta_nombre}`).join(', ')}
                                </span>
                              )}
                            </div>
                            <div className="flex gap-4 text-xs text-gray-500 mt-0.5">
                              <span>Costo: {fmt(r.costo_por_unidad)}</span>
                              <span>Venta: {r.precio_venta ? fmt(r.precio_venta) : '-'}</span>
                              <span className={margenColor}>Margen: {r.margen !== null ? `${(r.margen * 100).toFixed(1)}%` : '-'}</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs whitespace-nowrap">{estado}</span>
                          <div className="flex gap-1">
                            <button onClick={e => { e.stopPropagation(); startEdit(r); }} className="p-1.5 hover:bg-gray-100 rounded-lg"><Pencil size={14} className="text-gray-500" /></button>
                            <button onClick={e => { e.stopPropagation(); setDeleteConfirm(r.id); }} className="p-1.5 hover:bg-red-50 rounded-lg"><Trash2 size={14} className="text-red-400" /></button>
                          </div>
                          {isExpanded ? <ChevronUp size={16} className="text-gray-400" /> : <ChevronDown size={16} className="text-gray-400" />}
                        </div>
                      </div>

                      {isExpanded && (() => {
                        const costoFijo = gastos?.costoPorUnidad || 0;
                        const costoRealTotal = r.costo_por_unidad + costoFijo;
                        const gananciaReal = r.precio_venta ? r.precio_venta - costoRealTotal : null;
                        const margenReal = r.precio_venta ? (r.precio_venta - costoRealTotal) / r.precio_venta : null;
                        return (
                        <div className="border-t border-gray-100 p-4">
                          {/* Show composition breakdown if composed recipe */}
                          {r.tipo === 'compuesta' && r.composiciones && r.composiciones.length > 0 && (
                            <>
                              <ResponsiveTable>
                                <table className="w-full text-sm mb-4">
                                  <thead>
                                    <tr className="text-xs text-gray-500 border-b border-gray-100">
                                      <th className="text-left pb-1.5 font-medium whitespace-nowrap">Componente</th>
                                      <th className="text-right pb-1.5 font-medium whitespace-nowrap">Cantidad</th>
                                      <th className="text-right pb-1.5 font-medium whitespace-nowrap">Costo Unit.</th>
                                      <th className="text-right pb-1.5 font-medium whitespace-nowrap">Costo Total</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {r.composiciones.map((comp, idx) => (
                                      <tr key={idx} className="border-b border-gray-50">
                                        <td className="py-1.5 whitespace-nowrap">{comp.receta_nombre}</td>
                                        <td className="py-1.5 text-right whitespace-nowrap">{comp.cantidad}</td>
                                        <td className="py-1.5 text-right text-gray-500 whitespace-nowrap">{fmtDec(comp.costo_unitario)}</td>
                                        <td className="py-1.5 text-right font-medium whitespace-nowrap">{fmtDec(comp.cantidad * comp.costo_unitario)}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </ResponsiveTable>

                              <div className="bg-blue-50 rounded-lg p-3 mb-4">
                                <div className="text-xs text-blue-600 font-medium">Costo Componentes</div>
                                <div className="text-lg font-bold text-blue-700">{fmt(r.composiciones.reduce((sum: number, c: any) => sum + (c.cantidad * c.costo_unitario), 0))}</div>
                              </div>
                            </>
                          )}

                          {/* Show ingredients for simple recipes and for composed recipes */}
                          {r.ingredientes.length > 0 && (
                            <>
                              {r.tipo !== 'compuesta' && (
                                <div className="mb-4">
                                  <h4 className="text-xs font-semibold text-gray-600 mb-2">Ingredientes</h4>
                                </div>
                              )}
                              {r.tipo === 'compuesta' && (
                                <div className="mb-4">
                                  <h4 className="text-xs font-semibold text-gray-600 mb-2">Ingredientes sueltos</h4>
                                </div>
                              )}
                              <ResponsiveTable>
                                <table className="w-full text-sm mb-4">
                                  <thead>
                                    <tr className="text-xs text-gray-500 border-b border-gray-100">
                                      <th className="text-left pb-1.5 font-medium whitespace-nowrap">Ingrediente</th>
                                      <th className="text-right pb-1.5 font-medium whitespace-nowrap">Cantidad</th>
                                      <th className="text-center pb-1.5 font-medium whitespace-nowrap">Unidad</th>
                                      <th className="text-right pb-1.5 font-medium whitespace-nowrap">Precio Unit.</th>
                                      <th className="text-right pb-1.5 font-medium whitespace-nowrap">Costo</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {r.ingredientes.map(ing => (
                                      <tr key={ing.id} className="border-b border-gray-50">
                                        <td className="py-1.5 whitespace-nowrap">{ing.insumo_nombre}</td>
                                        <td className="py-1.5 text-right whitespace-nowrap">{ing.cantidad}</td>
                                        <td className="py-1.5 text-center text-gray-500 whitespace-nowrap">{ing.unidad}</td>
                                        <td className="py-1.5 text-right text-gray-500 whitespace-nowrap">{fmtDec(ing.precio_unitario)}</td>
                                        <td className="py-1.5 text-right font-medium whitespace-nowrap">{fmtDec(ing.costo)}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </ResponsiveTable>
                            </>
                          )}

                          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                            <div className="bg-amber-50 rounded-lg p-3">
                              <div className="text-xs text-amber-600 font-medium">Costo Ingredientes</div>
                              <div className="text-lg font-bold text-amber-700">{fmt(r.costo_ingredientes)}</div>
                            </div>
                            <div className="bg-gray-50 rounded-lg p-3">
                              <div className="text-xs text-gray-500 font-medium">Envase + Otros</div>
                              <div className="text-lg font-bold">{fmt(r.costo_envase + r.otros_costos)}</div>
                            </div>
                            <div className="bg-purple-50 rounded-lg p-3">
                              <div className="text-xs text-purple-600 font-medium">Gastos Fijos/u</div>
                              <div className="text-lg font-bold text-purple-700">{costoFijo > 0 ? fmt(costoFijo) : '—'}</div>
                            </div>
                            <div className="bg-blue-50 rounded-lg p-3">
                              <div className="text-xs text-blue-600 font-medium">Costo Real Total</div>
                              <div className="text-lg font-bold text-blue-700">{fmt(costoFijo > 0 ? costoRealTotal : r.costo_por_unidad)}</div>
                            </div>
                            <div className={`rounded-lg p-3 ${(gananciaReal || 0) >= 0 ? 'bg-green-50' : 'bg-red-50'}`}>
                              <div className={`text-xs font-medium ${(gananciaReal || 0) >= 0 ? 'text-green-600' : 'text-red-600'}`}>Ganancia Real</div>
                              <div className={`text-lg font-bold ${(gananciaReal || 0) >= 0 ? 'text-green-700' : 'text-red-700'}`}>
                                {gananciaReal !== null ? fmt(gananciaReal) : '-'}
                                {margenReal !== null && <span className="text-xs ml-1">({(margenReal * 100).toFixed(1)}%)</span>}
                              </div>
                            </div>
                          </div>

                          {r.unidades_rinde > 1 && (
                            <div className="mt-3 bg-gray-50 rounded-lg p-3 text-sm">
                              <span className="text-gray-500">Rinde {r.unidades_rinde} unidades</span> — <span className="font-medium">Costo por unidad: {fmt(r.costo_por_unidad)}</span>
                            </div>
                          )}

                          {costoFijo > 0 && (
                            <div className="mt-2 bg-purple-50 border border-purple-100 rounded-lg p-3 text-xs text-purple-700">
                              💡 El costo real incluye {fmt(costoFijo)} de gastos fijos por unidad (total gastos mes ÷ unidades producidas)
                            </div>
                          )}
                        </div>
                        );
                      })()}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
      </>)}
    </div>
  );
}
