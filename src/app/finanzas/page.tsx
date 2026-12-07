'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import ResumenTab from '@/components/finanzas/ResumenTab';
import IngresosTab from '@/components/finanzas/IngresosTab';
import GastosTab from '@/components/finanzas/GastosTab';
import AnalisisTab from '@/components/finanzas/AnalisisTab';
import ImportarIngresos from '@/components/finanzas/ImportarIngresos';
import ImportarMP from '@/components/finanzas/ImportarMP';

// Una sola ventana para todo lo financiero. Antes eran seis entradas de menú
// (Dashboard, Finanzas, Ingresos, Importar ingresos, Reportes, Importar MP) que
// dibujaban los mismos datos dos veces. Las pantallas de importar no eran
// pantallas: son acciones sobre los ingresos y los gastos, así que viven dentro
// de su pestaña.
const TABS = [
  { id: 'resumen', label: 'Resumen' },
  { id: 'ingresos', label: 'Ingresos' },
  { id: 'gastos', label: 'Gastos' },
  { id: 'analisis', label: 'Análisis' },
] as const;

type TabId = (typeof TABS)[number]['id'];

function FinanzasHub() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const param = searchParams.get('tab');
  const tab: TabId = (TABS.some(t => t.id === param) ? param : 'resumen') as TabId;
  const [importAbierto, setImportAbierto] = useState(false);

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
          <GastosTab />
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
