import {
  BarChart3,
  Calculator,
  ClipboardList,
  CreditCard,
  Download,
  FileText,
  FlaskConical,
  Home,
  PiggyBank,
  ShoppingBag,
  ShoppingCart,
  Tag,
  TrendingUp,
  Wallet,
  Warehouse,
  type LucideIcon,
} from 'lucide-react';

export type NavigationLink = {
  href: string;
  label: string;
  icon: LucideIcon;
  locked?: boolean; // Requiere PIN del dueño (pantallas con números).
};

// Menú único del sistema (un solo negocio, sin distinción de roles).
// Arriba lo operativo (libre para empleados); abajo lo financiero (locked => PIN).
const appLinks: NavigationLink[] = [
  { href: '/cliente', label: 'Inicio', icon: Home },
  { href: '/ventas', label: 'Ventas', icon: ShoppingCart },
  { href: '/caja', label: 'Caja', icon: Calculator },
  { href: '/recetas', label: 'Recetas y Costos', icon: ClipboardList },
  { href: '/inventario', label: 'Stock', icon: Warehouse },
  { href: '/compras', label: 'Lista de compras', icon: ShoppingBag },
  { href: '/gastos', label: 'Gastos', icon: Wallet },
  { href: '/importar-mp', label: 'Importar MP', icon: CreditCard, locked: true },
  { href: '/mezclas', label: 'Mezclas', icon: FlaskConical },
  { href: '/calculadora', label: 'Calculadora de precios', icon: Tag, locked: true },
  { href: '/', label: 'Dashboard', icon: BarChart3, locked: true },
  { href: '/finanzas', label: 'Administrador de Finanzas', icon: PiggyBank, locked: true },
  { href: '/ingresos', label: 'Ingresos', icon: TrendingUp, locked: true },
  { href: '/importar-ingresos', label: 'Importar ingresos', icon: Download, locked: true },
  { href: '/reportes', label: 'Reportes', icon: FileText, locked: true },
];

export function getNavigationLinks(_role?: string | null) {
  return appLinks;
}
