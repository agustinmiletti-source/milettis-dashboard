'use client';
import { useState, useEffect } from 'react';
import { X, Plus } from 'lucide-react';
import { toast } from 'sonner';

interface GastoCategoria {
  id: number;
  nombre: string;
  emoji: string;
}

interface GastoSubcategoria {
  id: number;
  nombre: string;
  emoji: string;
  gasto_categoria_id: number;
}

interface NuevoGastoModalProps {
  mes: string;
  categorias: GastoCategoria[];
  onGastoAdded: () => void;
  onClose: () => void;
}

export function NuevoGastoModal({
  mes,
  categorias,
  onGastoAdded,
  onClose,
}: NuevoGastoModalProps) {
  const [subcategorias, setSubcategorias] = useState<GastoSubcategoria[]>([]);
  const [selectedCategoria, setSelectedCategoria] = useState<GastoCategoria | null>(null);
  const [selectedSubcategoria, setSelectedSubcategoria] = useState<GastoSubcategoria | null>(null);
  const [monto, setMonto] = useState('');
  const [notas, setNotas] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Cargar subcategorías cuando cambia categoría
    if (selectedCategoria) {
      fetch(`/api/gastos/subcategorias?categoria_id=${selectedCategoria.id}`)
        .then(r => r.ok ? r.json() : [])
        .then(data => {
          setSubcategorias(data.subcategorias || []);
          setSelectedSubcategoria(null);
        })
        .catch(() => setSubcategorias([]));
    }
  }, [selectedCategoria]);

  async function handleAddGasto() {
    if (!selectedCategoria || !selectedSubcategoria || !monto.trim()) {
      toast.error('Completa todos los campos');
      return;
    }

    const montoNum = parseInt(monto);
    if (isNaN(montoNum) || montoNum <= 0) {
      toast.error('El monto debe ser mayor a 0');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/gastos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mes,
          gasto_categoria_id: selectedCategoria.id,
          gasto_subcategoria_id: selectedSubcategoria.id,
          monto: montoNum,
          notas: notas || undefined,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || 'Error al guardar gasto');
        return;
      }

      toast.success('Gasto agregado');
      onGastoAdded();
      onClose();
    } catch (error) {
      toast.error('Error al guardar gasto');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl p-6 w-full max-w-md shadow-xl space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">Nuevo Gasto</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step 1: Select Main Category */}
        {!selectedCategoria ? (
          <div className="space-y-3">
            <p className="text-sm text-gray-600">Selecciona una categoría:</p>
            <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto">
              {categorias.map(cat => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategoria(cat)}
                  className="p-3 rounded-lg bg-gradient-to-br from-gray-50 to-gray-100 hover:from-orange-50 hover:to-orange-100 border border-gray-200 hover:border-orange-300 transition-all"
                >
                  <div className="text-2xl mb-1">{cat.emoji}</div>
                  <div className="text-sm font-medium text-gray-900">{cat.nombre}</div>
                </button>
              ))}
            </div>
          </div>
        ) : !selectedSubcategoria ? (
          // Step 2: Select Subcategory
          <div className="space-y-3">
            <button
              onClick={() => {
                setSelectedCategoria(null);
                setSubcategorias([]);
              }}
              className="text-sm text-gray-600 hover:text-gray-900 flex items-center gap-1"
            >
              ← Volver a categorías
            </button>
            <p className="text-sm text-gray-600">
              Subcategoría de <strong>{selectedCategoria.emoji} {selectedCategoria.nombre}</strong>:
            </p>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {subcategorias.map(sub => (
                <button
                  key={sub.id}
                  onClick={() => setSelectedSubcategoria(sub)}
                  className="w-full text-left p-3 rounded-lg bg-gray-50 hover:bg-orange-50 border border-gray-200 hover:border-orange-300 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{sub.emoji}</span>
                    <span className="font-medium text-gray-900">{sub.nombre}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          // Step 3: Enter Amount
          <div className="space-y-4">
            <button
              onClick={() => setSelectedSubcategoria(null)}
              className="text-sm text-gray-600 hover:text-gray-900 flex items-center gap-1"
            >
              ← Cambiar subcategoría
            </button>

            <div className="p-3 bg-orange-50 rounded-lg border border-orange-200">
              <p className="text-sm text-orange-900">
                {selectedCategoria.emoji} {selectedCategoria.nombre} →{' '}
                <strong>{selectedSubcategoria.emoji} {selectedSubcategoria.nombre}</strong>
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Monto ($)
              </label>
              <input
                type="number"
                value={monto}
                onChange={e => setMonto(e.target.value)}
                placeholder="0"
                autoFocus
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Notas (opcional)
              </label>
              <textarea
                value={notas}
                onChange={e => setNotas(e.target.value)}
                rows={2}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none"
                placeholder="Ej: Compra de frutas frescas"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={onClose}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50"
              >
                Cancelar
              </button>
              <button
                onClick={handleAddGasto}
                disabled={loading}
                className="flex-1 px-4 py-2 bg-orange-500 text-white rounded-lg font-medium hover:bg-orange-600 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" />
                {loading ? 'Guardando...' : 'Agregar'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
