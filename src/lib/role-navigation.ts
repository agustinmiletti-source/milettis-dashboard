import {
  BarChart3,
  ClipboardList,
  FlaskConical,
  Home,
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
  locked?: boolean; // Requiere PIN del dueño (pantallas con números).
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
// Arriba lo operativo (libre para empleados); abajo lo financiero (locked => PIN).
const appLinks: NavigationLink[] = [
  { href: '/cliente', label: 'Inicio', icon: Home },
  { href: '/ventas', label: 'Ventas', icon: ShoppingCart },
  { href: '/recetas', label: 'Recetas y Costos', icon: ClipboardList },
  { href: '/inventario', label: 'Stock', icon: Warehouse },
  { href: '/gastos', label: 'Gastos', icon: Wallet },
  { href: '/mezclas', label: 'Mezclas', icon: FlaskConical },
  { href: '/', label: 'Dashboard', icon: BarChart3, locked: true },
  { href: '/ingresos', label: 'Ingresos', icon: TrendingUp, locked: true },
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
