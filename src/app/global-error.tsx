'use client';

import { AlertCircle, RefreshCw } from 'lucide-react';

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  return (
    <html>
      <body className="bg-gray-50">
        <div className="min-h-screen flex items-center justify-center p-4">
          <div className="max-w-md w-full">
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-red-100 rounded-full mb-4">
                <AlertCircle className="w-8 h-8 text-red-600" />
              </div>

              <h1 className="text-2xl font-bold text-gray-900 mb-2">
                Error crítico de la aplicación
              </h1>

              <p className="text-gray-600 text-sm mb-6">
                Ocurrió un problema grave. Por favor, recarga la página.
              </p>

              <button
                onClick={reset}
                className="w-full flex items-center justify-center gap-2 bg-amber-600 hover:bg-amber-700 text-white px-4 py-3 rounded-lg font-medium transition"
              >
                <RefreshCw className="w-4 h-4" />
                Recargar aplicación
              </button>

              {process.env.NODE_ENV === 'development' && (
                <div className="mt-6 p-4 bg-gray-100 rounded-lg text-left">
                  <p className="text-xs font-semibold text-gray-700 mb-2">Detalles del error:</p>
                  <p className="text-xs font-mono text-gray-600 break-words whitespace-pre-wrap">
                    {error.message}
                  </p>
                  {error.digest && (
                    <>
                      <p className="text-xs font-semibold text-gray-700 mt-3 mb-1">Error ID:</p>
                      <p className="text-xs font-mono text-gray-600">{error.digest}</p>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}
