'use client';
import { useState, useEffect } from 'react';
import { X, Trash2, Plus } from 'lucide-react';
import { toast } from 'sonner';

interface Gasto {
  id: number;
  monto: number;
  notas: string;
}

interface EditarGastosModalProps {
  categoriaNombre: string;
  categoriaEmoji: string;
  categoriaId: number;
  mes: string;
  onClose: () => void;
  onGastoDeleted: () => void;
}

export function EditarGastosModal({
  categoriaNombre,
  categoriaEmoji,
  categoriaId,
  mes,
  onClose,
  onGastoDeleted,
}: EditarGastosModalProps) {
  const [gastos, setGastos] = useState<Gasto[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadGastos();
  }, [categoriaId, mes]);

  const loadGastos = async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/gastos/items?mes=${mes}&categoria_id=${categoriaId}`
      );
      if (res.ok) {
        const data = await res.json();
        setGastos(data.gastos || []);
      }
    } catch (error) {
      console.error('Error cargando gastos:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteGasto = async (gastoId: number) => {
    if (!confirm('¿Estás seguro de que quieres eliminar este gasto?')) return;
    try {
      const res = await fetch(`/api/gastos/${gastoId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        toast.success('Gasto eliminado');
        loadGastos();
        onGastoDeleted();
      } else {
        toast.error('Error al eliminar gasto');
      }
    } catch (error) {
      toast.error('Error al eliminar gasto');
    }
  };

  const total = gastos.reduce((sum, g) => sum + g.monto, 0);

  return (
    <div className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl p-6 w-full max-w-2xl shadow-xl space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">
            {categoriaEmoji} {categoriaNombre} - Gastos de {mes}
          </h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Gastos List */}
        <div className="space-y-3 max-h-96 overflow-y-auto">
          {gastos.length === 0 ? (
            <p className="text-center text-gray-500 py-8">No hay gastos registrados</p>
          ) : (
            gastos.map(gasto => (
              <div
                key={gasto.id}
                className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200"
              >
                <div className="flex-1">
                  <p className="font-medium text-gray-900">{gasto.notas || 'Sin detalle'}</p>
                  <p className="text-xs text-gray-500">ID: {gasto.id}</p>
                </div>
                <div className="flex items-center gap-3">
                  <p className="font-semibold text-gray-900 min-w-[100px] text-right">
                    ${gasto.monto.toLocaleString('es-AR')}
                  </p>
                  <button
                    onClick={() => handleDeleteGasto(gasto.id)}
                    className="text-gray-300 hover:text-red-500 transition p-2"
                    title="Eliminar"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Total */}
        {gastos.length > 0 && (
          <div className="border-t pt-3 flex justify-between items-center font-semibold">
            <span>Total {categoriaNombre}:</span>
            <span>${total.toLocaleString('es-AR')}</span>
          </div>
        )}

        {/* Footer */}
        <div className="flex gap-2 pt-4 border-t">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg text-gray-700 font-medium transition"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
