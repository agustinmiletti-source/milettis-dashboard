'use client';
import { useEffect, useMemo, useState } from 'react';
import { Calculator, Plus, Trash2, Store, Tag, Percent, Info, ArrowRight, Wallet } from 'lucide-react';
import { FinanceGate } from '@/components/FinanceGate';
import { desgloseCanal, matrizPlatoCanal, precioSugerido, tasaEfectiva } from '@/lib/canales-precio';

// ---------- helpers ----------
function fmt(n: number) {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(Math.round(n));
}
function pct(n: number) { return `${(n * 100).toFixed(1)}%`; }
function redondear(n: number, paso = 50) { return Math.ceil(n / paso) * paso; }

// Un canal descuenta: comisión + IVA sobre esa comisión + publicidad + otras retenciones.
interface Canal {
  id: string;
  nombre: string;
  comision: number;    // % base sobre la venta (sin IVA)
  ivaComision: number; // % de IVA que se aplica SOBRE la comisión (ej: 21)
  publicidad: number;  // % sobre la venta (marketing / posicionamiento)
  impuestos: number;   // % otras retenciones sobre la venta (IIBB, etc.)
}
interface Producto { id: number; nombre: string; precio_venta: number | null; costo_por_unidad: number; }

// Tasa efectiva total que te descuenta el canal (fracción, ej 0.3025 = 30,25%).
const tasa = tasaEfectiva;

const CANALES_KEY = 'milettis_canales_precio';
const CANALES_DEFAULT: Canal[] = [
  { id: 'mostrador', nombre: 'Mostrador', comision: 0, ivaComision: 0, publicidad: 0, impuestos: 0 },
  { id: 'pedidosya', nombre: 'PedidosYa', comision: 25, ivaComision: 21, publicidad: 0, impuestos: 0 },
  { id: 'rappi', nombre: 'Rappi', comision: 23, ivaComision: 21, publicidad: 0, impuestos: 0 },
];

// Normaliza un canal guardado (versiones viejas no tenían IVA/publicidad → 0 para no cambiar su tasa).
function migrarCanal(c: Record<string, unknown>): Canal {
  return {
    id: String(c.id ?? `c${Date.now()}`),
    nombre: String(c.nombre ?? 'Canal'),
    comision: Number(c.comision) || 0,
    ivaComision: c.ivaComision != null ? Number(c.ivaComision) || 0 : 0,
    publicidad: c.publicidad != null ? Number(c.publicidad) || 0 : 0,
    impuestos: Number(c.impuestos) || 0,
  };
}

// Costos reales por unidad que reducen la ganancia además del costo del producto y la comisión.
interface CostosReales { envase: number; impVenta: number; fijoMensual: number; unidadesMes: number; }
const COSTOS_KEY = 'milettis_costos_reales';
const COSTOS_DEFAULT: CostosReales = { envase: 0, impVenta: 0, fijoMensual: 0, unidadesMes: 0 };

type Modo = 'igualar' | 'margen';
type Promo = 'descuento' | '2x1' | '3x2' | 'combo';

// Una línea del "recibo" de ganancia real. Valor negativo = descuento.
function ReciboLinea({ label, valor, tipo }: { label: string; valor: number; tipo?: 'base' }) {
  return (
    <div className="flex items-center justify-between py-1">
      <span className={tipo === 'base' ? 'text-gray-700' : 'text-gray-500'}>{label}</span>
      <span className={tipo === 'base' ? 'font-medium text-gray-800' : valor < 0 ? 'text-gray-500' : 'text-gray-800'}>
        {valor < 0 ? `− ${fmt(Math.abs(valor))}` : fmt(valor)}
      </span>
    </div>
  );
}

export default function CalculadoraTab() {
  // El PIN del dueño viajaba en el layout de la ruta /calculadora. Al pasar a ser
  // pestaña de /recetas el gate se aplica solo acá: Recetas sigue abierta para
  // quien carga productos, y los precios por canal siguen pidiendo PIN.
  return (
    <FinanceGate>
      <CalculadoraContenido />
    </FinanceGate>
  );
}

function CalculadoraContenido() {
  const [canales, setCanales] = useState<Canal[]>(CANALES_DEFAULT);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [prodId, setProdId] = useState<string>('');

  const [costo, setCosto] = useState('');
  const [precioBase, setPrecioBase] = useState('');
  const [modo, setModo] = useState<Modo>('igualar');
  const [margenObj, setMargenObj] = useState('60');
  const [redondeo, setRedondeo] = useState(true);
  // Precio que el usuario quiere probar en cada canal (vacío = el sugerido).
  const [preciosCanal, setPreciosCanal] = useState<Record<string, string>>({});

  // ganancia real
  const [costos, setCostos] = useState<CostosReales>(COSTOS_DEFAULT);
  const [realCanal, setRealCanal] = useState('mostrador');
  const [realPrecio, setRealPrecio] = useState('');

  // promo
  const [promo, setPromo] = useState<Promo>('descuento');
  const [promoCanal, setPromoCanal] = useState('mostrador');
  const [descuento, setDescuento] = useState('20');
  const [comboPrecio, setComboPrecio] = useState('');
  const [comboCosto, setComboCosto] = useState('');

  // cargar canales guardados + productos
  useEffect(() => {
    try {
      const raw = localStorage.getItem(CANALES_KEY);
      if (raw) { const p = JSON.parse(raw); if (Array.isArray(p) && p.length) setCanales(p.map(migrarCanal)); }
    } catch { /* usa defaults */ }
    try {
      const raw = localStorage.getItem(COSTOS_KEY);
      if (raw) { const p = JSON.parse(raw); if (p && typeof p === 'object') setCostos({ ...COSTOS_DEFAULT, ...p }); }
    } catch { /* usa defaults */ }
    fetch('/api/recetas')
      .then(r => (r.ok ? r.json() : []))
      .then((d: Producto[]) => Array.isArray(d) && setProductos(d.filter(p => p.precio_venta)))
      .catch(() => {});
  }, []);

  function guardarCanales(next: Canal[]) {
    setCanales(next);
    try { localStorage.setItem(CANALES_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  }
  function editCanalNombre(id: string, valor: string) {
    guardarCanales(canales.map(c => c.id === id ? { ...c, nombre: valor } : c));
  }
  function editCanalNum(id: string, campo: 'comision' | 'ivaComision' | 'publicidad' | 'impuestos', valor: string) {
    guardarCanales(canales.map(c => c.id === id ? { ...c, [campo]: Number(valor) || 0 } : c));
  }
  function addCanal() {
    guardarCanales([...canales, { id: `c${Date.now()}`, nombre: 'Nuevo canal', comision: 25, ivaComision: 21, publicidad: 0, impuestos: 0 }]);
  }
  function delCanal(id: string) {
    guardarCanales(canales.filter(c => c.id !== id));
    if (promoCanal === id) setPromoCanal('mostrador');
  }

  function editCosto(campo: keyof CostosReales, valor: string) {
    const next = { ...costos, [campo]: Number(valor) || 0 };
    setCostos(next);
    try { localStorage.setItem(COSTOS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  }

  function elegirProducto(id: string) {
    setProdId(id);
    // Cambiar de producto descarta los precios probados a mano para ese otro producto.
    setPreciosCanal({});
    const p = productos.find(x => String(x.id) === id);
    if (p) { setCosto(String(Math.round(p.costo_por_unidad))); setPrecioBase(String(p.precio_venta || '')); }
  }

  const C = Number(costo) || 0;
  const base = Number(precioBase) || 0;
  const m = (Number(margenObj) || 0) / 100;

  // Sección A: precio sugerido por canal
  const filas = useMemo(() => canales.map(canal => {
    const t = tasa(canal);
    let pvExacto = 0;
    let posible = true;
    if (modo === 'igualar') {
      // Que te quede lo mismo que a precio de mostrador: PV*(1-t) = base
      pvExacto = t >= 1 ? 0 : base / (1 - t);
    } else {
      // Margen objetivo sobre precio de venta: (PV*(1-t) - C)/PV = m  →  PV = C / (1 - t - m)
      const den = 1 - t - m;
      if (den <= 0) { posible = false; } else { pvExacto = C / den; }
    }
    const pv = redondeo ? redondear(pvExacto) : Math.round(pvExacto);
    const neto = pv * (1 - t);
    const ganancia = neto - C;
    const margen = pv > 0 ? ganancia / pv : 0;
    return { canal, t, pv, neto, ganancia, margen, posible };
  }), [canales, modo, base, C, m, redondeo]);

  // Precio sugerido para un canal (mismo criterio que la sección 3)
  function calcPrecioSugerido(canal: Canal): number {
    return precioSugerido(canal, { modo, base, costo: C, margen: m, redondear: redondeo });
  }

  // Sección A2: cuánto me queda en cada canal si lo vendo al precio que yo elijo.
  const simulacion = useMemo(() => canales.map(canal => {
    const sugerido = precioSugerido(canal, { modo, base, costo: C, margen: m, redondear: redondeo });
    const precio = Number(preciosCanal[canal.id]) || sugerido;
    const desglose = desgloseCanal({ precio, canal, costoProducto: C, costos });
    return { canal, sugerido, desglose };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [canales, preciosCanal, modo, base, C, m, redondeo, costos]);

  // Matriz plato × canal: mismo cálculo que la simulación, para todas las recetas.
  const filasMatriz = useMemo(
    () => matrizPlatoCanal(productos, canales, costos),
    [productos, canales, costos]
  );

  // Sección: ganancia real (descuenta comisión + impuestos venta + costo + envase + costo fijo)
  const realRes = useMemo(() => {
    const canal = canales.find(c => c.id === realCanal) || canales[0];
    const t = canal ? tasa(canal) : 0;
    const sugerido = canal ? calcPrecioSugerido(canal) : 0;
    const pv = Number(realPrecio) || sugerido;
    // Desglose de lo que descuenta el canal
    const comisionBase = canal ? pv * (canal.comision / 100) : 0;
    const ivaComision = canal ? comisionBase * (canal.ivaComision / 100) : 0;
    const publicidad = canal ? pv * (canal.publicidad / 100) : 0;
    const otrosCanal = canal ? pv * (canal.impuestos / 100) : 0;
    const totalCanal = pv * t;
    // Otros costos propios
    const impVenta = pv * (costos.impVenta / 100);
    const envase = costos.envase;
    const costoFijoUnidad = costos.unidadesMes > 0 ? costos.fijoMensual / costos.unidadesMes : 0;
    const gananciaReal = pv - totalCanal - impVenta - C - envase - costoFijoUnidad;
    const pctReal = pv > 0 ? gananciaReal / pv : 0;
    return { canal, t, pv, sugerido, comisionBase, ivaComision, publicidad, otrosCanal, totalCanal, impVenta, envase, costoFijoUnidad, gananciaReal, pctReal };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canales, realCanal, realPrecio, costos, C, base, m, modo, redondeo]);

  // Sección B: simulador de promo
  const promoRes = useMemo(() => {
    const canal = canales.find(c => c.id === promoCanal) || canales[0];
    const t = canal ? tasa(canal) : 0;
    let precioCliente = 0, costoTotal = 0, unidades = 1, detalle = '';
    if (promo === 'descuento') {
      const d = (Number(descuento) || 0) / 100;
      precioCliente = base * (1 - d); costoTotal = C; unidades = 1;
      detalle = `1 unidad con ${Number(descuento) || 0}% off`;
    } else if (promo === '2x1') {
      precioCliente = base; costoTotal = 2 * C; unidades = 2;
      detalle = 'Paga 1, lleva 2';
    } else if (promo === '3x2') {
      precioCliente = 2 * base; costoTotal = 3 * C; unidades = 3;
      detalle = 'Paga 2, lleva 3';
    } else {
      precioCliente = Number(comboPrecio) || 0; costoTotal = Number(comboCosto) || 0; unidades = 1;
      detalle = 'Combo a precio fijo';
    }
    const neto = precioCliente * (1 - t);
    const ganancia = neto - costoTotal;
    const margen = precioCliente > 0 ? ganancia / precioCliente : 0;
    const semaforo = ganancia <= 0 ? 'rojo' : margen < 0.15 ? 'amarillo' : 'verde';
    return { canal, t, precioCliente, costoTotal, unidades, neto, ganancia, margen, semaforo, detalle };
  }, [promo, promoCanal, canales, base, C, descuento, comboPrecio, comboCosto]);

  const margenMostrador = base > 0 ? (base - C) / base : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900">
          <Calculator className="text-emerald-600" size={24} /> Calculadora de precios
        </h1>
        <p className="text-sm text-gray-500">Calculá qué precio poner en apps de delivery según sus comisiones, y simulá promos antes de lanzarlas.</p>
      </div>

      {/* Producto + costo */}
      <div className="rounded-xl border border-gray-200 bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold text-gray-700">1 · Producto</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="text-xs text-gray-500">Elegir de tus productos</label>
            <select value={prodId} onChange={e => elegirProducto(e.target.value)}
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm">
              <option value="">— Manual —</option>
              {productos.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs text-gray-500">Costo de producirlo</label>
            <input type="number" min="0" value={costo} onChange={e => { setCosto(e.target.value); setProdId(''); }}
              placeholder="$" className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-xs text-gray-500">Precio en mostrador</label>
            <input type="number" min="0" value={precioBase} onChange={e => { setPrecioBase(e.target.value); setProdId(''); }}
              placeholder="$" className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
          </div>
        </div>
        {base > 0 && C > 0 && (
          <p className="mt-3 text-xs text-gray-500">
            En mostrador ganás <b className="text-gray-700">{fmt(base - C)}</b> por unidad · margen <b className="text-gray-700">{pct(margenMostrador)}</b>
          </p>
        )}
      </div>

      {/* Canales */}
      <div className="rounded-xl border border-gray-200 bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-gray-700"><Store size={16} /> 2 · Canales y comisiones</h2>
          <button onClick={addCanal} className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:text-emerald-700">
            <Plus size={14} /> Agregar canal
          </button>
        </div>
        <div className="space-y-3">
          {canales.map(c => (
            <div key={c.id} className="rounded-lg border border-gray-200 p-3">
              <div className="mb-2 flex items-center gap-2">
                <input value={c.nombre} onChange={e => editCanalNombre(c.id, e.target.value)}
                  className="min-w-0 flex-1 rounded-md border border-gray-300 px-2 py-1.5 text-sm font-medium" />
                <span className="whitespace-nowrap rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                  te descuenta {pct(tasa(c))}
                </span>
                <button onClick={() => delCanal(c.id)} className="shrink-0 rounded-md p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600">
                  <Trash2 size={15} />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div>
                  <label className="text-[11px] text-gray-500">Comisión %</label>
                  <input type="number" min="0" value={c.comision} onChange={e => editCanalNum(c.id, 'comision', e.target.value)}
                    className="mt-0.5 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm" />
                </div>
                <div>
                  <label className="text-[11px] text-gray-500">IVA s/ comisión %</label>
                  <input type="number" min="0" value={c.ivaComision} onChange={e => editCanalNum(c.id, 'ivaComision', e.target.value)}
                    className="mt-0.5 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm" />
                </div>
                <div>
                  <label className="text-[11px] text-gray-500">Publicidad %</label>
                  <input type="number" min="0" value={c.publicidad} onChange={e => editCanalNum(c.id, 'publicidad', e.target.value)}
                    className="mt-0.5 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm" />
                </div>
                <div>
                  <label className="text-[11px] text-gray-500">Otros %</label>
                  <input type="number" min="0" value={c.impuestos} onChange={e => editCanalNum(c.id, 'impuestos', e.target.value)}
                    className="mt-0.5 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm" />
                </div>
              </div>
            </div>
          ))}
        </div>
        <p className="mt-3 flex items-start gap-1 text-xs text-gray-400">
          <Info size={13} className="mt-0.5 shrink-0" />
          La comisión va sin IVA; el IVA se calcula sobre la comisión (no sobre la venta). Publicidad y Otros son porcentajes sobre la venta. El badge verde muestra el total real que te descuenta cada canal. Se guarda en este navegador.
        </p>
      </div>

      {/* Precio sugerido */}
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-emerald-800"><Tag size={16} /> 3 · Precio a publicar en cada canal</h2>
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-lg border border-emerald-300 bg-white p-0.5 text-sm">
            <button onClick={() => setModo('igualar')}
              className={`rounded-md px-3 py-1.5 ${modo === 'igualar' ? 'bg-emerald-500 text-white' : 'text-emerald-700'}`}>
              Ganar igual que en mostrador
            </button>
            <button onClick={() => setModo('margen')}
              className={`rounded-md px-3 py-1.5 ${modo === 'margen' ? 'bg-emerald-500 text-white' : 'text-emerald-700'}`}>
              Margen objetivo
            </button>
          </div>
          {modo === 'margen' && (
            <div className="inline-flex items-center gap-1">
              <input type="number" min="0" max="95" value={margenObj} onChange={e => setMargenObj(e.target.value)}
                className="w-16 rounded-md border border-emerald-300 px-2 py-1.5 text-sm" />
              <Percent size={14} className="text-emerald-600" />
              <span className="text-xs text-emerald-700">sobre la venta</span>
            </div>
          )}
          <label className="inline-flex items-center gap-1.5 text-xs text-emerald-700">
            <input type="checkbox" checked={redondeo} onChange={e => setRedondeo(e.target.checked)} className="rounded" />
            Redondear a $50
          </label>
        </div>

        {base <= 0 && modo === 'igualar' ? (
          <p className="text-sm text-emerald-700">Cargá el precio de mostrador arriba para calcular.</p>
        ) : C <= 0 && modo === 'margen' ? (
          <p className="text-sm text-emerald-700">Cargá el costo del producto arriba para calcular.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-emerald-200 text-left text-xs uppercase text-emerald-700">
                  <th className="py-2 pr-3">Canal</th>
                  <th className="py-2 pr-3">Te descuenta</th>
                  <th className="py-2 pr-3">Precio a publicar</th>
                  <th className="py-2 pr-3">Te queda</th>
                  <th className="py-2 pr-3">Ganancia</th>
                  <th className="py-2">Margen</th>
                </tr>
              </thead>
              <tbody>
                {filas.map(f => (
                  <tr key={f.canal.id} className="border-b border-emerald-100 last:border-0">
                    <td className="py-2 pr-3 font-medium text-gray-800">{f.canal.nombre}</td>
                    <td className="py-2 pr-3 text-gray-500">{pct(f.t)}</td>
                    <td className="py-2 pr-3">
                      {f.posible ? <span className="text-base font-bold text-emerald-700">{fmt(f.pv)}</span>
                        : <span className="text-xs text-red-500">comisión + margen ≥ 100%</span>}
                    </td>
                    <td className="py-2 pr-3 text-gray-600">{f.posible ? fmt(f.neto) : '—'}</td>
                    <td className="py-2 pr-3">
                      {f.posible ? <span className={f.ganancia >= 0 ? 'text-gray-800' : 'text-red-600'}>{fmt(f.ganancia)}</span> : '—'}
                    </td>
                    <td className="py-2">
                      {f.posible ? <span className={f.margen >= 0.15 ? 'text-emerald-600' : f.margen >= 0 ? 'text-amber-600' : 'text-red-600'}>{pct(f.margen)}</span> : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-xs text-emerald-700">
          {modo === 'igualar'
            ? 'Precio para que, después de la comisión, te quede lo mismo que vendiendo en el mostrador.'
            : 'Precio para lograr el margen objetivo sobre la venta, ya descontada la comisión.'}
        </p>

        <div className="mt-4 border-t border-emerald-200 pt-4">
          <h3 className="mb-1 text-sm font-semibold text-emerald-800">¿Cuánto me queda si lo vendo a otro precio?</h3>
          <p className="mb-3 text-xs text-emerald-700">
            Cada canal arranca con su precio sugerido. Cambialo y ves al instante qué te queda en ese canal,
            descontando comisión, IVA, impuesto a la venta, envase y costo fijo por unidad.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-emerald-200 text-left text-xs uppercase text-emerald-700">
                  <th className="py-2 pr-3">Canal</th>
                  <th className="py-2 pr-3">Lo vendo a</th>
                  <th className="py-2 pr-3">Se lleva el canal</th>
                  <th className="py-2 pr-3">Me queda</th>
                  <th className="py-2">Sobre el precio</th>
                </tr>
              </thead>
              <tbody>
                {simulacion.map(({ canal, sugerido, desglose }) => (
                  <tr key={canal.id} className="border-b border-emerald-100 last:border-0">
                    <td className="py-2 pr-3 font-medium text-gray-800">{canal.nombre}</td>
                    <td className="py-2 pr-3">
                      <div className="flex items-center gap-1">
                        <span className="text-gray-400">$</span>
                        <input
                          type="number"
                          min="0"
                          value={preciosCanal[canal.id] ?? (sugerido ? String(sugerido) : '')}
                          onChange={e => setPreciosCanal(prev => ({ ...prev, [canal.id]: e.target.value }))}
                          className="w-24 rounded-md border border-emerald-300 px-2 py-1 text-sm"
                        />
                        {preciosCanal[canal.id] !== undefined && sugerido > 0 && (
                          <button
                            type="button"
                            onClick={() => setPreciosCanal(prev => { const next = { ...prev }; delete next[canal.id]; return next; })}
                            className="text-[10px] text-emerald-700 underline"
                          >
                            sugerido
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="py-2 pr-3 text-gray-600">
                      {fmt(desglose.totalCanal)}
                      <span className="ml-1 text-xs text-gray-400">({pct(desglose.tasa)})</span>
                    </td>
                    <td className="py-2 pr-3">
                      <span className={`text-base font-bold ${desglose.ganancia >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                        {fmt(desglose.ganancia)}
                      </span>
                      {(desglose.impVenta > 0 || desglose.envase > 0 || desglose.costoFijoUnidad > 0) && (
                        <span className="ml-1 text-[10px] text-gray-400">ya con impuestos y costos propios</span>
                      )}
                    </td>
                    <td className="py-2">
                      <span className={desglose.pctGanancia >= 0.15 ? 'text-emerald-600' : desglose.pctGanancia >= 0 ? 'text-amber-600' : 'text-red-600'}>
                        {pct(desglose.pctGanancia)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Matriz plato × canal */}
      <div className="rounded-xl border border-gray-200 bg-white p-4">
        <h2 className="mb-1 flex items-center gap-2 text-sm font-semibold text-gray-700">
          <Store size={16} /> Ganancia por plato y canal
        </h2>
        <p className="mb-3 text-xs text-gray-500">
          Cuánto te queda de cada receta en cada canal, con su precio de lista. No usa ventas: sirve para
          decidir dónde conviene vender cada plato.
        </p>

        {filasMatriz.length === 0 ? (
          <p className="text-sm text-gray-500">Todavía no hay recetas con precio cargado.</p>
        ) : (
          <div className="max-h-96 overflow-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-white">
                <tr className="border-b border-gray-200 text-left text-xs uppercase text-gray-400">
                  <th className="py-2 pr-3 font-medium">Plato</th>
                  <th className="py-2 pr-3 font-medium">Precio</th>
                  <th className="py-2 pr-3 font-medium">Costo</th>
                  {canales.map(c => (
                    <th key={c.id} className="py-2 pr-3 font-medium">{c.nombre}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filasMatriz.map(fila => (
                  <tr key={fila.id} className="border-b border-gray-50 last:border-0">
                    <td className="py-2 pr-3 font-medium text-gray-800">
                      {fila.nombre}
                      {fila.incompleto && (
                        <span className="ml-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] text-amber-700">costo incompleto</span>
                      )}
                    </td>
                    <td className="py-2 pr-3 text-gray-600">{fmt(fila.precio)}</td>
                    <td className="py-2 pr-3 text-gray-600">{fmt(fila.costo)}</td>
                    {canales.map(c => {
                      const celda = fila.celdas.find(x => x.canalId === c.id);
                      return (
                        <td key={c.id} className="py-2 pr-3">
                          {celda ? (
                            <>
                              <span className={celda.ganancia >= 0 ? 'text-gray-800' : 'text-red-600'}>
                                {fmt(celda.ganancia)}
                              </span>
                              <br />
                              <span className={`text-xs ${celda.pctGanancia >= 0 ? 'text-gray-400' : 'text-red-500'}`}>
                                {pct(celda.pctGanancia)}
                              </span>
                            </>
                          ) : (
                            <span className="text-gray-300">—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-2 text-xs text-gray-400">
          Celda = precio de lista − comisión del canal − IVA sobre la comisión − tus impuestos, envase y costo fijo por unidad − costo del plato.
        </p>
      </div>

      {/* Ganancia real por producto */}
      <div className="rounded-xl border border-gray-200 bg-white p-4">
        <h2 className="mb-1 flex items-center gap-2 text-sm font-semibold text-gray-700"><Wallet size={16} /> 4 · Ganancia real por producto</h2>
        <p className="mb-3 text-xs text-gray-500">Lo que te queda de verdad, descontando todos los costos por unidad (no solo el producto y la comisión).</p>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <label className="text-xs text-gray-500">Envase / packaging</label>
            <input type="number" min="0" value={costos.envase || ''} onChange={e => editCosto('envase', e.target.value)}
              placeholder="$ por unidad" className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-xs text-gray-500">Impuesto sobre venta %</label>
            <input type="number" min="0" value={costos.impVenta || ''} onChange={e => editCosto('impVenta', e.target.value)}
              placeholder="IVA / monotributo" className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-xs text-gray-500">Costos fijos del mes</label>
            <input type="number" min="0" value={costos.fijoMensual || ''} onChange={e => editCosto('fijoMensual', e.target.value)}
              placeholder="alquiler, luz…" className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-xs text-gray-500">Ventas por mes (u.)</label>
            <input type="number" min="0" value={costos.unidadesMes || ''} onChange={e => editCosto('unidadesMes', e.target.value)}
              placeholder="para repartir fijos" className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
          </div>
        </div>
        <p className="mt-2 text-xs text-gray-400">Los costos fijos son opcionales: si cargás cuánto gastás por mes y cuántas unidades vendés, reparte una parte a cada producto. Se guardan en este navegador.</p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <div>
            <label className="text-xs text-gray-500">Canal</label>
            <select value={realCanal} onChange={e => setRealCanal(e.target.value)}
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm">
              {canales.map(c => <option key={c.id} value={c.id}>{c.nombre} ({pct(tasa(c))})</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs text-gray-500">Precio de venta</label>
            <input type="number" min="0" value={realPrecio} onChange={e => setRealPrecio(e.target.value)}
              placeholder={realRes.sugerido ? `sugerido ${fmt(realRes.sugerido)}` : '$'}
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex items-end">
            <button onClick={() => setRealPrecio(String(realRes.sugerido))} disabled={!realRes.sugerido}
              className="rounded-md border border-gray-300 px-3 py-2 text-xs text-gray-600 hover:bg-gray-50 disabled:opacity-40">
              Usar sugerido
            </button>
          </div>
        </div>

        {/* Recibo */}
        {C <= 0 && realRes.pv <= 0 ? (
          <p className="mt-4 text-sm text-gray-400">Cargá el costo y el precio del producto para ver la ganancia real.</p>
        ) : (
          <div className="mt-4 rounded-lg border border-gray-200 bg-gray-50 p-4 text-sm">
            <ReciboLinea label="Precio de venta" valor={realRes.pv} tipo="base" />
            {realRes.comisionBase > 0 && <ReciboLinea label={`Comisión ${realRes.canal?.nombre || ''} (${realRes.canal?.comision || 0}%)`} valor={-realRes.comisionBase} />}
            {realRes.ivaComision > 0 && <ReciboLinea label={`IVA sobre la comisión (${realRes.canal?.ivaComision || 0}%)`} valor={-realRes.ivaComision} />}
            {realRes.publicidad > 0 && <ReciboLinea label={`Publicidad (${realRes.canal?.publicidad || 0}%)`} valor={-realRes.publicidad} />}
            {realRes.otrosCanal > 0 && <ReciboLinea label={`Otras retenciones (${realRes.canal?.impuestos || 0}%)`} valor={-realRes.otrosCanal} />}
            {realRes.totalCanal > 0 && (
              <div className="flex items-center justify-between py-1 text-xs text-gray-400">
                <span>= total que se queda el canal</span>
                <span>− {fmt(realRes.totalCanal)} ({pct(realRes.t)})</span>
              </div>
            )}
            {costos.impVenta > 0 && <ReciboLinea label={`Impuesto sobre venta (${costos.impVenta}%)`} valor={-realRes.impVenta} />}
            <ReciboLinea label="Costo del producto" valor={-C} />
            {costos.envase > 0 && <ReciboLinea label="Envase / packaging" valor={-realRes.envase} />}
            {realRes.costoFijoUnidad > 0 && <ReciboLinea label="Costos fijos (parte)" valor={-realRes.costoFijoUnidad} />}
            <div className="mt-2 flex items-center justify-between border-t border-gray-300 pt-2">
              <span className="font-semibold text-gray-800">Ganancia real</span>
              <span className="text-right">
                <span className={`text-lg font-bold ${realRes.gananciaReal >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>{fmt(realRes.gananciaReal)}</span>
                <span className={`ml-2 text-xs ${realRes.pctReal >= 0.15 ? 'text-emerald-600' : realRes.pctReal >= 0 ? 'text-amber-600' : 'text-red-600'}`}>({pct(realRes.pctReal)})</span>
              </span>
            </div>
            {realRes.gananciaReal < 0 && <p className="mt-2 text-xs text-red-600">⚠️ A este precio, en este canal, perdés plata por unidad.</p>}
          </div>
        )}
      </div>

      {/* Simulador de promo */}
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-amber-800"><Percent size={16} /> 5 · Simular una promo</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="text-xs text-gray-500">Tipo de promo</label>
            <select value={promo} onChange={e => setPromo(e.target.value as Promo)}
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm">
              <option value="descuento">Descuento %</option>
              <option value="2x1">2x1 (paga 1, lleva 2)</option>
              <option value="3x2">3x2 (paga 2, lleva 3)</option>
              <option value="combo">Combo a precio fijo</option>
            </select>
          </div>
          <div>
            <label className="text-xs text-gray-500">Canal</label>
            <select value={promoCanal} onChange={e => setPromoCanal(e.target.value)}
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm">
              {canales.map(c => <option key={c.id} value={c.id}>{c.nombre} ({pct(tasa(c))})</option>)}
            </select>
          </div>
          {promo === 'descuento' && (
            <div>
              <label className="text-xs text-gray-500">Descuento %</label>
              <input type="number" min="0" max="100" value={descuento} onChange={e => setDescuento(e.target.value)}
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
            </div>
          )}
          {promo === 'combo' && (
            <>
              <div>
                <label className="text-xs text-gray-500">Precio del combo</label>
                <input type="number" min="0" value={comboPrecio} onChange={e => setComboPrecio(e.target.value)}
                  placeholder="$" className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="text-xs text-gray-500">Costo total del combo</label>
                <input type="number" min="0" value={comboCosto} onChange={e => setComboCosto(e.target.value)}
                  placeholder="$" className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
              </div>
            </>
          )}
        </div>

        {/* Resultado promo */}
        <div className="mt-4 rounded-lg border border-amber-200 bg-white p-4">
          <div className="mb-3 flex items-center gap-2 text-xs text-gray-500">
            <span>{promoRes.detalle}</span>
            <ArrowRight size={12} />
            <span>{promoRes.canal?.nombre}</span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <p className="text-xs text-gray-400">Paga el cliente</p>
              <p className="text-lg font-bold text-gray-900">{fmt(promoRes.precioCliente)}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400">Te queda (neto)</p>
              <p className="text-lg font-semibold text-gray-700">{fmt(promoRes.neto)}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400">Costo ({promoRes.unidades} u.)</p>
              <p className="text-lg font-semibold text-gray-700">{fmt(promoRes.costoTotal)}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400">Ganancia</p>
              <p className={`text-lg font-bold ${promoRes.ganancia > 0 ? 'text-emerald-600' : 'text-red-600'}`}>{fmt(promoRes.ganancia)}</p>
            </div>
          </div>
          <div className={`mt-3 flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium ${
            promoRes.semaforo === 'verde' ? 'bg-emerald-100 text-emerald-800'
            : promoRes.semaforo === 'amarillo' ? 'bg-amber-100 text-amber-800'
            : 'bg-red-100 text-red-800'}`}>
            {promoRes.semaforo === 'verde' ? '✅ Conviene'
              : promoRes.semaforo === 'amarillo' ? '⚠️ Margen bajo — revisá'
              : '🛑 Perdés plata con esta promo'}
            <span className="ml-auto font-normal">margen {pct(promoRes.margen)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
