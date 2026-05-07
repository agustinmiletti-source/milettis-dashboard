'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ExternalLink, FileText, Loader2, Package, RefreshCw, XCircle } from 'lucide-react';
import { toast } from 'sonner';

type ComprobanteEstado = 'uploaded' | 'ready_to_confirm' | 'needs_review' | 'applied' | 'rejected' | 'duplicate' | 'failed' | 'processing' | string;

type Comprobante = {
  id: number;
  negocio_id: number;
  negocio: { id: number; nombre: string | null } | null;
  provider: string | null;
  provider_message_id: string | null;
  storage_path: string | null;
  signed_url: string | null;
  tipo: string | null;
  estado: ComprobanteEstado;
  proveedor_nombre: string | null;
  fecha_emision: string | null;
  total: number | null;
  created_at: string;
};

type Categoria = {
  id: number;
  negocio_id: number;
  nombre: string;
  emoji?: string | null;
};

type ApiResponse = {
  comprobantes: Comprobante[];
  categorias: Categoria[];
};

type ApplyType = 'gasto_general' | 'mercaderia';

const formatter = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  maximumFractionDigits: 0,
});

function today() {
  return new Date().toISOString().slice(0, 10);
}

function isMercaderia(nombre: string) {
  const normalized = nombre.toLowerCase();
  return normalized.includes('mercaderia') || normalized.includes('mercadería');
}

function formatDate(value: string | null | undefined) {
  if (!value) return 'Sin fecha';
  return new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

function estadoClass(estado: string) {
  if (estado === 'applied') return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  if (estado === 'rejected' || estado === 'failed') return 'border-red-200 bg-red-50 text-red-700';
  if (estado === 'duplicate') return 'border-amber-200 bg-amber-50 text-amber-700';
  return 'border-sky-200 bg-sky-50 text-sky-700';
}

export default function ComprobantesPage() {
  const [data, setData] = useState<ApiResponse>({ comprobantes: [], categorias: [] });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [applyId, setApplyId] = useState<number | null>(null);
  const [applyType, setApplyType] = useState<ApplyType>('mercaderia');
  const [monto, setMonto] = useState('');
  const [notas, setNotas] = useState('');
  const [fecha, setFecha] = useState(today());
  const [categoriaId, setCategoriaId] = useState('');

  const loadComprobantes = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/comprobantes');
      const json = await res.json();

      if (!res.ok) {
        toast.error(json.error || 'No se pudieron cargar los comprobantes');
        return;
      }

      setData({
        comprobantes: json.comprobantes || [],
        categorias: json.categorias || [],
      });
    } catch {
      toast.error('No se pudieron cargar los comprobantes');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadComprobantes();
  }, [loadComprobantes]);

  const selectedComprobante = useMemo(
    () => data.comprobantes.find(c => c.id === applyId) || null,
    [applyId, data.comprobantes]
  );

  const categoriasDelComprobante = useMemo(() => {
    if (!selectedComprobante) return [];
    return data.categorias.filter(c => c.negocio_id === selectedComprobante.negocio_id);
  }, [data.categorias, selectedComprobante]);

  const categoriasGastoGeneral = categoriasDelComprobante.filter(c => !isMercaderia(c.nombre));

  function openApplyForm(comprobante: Comprobante, tipo: ApplyType) {
    setApplyId(comprobante.id);
    setApplyType(tipo);
    setMonto(comprobante.total ? String(comprobante.total) : '');
    setNotas(comprobante.proveedor_nombre || '');
    setFecha(comprobante.fecha_emision || today());
    setCategoriaId('');
  }

  async function updateStatus(id: number, estado: 'rejected' | 'duplicate' | 'uploaded') {
    setBusyId(id);
    try {
      const res = await fetch(`/api/comprobantes/${id}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ estado }),
      });
      const json = await res.json();

      if (!res.ok) {
        toast.error(json.error || 'No se pudo actualizar el comprobante');
        return;
      }

      toast.success('Comprobante actualizado');
      await loadComprobantes();
    } catch {
      toast.error('No se pudo actualizar el comprobante');
    } finally {
      setBusyId(null);
    }
  }

  async function applyManual() {
    if (!selectedComprobante) return;

    setBusyId(selectedComprobante.id);
    try {
      const res = await fetch(`/api/comprobantes/${selectedComprobante.id}/manual-apply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tipo: applyType,
          gasto_categoria_id: applyType === 'gasto_general' ? Number(categoriaId) : undefined,
          monto: Number(monto),
          notas,
          fecha,
        }),
      });
      const json = await res.json();

      if (!res.ok) {
        toast.error(json.error || 'No se pudo cargar el comprobante');
        return;
      }

      toast.success('Comprobante cargado en gastos');
      setApplyId(null);
      await loadComprobantes();
    } catch {
      toast.error('No se pudo cargar el comprobante');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Comprobantes</h1>
          <p className="mt-1 text-sm text-gray-500">
            Bandeja manual para revisar tickets y facturas recibidos por Telegram.
          </p>
        </div>
        <button
          type="button"
          onClick={loadComprobantes}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          <RefreshCw className="h-4 w-4" />
          Actualizar
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-lg border border-gray-200 bg-white py-16 text-gray-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          Cargando comprobantes...
        </div>
      ) : data.comprobantes.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-300 bg-white p-10 text-center">
          <FileText className="mx-auto h-10 w-10 text-gray-400" />
          <h2 className="mt-3 text-lg font-semibold text-gray-900">Todavia no hay comprobantes</h2>
          <p className="mt-1 text-sm text-gray-500">Cuando lleguen imagenes por Telegram van a aparecer aca.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {data.comprobantes.map(comprobante => (
            <div key={comprobante.id} className="grid gap-4 rounded-lg border border-gray-200 bg-white p-4 shadow-sm lg:grid-cols-[220px_1fr]">
              <div className="overflow-hidden rounded-md border border-gray-200 bg-gray-50">
                {comprobante.signed_url ? (
                  <a href={comprobante.signed_url} target="_blank" rel="noreferrer" className="block">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={comprobante.signed_url}
                      alt={`Comprobante ${comprobante.id}`}
                      className="h-56 w-full object-contain"
                    />
                  </a>
                ) : (
                  <div className="flex h-56 items-center justify-center text-sm text-gray-500">
                    Sin imagen disponible
                  </div>
                )}
              </div>

              <div className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-semibold text-gray-900">
                        Comprobante #{comprobante.id}
                      </h2>
                      <span className={`rounded-full border px-2 py-1 text-xs font-semibold ${estadoClass(comprobante.estado)}`}>
                        {comprobante.estado}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-gray-500">
                      {comprobante.negocio?.nombre || `Negocio ${comprobante.negocio_id}`} · {comprobante.provider || 'telegram'} · {formatDate(comprobante.created_at)}
                    </p>
                  </div>
                  {comprobante.signed_url && (
                    <a
                      href={comprobante.signed_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 text-sm font-medium text-orange-600 hover:text-orange-700"
                    >
                      Ver imagen
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                </div>

                <div className="grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-4">
                  <div>
                    <p className="text-gray-500">Proveedor</p>
                    <p className="font-medium text-gray-900">{comprobante.proveedor_nombre || 'Sin cargar'}</p>
                  </div>
                  <div>
                    <p className="text-gray-500">Total detectado</p>
                    <p className="font-medium text-gray-900">{comprobante.total ? formatter.format(comprobante.total) : 'Sin cargar'}</p>
                  </div>
                  <div>
                    <p className="text-gray-500">Storage path</p>
                    <p className="break-all font-mono text-xs text-gray-700">{comprobante.storage_path || 'Sin archivo'}</p>
                  </div>
                  <div>
                    <p className="text-gray-500">Provider message</p>
                    <p className="font-medium text-gray-900">{comprobante.provider_message_id || 'Sin ID'}</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyId === comprobante.id || comprobante.estado === 'applied'}
                    onClick={() => openApplyForm(comprobante, 'mercaderia')}
                    className="inline-flex items-center gap-2 rounded-lg bg-orange-600 px-3 py-2 text-sm font-medium text-white hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Package className="h-4 w-4" />
                    Cargar como Mercaderia
                  </button>
                  <button
                    type="button"
                    disabled={busyId === comprobante.id || comprobante.estado === 'applied'}
                    onClick={() => openApplyForm(comprobante, 'gasto_general')}
                    className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <FileText className="h-4 w-4" />
                    Cargar gasto general
                  </button>
                  <button
                    type="button"
                    disabled={busyId === comprobante.id}
                    onClick={() => updateStatus(comprobante.id, 'uploaded')}
                    className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Reabrir
                  </button>
                  <button
                    type="button"
                    disabled={busyId === comprobante.id}
                    onClick={() => updateStatus(comprobante.id, 'duplicate')}
                    className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-700 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Duplicado
                  </button>
                  <button
                    type="button"
                    disabled={busyId === comprobante.id}
                    onClick={() => updateStatus(comprobante.id, 'rejected')}
                    className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <XCircle className="h-4 w-4" />
                    Rechazar
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedComprobante && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-lg bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  {applyType === 'mercaderia' ? 'Cargar como Mercaderia' : 'Cargar gasto general'}
                </h2>
                <p className="mt-1 text-sm text-gray-500">Comprobante #{selectedComprobante.id}</p>
              </div>
              <button type="button" onClick={() => setApplyId(null)} className="text-gray-400 hover:text-gray-600">
                <XCircle className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              {applyType === 'gasto_general' && (
                <label className="block">
                  <span className="text-sm font-medium text-gray-700">Categoria</span>
                  <select
                    value={categoriaId}
                    onChange={e => setCategoriaId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100"
                  >
                    <option value="">Seleccionar categoria</option>
                    {categoriasGastoGeneral.map(categoria => (
                      <option key={categoria.id} value={categoria.id}>
                        {categoria.emoji || ''} {categoria.nombre}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="block">
                <span className="text-sm font-medium text-gray-700">Monto</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={monto}
                  onChange={e => setMonto(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-gray-700">Fecha</span>
                <input
                  type="date"
                  value={fecha}
                  onChange={e => setFecha(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-gray-700">Notas / proveedor</span>
                <textarea
                  value={notas}
                  onChange={e => setNotas(e.target.value)}
                  rows={3}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100"
                  placeholder="Ej: Carniceria, Verduleria, Luz, Gas..."
                />
              </label>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setApplyId(null)}
                className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={busyId === selectedComprobante.id}
                onClick={applyManual}
                className="inline-flex items-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-sm font-medium text-white hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busyId === selectedComprobante.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
