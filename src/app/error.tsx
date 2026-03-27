'use client';

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex items-center justify-center h-96">
      <div className="text-center">
        <h2 className="text-xl font-semibold text-gray-900 mb-2">Algo salió mal</h2>
        <p className="text-gray-500 text-sm mb-4">{error.message || 'Error inesperado'}</p>
        <button
          onClick={reset}
          className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-lg text-sm font-medium"
        >
          Reintentar
        </button>
      </div>
    </div>
  );
}
