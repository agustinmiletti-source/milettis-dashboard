'use client';
import { useState } from 'react';
import { Plus, ChevronDown } from 'lucide-react';

interface Receta {
  id: number;
  nombre: string;
  precio_venta: number;
}

interface SelectorProductosProps {
  recetas: Receta[];
  onSelectProduct: (item: { nombre: string; receta_id?: number; precio_unitario: number }) => void;
}

type SelectMode = 'closed' | 'receta' | 'custom';

export function SelectorProductos({ recetas, onSelectProduct }: SelectorProductosProps) {
  const [mode, setMode] = useState<SelectMode>('closed');
  const [searchReceta, setSearchReceta] = useState('');
  const [customNombre, setCustomNombre] = useState('');
  const [customPrecio, setCustomPrecio] = useState('');

  const filteredRecetas = recetas.filter(r =>
    r.nombre.toLowerCase().includes(searchReceta.toLowerCase())
  );

  function handleAddReceta(receta: Receta) {
    onSelectProduct({
      nombre: receta.nombre,
      receta_id: receta.id,
      precio_unitario: receta.precio_venta,
    });
    setMode('closed');
    setSearchReceta('');
  }

  function handleAddCustom() {
    if (!customNombre.trim() || !customPrecio.trim()) {
      return;
    }

    onSelectProduct({
      nombre: customNombre,
      precio_unitario: parseInt(customPrecio) || 0,
    });

    setCustomNombre('');
    setCustomPrecio('');
    setMode('closed');
  }

  return (
    <div className="space-y-3">
      {mode === 'closed' && (
        <div className="flex gap-2">
          <button
            onClick={() => setMode('receta')}
            className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2 rounded-md font-medium transition-colors flex items-center justify-between"
          >
            <span>Agregar de Recetas</span>
            <ChevronDown className="w-4 h-4" />
          </button>
          <button
            onClick={() => setMode('custom')}
            className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2 rounded-md font-medium transition-colors flex items-center justify-between"
          >
            <span>Producto Custom</span>
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Selector de Recetas */}
      {mode === 'receta' && (
        <div className="border border-slate-300 rounded-md p-3 space-y-2">
          <div className="flex items-center gap-2 justify-between">
            <input
              type="text"
              placeholder="Buscar receta..."
              value={searchReceta}
              onChange={(e) => setSearchReceta(e.target.value)}
              autoFocus
              className="flex-1 px-3 py-2 border border-slate-300 rounded-md text-sm"
            />
            <button
              onClick={() => setMode('closed')}
              className="text-slate-500 hover:text-slate-700 font-bold"
            >
              ✕
            </button>
          </div>

          <div className="max-h-48 overflow-y-auto space-y-1">
            {filteredRecetas.length === 0 ? (
              <p className="text-slate-500 text-sm text-center py-2">No hay recetas</p>
            ) : (
              filteredRecetas.map(receta => (
                <button
                  key={receta.id}
                  onClick={() => handleAddReceta(receta)}
                  className="w-full text-left px-3 py-2 rounded-md bg-slate-50 hover:bg-slate-100 transition-colors"
                >
                  <div className="font-medium text-slate-900">{receta.nombre}</div>
                  <div className="text-xs text-slate-600">${receta.precio_venta}</div>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {/* Custom Product */}
      {mode === 'custom' && (
        <div className="border border-slate-300 rounded-md p-3 space-y-2">
          <div className="flex items-center gap-2 justify-between mb-2">
            <h3 className="font-medium">Agregar Producto</h3>
            <button
              onClick={() => setMode('closed')}
              className="text-slate-500 hover:text-slate-700 font-bold"
            >
              ✕
            </button>
          </div>

          <input
            type="text"
            placeholder="Nombre del producto"
            value={customNombre}
            onChange={(e) => setCustomNombre(e.target.value)}
            autoFocus
            className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"
          />

          <div className="flex gap-2">
            <input
              type="number"
              placeholder="Precio"
              value={customPrecio}
              onChange={(e) => setCustomPrecio(e.target.value)}
              min="0"
              className="flex-1 px-3 py-2 border border-slate-300 rounded-md text-sm"
            />
            <button
              onClick={handleAddCustom}
              disabled={!customNombre.trim() || !customPrecio.trim()}
              className="bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white px-4 py-2 rounded-md font-medium flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Agregar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
