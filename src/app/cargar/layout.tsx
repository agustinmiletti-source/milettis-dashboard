import type { Metadata } from 'next';

// Hace que, al "Agregar a pantalla de inicio", quede como una app propia (iOS).
export const metadata: Metadata = {
  title: 'Cargar gasto · Milettis',
  appleWebApp: { capable: true, title: 'Cargar gasto', statusBarStyle: 'default' },
};

export default function CargarLayout({ children }: { children: React.ReactNode }) {
  return children;
}
