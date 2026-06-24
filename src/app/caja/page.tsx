'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Calculator, Lock, Unlock, Printer, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { printTicketHTML } from '@/lib/print-ticket';
import { generarCierreCajaHTML } from '@/lib/ticket-generator';

interface Caja {
  id: number;
  fecha: string;
  fondo_inicial: number;
  retiros: number;
  ventas_efectivo: number;
  total_ventas: number;
  efectivo_esperado: number;
  efectivo_contado: number | null;
  diferencia: number | null;
  estado: string;
  cerrado_at: string | null;
}

function fmt(n: number) {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n);
}
function hoy() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function CajaPage() {
  const [caja, setCaja] = useState<Caja | null>(null);
  const [ventasEfectivo, setVentasEfectivo] = useState(0);
  const [totalVentas, setTotalVentas] = useState(0);
  const [historial, setHistorial] = useState<Caja[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [negocioNombre, setNegocioNombre] = useState('Milettis');

  const [fondoInput, setFondoInput] = useState('');
  const [retirosInput, setRetirosInput] = useState('');
  const [contadoInput, setContadoInput] = useState('');
  const [notas, setNotas] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    fetch('/api/caja')
      .then(r => (r.ok ? r.json() : null))
      .then(d => {
        if (d) {
          setCaja(d.cajaAbierta);
          setVentasEfectivo(d.ventasEfectivo || 0);
          setTotalVentas(d.totalVentas || 0);
          setHistorial(d.historial || []);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
    fetch('/api/negocio').then(r => r.ok ? r.json() : null).then(d => { if (d?.nombre) setNegocioNombre(d.nombre); }).catch(() => {});
  }, [load]);

  const retiros = Number(retirosInput) || 0;
  const contado = contadoInput === '' ? null : Number(contadoInput) || 0;
  const esperado = useMemo(() => (caja ? caja.fondo_inicial + ventasEfectivo - retiros : 0), [caja, ventasEfectivo, retiros]);
  const diferencia = contado === null ? null : contado - esperado;

  async function abrirCaja() {
    setBusy(true);
    try {
      const res = await fetch('/api/caja', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fondo_inicial: Number(fondoInput) || 0, fecha: hoy() }),
      });
      const d = await res.json();
      if (!res.ok) { toast.error(d.error || 'No se pudo abrir la caja'); return; }
      toast.success('Caja abierta');
      setFondoInput('');
      load();
    } finally { setBusy(false); }
  }

  function imprimirCierre(c: Caja) {
    printTicketHTML(generarCierreCajaHTML({
      negocio: negocioNombre,
      fecha: c.fecha,
      fondoInicial: c.fondo_inicial,
      ventasEfectivo: c.ventas_efectivo,
      retiros: c.retiros,
      esperado: c.efectivo_esperado,
      contado: c.efectivo_contado || 0,
      diferencia: c.diferencia || 0,
      totalVentas: c.total_ventas,
    }));
  }

  async function cerrarCaja() {
    if (contadoInput === '') { toast.error('Ingresá el efectivo contado'); return; }
    setBusy(true);
    try {
      const res = await fetch('/api/caja', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ efectivo_contado: Number(contadoInput) || 0, retiros, notas }),
      });
      const d = await res.json();
      if (!res.ok) { toast.error(d.error || 'No se pudo cerrar la caja'); return; }
      toast.success('Caja cerrada');
      imprimirCierre(d as Caja);
      setRetirosInput(''); setContadoInput(''); setNotas('');
      load();
    } finally { setBusy(false); }
  }

  if (loading) {
    return <div className="flex h-96 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-b-2 border-amber-600" /></div>;
  }

  return (
    <div className="space-y-6">
      <header className="flex items-center gap-2">
        <Calculator className="text-amber-600" size={26} />
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Caja</h1>
          <p className="text-sm text-gray-500">Abrí la caja con el fondo del día y cerrala verificando el efectivo.</p>
        </div>
      </header>

      {!caja ? (
        /* ---- Abrir caja ---- */
        <div className="mx-auto max-w-md rounded-xl border border-gray-200 bg-white p-6 text-center">
          <div className="mx-auto mb-3 w-fit rounded-full bg-amber-100 p-3 text-amber-700"><Unlock size={26} /></div>
          <h2 className="text-lg font-bold text-gray-900">Abrir caja</h2>
          <p className="mt-1 mb-4 text-sm text-gray-500">¿Con cuánto efectivo arrancás el día?</p>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">$</span>
            <input
              type="number" min="0" autoFocus value={fondoInput}
              onChange={e => setFondoInput(e.target.value)}
              placeholder="0"
              className="w-full rounded-lg border border-gray-300 py-3 pl-8 pr-3 text-center text-lg"
            />
          </div>
          <button onClick={abrirCaja} disabled={busy}
            className="mt-4 w-full rounded-lg bg-amber-500 py-3 font-medium text-white hover:bg-amber-600 disabled:opacity-50">
            {busy ? 'Abriendo...' : 'Abrir caja'}
          </button>
        </div>
      ) : (
        /* ---- Caja abierta: arqueo / cierre ---- */
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-gray-200 bg-white p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-medium text-amber-700">
              <Unlock size={16} /> Caja abierta — {caja.fecha}
            </div>
            <Linea label="Fondo inicial" value={fmt(caja.fondo_inicial)} />
            <Linea label="Ventas en efectivo (hoy)" value={fmt(ventasEfectivo)} />
            <div>
              <label className="text-xs text-gray-500">Retiros de efectivo (opcional)</label>
              <input type="number" min="0" value={retirosInput} onChange={e => setRetirosInput(e.target.value)}
                placeholder="0" className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-right text-sm" />
            </div>
            <div className="flex justify-between border-t pt-3 text-base font-bold text-gray-900">
              <span>Efectivo esperado</span><span>{fmt(esperado)}</span>
            </div>
            <p className="text-xs text-gray-400">Fondo + ventas en efectivo − retiros. (Total ventas del día: {fmt(totalVentas)})</p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-medium text-gray-700"><Lock size={16} /> Cerrar caja</div>
            <div>
              <label className="text-xs text-gray-500">Efectivo contado en la caja</label>
              <div className="relative mt-1">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">$</span>
                <input type="number" min="0" value={contadoInput} onChange={e => setContadoInput(e.target.value)}
                  placeholder="Contá la caja y ponelo acá"
                  className="w-full rounded-lg border border-gray-300 py-3 pl-7 pr-3 text-right text-lg" />
              </div>
            </div>

            {diferencia !== null && (
              <div className={`rounded-lg p-3 text-center ${diferencia === 0 ? 'bg-green-50 text-green-700' : diferencia > 0 ? 'bg-blue-50 text-blue-700' : 'bg-red-50 text-red-700'}`}>
                <div className="text-xs font-medium">Diferencia</div>
                <div className="text-2xl font-bold">
                  {diferencia === 0 ? '✓ Coincide' : diferencia > 0 ? `Sobran ${fmt(diferencia)}` : `Faltan ${fmt(Math.abs(diferencia))}`}
                </div>
              </div>
            )}

            <textarea value={notas} onChange={e => setNotas(e.target.value)} rows={2}
              placeholder="Notas (opcional)"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />

            <button onClick={cerrarCaja} disabled={busy}
              className="w-full rounded-lg bg-gray-900 py-3 font-medium text-white hover:bg-black disabled:opacity-50">
              {busy ? 'Cerrando...' : 'Cerrar caja e imprimir'}
            </button>
          </div>
        </div>
      )}

      {/* Historial */}
      {historial.length > 0 && (
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <h2 className="mb-3 font-semibold text-gray-900">Últimos cierres</h2>
          <div className="space-y-2">
            {historial.map(c => (
              <div key={c.id} className="flex items-center justify-between gap-3 rounded-lg border border-gray-100 px-3 py-2 text-sm">
                <span className="font-medium text-gray-700">{c.fecha}</span>
                <span className="flex items-center gap-1 text-gray-500">
                  Esperado {fmt(c.efectivo_esperado)} <ArrowRight size={12} /> Contado {fmt(c.efectivo_contado || 0)}
                </span>
                <span className={`font-semibold ${(c.diferencia || 0) === 0 ? 'text-green-600' : (c.diferencia || 0) > 0 ? 'text-blue-600' : 'text-red-600'}`}>
                  {(c.diferencia || 0) === 0 ? 'OK' : (c.diferencia || 0) > 0 ? `+${fmt(c.diferencia || 0)}` : `-${fmt(Math.abs(c.diferencia || 0))}`}
                </span>
                <button onClick={() => imprimirCierre(c)} title="Reimprimir" className="rounded-md p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700">
                  <Printer size={15} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Linea({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-gray-500">{label}</span>
      <span className="font-medium text-gray-900">{value}</span>
    </div>
  );
}
