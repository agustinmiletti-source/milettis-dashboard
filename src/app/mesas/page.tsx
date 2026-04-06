'use client';

import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { MesaCard } from '@/components/MesaCard';
import { MesaModal } from '@/components/MesaModal';

interface Mesa {
  id: number;
  numero: number;
  capacidad: number;
  estado: 'libre' | 'ocupada' | 'pagando';
  total_consumido: number;
  items: any[];
  fecha_abierta?: string;
}

export default function MesasPage() {
  const [mesas, setMesas] = useState<Mesa[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedMesa, setSelectedMesa] = useState<Mesa | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [showNewMesaForm, setShowNewMesaForm] = useState(false);
  const [newMesaNumero, setNewMesaNumero] = useState('');

  const loadMesas = async () => {
    try {
      const res = await fetch('/api/mesas');
      if (res.ok) {
        const data = await res.json();
        setMesas(data);
      }
    } catch (error) {
      toast.error('Error al cargar mesas');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMesas();
  }, []);

  const handleCreateMesa = async () => {
    if (!newMesaNumero.trim()) {
      toast.error('Número de mesa requerido');
      return;
    }

    try {
      const res = await fetch('/api/mesas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          numero: parseInt(newMesaNumero),
          capacidad: 4,
        }),
      });

      if (res.ok) {
        toast.success('Mesa creada');
        setNewMesaNumero('');
        setShowNewMesaForm(false);
        loadMesas();
      } else {
        const data = await res.json();
        toast.error(data.error || 'Error al crear mesa');
      }
    } catch (error) {
      toast.error('Error al crear mesa');
    }
  };

  const handleDeleteMesa = async (mesaId: number) => {
    if (!confirm('¿Estás seguro de que quieres eliminar esta mesa?')) return;

    try {
      const res = await fetch(`/api/mesas/${mesaId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });

      if (res.ok) {
        toast.success('Mesa eliminada');
        loadMesas();
      } else {
        toast.error('Error al eliminar mesa');
      }
    } catch (error) {
      toast.error('Error al eliminar mesa');
    }
  };

  const handleMesaClick = (mesa: Mesa) => {
    setSelectedMesa(mesa);
    setShowModal(true);
  };

  const handleModalClose = () => {
    setShowModal(false);
    setSelectedMesa(null);
    loadMesas();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-600" />
      </div>
    );
  }

  const mesasOcupadas = mesas.filter((m) => m.estado === 'ocupada').length;
  const totalOcupacion = mesas.length > 0 ? ((mesasOcupadas / mesas.length) * 100).toFixed(0) : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Gestión de Mesas</h1>
          <p className="text-gray-500 text-sm">
            {mesasOcupadas} de {mesas.length} mesas ocupadas ({totalOcupacion}%)
          </p>
        </div>
        <button
          onClick={() => setShowNewMesaForm(!showNewMesaForm)}
          className="flex items-center gap-2 bg-amber-600 text-white px-4 py-2 rounded-lg hover:bg-amber-700 text-sm font-medium"
        >
          <Plus size={16} /> Nueva Mesa
        </button>
      </div>

      {/* Form Nueva Mesa */}
      {showNewMesaForm && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="number"
              value={newMesaNumero}
              onChange={(e) => setNewMesaNumero(e.target.value)}
              placeholder="Número de mesa (1-10)"
              className="flex-1 border border-amber-300 rounded-lg px-3 py-2 text-sm"
              min="1"
              max="10"
            />
            <button
              onClick={handleCreateMesa}
              className="bg-amber-600 text-white px-4 py-2 rounded-lg hover:bg-amber-700 text-sm font-medium"
            >
              Crear
            </button>
            <button
              onClick={() => {
                setShowNewMesaForm(false);
                setNewMesaNumero('');
              }}
              className="bg-gray-200 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-300 text-sm font-medium"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {/* Grid de Mesas */}
      {mesas.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-gray-500 mb-4">No hay mesas creadas</p>
          <button
            onClick={() => setShowNewMesaForm(true)}
            className="bg-amber-600 text-white px-4 py-2 rounded-lg hover:bg-amber-700"
          >
            Crear Primera Mesa
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {mesas.map((mesa) => (
            <div key={mesa.id} className="relative">
              <MesaCard mesa={mesa} onClick={() => handleMesaClick(mesa)} />
              <button
                onClick={() => handleDeleteMesa(mesa.id)}
                className="absolute top-2 right-2 bg-red-500 text-white p-1 rounded-full opacity-0 hover:opacity-100 transition"
                title="Eliminar mesa"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Modal de Mesa */}
      {showModal && selectedMesa && (
        <MesaModal mesa={selectedMesa} onClose={handleModalClose} />
      )}
    </div>
  );
}
