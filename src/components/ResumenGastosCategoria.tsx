'use client';
import { useState, useEffect } from 'react';

interface Gasto {
  id: number;
  monto: number;
  notas: string;
}

interface ResumenGastosCategoriaProps {
  categoriaId: number;
  mes: string;
}

export function ResumenGastosCategoria({ categoriaId, mes }: ResumenGastosCategoriaProps) {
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

  if (gastos.length === 0) return null;

  return (
    <div className="text-xs text-gray-500 mt-1 space-y-0.5">
      {gastos.map(gasto => (
        <div key={gasto.id} className="flex justify-between">
          <span>{gasto.notas || 'Sin detalle'}:</span>
          <span className="font-medium">${gasto.monto.toLocaleString('es-AR')}</span>
        </div>
      ))}
    </div>
  );
}
