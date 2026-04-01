'use client';
import { X } from 'lucide-react';
import { MercaderiaGastos } from './MercaderiaGastos';

interface MercaderiaDesgloceModalProps {
  mes: string;
  mercaderiaId: number;
  onClose: () => void;
  onGastoAdded: () => void;
}

export function MercaderiaDesgloceModal({
  mes,
  mercaderiaId,
  onClose,
  onGastoAdded,
}: MercaderiaDesgloceModalProps) {
  return (
    <div className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b p-6 flex items-center justify-between">
          <h2 className="text-2xl font-bold text-gray-900">📦 Gastos de Mercadería</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          <MercaderiaGastos
            mes={mes}
            mercaderiaId={mercaderiaId}
            onGastoAdded={onGastoAdded}
          />
        </div>
      </div>
    </div>
  );
}
