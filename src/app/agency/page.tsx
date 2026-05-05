'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  ClipboardList,
  FileText,
  Package,
  RefreshCw,
  TrendingUp,
  Wallet,
} from 'lucide-react';

type Estado = 'OK' | 'Atención' | 'Crítico';
type FiltroEstado = 'todos' | Estado;

type Activity = {
  label: string;
  date: string | null;
} | null;

type AgencyNegocio = {
  negocio_id: number;
  nombre: string;
  role: string;
  ventasMes: number;
  gastosMes: number;
  mercaderiaMes: number;
  insumosCriticos: number;
  insumosBajos: number;
  ultimaActividad: Activity;
  estado: Estado;
};

type AgencyResponse = {
  mes: string;
  negocios: AgencyNegocio[];
};

const formatter = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  maximumFractionDigits: 0,
});

const estadoStyles: Record<Estado, string> = {
  OK: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Atención: 'bg-amber-50 text-amber-700 border-amber-200',
  Crítico: 'bg-red-50 text-red-700 border-red-200',
};

const actionLinks = [
  { label: 'Dashboard', href: '/', icon: BarChart3 },
  { label: 'Ingresos', href: '/ingresos', icon: TrendingUp },
  { label: 'Gastos', href: '/gastos', icon: Wallet },
  { label: 'Inventario', href: '/inventario', icon: Package },
  { label: 'Resumen', href: '/resumen', icon: ClipboardList },
  { label: 'Reportes', href: '/reportes', icon: FileText },
];

function formatDate(date: string | null | undefined) {
  if (!date) return 'Sin actividad';

  return new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(date));
}

export default function AgencyPage() {
  const [data, setData] = useState<AgencyResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FiltroEstado>('todos');
  const [switchingId, setSwitchingId] = useState<number | null>(null);

  async function loadResumen() {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/agency/resumen', { cache: 'no-store' });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload?.error || 'No se pudo cargar el panel de agencia');
      }

      setData(payload);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'No se pudo cargar el panel de agencia');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadResumen();
  }, []);

  const filteredNegocios = useMemo(() => {
    const negocios = data?.negocios || [];
    if (filter === 'todos') return negocios;
    return negocios.filter(negocio => negocio.estado === filter);
  }, [data, filter]);

  async function goToNegocio(negocioId: number, href: string) {
    setSwitchingId(negocioId);

    try {
      const response = await fetch('/api/negocio/seleccionar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ negocio_id: negocioId }),
      });

      if (!response.ok) {
        throw new Error('No se pudo seleccionar el negocio');
      }

      window.location.href = href;
    } catch {
      setError('No se pudo seleccionar el negocio');
      setSwitchingId(null);
    }
  }

  const statusCounts = useMemo(() => {
    const negocios = data?.negocios || [];
    return {
      todos: negocios.length,
      OK: negocios.filter(negocio => negocio.estado === 'OK').length,
      Atención: negocios.filter(negocio => negocio.estado === 'Atención').length,
      Crítico: negocios.filter(negocio => negocio.estado === 'Crítico').length,
    };
  }, [data]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm font-medium text-orange-600">Panel interno</p>
          <h1 className="text-2xl font-bold text-slate-900">Agency</h1>
          <p className="text-sm text-slate-500">
            Estado operativo mensual de los negocios asignados{data?.mes ? ` (${data.mes})` : ''}.
          </p>
        </div>

        <button
          type="button"
          onClick={loadResumen}
          disabled={loading}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Actualizar
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {(['todos', 'OK', 'Atención', 'Crítico'] as FiltroEstado[]).map(option => (
          <button
            key={option}
            type="button"
            onClick={() => setFilter(option)}
            className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${
              filter === option
                ? 'border-orange-500 bg-orange-50 text-orange-700'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {option === 'todos' ? 'Todos' : option} ({statusCounts[option]})
          </button>
        ))}
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertTriangle className="mt-0.5 h-4 w-4 flex-none" />
          {error}
        </div>
      )}

      {loading && (
        <div className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-500">
          Cargando negocios asignados...
        </div>
      )}

      {!loading && !error && (data?.negocios || []).length === 0 && (
        <div className="rounded-lg border border-slate-200 bg-white p-8 text-center">
          <h2 className="text-lg font-semibold text-slate-900">No hay negocios asignados</h2>
          <p className="mt-2 text-sm text-slate-500">
            Cuando tengas membresías activas como consultant, analyst o admin, van a aparecer acá.
          </p>
        </div>
      )}

      {!loading && filteredNegocios.length > 0 && (
        <div className="grid gap-4">
          {filteredNegocios.map(negocio => (
            <section
              key={negocio.negocio_id}
              className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-lg font-semibold text-slate-900">{negocio.nombre}</h2>
                    <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600">
                      ID {negocio.negocio_id}
                    </span>
                    <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600">
                      {negocio.role}
                    </span>
                    <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${estadoStyles[negocio.estado]}`}>
                      {negocio.estado}
                    </span>
                  </div>

                  <p className="mt-2 text-sm text-slate-500">
                    Última actividad: {negocio.ultimaActividad?.label || 'Sin actividad'} · {formatDate(negocio.ultimaActividad?.date)}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {actionLinks.map(action => {
                    const Icon = action.icon;
                    return (
                      <button
                        key={action.href}
                        type="button"
                        onClick={() => goToNegocio(negocio.negocio_id, action.href)}
                        disabled={switchingId === negocio.negocio_id}
                        className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-wait disabled:opacity-60"
                      >
                        <Icon className="h-4 w-4" />
                        {action.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
                <Metric label="Ventas mes" value={formatter.format(negocio.ventasMes)} />
                <Metric label="Gastos mes" value={formatter.format(negocio.gastosMes)} />
                <Metric label="Mercadería" value={formatter.format(negocio.mercaderiaMes)} />
                <Metric label="Stock crítico" value={String(negocio.insumosCriticos)} tone={negocio.insumosCriticos > 0 ? 'danger' : 'neutral'} />
                <Metric label="Stock bajo" value={String(negocio.insumosBajos)} tone={negocio.insumosBajos > 0 ? 'warning' : 'neutral'} />
                <Metric label="Datos pendientes" value={getPendingLabel(negocio)} tone={negocio.estado === 'OK' ? 'neutral' : 'warning'} />
              </div>
            </section>
          ))}
        </div>
      )}

      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
        Los accesos abren el módulo elegido después de seleccionar el negocio activo. Las métricas respetan las membresías activas y las políticas RLS actuales.
      </div>
    </div>
  );
}

function Metric({ label, value, tone = 'neutral' }: { label: string; value: string; tone?: 'neutral' | 'warning' | 'danger' }) {
  const toneClass = {
    neutral: 'text-slate-900',
    warning: 'text-amber-700',
    danger: 'text-red-700',
  }[tone];

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={`mt-1 text-lg font-semibold ${toneClass}`}>{value}</p>
    </div>
  );
}

function getPendingLabel(negocio: AgencyNegocio) {
  const pending = [];
  if (negocio.ventasMes <= 0) pending.push('ventas');
  if (negocio.gastosMes <= 0) pending.push('gastos');
  if (negocio.mercaderiaMes <= 0) pending.push('mercadería');

  return pending.length > 0 ? pending.join(', ') : 'Sin pendientes';
}
