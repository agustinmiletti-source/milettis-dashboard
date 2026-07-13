'use client';
import { useMemo, useState } from 'react';
import { Upload, ArrowRight, CheckCircle2, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';

// ---- Parsers tolerantes (CSV con ; o , / decimales AR / fechas varias) ----
function parseCSV(text: string): string[][] {
  const first = text.split(/\r?\n/).find(l => l.trim() !== '') || '';
  const delim = first.split(';').length > first.split(',').length ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [], cur = '', inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) {
      if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else inQ = false; }
      else cur += c;
    } else if (c === '"') inQ = true;
    else if (c === delim) { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
    else if (c !== '\r') cur += c;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim() !== ''));
}
function parseNum(s: string): number {
  if (!s) return 0;
  let t = String(s).replace(/[^0-9.,-]/g, '').trim();
  if (t.includes('.') && t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (t.includes(',')) t = t.replace(',', '.');
  const n = parseFloat(t);
  return isNaN(n) ? 0 : n;
}
function parseFecha(s: string): string {
  const t = String(s || '').trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(t)) return t.slice(0, 10);
  const m = t.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})/);
  if (m) { const d = m[1].padStart(2, '0'), mo = m[2].padStart(2, '0'); let y = m[3]; if (y.length === 2) y = '20' + y; return `${y}-${mo}-${d}`; }
  return new Date().toISOString().slice(0, 10);
}
const CAMPOS = [
  { key: 'orden', label: 'N° de pedido', hint: 'agrupa los productos del mismo pedido', keys: ['orden', 'pedido', 'order', 'venta', 'ticket', 'id'] },
  { key: 'fecha', label: 'Fecha', hint: '', keys: ['fecha', 'date', 'día', 'dia'] },
  { key: 'producto', label: 'Producto', hint: '', keys: ['producto', 'item', 'articulo', 'artículo', 'nombre', 'descrip'] },
  { key: 'cantidad', label: 'Cantidad', hint: '', keys: ['cantidad', 'cant', 'qty', 'unidades'] },
  { key: 'precio', label: 'Precio unitario', hint: 'o subtotal / cantidad', keys: ['precio', 'unit', 'importe', 'monto', 'subtotal', 'total'] },
] as const;
type CampoKey = typeof CAMPOS[number]['key'];

export default function ImportarPage() {
  const [rows, setRows] = useState<string[][]>([]);
  const [map, setMap] = useState<Record<CampoKey, number>>({ orden: -1, fecha: -1, producto: -1, cantidad: -1, precio: -1 });
  const [canal, setCanal] = useState<'delivery' | 'online' | 'local'>('delivery');
  const [importing, setImporting] = useState(false);
  const [done, setDone] = useState<{ ok: number; fail: number } | null>(null);

  const headers = rows[0] || [];
  const dataRows = rows.slice(1);

  function autoMap(hs: string[]) {
    const m: Record<CampoKey, number> = { orden: -1, fecha: -1, producto: -1, cantidad: -1, precio: -1 };
    for (const campo of CAMPOS) {
      const idx = hs.findIndex(h => campo.keys.some(k => h.toLowerCase().includes(k)));
      m[campo.key] = idx;
    }
    setMap(m);
  }

  function onFile(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseCSV(String(reader.result || ''));
      if (parsed.length < 2) { toast.error('El archivo no tiene datos'); return; }
      setRows(parsed);
      setDone(null);
      autoMap(parsed[0]);
    };
    reader.readAsText(file, 'utf-8');
  }

  // Agrupa las filas en pedidos según la columna "orden"
  const pedidos = useMemo(() => {
    if (map.producto < 0) return [];
    const grupos = new Map<string, { fecha: string; items: { nombre: string; cantidad: number; precio_unitario: number }[] }>();
    dataRows.forEach((r, i) => {
      const nombre = (r[map.producto] || '').trim();
      if (!nombre) return;
      const clave = map.orden >= 0 ? (r[map.orden] || `fila-${i}`) : `fila-${i}`;
      const fecha = map.fecha >= 0 ? parseFecha(r[map.fecha]) : new Date().toISOString().slice(0, 10);
      const cantidad = map.cantidad >= 0 ? parseNum(r[map.cantidad]) || 1 : 1;
      const precio = map.precio >= 0 ? parseNum(r[map.precio]) : 0;
      const g = grupos.get(clave) || { fecha, items: [] };
      g.items.push({ nombre, cantidad, precio_unitario: Math.round(precio) });
      grupos.set(clave, g);
    });
    return Array.from(grupos.values());
  }, [dataRows, map]);

  const totalPedidos = pedidos.length;
  const totalMonto = pedidos.reduce((s, p) => s + p.items.reduce((a, it) => a + it.cantidad * it.precio_unitario, 0), 0);
  const listo = map.producto >= 0 && totalPedidos > 0;

  async function importar() {
    setImporting(true);
    setDone(null);
    // recetas para vincular por nombre (para que descuente stock)
    let recetas: { id: number; nombre: string }[] = [];
    try { const r = await fetch('/api/recetas'); if (r.ok) recetas = await r.json(); } catch { /* ignore */ }
    const byName = new Map(recetas.map(r => [r.nombre.trim().toLowerCase(), r.id]));

    let ok = 0, fail = 0;
    for (const p of pedidos) {
      try {
        const items = p.items.map(it => ({
          receta_id: byName.get(it.nombre.toLowerCase()),
          nombre: it.nombre,
          cantidad: it.cantidad,
          precio_unitario: it.precio_unitario,
        }));
        const res = await fetch('/api/ventas', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fecha_venta: p.fecha, items, canal, metodo_pago: canal === 'local' ? undefined : 'Pago Online' }),
        });
        if (res.ok) ok++; else fail++;
      } catch { fail++; }
    }
    setImporting(false);
    setDone({ ok, fail });
    if (ok > 0) toast.success(`${ok} pedido(s) importado(s)`);
    if (fail > 0) toast.error(`${fail} fallaron`);
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-gray-900">Importar pedidos</h1>
        <p className="text-sm text-gray-500">Subí el CSV que exportás de tu app de delivery o tienda. Cada pedido entra como venta (cuenta en reportes y descuenta stock).</p>
      </header>

      {/* Paso 1: archivo */}
      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed border-gray-300 p-8 text-center hover:border-amber-400">
          <Upload className="text-amber-500" size={28} />
          <span className="text-sm font-medium text-gray-700">Elegí un archivo CSV</span>
          <span className="text-xs text-gray-400">Exportá "todas las transacciones / pedidos" de la plataforma en formato CSV</span>
          <input type="file" accept=".csv,text/csv" className="hidden" onChange={e => e.target.files?.[0] && onFile(e.target.files[0])} />
        </label>
      </div>

      {/* Paso 2: mapeo */}
      {rows.length > 0 && (
        <div className="rounded-xl border border-gray-200 bg-white p-5 space-y-4">
          <h2 className="font-semibold text-gray-900">Indicá qué es cada columna</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {CAMPOS.map(campo => (
              <div key={campo.key}>
                <label className="text-xs font-medium text-gray-600">{campo.label}{campo.key === 'producto' ? ' *' : ''}</label>
                <select
                  value={map[campo.key]}
                  onChange={e => setMap({ ...map, [campo.key]: Number(e.target.value) })}
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                >
                  <option value={-1}>— (ninguna)</option>
                  {headers.map((h, i) => <option key={i} value={i}>{h || `Columna ${i + 1}`}</option>)}
                </select>
                {campo.hint && <p className="mt-0.5 text-[11px] text-gray-400">{campo.hint}</p>}
              </div>
            ))}
            <div>
              <label className="text-xs font-medium text-gray-600">Canal</label>
              <select value={canal} onChange={e => setCanal(e.target.value as typeof canal)}
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm">
                <option value="delivery">Delivery</option>
                <option value="online">Online (tienda)</option>
                <option value="local">Local</option>
              </select>
            </div>
          </div>
          {map.producto < 0 && (
            <p className="flex items-center gap-2 text-sm text-amber-700"><AlertTriangle size={16} /> Elegí al menos la columna de <strong>Producto</strong>.</p>
          )}
        </div>
      )}

      {/* Paso 3: preview + importar */}
      {listo && !done && (
        <div className="rounded-xl border border-emerald-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm text-gray-500">Se detectaron</p>
              <p className="text-lg font-bold text-gray-900">{totalPedidos} pedido{totalPedidos === 1 ? '' : 's'} · ${totalMonto.toLocaleString('es-AR')}</p>
              <p className="text-xs text-gray-400">Si no pusiste "N° de pedido", cada fila se toma como un pedido separado.</p>
            </div>
            <button onClick={importar} disabled={importing}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 font-medium text-white hover:bg-emerald-700 disabled:opacity-50">
              {importing ? 'Importando...' : <>Importar {totalPedidos} pedidos <ArrowRight size={16} /></>}
            </button>
          </div>
          {/* Vista previa de los primeros pedidos */}
          <div className="max-h-72 overflow-y-auto rounded-lg border border-gray-100">
            {pedidos.slice(0, 20).map((p, i) => (
              <div key={i} className="border-b border-gray-50 p-3 text-sm last:border-0">
                <div className="flex justify-between">
                  <span className="font-medium text-gray-700">Pedido {i + 1} · {p.fecha}</span>
                  <span className="text-gray-500">${p.items.reduce((a, it) => a + it.cantidad * it.precio_unitario, 0).toLocaleString('es-AR')}</span>
                </div>
                <p className="text-xs text-gray-500">{p.items.map(it => `${it.cantidad}× ${it.nombre}`).join(', ')}</p>
              </div>
            ))}
            {pedidos.length > 20 && <p className="p-2 text-center text-xs text-gray-400">…y {pedidos.length - 20} más</p>}
          </div>
        </div>
      )}

      {/* Resultado */}
      {done && (
        <div className="rounded-xl border border-gray-200 bg-white p-5 text-center">
          <CheckCircle2 className="mx-auto mb-2 text-emerald-500" size={32} />
          <p className="font-semibold text-gray-900">Importación terminada</p>
          <p className="text-sm text-gray-500">{done.ok} importados{done.fail > 0 ? ` · ${done.fail} con error` : ''}</p>
          <p className="mt-2 text-xs text-gray-400">Ya aparecen en Ventas, Reportes y descontaron stock (los que coinciden con una receta por nombre).</p>
          <button onClick={() => { setRows([]); setDone(null); }} className="mt-4 rounded-lg border border-gray-300 px-4 py-2 text-sm hover:bg-gray-50">Importar otro archivo</button>
        </div>
      )}
    </div>
  );
}
