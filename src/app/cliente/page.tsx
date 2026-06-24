'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CalendarDays,
  ClipboardList,
  Package,
  PlusCircle,
  ShoppingCart,
  TrendingUp,
  Wallet,
  Warehouse,
} from 'lucide-react';

type NegocioInfo = {
  nombre?: string;
  role?: string;
};

type ClienteResumen = {
  mes: string;
  ventasMes: number;
  gastosMes: number;
  mercaderiaMes: number;
  insumosCriticos: number;
  insumosBajos: number;
  ultimaActividad: { label: string; date: string } | null;
};

const MESES_NOMBRE: Record<string, string> = {
  '01': 'Enero',
  '02': 'Febrero',
  '03': 'Marzo',
  '04': 'Abril',
  '05': 'Mayo',
  '06': 'Junio',
  '07': 'Julio',
  '08': 'Agosto',
  '09': 'Septiembre',
  '10': 'Octubre',
  '11': 'Noviembre',
  '12': 'Diciembre',
};

function fmt(n: number) {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n);
}

function formatMes(mes?: string) {
  if (!mes) return '';
  const [year, month] = mes.split('-');
  return `${MESES_NOMBRE[month] || month} ${year}`;
}

function formatActivity(date?: string) {
  if (!date) return 'Sin actividad';
  return new Date(date).toLocaleString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function ClientePage() {
  const [negocio, setNegocio] = useState<NegocioInfo | null>(null);
  const [resumen, setResumen] = useState<ClienteResumen | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const [negocioRes, resumenRes] = await Promise.all([
          fetch('/api/negocio'),
          fetch('/api/cliente/resumen'),
        ]);

        if (negocioRes.ok) setNegocio(await negocioRes.json());
        if (resumenRes.ok) setResumen(await resumenRes.json());
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  const alertas = useMemo(() => {
    if (!resumen) return [];

    return [
      resumen.insumosCriticos > 0 ? `${resumen.insumosCriticos} insumo${resumen.insumosCriticos === 1 ? '' : 's'} en stock crítico` : null,
      resumen.insumosBajos > 0 ? `${resumen.insumosBajos} insumo${resumen.insumosBajos === 1 ? '' : 's'} con stock bajo` : null,
      resumen.ventasMes === 0 ? 'Sin ventas cargadas este mes' : null,
      resumen.gastosMes === 0 ? 'Sin gastos cargados este mes' : null,
      resumen.mercaderiaMes === 0 ? 'Sin mercadería cargada este mes' : null,
    ].filter(Boolean) as string[];
  }, [resumen]);

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-amber-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium text-amber-700">Vista cliente</p>
          <h1 className="text-2xl font-bold text-gray-900">{negocio?.nombre || 'Mi Negocio'}</h1>
          <p className="text-sm text-gray-500">Rol: {negocio?.role || 'owner'}</p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-600">
          <CalendarDays size={16} />
          {formatMes(resumen?.mes)}
        </div>
      </header>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <QuickAction href="/productos" icon={<BookOpen size={20} />} label="Productos" helper="Agregá productos y actualizá precios. Aparecen al cargar una venta." />
        <QuickAction href="/ventas" icon={<ShoppingCart size={20} />} label="Cargar venta" helper="Registrá cuánto vendiste." />
        <QuickAction href="/gastos" icon={<Wallet size={20} />} label="Cargar gasto" helper="Registrá gastos generales como luz, gas, alquiler, sueldos, seguros o servicios." />
        <QuickAction href="/gastos" icon={<Package size={20} />} label="Cargar mercadería" helper="Registrá cuánto gastaste en carnicería, verdulería, lácteos, supermercado, envases u otros proveedores." />
        <QuickAction href="/comprobantes" icon={<ClipboardList size={20} />} label="Tickets y facturas" helper="Revisá fotos enviadas por Telegram y cargalas como gasto o mercadería." />
        <QuickAction href="/inventario" icon={<Warehouse size={20} />} label="Actualizar stock" helper="Controlá cantidades disponibles. Esto no registra dinero gastado." />
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatusCard label="Ventas cargadas del mes" value={fmt(resumen?.ventasMes || 0)} icon={<TrendingUp size={20} />} />
        <StatusCard label="Gastos cargados del mes" value={fmt(resumen?.gastosMes || 0)} icon={<Wallet size={20} />} />
        <StatusCard label="Mercadería cargada del mes" value={fmt(resumen?.mercaderiaMes || 0)} icon={<Package size={20} />} />
        <StatusCard
          label="Última actividad registrada"
          value={resumen?.ultimaActividad ? formatActivity(resumen.ultimaActividad.date) : 'Sin actividad'}
          icon={<ClipboardList size={20} />}
          helper={resumen?.ultimaActividad?.label}
        />
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-gray-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-gray-900">Stock</h2>
              <p className="text-sm text-gray-500">Estado operativo de insumos.</p>
            </div>
            <Link href="/inventario" className="text-sm font-medium text-amber-700 hover:text-amber-800">Ver inventario</Link>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <MiniMetric label="Críticos" value={resumen?.insumosCriticos || 0} tone="red" />
            <MiniMetric label="Bajos" value={resumen?.insumosBajos || 0} tone="amber" />
          </div>
        </div>

      </section>

      <section className="rounded-lg border border-gray-200 bg-white p-5">
        <h2 className="mb-3 flex items-center gap-2 font-semibold text-gray-900">
          <AlertTriangle size={18} className="text-amber-600" />
          Alertas operativas
        </h2>
        {alertas.length > 0 ? (
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {alertas.map(alerta => (
              <div key={alerta} className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
                {alerta}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-gray-500">Sin alertas operativas para este mes.</p>
        )}
      </section>
    </div>
  );
}

function QuickAction({ href, icon, label, helper }: { href: string; icon: React.ReactNode; label: string; helper?: string }) {
  return (
    <Link href={href} className="flex items-center gap-3 rounded-lg border border-gray-200 bg-white p-4 text-sm font-medium text-gray-800 transition hover:border-amber-300 hover:bg-amber-50">
      <span className="rounded-lg bg-amber-100 p-2 text-amber-700">{icon}</span>
      <span className="flex-1">
        <span className="block">{label}</span>
        {helper && <span className="mt-1 block text-xs font-normal text-gray-500">{helper}</span>}
      </span>
      <PlusCircle size={16} className="text-gray-400" />
    </Link>
  );
}

function StatusCard({ label, value, icon, helper }: { label: string; value: string; icon: React.ReactNode; helper?: string }) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4">
      <div className="mb-2 flex items-center gap-2 text-gray-500">
        {icon}
        <span className="text-sm">{label}</span>
      </div>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      {helper && <p className="mt-1 text-xs text-gray-500">{helper}</p>}
    </div>
  );
}

function MiniMetric({ label, value, tone }: { label: string; value: number; tone: 'red' | 'amber' }) {
  const colors = tone === 'red' ? 'bg-red-50 text-red-700 border-red-200' : 'bg-amber-50 text-amber-700 border-amber-200';

  return (
    <div className={`rounded-lg border p-4 ${colors}`}>
      <p className="text-sm font-medium">{label}</p>
      <p className="text-2xl font-bold">{value}</p>
    </div>
  );
}
