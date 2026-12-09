'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import ResumenTab from '@/components/finanzas/ResumenTab';
import PreguntarTab from '@/components/finanzas/PreguntarTab';
import IngresosTab from '@/components/finanzas/IngresosTab';
import GastosTab from '@/components/finanzas/GastosTab';
import GastosCargaTab from '@/components/finanzas/GastosCargaTab';
import AnalisisTab from '@/components/finanzas/AnalisisTab';
import ImportarIngresos from '@/components/finanzas/ImportarIngresos';
import ImportarMP from '@/components/finanzas/ImportarMP';

// Una sola ventana para todo lo financiero. Antes eran siete entradas de menú
// (Dashboard, Finanzas, Ingresos, Importar ingresos, Reportes, Importar MP y
// Gastos) que dibujaban los mismos datos más de una vez. Las pantallas de
// importar no eran pantallas: son acciones sobre los ingresos y los gastos, así
// que viven dentro de su pestaña.
const TABS = [
  { id: 'resumen', label: 'Resumen' },
  { id: 'preguntar', label: 'Preguntar' },
  { id: 'ingresos', label: 'Ingresos' },
  { id: 'gastos', label: 'Gastos' },
  { id: 'analisis', label: 'Análisis' },
] as const;

type TabId = (typeof TABS)[number]['id'];

// Gastos tenía dos pantallas separadas en el menú para la misma cosa: la carga
// diaria y la vista del mes. Ahora son dos vistas de la misma pestaña.
const GASTOS_VISTAS = [
  { id: 'carga', label: 'Cargar y editar' },
  { id: 'mes', label: 'Resumen del mes' },
] as const;

type GastosVista = (typeof GASTOS_VISTAS)[number]['id'];

function FinanzasHub() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const param = searchParams.get('tab');
  const tab: TabId = (TABS.some(t => t.id === param) ? param : 'resumen') as TabId;
  const [importAbierto, setImportAbierto] = useState(false);
  const [gastosVista, setGastosVista] = useState<GastosVista>('carga');

  const cambiar = (next: TabId) => {
    setImportAbierto(false);
    router.replace(next === 'resumen' ? '/finanzas' : `/finanzas?tab=${next}`, { scroll: false });
  };

  return (
    <div className="pb-16">
      <div className="sticky top-0 z-10 bg-white/95 backdrop-blur border-b border-gray-100">
        <nav className="flex gap-1 overflow-x-auto px-3 py-2" role="tablist" aria-label="Secciones de finanzas">
          {TABS.map(t => (
            <button
              key={t.id}
              role="tab"
              type="button"
              aria-selected={tab === t.id}
              onClick={() => cambiar(t.id)}
              className={`touch-target shrink-0 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                tab === t.id
                  ? 'bg-amber-50 text-amber-700 border border-amber-200'
                  : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </div>

      {tab === 'resumen' && <ResumenTab />}

      {tab === 'preguntar' && <PreguntarTab />}

      {tab === 'ingresos' && (
        <>
          <IngresosTab />
          <section className="px-4 pb-4">
            <button
              type="button"
              onClick={() => setImportAbierto(v => !v)}
              className="touch-target w-full sm:w-auto px-4 py-2 rounded-lg text-sm font-medium border border-gray-200 text-gray-700 hover:bg-gray-50"
            >
              {importAbierto ? 'Cerrar importación' : 'Importar ingresos'}
            </button>
            {importAbierto && <ImportarIngresos />}
          </section>
        </>
      )}

      {tab === 'gastos' && (
        <>
          <div className="px-4 pt-4">
            <div className="inline-flex gap-1 rounded-lg border border-gray-200 p-1" role="group" aria-label="Vista de gastos">
              {GASTOS_VISTAS.map(v => (
                <button
                  key={v.id}
                  type="button"
                  aria-pressed={gastosVista === v.id}
                  onClick={() => setGastosVista(v.id)}
                  className={`touch-target shrink-0 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                    gastosVista === v.id
                      ? 'bg-gray-900 text-white'
                      : 'text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </div>

          {gastosVista === 'carga' ? <GastosCargaTab /> : <GastosTab />}

          <section className="px-4 pb-4">
            <button
              type="button"
              onClick={() => setImportAbierto(v => !v)}
              className="touch-target w-full sm:w-auto px-4 py-2 rounded-lg text-sm font-medium border border-gray-200 text-gray-700 hover:bg-gray-50"
            >
              {importAbierto ? 'Cerrar importación' : 'Importar Mercado Pago'}
            </button>
            {importAbierto && <ImportarMP />}
          </section>
        </>
      )}

      {tab === 'analisis' && <AnalisisTab />}
    </div>
  );
}

export default function FinanzasPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-gray-500">Cargando…</div>}>
      <FinanzasHub />
    </Suspense>
  );
}
