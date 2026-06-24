'use client';

import { X, Printer } from 'lucide-react';
import { printTicketHTML } from '@/lib/print-ticket';

interface PreviewTicketProps {
  html: string;
  onClose: () => void;
  mesaId?: number;
}

export function PreviewTicket({ html, onClose }: PreviewTicketProps) {
  function handlePrint() {
    printTicketHTML(html);
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b p-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-gray-900">Vista previa del ticket</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={24} />
          </button>
        </div>

        {/* Vista previa real del ticket (el mismo HTML que se imprime) */}
        <div className="p-4">
          <div className="mx-auto max-w-[300px] rounded-lg border border-gray-200 bg-white p-2 shadow-inner">
            <iframe
              title="Ticket"
              srcDoc={html}
              className="h-[420px] w-full border-0"
            />
          </div>
          <p className="mt-3 text-center text-xs text-gray-500">
            Se imprime en la impresora del sistema (tu 3nstar). Si aparece un cuadro de impresión,
            elegí la 3nstar y confirmá.
          </p>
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
            className="flex-1 flex items-center justify-center gap-2 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700"
          >
            <Printer size={18} /> Imprimir
          </button>
        </div>
      </div>
    </div>
  );
}
