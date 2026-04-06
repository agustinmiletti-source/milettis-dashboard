'use client';

import { useEffect, useState } from 'react';
import { Plus, Trash2, Radio, AlertCircle, Check } from 'lucide-react';
import { toast } from 'sonner';

interface Impresora {
  id: number;
  nombre: string;
  tipo: 'ESCPOS_USB' | 'ESCPOS_NETWORK';
  puerto_usb?: string;
  ip_red?: string;
  puerto_red?: number;
  activa: boolean;
  ultimo_test?: string;
}

interface Ticket {
  id: number;
  mesa_id?: number;
  venta_id?: number;
  estatus: 'enviado' | 'impreso' | 'error' | 'pendiente';
  intentos: number;
  fecha_impresion: string;
  error_log?: string;
}

export default function TicketsPage() {
  // Impresoras state
  const [impresoras, setImpresoras] = useState<Impresora[]>([]);
  const [loadingImpresoras, setLoadingImpresoras] = useState(true);
  const [showNewPrinterForm, setShowNewPrinterForm] = useState(false);
  const [newPrinter, setNewPrinter] = useState({
    nombre: '',
    tipo: 'ESCPOS_USB' as 'ESCPOS_USB' | 'ESCPOS_NETWORK',
    puerto_usb: '',
    ip_red: '',
    puerto_red: 9100,
  });
  const [testingPrinterId, setTestingPrinterId] = useState<number | null>(null);

  // Tickets state
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loadingTickets, setLoadingTickets] = useState(true);
  const [filterFechaInicio, setFilterFechaInicio] = useState('');
  const [filterFechaFin, setFilterFechaFin] = useState('');
  const [filterEstatus, setFilterEstatus] = useState('');

  // Load impresoras
  const loadImpresoras = async () => {
    try {
      setLoadingImpresoras(true);
      const res = await fetch('/api/impresoras');
      if (res.ok) {
        const data = await res.json();
        setImpresoras(data);
      } else {
        toast.error('Error al cargar impresoras');
      }
    } catch (error) {
      console.error('Error loading impresoras:', error);
      toast.error('Error al cargar impresoras');
    } finally {
      setLoadingImpresoras(false);
    }
  };

  // Load tickets
  const loadTickets = async () => {
    try {
      setLoadingTickets(true);
      let url = '/api/tickets?limit=100';

      if (filterFechaInicio) url += `&fecha_inicio=${filterFechaInicio}`;
      if (filterFechaFin) url += `&fecha_fin=${filterFechaFin}`;
      if (filterEstatus) url += `&estatus=${filterEstatus}`;

      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setTickets(data);
      } else {
        toast.error('Error al cargar tickets');
      }
    } catch (error) {
      console.error('Error loading tickets:', error);
      toast.error('Error al cargar tickets');
    } finally {
      setLoadingTickets(false);
    }
  };

  useEffect(() => {
    loadImpresoras();
    loadTickets();
  }, []);

  // Create new printer
  const handleCreatePrinter = async () => {
    if (!newPrinter.nombre.trim()) {
      toast.error('Nombre de impresora requerido');
      return;
    }

    if (newPrinter.tipo === 'ESCPOS_USB' && !newPrinter.puerto_usb.trim()) {
      toast.error('Puerto USB requerido');
      return;
    }

    if (newPrinter.tipo === 'ESCPOS_NETWORK' && !newPrinter.ip_red.trim()) {
      toast.error('IP de red requerida');
      return;
    }

    try {
      const res = await fetch('/api/impresoras', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newPrinter),
      });

      if (res.ok) {
        toast.success('Impresora agregada');
        setNewPrinter({
          nombre: '',
          tipo: 'ESCPOS_USB',
          puerto_usb: '',
          ip_red: '',
          puerto_red: 9100,
        });
        setShowNewPrinterForm(false);
        loadImpresoras();
      } else {
        const error = await res.json();
        toast.error(error.error || 'Error al crear impresora');
      }
    } catch (error) {
      console.error('Error creating printer:', error);
      toast.error('Error al crear impresora');
    }
  };

  // Test printer
  const handleTestPrinter = async (printerId: number) => {
    setTestingPrinterId(printerId);
    try {
      const res = await fetch('/api/impresoras/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ impresora_id: printerId }),
      });

      const data = await res.json();

      if (data.conectada) {
        toast.success('Impresora conectada correctamente');
      } else {
        toast.error(`Error de conexión: ${data.error || 'Impresora no responde'}`);
      }

      // Reload to update ultimo_test
      loadImpresoras();
    } catch (error) {
      console.error('Error testing printer:', error);
      toast.error('Error al probar impresora');
    } finally {
      setTestingPrinterId(null);
    }
  };

  // Delete printer
  const handleDeletePrinter = async (printerId: number) => {
    if (!confirm('¿Estás seguro que quieres eliminar esta impresora?')) return;

    try {
      const res = await fetch(`/api/impresoras/${printerId}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        toast.success('Impresora eliminada');
        loadImpresoras();
      } else {
        toast.error('Error al eliminar impresora');
      }
    } catch (error) {
      console.error('Error deleting printer:', error);
      toast.error('Error al eliminar impresora');
    }
  };

  // Delete ticket
  const handleDeleteTicket = async (ticketId: number) => {
    if (!confirm('¿Estás seguro que quieres eliminar este ticket?')) return;

    try {
      const res = await fetch(`/api/tickets/${ticketId}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        toast.success('Ticket eliminado');
        loadTickets();
      } else {
        toast.error('Error al eliminar ticket');
      }
    } catch (error) {
      console.error('Error deleting ticket:', error);
      toast.error('Error al eliminar ticket');
    }
  };

  return (
    <div className="space-y-8">
      {/* Configuración de Impresoras */}
      <section>
        <h1 className="text-2xl font-bold text-gray-900 mb-6">Gestión de Tickets</h1>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">Impresoras</h2>
            <button
              onClick={() => setShowNewPrinterForm(!showNewPrinterForm)}
              className="flex items-center gap-2 bg-amber-600 text-white px-4 py-2 rounded-lg hover:bg-amber-700 text-sm font-medium"
            >
              <Plus size={16} /> Nueva Impresora
            </button>
          </div>

          {/* New Printer Form */}
          {showNewPrinterForm && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Nombre
                  </label>
                  <input
                    type="text"
                    value={newPrinter.nombre}
                    onChange={(e) => setNewPrinter({ ...newPrinter, nombre: e.target.value })}
                    placeholder="Ej: Impresora Caja"
                    className="w-full border border-amber-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Tipo</label>
                  <select
                    value={newPrinter.tipo}
                    onChange={(e) =>
                      setNewPrinter({
                        ...newPrinter,
                        tipo: e.target.value as 'ESCPOS_USB' | 'ESCPOS_NETWORK',
                      })
                    }
                    className="w-full border border-amber-300 rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="ESCPOS_USB">USB (Puerto Serie)</option>
                    <option value="ESCPOS_NETWORK">Red (TCP/IP)</option>
                  </select>
                </div>

                {newPrinter.tipo === 'ESCPOS_USB' ? (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Puerto USB
                    </label>
                    <input
                      type="text"
                      value={newPrinter.puerto_usb}
                      onChange={(e) =>
                        setNewPrinter({ ...newPrinter, puerto_usb: e.target.value })
                      }
                      placeholder="Ej: /dev/ttyUSB0 o COM1"
                      className="w-full border border-amber-300 rounded-lg px-3 py-2 text-sm"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      Linux: /dev/ttyUSB0, Windows: COM1, Mac: /dev/tty.usbserial*
                    </p>
                  </div>
                ) : (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        IP de Red
                      </label>
                      <input
                        type="text"
                        value={newPrinter.ip_red}
                        onChange={(e) =>
                          setNewPrinter({ ...newPrinter, ip_red: e.target.value })
                        }
                        placeholder="Ej: 192.168.1.100"
                        className="w-full border border-amber-300 rounded-lg px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Puerto de Red
                      </label>
                      <input
                        type="number"
                        value={newPrinter.puerto_red}
                        onChange={(e) =>
                          setNewPrinter({ ...newPrinter, puerto_red: parseInt(e.target.value) })
                        }
                        placeholder="9100"
                        className="w-full border border-amber-300 rounded-lg px-3 py-2 text-sm"
                      />
                    </div>
                  </>
                )}

                <div className="flex gap-2">
                  <button
                    onClick={handleCreatePrinter}
                    className="flex-1 bg-amber-600 text-white px-4 py-2 rounded-lg hover:bg-amber-700 text-sm font-medium"
                  >
                    Crear
                  </button>
                  <button
                    onClick={() => setShowNewPrinterForm(false)}
                    className="flex-1 bg-gray-200 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-300 text-sm font-medium"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Printers Table */}
          {loadingImpresoras ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-600 mx-auto" />
            </div>
          ) : impresoras.length === 0 ? (
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-8 text-center">
              <AlertCircle className="h-12 w-12 text-gray-400 mx-auto mb-2" />
              <p className="text-gray-600">No hay impresoras configuradas</p>
            </div>
          ) : (
            <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
              <table className="w-full">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">
                      Nombre
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">
                      Tipo
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">
                      Ubicación
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">
                      Estado
                    </th>
                    <th className="px-4 py-3 text-right text-sm font-semibold text-gray-900">
                      Acciones
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {impresoras.map((printer) => (
                    <tr key={printer.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-sm text-gray-900 font-medium">
                        {printer.nombre}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {printer.tipo === 'ESCPOS_USB' ? 'USB' : 'Red'}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {printer.tipo === 'ESCPOS_USB'
                          ? printer.puerto_usb || 'N/A'
                          : `${printer.ip_red}:${printer.puerto_red || 9100}`}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        {printer.ultimo_test ? (
                          <div className="flex items-center gap-1 text-green-600">
                            <Check size={14} /> OK
                          </div>
                        ) : (
                          <span className="text-gray-500">Sin probar</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleTestPrinter(printer.id)}
                            disabled={testingPrinterId === printer.id}
                            className="text-blue-600 hover:text-blue-800 text-sm font-medium disabled:opacity-50"
                          >
                            {testingPrinterId === printer.id ? 'Probando...' : 'Probar'}
                          </button>
                          <button
                            onClick={() => handleDeletePrinter(printer.id)}
                            className="text-red-600 hover:text-red-800"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Historial de Tickets */}
      <section>
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Historial de Tickets</h2>

        {/* Filters */}
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 mb-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Fecha Inicio
              </label>
              <input
                type="date"
                value={filterFechaInicio}
                onChange={(e) => {
                  setFilterFechaInicio(e.target.value);
                  setLoadingTickets(true);
                }}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Fecha Fin
              </label>
              <input
                type="date"
                value={filterFechaFin}
                onChange={(e) => {
                  setFilterFechaFin(e.target.value);
                  setLoadingTickets(true);
                }}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Estado</label>
              <select
                value={filterEstatus}
                onChange={(e) => {
                  setFilterEstatus(e.target.value);
                  setLoadingTickets(true);
                }}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              >
                <option value="">Todos</option>
                <option value="pendiente">Pendiente</option>
                <option value="enviado">Enviado</option>
                <option value="impreso">Impreso</option>
                <option value="error">Error</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">&nbsp;</label>
              <button
                onClick={loadTickets}
                className="w-full bg-amber-600 text-white px-4 py-2 rounded-lg hover:bg-amber-700 text-sm font-medium"
              >
                Aplicar Filtros
              </button>
            </div>
          </div>
        </div>

        {/* Tickets Table */}
        {loadingTickets ? (
          <div className="text-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-600 mx-auto" />
          </div>
        ) : tickets.length === 0 ? (
          <div className="bg-gray-50 border border-gray-200 rounded-lg p-8 text-center">
            <AlertCircle className="h-12 w-12 text-gray-400 mx-auto mb-2" />
            <p className="text-gray-600">No hay tickets registrados</p>
          </div>
        ) : (
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            <table className="w-full">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">
                    Fecha
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">
                    Mesa/Venta
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">
                    Estado
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">
                    Intentos
                  </th>
                  <th className="px-4 py-3 text-right text-sm font-semibold text-gray-900">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {tickets.map((ticket) => (
                  <tr key={ticket.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {new Date(ticket.fecha_impresion).toLocaleDateString('es-AR')}{' '}
                      {new Date(ticket.fecha_impresion).toLocaleTimeString('es-AR')}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-900">
                      {ticket.mesa_id ? `Mesa #${ticket.mesa_id}` : `Venta #${ticket.venta_id}`}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-medium ${
                          ticket.estatus === 'impreso'
                            ? 'bg-green-100 text-green-800'
                            : ticket.estatus === 'error'
                              ? 'bg-red-100 text-red-800'
                              : ticket.estatus === 'enviado'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-yellow-100 text-yellow-800'
                        }`}
                      >
                        {ticket.estatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">{ticket.intentos}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => handleDeleteTicket(ticket.id)}
                        className="text-red-600 hover:text-red-800"
                      >
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
