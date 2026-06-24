import {
  BarChart3,
  Calculator,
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

// Menú único del sistema (un solo negocio, sin distinción de roles).
// Arriba lo operativo (libre para empleados); abajo lo financiero (locked => PIN).
const appLinks: NavigationLink[] = [
  { href: '/cliente', label: 'Inicio', icon: Home },
  { href: '/ventas', label: 'Ventas', icon: ShoppingCart },
  { href: '/caja', label: 'Caja', icon: Calculator },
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
