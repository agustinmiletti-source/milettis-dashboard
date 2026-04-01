'use client';
import { useState, useEffect } from 'react';
import { Plus, Trash2, ChevronDown, ChevronUp } from 'lucide-react';
import { toast } from 'sonner';

interface Gasto {
  id: number;
  monto: number;
  notas: string;
}

interface MercaderiaGastosProps {
  mes: string;
  mercaderiaId: number;
  onGastoAdded: () => void;
}

export function MercaderiaGastos({ mes, mercaderiaId, onGastoAdded }: MercaderiaGastosProps) {
  const [gastos, setGastos] = useState<Gasto[]>([]);
  const [expanded, setExpanded] = useState(true);
  const [monto, setMonto] = useState('');
  const [tipo, setTipo] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (mercaderiaId > 0) {
      loadGastos();
    }
  }, [mes, mercaderiaId]);

  const loadGastos = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/gastos/items?mes=${mes}&categoria_id=${mercaderiaId}`);
      if (res.ok) {
        const data = await res.json();
        setGastos(data.gastos || []);
      } else {
        console.error('Error en API:', res.status);
      }
    } catch (error) {
      console.error('Error cargando gastos:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddGasto = async () => {
    if (!monto.trim() || !tipo.trim()) {
      toast.error('Completa monto y tipo de gasto');
      return;
    }

    const montoNum = parseInt(monto);
    if (isNaN(montoNum) || montoNum <= 0) {
      toast.error('Monto debe ser mayor a 0');
      return;
    }

    try {
      const res = await fetch('/api/gastos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mes,
          gasto_categoria_id: mercaderiaId,
          monto: montoNum,
          notas: tipo,
        }),
      });

      if (res.ok) {
        toast.success('Gasto agregado');
        setMonto('');
        setTipo('');
        loadGastos();
        onGastoAdded();
      } else {
        toast.error('Error al agregar gasto');
      }
    } catch (error) {
      toast.error('Error al agregar gasto');
    }
  };

  const handleDeleteGasto = async (gastoId: number) => {
    if (!confirm('¿Eliminar este gasto?')) return;
    try {
      const res = await fetch(`/api/gastos/${gastoId}`, { method: 'DELETE' });
      if (res.ok) {
        toast.success('Gasto eliminado');
        loadGastos();
        onGastoAdded();
      }
    } catch (error) {
      toast.error('Error al eliminar');
    }
  };

  const total = gastos.reduce((sum, g) => sum + g.monto, 0);

  // Agrupar por tipo
  const agrupado = gastos.reduce((acc, g) => {
    const tipo = g.notas || 'Sin detalle';
    const existing = acc.find(a => a.tipo === tipo);
    if (existing) {
      existing.monto += g.monto;
      existing.cantidad += 1;
    } else {
      acc.push({ tipo, monto: g.monto, cantidad: 1 });
    }
    return acc;
  }, [] as { tipo: string; monto: number; cantidad: number }[]);

  return (
    <div className="space-y-4">
      {/* Debug: Check if mercaderiaId is valid */}
      {mercaderiaId === 0 && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700">
          ⚠️ Error: No se encontró la categoría Mercadería. Por favor, verifica que exista una categoría con ese nombre.
        </div>
      )}

      {/* Formulario */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 space-y-3">
        <h3 className="font-semibold text-blue-900">Agregar gasto de Mercadería</h3>
        <div className="flex gap-3 flex-col sm:flex-row">
          <div className="flex-1">
            <label className="text-xs text-gray-600 block mb-1">Tipo (Carnicería, Verdulería, etc.)</label>
            <input
              type="text"
              value={tipo}
              onChange={e => setTipo(e.target.value)}
              placeholder="Ej: Carnicería"
              className="w-full px-3 py-2 border rounded-lg text-sm"
            />
          </div>
          <div className="w-32">
            <label className="text-xs text-gray-600 block mb-1">Monto ($)</label>
            <input
              type="number"
              value={monto}
              onChange={e => setMonto(e.target.value)}
              placeholder="50000"
              className="w-full px-3 py-2 border rounded-lg text-sm"
            />
          </div>
          <button
            onClick={handleAddGasto}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium flex items-center gap-2 self-end"
          >
            <Plus size={18} /> Agregar
          </button>
        </div>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="border rounded-lg overflow-hidden bg-gray-50 p-4 text-center">
          <p className="text-sm text-gray-600">Cargando gastos...</p>
        </div>
      )}

      {/* Desglose */}
      {!loading && gastos.length > 0 && (
        <div className="border rounded-lg overflow-hidden">
          <button
            onClick={() => setExpanded(!expanded)}
            className="w-full flex items-center justify-between p-4 bg-orange-50 hover:bg-orange-100 transition"
          >
            <div className="flex items-center gap-2">
              {expanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
              <h3 className="font-semibold">Desglose de Mercadería</h3>
            </div>
            <span className="font-bold text-orange-700">${total.toLocaleString('es-AR')}</span>
          </button>

          {expanded && (
            <div className="p-4 space-y-3">
              {/* Tabla de tipos */}
              <div className="space-y-2">
                {agrupado.map((item, idx) => (
                  <div key={idx} className="flex justify-between items-center p-3 bg-gray-50 rounded">
                    <div>
                      <p className="font-medium text-gray-900">{item.tipo}</p>
                      <p className="text-xs text-gray-500">{item.cantidad} {item.cantidad === 1 ? 'gasto' : 'gastos'}</p>
                    </div>
                    <p className="font-semibold">${item.monto.toLocaleString('es-AR')}</p>
                  </div>
                ))}
              </div>

              <div className="border-t pt-3 flex justify-between font-bold">
                <span>Total Mercadería:</span>
                <span>${total.toLocaleString('es-AR')}</span>
              </div>

              {/* Lista para eliminar */}
              <div className="border-t pt-3 space-y-1">
                <p className="text-xs font-semibold text-gray-600 mb-2">Gastos individuales (click para eliminar):</p>
                {gastos.map(g => (
                  <div
                    key={g.id}
                    className="flex justify-between items-center p-2 bg-white border rounded text-sm hover:bg-red-50 group cursor-pointer"
                    onClick={() => handleDeleteGasto(g.id)}
                  >
                    <span className="text-gray-700">{g.notas || 'Sin detalle'}</span>
                    <span className="flex items-center gap-2">
                      <span className="text-gray-600">${g.monto.toLocaleString('es-AR')}</span>
                      <Trash2 size={14} className="text-gray-300 group-hover:text-red-500 transition" />
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
