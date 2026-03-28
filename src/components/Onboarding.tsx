'use client';
import { useState, useEffect } from 'react';
import { Package, FlaskConical, BookOpen, Wallet, TrendingUp, BarChart3, LayoutDashboard, ChevronRight, ChevronLeft, X, Rocket } from 'lucide-react';

interface OnboardingStep {
  icon: React.ReactNode;
  title: string;
  description: string;
  tip: string;
  color: string;
}

const STEPS: OnboardingStep[] = [
  {
    icon: <Rocket size={32} />,
    title: 'Bienvenido a OpsBite',
    description: 'Tu herramienta para controlar costos, ingresos y márgenes de tu negocio gastronómico. Te explicamos rápidamente cada sección para que puedas sacarle el máximo provecho.',
    tip: 'Ya te cargamos insumos y recetas de ejemplo para que puedas explorar sin miedo.',
    color: 'amber',
  },
  {
    icon: <Package size={32} />,
    title: 'Insumos',
    description: 'Acá cargás todos tus ingredientes y materias primas con su precio de compra. El sistema calcula automáticamente el precio por gramo, mililitro o unidad.',
    tip: 'Mantené los precios actualizados para que los costos de tus recetas sean precisos.',
    color: 'blue',
  },
  {
    icon: <FlaskConical size={32} />,
    title: 'Mezclas',
    description: 'Si usás mezclas de harinas o bases que combinan varios insumos, crealas acá. Así podés usarlas como un ingrediente más en tus recetas.',
    tip: 'Ideal para pre-mezclas sin TACC, mezclas de especias o bases de salsas.',
    color: 'purple',
  },
  {
    icon: <BookOpen size={32} />,
    title: 'Recetas',
    description: 'Armá tus recetas seleccionando ingredientes y cantidades. OpsBite calcula el costo total, la ganancia y el margen de cada producto.',
    tip: 'Los colores te indican la salud del margen: verde (>60%), amarillo (40-60%), rojo (<40%).',
    color: 'green',
  },
  {
    icon: <Wallet size={32} />,
    title: 'Gastos',
    description: 'Cargá tus gastos fijos mensuales (alquiler, luz, gas, sueldos, etc.). El sistema los prorratea entre tus productos para darte el costo real.',
    tip: 'Podés copiar los datos del mes anterior para no cargarlos de nuevo.',
    color: 'amber',
  },
  {
    icon: <TrendingUp size={32} />,
    title: 'Ingresos',
    description: 'Registrá tus ingresos por canal de venta (mostrador, delivery, PedidosYa, etc.) para comparar contra tus gastos mes a mes.',
    tip: 'Con gastos e ingresos cargados, el dashboard te muestra gráficos de rentabilidad.',
    color: 'emerald',
  },
  {
    icon: <BarChart3 size={32} />,
    title: 'Resumen',
    description: 'Una tabla completa con todos tus productos, su costo real (incluyendo gastos fijos), precio de venta, ganancia y margen. Exportable a CSV.',
    tip: 'Usalo para revisar qué productos te conviene promocionar y cuáles ajustar.',
    color: 'orange',
  },
  {
    icon: <LayoutDashboard size={32} />,
    title: '¡Listo para arrancar!',
    description: 'El Dashboard te muestra una vista general con KPIs, alertas de precios desactualizados y gráficos financieros. Es tu centro de control.',
    tip: 'Empezá actualizando los precios de tus insumos y creando tus propias recetas.',
    color: 'amber',
  },
];

const COLOR_MAP: Record<string, { bg: string; border: string; text: string; iconBg: string; dot: string; dotActive: string }> = {
  amber:   { bg: 'bg-amber-50',   border: 'border-amber-200',   text: 'text-amber-700',   iconBg: 'bg-amber-100',   dot: 'bg-amber-200',   dotActive: 'bg-amber-500' },
  blue:    { bg: 'bg-blue-50',    border: 'border-blue-200',    text: 'text-blue-700',    iconBg: 'bg-blue-100',    dot: 'bg-blue-200',    dotActive: 'bg-blue-500' },
  purple:  { bg: 'bg-purple-50',  border: 'border-purple-200',  text: 'text-purple-700',  iconBg: 'bg-purple-100',  dot: 'bg-purple-200',  dotActive: 'bg-purple-500' },
  green:   { bg: 'bg-green-50',   border: 'border-green-200',   text: 'text-green-700',   iconBg: 'bg-green-100',   dot: 'bg-green-200',   dotActive: 'bg-green-500' },
  emerald: { bg: 'bg-emerald-50', border: 'border-emerald-200', text: 'text-emerald-700', iconBg: 'bg-emerald-100', dot: 'bg-emerald-200', dotActive: 'bg-emerald-500' },
  orange:  { bg: 'bg-orange-50',  border: 'border-orange-200',  text: 'text-orange-700',  iconBg: 'bg-orange-100',  dot: 'bg-orange-200',  dotActive: 'bg-orange-500' },
};

export function Onboarding({ onComplete }: { onComplete: () => void }) {
  const [current, setCurrent] = useState(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Small delay for entrance animation
    const t = setTimeout(() => setVisible(true), 50);
    return () => clearTimeout(t);
  }, []);

  const step = STEPS[current];
  const colors = COLOR_MAP[step.color] || COLOR_MAP.amber;
  const isFirst = current === 0;
  const isLast = current === STEPS.length - 1;

  function handleNext() {
    if (isLast) {
      setVisible(false);
      setTimeout(onComplete, 200);
    } else {
      setCurrent(c => c + 1);
    }
  }

  function handlePrev() {
    if (!isFirst) setCurrent(c => c - 1);
  }

  function handleSkip() {
    setVisible(false);
    setTimeout(onComplete, 200);
  }

  return (
    <div className={`fixed inset-0 z-[100] flex items-center justify-center p-4 transition-opacity duration-200 ${visible ? 'opacity-100' : 'opacity-0'}`}>
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />

      {/* Modal */}
      <div className={`relative bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden transition-transform duration-200 ${visible ? 'scale-100' : 'scale-95'}`}>
        {/* Skip button */}
        <button
          onClick={handleSkip}
          className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition z-10"
          title="Saltar tutorial"
        >
          <X size={20} />
        </button>

        {/* Icon header */}
        <div className={`${colors.bg} ${colors.border} border-b px-8 pt-8 pb-6 text-center`}>
          <div className={`inline-flex items-center justify-center w-16 h-16 rounded-2xl ${colors.iconBg} ${colors.text} mb-4`}>
            {step.icon}
          </div>
          <h2 className="text-xl font-bold text-gray-900">{step.title}</h2>
        </div>

        {/* Content */}
        <div className="px-8 py-6">
          <p className="text-gray-700 text-sm leading-relaxed mb-4">{step.description}</p>
          <div className={`${colors.bg} ${colors.border} border rounded-lg p-3 text-sm`}>
            <span className={`font-medium ${colors.text}`}>Tip: </span>
            <span className="text-gray-600">{step.tip}</span>
          </div>
        </div>

        {/* Footer */}
        <div className="px-8 pb-6 flex items-center justify-between">
          {/* Dots */}
          <div className="flex gap-1.5">
            {STEPS.map((_, i) => (
              <button
                key={i}
                onClick={() => setCurrent(i)}
                className={`w-2 h-2 rounded-full transition-all ${i === current ? `${colors.dotActive} w-6` : 'bg-gray-200 hover:bg-gray-300'}`}
              />
            ))}
          </div>

          {/* Buttons */}
          <div className="flex items-center gap-2">
            {!isFirst && (
              <button
                onClick={handlePrev}
                className="flex items-center gap-1 px-3 py-2 text-sm text-gray-600 hover:text-gray-900 transition"
              >
                <ChevronLeft size={16} />
                Anterior
              </button>
            )}
            <button
              onClick={handleNext}
              className="flex items-center gap-1 px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium rounded-lg transition"
            >
              {isLast ? 'Empezar' : 'Siguiente'}
              {!isLast && <ChevronRight size={16} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
