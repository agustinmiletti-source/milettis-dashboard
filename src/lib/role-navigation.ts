import {
  BarChart2,
  BarChart3,
  BookOpen,
  BriefcaseBusiness,
  ClipboardList,
  FileText,
  FlaskConical,
  Home,
  MessageCircle,
  NotebookText,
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

const clientLinks: NavigationLink[] = [
  { href: '/cliente', label: 'Inicio', icon: Home },
  { href: '/ingresos', label: 'Ventas / Ingresos simples', icon: ShoppingCart },
  { href: '/gastos', label: 'Gastos', icon: Wallet },
  { href: '/insumos', label: 'Insumos', icon: Package },
  { href: '/inventario', label: 'Compras / Mercadería', icon: Package },
  { href: '/inventario', label: 'Stock básico', icon: Warehouse },
  { href: '/comprobantes', label: 'Comprobantes', icon: FileText },
  { href: '/bot/telegram', label: 'Conectar Telegram', icon: MessageCircle },
  { href: '/tareas', label: 'Tareas', icon: ClipboardList },
];

const consultantLinks: NavigationLink[] = [
  { href: '/agency', label: 'Agency', icon: BriefcaseBusiness },
  { href: '/', label: 'Dashboard', icon: BarChart3 },
  { href: '/ingresos', label: 'Ingresos', icon: TrendingUp },
  { href: '/gastos', label: 'Gastos', icon: Wallet },
  { href: '/inventario', label: 'Inventario', icon: Package },
  { href: '/insumos', label: 'Insumos', icon: Package },
  { href: '/recetas', label: 'Recetas', icon: BookOpen },
  { href: '/mezclas', label: 'Mezclas', icon: FlaskConical },
  { href: '/resumen', label: 'Resumen', icon: BarChart2 },
  { href: '/reportes', label: 'Reportes', icon: FileText },
  { href: '/comprobantes', label: 'Comprobantes', icon: FileText },
  { href: '/bot/telegram', label: 'Bot Telegram', icon: MessageCircle },
  { href: '/tareas', label: 'Tareas', icon: ClipboardList },
  { href: '/notas', label: 'Notas internas', icon: NotebookText },
];

export function isConsultantRole(role?: string | null) {
  return CONSULTANT_ROLES.includes(role as NegocioRole);
}

export function isClientRole(role?: string | null) {
  return CLIENT_ROLES.includes(role as NegocioRole);
}

export function getNavigationLinks(role?: string | null) {
  return isConsultantRole(role) ? consultantLinks : clientLinks;
}

export function isAdvancedRoute(pathname: string) {
  return ADVANCED_ROUTE_PREFIXES.some(prefix => (
    prefix === '/' ? pathname === '/' : pathname === prefix || pathname.startsWith(`${prefix}/`)
  ));
}
