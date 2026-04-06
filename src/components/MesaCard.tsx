'use client';

import { useMemo } from 'react';

interface Mesa {
  id: number;
  numero: number;
  estado: 'libre' | 'ocupada' | 'pagando';
  total_consumido: number;
  items: any[];
}

interface MesaCardProps {
  mesa: Mesa;
  onClick: () => void;
}

export function MesaCard({ mesa, onClick }: MesaCardProps) {
  const estadoClase = useMemo(() => {
    switch (mesa.estado) {
      case 'libre':
        return 'bg-green-100 border-green-300 text-green-900 hover:bg-green-200';
      case 'ocupada':
        return 'bg-blue-100 border-blue-300 text-blue-900 hover:bg-blue-200';
      case 'pagando':
        return 'bg-orange-100 border-orange-300 text-orange-900 cursor-not-allowed';
      default:
        return 'bg-gray-100 border-gray-300 text-gray-900';
    }
  }, [mesa.estado]);

  const estadoLabel = {
    libre: 'Libre',
    ocupada: 'Ocupada',
    pagando: 'Pagando',
  }[mesa.estado];

  const cantidadItems = mesa.items?.length || 0;

  return (
    <button
      onClick={onClick}
      disabled={mesa.estado === 'pagando'}
      className={`w-full p-4 rounded-xl border-2 transition text-center ${estadoClase}`}
    >
      <div className="text-2xl font-bold mb-1">#{mesa.numero}</div>

      <div className="text-xs font-semibold mb-2">{estadoLabel}</div>

      {mesa.estado !== 'libre' && (
        <div className="space-y-1 text-xs">
          <div>📦 {cantidadItems} {cantidadItems === 1 ? 'item' : 'items'}</div>
          <div className="font-semibold">${mesa.total_consumido.toLocaleString('es-AR')}</div>
        </div>
      )}
    </button>
  );
}
