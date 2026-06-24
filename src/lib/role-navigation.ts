import {
  BarChart2,
  BarChart3,
  BookOpen,
  ClipboardList,
  FileText,
  FlaskConical,
  Home,
  Package,
  ShoppingCart,
  TrendingUp,
  Wallet,
  Warehouse,
  type LucideIcon,
} from 'lucide-react';
import type { NegocioRole } from './permissions';

export type NavigationLink = {
  href: string;
  label: string;
  icon: LucideIcon;
};

export const CONSULTANT_ROLES: NegocioRole[] = ['consultant', 'analyst', 'admin'];
export const CLIENT_ROLES: NegocioRole[] = ['owner', 'staff'];

export const ADVANCED_ROUTE_PREFIXES = [
  '/',
  '/agency',
  '/analytics',
  '/mezclas',
  '/recetas',
  '/resumen',
  '/reportes',
  '/notas',
];

export const CLIENT_DEFAULT_ROUTE = '/cliente';

// Menú único del sistema (un solo negocio, sin distinción de roles).
const appLinks: NavigationLink[] = [
  { href: '/cliente', label: 'Inicio', icon: Home },
  { href: '/', label: 'Dashboard', icon: BarChart3 },
  { href: '/productos', label: 'Productos', icon: BookOpen },
  { href: '/ventas', label: 'Ventas', icon: ShoppingCart },
  { href: '/ingresos', label: 'Ingresos', icon: TrendingUp },
  { href: '/gastos', label: 'Gastos', icon: Wallet },
  { href: '/insumos', label: 'Insumos', icon: Package },
  { href: '/inventario', label: 'Stock', icon: Warehouse },
  { href: '/recetas', label: 'Recetas', icon: ClipboardList },
  { href: '/mezclas', label: 'Mezclas', icon: FlaskConical },
  { href: '/resumen', label: 'Resumen', icon: BarChart2 },
  { href: '/reportes', label: 'Reportes', icon: FileText },
];

export function isConsultantRole(role?: string | null) {
  return CONSULTANT_ROLES.includes(role as NegocioRole);
}

export function isClientRole(role?: string | null) {
  return CLIENT_ROLES.includes(role as NegocioRole);
}

export function getNavigationLinks(_role?: string | null) {
  return appLinks;
}

export function isAdvancedRoute(pathname: string) {
  return ADVANCED_ROUTE_PREFIXES.some(prefix => (
    prefix === '/' ? pathname === '/' : pathname === prefix || pathname.startsWith(`${prefix}/`)
  ));
}
