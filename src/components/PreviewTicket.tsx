'use client';

import { X, Printer } from 'lucide-react';
import { useState, useEffect } from 'react';
import { toast } from 'sonner';

interface PreviewTicketProps {
  html: string;
  onClose: () => void;
  mesaId?: number;
}

export function PreviewTicket({ html, onClose, mesaId }: PreviewTicketProps) {
  const [selectedPrinter, setSelectedPrinter] = useState('');
  const [printers, setPrinters] = useState<any[]>([]);
  const [loadingPrinters, setLoadingPrinters] = useState(true);
  const [printing, setPrinting] = useState(false);

  // Load printers on component mount
  useEffect(() => {
    const loadPrinters = async () => {
      try {
        const res = await fetch('/api/impresoras');
        if (res.ok) {
          const data = await res.json();
          setPrinters(data);
          if (data.length > 0) {
            setSelectedPrinter(data[0].id.toString());
          }
        }
      } catch (error) {
        console.error('Error loading printers:', error);
        toast.error('Error al cargar impresoras');
      } finally {
        setLoadingPrinters(false);
      }
    };

    loadPrinters();
  }, []);

  const handlePrint = async () => {
    if (!selectedPrinter) {
      toast.error('Selecciona una impresora');
      return;
    }

    setPrinting(true);

    try {
      const res = await fetch('/api/tickets/imprimir', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mesa_id: mesaId,
          contenido_html: html,
          impresora_id: parseInt(selectedPrinter),
        }),
      });

      if (res.ok) {
        toast.success('Ticket enviado a impresora');
        onClose();
      } else {
        const error = await res.json();
        toast.error(error.error || 'Error al imprimir');
      }
    } catch (error) {
      console.error('Error printing:', error);
      toast.error('Error al enviar a impresora');
    } finally {
      setPrinting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b p-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-gray-900">Vista Previa de Cuenta</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={24} />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4">
          {/* Preview Container */}
          <div className="bg-gray-50 rounded-lg p-4 border border-gray-200 overflow-auto max-h-96">
            <div
              className="font-mono text-xs whitespace-pre-wrap break-words text-gray-800"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          </div>

          {/* Printer Selection */}
          {loadingPrinters ? (
            <div className="text-sm text-gray-500 text-center py-2">Cargando impresoras...</div>
          ) : printers.length === 0 ? (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
              <p className="text-sm text-yellow-800">
                No hay impresoras configuradas. Ve a{' '}
                <span className="font-semibold">Configuración de Impresoras</span> para agregar una.
              </p>
            </div>
          ) : (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Selecciona Impresora
              </label>
              <select
                value={selectedPrinter}
                onChange={(e) => setSelectedPrinter(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              >
                <option value="">-- Seleccionar --</option>
                {printers.map((printer) => (
                  <option key={printer.id} value={printer.id.toString()}>
                    {printer.nombre} ({printer.tipo === 'ESCPOS_USB' ? 'USB' : 'Red'})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Buttons */}
        <div className="sticky bottom-0 bg-white border-t p-4 flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 bg-gray-200 text-gray-700 py-2 rounded-lg hover:bg-gray-300"
          >
            Cerrar
          </button>
          <button
            onClick={handlePrint}
            disabled={!selectedPrinter || printing || printers.length === 0}
            className="flex-1 flex items-center justify-center gap-2 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            <Printer size={18} /> {printing ? 'Imprimiendo...' : 'Imprimir'}
          </button>
        </div>
      </div>
    </div>
  );
}
