'use client';

import { useState } from 'react';
import { Send, Sparkles } from 'lucide-react';

type Detalle = { etiqueta: string; valor: string };

type Respuesta = {
  pregunta: string;
  respuesta: string;
  detalle: Detalle[];
  desde?: string;
  hasta?: string;
  fueraDeCatalogo?: boolean;
};

const SUGERENCIAS = [
  '¿Cuántas viandas se vendieron este mes?',
  '¿Cuántos cafés se vendieron esta semana?',
  '¿Cuánto facturé el mes pasado?',
  '¿Cuáles fueron los productos más vendidos del mes?',
  '¿Cuánto gasté el mes pasado?',
  '¿Cuánto me quedó de resultado este mes?',
  'Comparame la facturación de este mes con el anterior',
];

export default function PreguntarTab() {
  const [pregunta, setPregunta] = useState('');
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultado, setResultado] = useState<Respuesta | null>(null);

  const preguntar = async (texto: string) => {
    const limpia = texto.trim();
    if (!limpia || cargando) return;

    setCargando(true);
    setError(null);
    setResultado(null);

    try {
      const res = await fetch('/api/finanzas/preguntar', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ pregunta: limpia }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        setError(data?.error || 'No se pudo responder. Probá de nuevo.');
        return;
      }

      setResultado(data as Respuesta);
    } catch {
      setError('No se pudo conectar. Revisá la conexión y probá de nuevo.');
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="px-4 pt-4 pb-6 space-y-4 max-w-3xl">
      <div>
        <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-amber-500" aria-hidden="true" />
          Preguntale a tus números
        </h2>
        <p className="mt-1 text-sm text-gray-500">
          Escribí lo que querés saber y te devuelvo el dato calculado con las ventas y los gastos cargados.
        </p>
      </div>

      <form
        onSubmit={e => {
          e.preventDefault();
          preguntar(pregunta);
        }}
        className="flex flex-col sm:flex-row gap-2"
      >
        <label htmlFor="pregunta-finanzas" className="sr-only">
          Pregunta sobre finanzas
        </label>
        <input
          id="pregunta-finanzas"
          type="text"
          value={pregunta}
          onChange={e => setPregunta(e.target.value)}
          placeholder="¿Cuántas viandas se vendieron este mes?"
          maxLength={300}
          autoComplete="off"
          className="flex-1 touch-target px-3 py-2 rounded-lg border border-gray-200 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-200 focus:border-amber-300"
        />
        <button
          type="submit"
          disabled={cargando || !pregunta.trim()}
          className="touch-target inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Send className="w-4 h-4" aria-hidden="true" />
          {cargando ? 'Buscando…' : 'Preguntar'}
        </button>
      </form>

      <div className="flex flex-wrap gap-2">
        {SUGERENCIAS.map(s => (
          <button
            key={s}
            type="button"
            onClick={() => {
              setPregunta(s);
              preguntar(s);
            }}
            disabled={cargando}
            className="px-3 py-1.5 rounded-full text-xs font-medium border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40"
          >
            {s}
          </button>
        ))}
      </div>

      <div aria-live="polite">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {resultado && (
          <div className="rounded-xl border border-gray-200 bg-white px-4 py-4 space-y-3">
            <p className="text-sm text-gray-500">
              {resultado.fueraDeCatalogo ? 'No puedo responder eso' : resultado.pregunta}
            </p>
            <p className="text-base font-medium text-gray-900 leading-relaxed">{resultado.respuesta}</p>

            {resultado.detalle.length > 0 && (
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                {resultado.detalle.map(d => (
                  <div key={`${d.etiqueta}-${d.valor}`} className="rounded-lg bg-gray-50 px-3 py-2">
                    <dt className="text-xs text-gray-500">{d.etiqueta}</dt>
                    <dd className="text-sm font-semibold text-gray-900">{d.valor}</dd>
                  </div>
                ))}
              </dl>
            )}

            {resultado.desde && resultado.hasta && (
              <p className="text-xs text-gray-400">
                Período consultado: {resultado.desde} a {resultado.hasta}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
