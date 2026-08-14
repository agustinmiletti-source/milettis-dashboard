'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, BarChart3, CalendarDays, Clock, Package, Search, X } from 'lucide-react';
import { toast } from 'sonner';

interface VentaItem { nombre: string; cantidad: number; precio_unitario: number; subtotal: number; }
interface Venta {
  id: number;
  fecha_venta: string;
  fecha_hora: string;
  monto_total: number;
  metodo_pago?: string;
  canal?: string;
  items: VentaItem[];
}

const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

function fmt(n: number) { return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n); }
function hoyISO() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function inicioMes() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`; }
function diaSemana(fechaVenta: string) {
  const [y, m, d] = fechaVenta.split('-').map(Number);
  return new Date(y, m - 1, d).getDay(); // 0=Dom..6=Sáb
}
function horaDe(fechaHora: string) {
  const d = new Date(fechaHora);
  return isNaN(d.getTime()) ? null : d.getHours();
}

// Descarga un CSV (separador ; y BOM para que Excel en español abra bien los acentos)
function downloadCSV(filename: string, rows: (string | number)[][]) {
  const esc = (v: string | number) => {
    const s = String(v ?? '');
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = '﻿' + rows.map(r => r.map(esc).join(';')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ReportesPage() {
  const [periodo, setPeriodo] = useState<'semana' | 'mes' | 'rango'>('semana');
  const [desde, setDesde] = useState(inicioMes());
  const [hasta, setHasta] = useState(hoyISO());
  const [ventas, setVentas] = useState<Venta[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [productoSel, setProductoSel] = useState<string | null>(null);
  // nombre (minúsculas) -> equivalencia, para mostrar unidades individuales
  const [equivMap, setEquivMap] = useState<Record<string, number>>({});

  useEffect(() => {
    fetch('/api/recetas')
      .then(r => (r.ok ? r.json() : []))
      .then((rs: { nombre: string; equivale_a?: number }[]) => {
        if (!Array.isArray(rs)) return;
        const m: Record<string, number> = {};
        for (const r of rs) { const e = Number(r.equivale_a) || 1; if (e > 1) m[r.nombre.toLowerCase()] = e; }
        setEquivMap(m);
      })
      .catch(() => {});
  }, []);

  const load = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (periodo === 'rango') { params.set('fecha_inicio', desde); params.set('fecha_fin', hasta); }
    else params.set('filtro', periodo);
    fetch(`/api/ventas?${params.toString()}`)
      .then(r => (r.ok ? r.json() : null))
      .then(d => setVentas(d?.ventas || []))
      .finally(() => setLoading(false));
  }, [periodo, desde, hasta]);

  useEffect(() => { load(); }, [load]);

  const periodoLabel = periodo === 'semana' ? 'semana' : periodo === 'mes' ? 'mes' : `${desde}_a_${hasta}`;

  // Agregaciones
  const { porProducto, porDia, porHora, totalVentas, cantidad, ticketProm } = useMemo(() => {
    const prod = new Map<string, { unidades: number; ingresos: number }>();
    const dia = new Array(7).fill(0).map(() => ({ ventas: 0, cantidad: 0 }));
    const hora = new Map<number, { ventas: number; cantidad: number }>();
    let total = 0;

    for (const v of ventas) {
      total += v.monto_total || 0;
      const dw = diaSemana(v.fecha_venta);
      if (dw >= 0 && dw <= 6) { dia[dw].ventas += v.monto_total || 0; dia[dw].cantidad += 1; }
      const h = horaDe(v.fecha_hora);
      if (h !== null) { const cur = hora.get(h) || { ventas: 0, cantidad: 0 }; cur.ventas += v.monto_total || 0; cur.cantidad += 1; hora.set(h, cur); }
      for (const it of v.items || []) {
        const cur = prod.get(it.nombre) || { unidades: 0, ingresos: 0 };
        cur.unidades += it.cantidad || 0;
        cur.ingresos += (it.subtotal ?? (it.cantidad * it.precio_unitario)) || 0;
        prod.set(it.nombre, cur);
      }
    }

    const porProducto = Array.from(prod.entries()).map(([nombre, x]) => {
      const eq = equivMap[nombre.toLowerCase()] || 1;
      return { nombre, ...x, equivale_a: eq, unidadesInd: x.unidades * eq };
    }).sort((a, b) => b.unidades - a.unidades);
    const porDia = dia.map((x, i) => ({ dia: DIAS[i], ...x }));
    const porHora = Array.from(hora.entries()).map(([h, x]) => ({ hora: h, ...x })).sort((a, b) => a.hora - b.hora);
    return { porProducto, porDia, porHora, totalVentas: total, cantidad: ventas.length, ticketProm: ventas.length ? total / ventas.length : 0 };
  }, [ventas, equivMap]);

  const productosMostrar = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? porProducto.filter(p => p.nombre.toLowerCase().includes(q)) : porProducto.slice(0, 12);
  }, [porProducto, search]);

  // Análisis del producto seleccionado (por día de semana y por hora, en unidades)
  const detalle = useMemo(() => {
    if (!productoSel) return null;
    const dia = new Array(7).fill(0);
    const hora = new Map<number, number>();
    const porFecha = new Map<string, number>();
    let unidades = 0, ingresos = 0;
    for (const v of ventas) {
      const its = (v.items || []).filter(it => it.nombre === productoSel);
      if (!its.length) continue;
      const dw = diaSemana(v.fecha_venta);
      const h = horaDe(v.fecha_hora);
      for (const it of its) {
        const q = it.cantidad || 0;
        unidades += q;
        ingresos += (it.subtotal ?? it.cantidad * it.precio_unitario) || 0;
        if (dw >= 0 && dw <= 6) dia[dw] += q;
        if (h !== null) hora.set(h, (hora.get(h) || 0) + q);
        porFecha.set(v.fecha_venta, (porFecha.get(v.fecha_venta) || 0) + q);
      }
    }
    const horas = Array.from(hora.entries()).map(([h, u]) => ({ hora: h, u })).sort((a, b) => a.hora - b.hora);
    const fechas = Array.from(porFecha.entries()).map(([f, u]) => ({ f, u })).sort((a, b) => a.f.localeCompare(b.f));
    const mejorDiaIdx = dia.indexOf(Math.max(...dia));
    const mejorHora = horas.length ? horas.reduce((a, b) => (b.u > a.u ? b : a)) : null;
    return { unidades, ingresos, dia, horas, fechas, mejorDia: DIAS[mejorDiaIdx], mejorHora, ventasDelProducto: fechas.length };
  }, [productoSel, ventas]);

  function exportDetalle() {
    const rows: (string | number)[][] = [['Fecha', 'Día', 'Hora', 'Producto', 'Cantidad', 'Precio unit.', 'Subtotal', 'Método de pago', 'Canal']];
    for (const v of ventas) {
      const dw = DIAS[diaSemana(v.fecha_venta)] || '';
      const h = horaDe(v.fecha_hora);
      const horaStr = h === null ? '' : `${String(h).padStart(2, '0')}:00`;
      for (const it of v.items || []) {
        rows.push([v.fecha_venta, dw, horaStr, it.nombre, it.cantidad, Math.round(it.precio_unitario), Math.round(it.subtotal ?? it.cantidad * it.precio_unitario), v.metodo_pago || '', v.canal || '']);
      }
    }
    if (rows.length === 1) { toast.info('No hay ventas en el período'); return; }
    downloadCSV(`ventas_detalle_${periodoLabel}.csv`, rows);
  }
  function exportProducto() {
    const rows: (string | number)[][] = [['Producto', 'Unidades', 'Unidades individuales', 'Ingresos', '% ingresos']];
    porProducto.forEach(p => rows.push([p.nombre, p.unidades, p.unidadesInd, Math.round(p.ingresos), totalVentas ? `${(p.ingresos / totalVentas * 100).toFixed(1)}%` : '0%']));
    if (rows.length === 1) { toast.info('No hay ventas en el período'); return; }
    downloadCSV(`ventas_por_producto_${periodoLabel}.csv`, rows);
  }
  function exportDia() {
    const rows: (string | number)[][] = [['Día', 'Ventas ($)', 'Cantidad de ventas']];
    porDia.forEach(d => rows.push([d.dia, Math.round(d.ventas), d.cantidad]));
    downloadCSV(`ventas_por_dia_${periodoLabel}.csv`, rows);
  }
  function exportHora() {
    const rows: (string | number)[][] = [['Hora', 'Ventas ($)', 'Cantidad de ventas']];
    porHora.forEach(h => rows.push([`${String(h.hora).padStart(2, '0')}:00`, Math.round(h.ventas), h.cantidad]));
    if (rows.length === 1) { toast.info('No hay ventas en el período'); return; }
    downloadCSV(`ventas_por_hora_${periodoLabel}.csv`, rows);
  }
  function exportDetalleProducto() {
    if (!detalle || !productoSel) return;
    const rows: (string | number)[][] = [['Fecha', 'Unidades vendidas']];
    detalle.fechas.forEach(x => rows.push([x.f, x.u]));
    downloadCSV(`producto_${productoSel.replace(/[^a-z0-9]/gi, '_')}_${periodoLabel}.csv`, rows);
  }

  const maxProd = porProducto[0]?.unidades || 1;
  const maxDia = Math.max(...porDia.map(d => d.ventas), 1);
  const maxHora = Math.max(...porHora.map(h => h.ventas), 1);

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <BarChart3 className="text-amber-600" size={24} />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Reportes de ventas</h1>
            <p className="text-sm text-gray-500">Rotación de productos, días y horarios. Para producción y compras.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(['semana', 'mes', 'rango'] as const).map(p => (
            <button key={p} onClick={() => setPeriodo(p)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium ${periodo === p ? 'bg-amber-500 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
              {p === 'semana' ? 'Esta semana' : p === 'mes' ? 'Este mes' : 'Rango'}
            </button>
          ))}
          {periodo === 'rango' && (
            <>
              <input type="date" value={desde} onChange={e => setDesde(e.target.value)} className="rounded-md border border-gray-300 px-2 py-1.5 text-sm" />
              <span className="text-gray-400">a</span>
              <input type="date" value={hasta} onChange={e => setHasta(e.target.value)} className="rounded-md border border-gray-300 px-2 py-1.5 text-sm" />
            </>
          )}
        </div>
      </header>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Kpi label="Ventas del período" value={fmt(totalVentas)} />
        <Kpi label="Cantidad de ventas" value={String(cantidad)} />
        <Kpi label="Ticket promedio" value={fmt(ticketProm)} />
      </div>

      {/* Descargas */}
      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="mb-3 font-semibold text-gray-900">Descargar (Excel/CSV)</h2>
        <div className="flex flex-wrap gap-2">
          <DlBtn onClick={exportDetalle} label="Detalle de ventas" primary />
          <DlBtn onClick={exportProducto} label="Por producto" />
          <DlBtn onClick={exportDia} label="Por día" />
          <DlBtn onClick={exportHora} label="Por hora" />
        </div>
        <p className="mt-2 text-xs text-gray-400">El "Detalle de ventas" es una fila por producto vendido: ideal para tablas dinámicas en Excel.</p>
      </div>

      {/* Análisis del producto buscado */}
      {productoSel && detalle && (
        <div className="rounded-xl border border-amber-200 bg-white p-5">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-gray-900">Análisis · {productoSel}</h2>
              <p className="text-sm text-gray-500">{detalle.ventasDelProducto} día{detalle.ventasDelProducto === 1 ? '' : 's'} con ventas en el período</p>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={exportDetalleProducto} className="inline-flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"><Download size={15} /> CSV</button>
              <button onClick={() => setProductoSel(null)} className="rounded-md p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"><X size={18} /></button>
            </div>
          </div>
          {detalle.unidades === 0 ? (
            <p className="py-4 text-center text-sm text-gray-400">Este producto no tuvo ventas en el período elegido.</p>
          ) : (
            <>
              <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Mini label="Unidades" value={String(detalle.unidades)} />
                <Mini label="Ingresos" value={fmt(detalle.ingresos)} />
                <Mini label="Mejor día" value={detalle.mejorDia} />
                <Mini label="Hora pico" value={detalle.mejorHora ? `${String(detalle.mejorHora.hora).padStart(2, '0')}:00` : '—'} />
              </div>
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div>
                  <h3 className="text-sm font-semibold text-gray-700">Unidades por día de la semana</h3>
                  <p className="mb-2 text-xs text-gray-400">Para planificar la producción: cociná más los días con más barra.</p>
                  <div className="space-y-2">
                    {detalle.dia.map((u, i) => (
                      <Barra key={i} label={DIAS[i]} right={`${u} u`} pct={(u / Math.max(...detalle.dia, 1)) * 100} />
                    ))}
                  </div>
                </div>
                <div>
                  <h3 className="mb-2 text-sm font-semibold text-gray-700">Unidades por hora</h3>
                  <div className="space-y-2">
                    {detalle.horas.length === 0 ? <Vacio /> : detalle.horas.map(h => (
                      <Barra key={h.hora} label={`${String(h.hora).padStart(2, '0')}:00`} right={`${h.u} u`} pct={(h.u / Math.max(...detalle.horas.map(x => x.u), 1)) * 100} />
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {loading ? (
        <div className="flex h-40 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-b-2 border-amber-600" /></div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Top productos + buscador */}
          <Card icon={<Package size={18} />} title="Productos más vendidos (rotación)">
            <div className="relative mb-1">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                list="productos-list" value={search} onChange={e => setSearch(e.target.value)}
                placeholder="Buscar un producto para ver su análisis..."
                className="w-full rounded-md border border-gray-300 py-2 pl-9 pr-3 text-sm"
              />
              <datalist id="productos-list">{porProducto.map(p => <option key={p.nombre} value={p.nombre} />)}</datalist>
            </div>
            {productosMostrar.length === 0 ? <Vacio /> : productosMostrar.map((p, i) => (
              <button
                key={p.nombre}
                onClick={() => setProductoSel(p.nombre)}
                className={`block w-full rounded-md p-1.5 text-left transition hover:bg-amber-50 ${productoSel === p.nombre ? 'bg-amber-50 ring-1 ring-amber-200' : ''}`}
              >
                <div className="flex justify-between text-sm">
                  <span className="truncate pr-2 font-medium text-gray-800">{search ? '' : `${i + 1}. `}{p.nombre}</span>
                  <span className="whitespace-nowrap text-gray-500">{p.unidades} u{p.equivale_a > 1 ? ` = ${p.unidadesInd} ind.` : ''} · {fmt(p.ingresos)}</span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-gray-100">
                  <div className="h-2 rounded-full bg-amber-500" style={{ width: `${Math.min((p.unidades / maxProd) * 100, 100)}%` }} />
                </div>
              </button>
            ))}
            <p className="pt-1 text-xs text-gray-400">Tocá un producto para ver su análisis detallado.</p>
          </Card>

          {/* Generales: se ocultan al buscar un producto (arriba se ve el detalle de ese producto) */}
          {!productoSel && (
            <>
              <Card icon={<CalendarDays size={18} />} title="Ventas por día de la semana">
                {porDia.map(d => (
                  <Barra key={d.dia} label={d.dia} right={`${fmt(d.ventas)} · ${d.cantidad}`} pct={(d.ventas / maxDia) * 100} />
                ))}
              </Card>

              <Card icon={<Clock size={18} />} title="Ventas por hora" full>
                {porHora.length === 0 ? <Vacio /> : porHora.map(h => (
                  <Barra key={h.hora} label={`${String(h.hora).padStart(2, '0')}:00`} right={`${fmt(h.ventas)} · ${h.cantidad}`} pct={(h.ventas / maxHora) * 100} />
                ))}
              </Card>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4">
      <p className="text-sm text-gray-500">{label}</p>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
    </div>
  );
}
function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-gray-50 p-3 text-center">
      <p className="text-xs text-gray-500">{label}</p>
      <p className="text-base font-bold text-gray-900">{value}</p>
    </div>
  );
}
function DlBtn({ onClick, label, primary }: { onClick: () => void; label: string; primary?: boolean }) {
  return (
    <button onClick={onClick}
      className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium ${primary ? 'bg-amber-500 text-white hover:bg-amber-600' : 'border border-gray-300 text-gray-700 hover:bg-gray-50'}`}>
      <Download size={16} /> {label}
    </button>
  );
}
function Card({ icon, title, full, children }: { icon: React.ReactNode; title: string; full?: boolean; children: React.ReactNode }) {
  return (
    <div className={`rounded-xl border border-gray-200 bg-white p-5 ${full ? 'lg:col-span-2' : ''}`}>
      <h3 className="mb-4 flex items-center gap-2 font-semibold text-gray-900">{icon} {title}</h3>
      <div className="space-y-2">{children}</div>
    </div>
  );
}
function Barra({ label, right, pct }: { label: string; right: string; pct: number }) {
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span className="truncate pr-2 font-medium text-gray-800">{label}</span>
        <span className="whitespace-nowrap text-gray-500">{right}</span>
      </div>
      <div className="mt-1 h-2 rounded-full bg-gray-100">
        <div className="h-2 rounded-full bg-amber-500" style={{ width: `${Math.min(Math.max(pct, 0), 100)}%` }} />
      </div>
    </div>
  );
}
function Vacio() { return <p className="py-6 text-center text-sm text-gray-400">Sin datos en el período.</p>; }
