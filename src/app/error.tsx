'use client';

import { AlertCircle, RefreshCw, Home } from 'lucide-react';
import { useEffect } from 'react';

interface ErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function Error({ error, reset }: ErrorProps) {
  useEffect(() => {
    console.error('Error en ruta:', error);
  }, [error]);

  const isAuthError = error.message?.includes('auth') || error.message?.includes('Unauthorized');

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <div className="max-w-md w-full">
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-red-100 rounded-full mb-4">
            <AlertCircle className="w-8 h-8 text-red-600" />
          </div>

          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            {isAuthError ? 'Sesión expirada' : 'Algo salió mal'}
          </h1>

          <p className="text-gray-600 text-sm mb-6">
            {isAuthError
              ? 'Tu sesión ha expirado. Por favor, inicia sesión nuevamente.'
              : error.message || 'Ocurrió un error inesperado. Intenta recargando la página.'}
          </p>

          <div className="space-y-3">
            {isAuthError ? (
              <a
                href="/login"
                className="w-full flex items-center justify-center gap-2 bg-amber-600 hover:bg-amber-700 text-white px-4 py-3 rounded-lg font-medium transition"
              >
                <RefreshCw className="w-4 h-4" />
                Ir a login
              </a>
            ) : (
              <button
                onClick={reset}
                className="w-full flex items-center justify-center gap-2 bg-amber-600 hover:bg-amber-700 text-white px-4 py-3 rounded-lg font-medium transition"
              >
                <RefreshCw className="w-4 h-4" />
                Reintentar
              </button>
            )}

            <a
              href="/"
              className="w-full flex items-center justify-center gap-2 bg-gray-200 hover:bg-gray-300 text-gray-900 px-4 py-3 rounded-lg font-medium transition"
            >
              <Home className="w-4 h-4" />
              Volver al dashboard
            </a>
          </div>

          {process.env.NODE_ENV === 'development' && error.digest && (
            <div className="mt-6 p-4 bg-gray-100 rounded-lg text-left">
              <p className="text-xs text-gray-600 mb-2 font-semibold">Error ID (desarrollo):</p>
              <p className="text-xs font-mono text-gray-700 break-words">{error.digest}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
