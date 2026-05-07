'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, MessageCircle, RefreshCw } from 'lucide-react';

type LinkCodeResponse = {
  verification_code: string;
  expires_at: string;
  expires_in_minutes: number;
  negocio: {
    id: number;
    nombre: string;
  };
  instructions: string;
};

type TelegramStatus = {
  connected: boolean;
  provider_chat_id: string | null;
  verified_at: string | null;
  last_message_at: string | null;
  status: string | null;
};

function formatDate(date: string | null) {
  if (!date) return '-';

  return new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(date));
}

export default function TelegramBotPage() {
  const [status, setStatus] = useState<TelegramStatus | null>(null);
  const [code, setCode] = useState<LinkCodeResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [loadingCode, setLoadingCode] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadStatus() {
    setLoadingStatus(true);
    setError(null);

    try {
      const response = await fetch('/api/bot/telegram/status', { cache: 'no-store' });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload?.error || 'No se pudo cargar el estado de Telegram');
      }

      setStatus(payload);
    } catch (statusError) {
      setError(statusError instanceof Error ? statusError.message : 'No se pudo cargar el estado de Telegram');
    } finally {
      setLoadingStatus(false);
    }
  }

  async function generateCode() {
    setLoadingCode(true);
    setError(null);

    try {
      const response = await fetch('/api/bot/telegram/link-code', {
        method: 'POST',
      });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload?.error || 'No se pudo generar el codigo');
      }

      setCode(payload);
    } catch (generateError) {
      setError(generateError instanceof Error ? generateError.message : 'No se pudo generar el codigo');
    } finally {
      setLoadingCode(false);
    }
  }

  useEffect(() => {
    loadStatus();
  }, []);

  const connected = Boolean(status?.connected);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <p className="text-sm font-medium text-orange-600">Integraciones</p>
        <h1 className="text-2xl font-bold text-slate-900">Conectar Telegram</h1>
        <p className="mt-2 text-sm text-slate-500">
          Vincula Telegram con el negocio activo para preparar la carga de comprobantes.
        </p>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-start gap-3">
          <div className={`rounded-lg p-2 ${connected ? 'bg-emerald-50 text-emerald-600' : 'bg-orange-50 text-orange-600'}`}>
            {connected ? <CheckCircle2 className="h-5 w-5" /> : <MessageCircle className="h-5 w-5" />}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-semibold text-slate-900">
              {connected ? 'Telegram conectado' : 'Telegram no conectado'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {connected
                ? 'Ya podes enviar comprobantes cuando habilitemos la proxima fase.'
                : 'Genera un codigo temporal y envialo al bot para vincularlo con el negocio activo.'}
            </p>
          </div>
        </div>

        {loadingStatus ? (
          <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
            Cargando estado de conexion...
          </div>
        ) : connected && (
          <div className="mt-5 grid gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-emerald-700">Estado</p>
              <p className="font-semibold text-emerald-900">{status?.status || 'active'}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-emerald-700">Chat ID</p>
              <p className="font-semibold text-emerald-900">{status?.provider_chat_id || '-'}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-emerald-700">Fecha de conexion</p>
              <p className="font-semibold text-emerald-900">{formatDate(status?.verified_at || null)}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-emerald-700">Ultimo mensaje</p>
              <p className="font-semibold text-emerald-900">{formatDate(status?.last_message_at || null)}</p>
            </div>
          </div>
        )}

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={generateCode}
            disabled={loadingCode}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-orange-500 px-4 text-sm font-medium text-white hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loadingCode ? 'animate-spin' : ''}`} />
            {connected ? 'Generar nuevo codigo' : code ? 'Generar nuevo codigo' : 'Generar codigo'}
          </button>

          <button
            type="button"
            onClick={loadStatus}
            disabled={loadingStatus}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loadingStatus ? 'animate-spin' : ''}`} />
            Actualizar estado
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {code && (
          <div className="mt-5 space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div>
              <p className="text-xs font-medium text-slate-500">Negocio activo</p>
              <p className="text-sm font-semibold text-slate-900">{code.negocio.nombre}</p>
            </div>

            <div>
              <p className="text-xs font-medium text-slate-500">Envia este mensaje al bot</p>
              <code className="mt-1 block rounded-lg border border-slate-200 bg-white px-3 py-2 text-lg font-bold text-slate-900">
                /start {code.verification_code}
              </code>
            </div>

            <p className="text-xs text-slate-500">
              Vence en {code.expires_in_minutes} minutos. Si vence, genera otro codigo.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
