'use client';

import { useState } from 'react';
import { MessageCircle, RefreshCw } from 'lucide-react';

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

export default function TelegramBotPage() {
  const [code, setCode] = useState<LinkCodeResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function generateCode() {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/bot/telegram/link-code', {
        method: 'POST',
      });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload?.error || 'No se pudo generar el código');
      }

      setCode(payload);
    } catch (generateError) {
      setError(generateError instanceof Error ? generateError.message : 'No se pudo generar el código');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <p className="text-sm font-medium text-orange-600">Integraciones</p>
        <h1 className="text-2xl font-bold text-slate-900">Conectar Telegram</h1>
        <p className="mt-2 text-sm text-slate-500">
          Generá un código temporal y envialo al bot de Telegram para vincularlo con el negocio activo.
        </p>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-orange-50 p-2 text-orange-600">
            <MessageCircle className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-semibold text-slate-900">Código de vinculación</h2>
            <p className="mt-1 text-sm text-slate-500">
              El código dura pocos minutos y queda asociado a tu usuario y negocio activo.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={generateCode}
          disabled={loading}
          className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-orange-500 px-4 text-sm font-medium text-white hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          {code ? 'Generar nuevo código' : 'Generar código'}
        </button>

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
              <p className="text-xs font-medium text-slate-500">Enviá este mensaje al bot</p>
              <code className="mt-1 block rounded-lg border border-slate-200 bg-white px-3 py-2 text-lg font-bold text-slate-900">
                /start {code.verification_code}
              </code>
            </div>

            <p className="text-xs text-slate-500">
              Vence en {code.expires_in_minutes} minutos. Si vence, generá otro código.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
