'use client';

import { useRef, useState } from 'react';
import { Upload, X, FileJson } from 'lucide-react';
import { toast } from 'sonner';

type Fila = {
  nombre: string;
  cantidad: number;
  unidad: string;
  precio: number;
  precioAnterior: number | null;
  insumoId: number | null;
  accion: 'actualizar' | 'crear' | 'sin_cambio' | 'omitir';
  motivo: string;
};

type Resumen = { actualizar: number; crear: number; sinCambio: number; omitir: number };

const ETIQUETA: Record<Fila['accion'], string> = {
  actualizar: 'Actualiza',
  crear: 'Crea',
  sin_cambio: 'Igual',
  omitir: 'Omite',
};

const ESTILO: Record<Fila['accion'], string> = {
  actualizar: 'bg-blue-50 text-blue-700 border-blue-200',
  crear: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  sin_cambio: 'bg-gray-50 text-gray-600 border-gray-200',
  omitir: 'bg-amber-50 text-amber-700 border-amber-200',
};

function fmt(n: number) {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n);
}

function fmtCantidad(n: number) {
  return new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 }).format(n);
}

// Importa el respaldo de la app de costeo (botón "Exportar JSON" de Datos y
// acceso). Primero muestra el plan; nada se escribe hasta confirmar.
export function ImportarCosteo({ onImported }: { onImported?: () => void }) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [abierto, setAbierto] = useState(false);
  const [items, setItems] = useState<unknown[] | null>(null);
  const [archivo, setArchivo] = useState('');
  const [filas, setFilas] = useState<Fila[]>([]);
  const [resumen, setResumen] = useState<Resumen | null>(null);
  const [cargando, setCargando] = useState(false);
  const [aplicando, setAplicando] = useState(false);
  const [verTodas, setVerTodas] = useState(false);

  const cerrar = () => {
    setAbierto(false);
    setItems(null);
    setFilas([]);
    setResumen(null);
    setArchivo('');
    setVerTodas(false);
    if (inputRef.current) inputRef.current.value = '';
  };

  const analizar = async (file: File) => {
    setCargando(true);
    try {
      const texto = await file.text();
      let parsed: any;
      try {
        parsed = JSON.parse(texto);
      } catch {
        toast.error('El archivo no es un JSON válido');
        return;
      }

      const lista = Array.isArray(parsed?.items) ? parsed.items : null;
      if (!lista || lista.length === 0) {
        toast.error('Ese archivo no tiene insumos. Usá el respaldo de Costos OS.');
        return;
      }

      const res = await fetch('/api/mercaderia/importar-costeo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: lista, dryRun: true }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        toast.error(data.error || 'No se pudo leer el archivo');
        return;
      }

      setItems(lista);
      setFilas(data.filas || []);
      setResumen(data.resumen || null);
      setArchivo(file.name);
      setAbierto(true);
    } finally {
      setCargando(false);
    }
  };

  const aplicar = async () => {
    if (!items) return;
    setAplicando(true);
    try {
      const res = await fetch('/api/mercaderia/importar-costeo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        toast.error(data.error || 'No se pudo importar');
        return;
      }

      const errores = Array.isArray(data.errores) ? data.errores.length : 0;
      if (errores > 0) {
        toast.warning(`Importado con ${errores} error(es). ${data.errores[0]?.nombre}: ${data.errores[0]?.motivo}`);
      } else {
        toast.success(`${data.actualizados || 0} precios actualizados, ${data.creados || 0} insumos creados`);
      }
      cerrar();
      onImported?.();
    } finally {
      setAplicando(false);
    }
  };

  const visibles = verTodas ? filas : filas.filter(f => f.accion !== 'sin_cambio').slice(0, 40);
  const aplicables = (resumen?.actualizar || 0) + (resumen?.crear || 0);

  return (
    <div className="w-full sm:w-auto">
      <input
        ref={inputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={e => {
          const file = e.target.files?.[0];
          if (file) analizar(file);
        }}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={cargando}
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 sm:w-auto"
      >
        <Upload size={16} /> {cargando ? 'Leyendo…' : 'Importar del costeo'}
      </button>

      {abierto && resumen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4">
          <div className="my-8 w-full max-w-3xl rounded-xl bg-white shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-gray-100 p-4">
              <div>
                <h2 className="flex items-center gap-2 text-base font-semibold text-gray-900">
                  <FileJson size={18} className="text-emerald-600" /> Vista previa del costeo
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  {archivo} · {filas.length} insumos leídos. Nada se guarda hasta que confirmes.
                </p>
              </div>
              <button type="button" onClick={cerrar} aria-label="Cerrar" className="rounded-md p-1 text-gray-400 hover:bg-gray-100">
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 border-b border-gray-100 p-4 sm:grid-cols-4">
              <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2">
                <p className="text-xs text-blue-700">Actualiza precios</p>
                <p className="text-lg font-semibold text-blue-800">{resumen.actualizar}</p>
              </div>
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
                <p className="text-xs text-emerald-700">Crea insumos</p>
                <p className="text-lg font-semibold text-emerald-800">{resumen.crear}</p>
              </div>
              <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
                <p className="text-xs text-gray-600">Ya están igual</p>
                <p className="text-lg font-semibold text-gray-800">{resumen.sinCambio}</p>
              </div>
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
                <p className="text-xs text-amber-700">Quedan afuera</p>
                <p className="text-lg font-semibold text-amber-800">{resumen.omitir}</p>
              </div>
            </div>

            <div className="max-h-72 overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-white">
                  <tr className="border-b border-gray-100 text-left text-xs uppercase tracking-wide text-gray-400">
                    <th className="px-4 py-2 font-medium">Insumo</th>
                    <th className="px-2 py-2 font-medium">Presentación</th>
                    <th className="px-2 py-2 font-medium">Precio</th>
                    <th className="px-4 py-2 font-medium">Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {visibles.map((f, i) => (
                    <tr key={`${f.nombre}-${i}`} className="border-b border-gray-50">
                      <td className="px-4 py-2 text-gray-900">{f.nombre}</td>
                      <td className="px-2 py-2 text-gray-600">
                        {f.accion === 'omitir' ? '—' : `${fmtCantidad(f.cantidad)} ${f.unidad}`}
                      </td>
                      <td className="px-2 py-2 text-gray-600">
                        {f.accion === 'omitir'
                          ? '—'
                          : f.precioAnterior !== null && f.precioAnterior !== f.precio
                            ? <span><s className="text-gray-400">{fmt(f.precioAnterior)}</s> {fmt(f.precio)}</span>
                            : fmt(f.precio)}
                      </td>
                      <td className="px-4 py-2">
                        <span className={`rounded-full border px-2 py-0.5 text-xs ${ESTILO[f.accion]}`}>
                          {ETIQUETA[f.accion]}
                        </span>
                        {f.accion === 'omitir' && <span className="ml-2 text-xs text-gray-500">{f.motivo}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!verTodas && filas.length > visibles.length && (
                <div className="p-3 text-center">
                  <button type="button" onClick={() => setVerTodas(true)} className="text-xs text-gray-500 underline">
                    Ver los {filas.length} insumos
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2 border-t border-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-gray-500">
                No se toca el stock: es un import de precios de compra.
              </p>
              <div className="flex gap-2">
                <button type="button" onClick={cerrar} className="rounded-lg border border-gray-200 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={aplicar}
                  disabled={aplicando || aplicables === 0}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {aplicando ? 'Importando…' : `Aplicar ${aplicables} cambio${aplicables === 1 ? '' : 's'}`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
