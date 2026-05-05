'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LayoutDashboard, Package, FlaskConical, BookOpen, BarChart3, Wallet, TrendingUp, ShoppingCart, Menu, X, LogOut, Pencil, Check, BarChart2, Truck } from 'lucide-react';
import { useState, useEffect } from 'react';
import { createSupabaseBrowser } from '@/lib/supabase-browser';
import { NegocioSwitcher } from './NegocioSwitcher';

const links = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/ventas', label: 'Ventas', icon: ShoppingCart },
  { href: '/ventas-online', label: 'Ventas Online', icon: Truck },
  { href: '/analytics', label: 'Análisis', icon: BarChart2 },
  { href: '/entregas', label: 'Entregas', icon: Package },
  { href: '/gastos', label: 'Gastos', icon: Wallet },
  { href: '/insumos', label: 'Insumos', icon: Package },
  { href: '/inventario', label: 'Inventario', icon: TrendingUp },
  { href: '/mezclas', label: 'Mezclas', icon: FlaskConical },
  { href: '/recetas', label: 'Recetas', icon: BookOpen },
  { href: '/ingresos', label: 'Ingresos', icon: TrendingUp },
  { href: '/resumen', label: 'Resumen', icon: BarChart3 },
];

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [negocioNombre, setNegocioNombre] = useState('');
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState('');

  useEffect(() => {
    fetch('/api/negocio')
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d?.nombre) setNegocioNombre(d.nombre); })
      .catch(() => {});
  }, []);

  async function handleLogout() {
    const supabase = createSupabaseBrowser();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  async function handleSaveName() {
    if (!editName.trim()) return;
    const res = await fetch('/api/negocio', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nombre: editName.trim() }),
    });
    if (res.ok) {
      setNegocioNombre(editName.trim());
      setEditing(false);
    }
  }

  return (
    <>
      <button
        onClick={() => setOpen(!open)}
        className="fixed top-4 left-4 z-50 lg:hidden bg-white rounded-lg p-2 shadow-md"
      >
        {open ? <X size={20} /> : <Menu size={20} />}
      </button>

      {open && (
        <div className="fixed inset-0 bg-black/20 z-30 lg:hidden" onClick={() => setOpen(false)} />
      )}

      <aside className={`fixed top-0 left-0 h-full w-64 bg-white border-r border-gray-200 z-40 transform transition-transform lg:translate-x-0 flex flex-col ${open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="p-6 border-b border-gray-100">
          <h1 className="text-xl font-bold text-gray-900">🥐 OpsBite</h1>
          {editing ? (
            <div className="flex items-center gap-1 mt-1">
              <input
                type="text"
                value={editName}
                onChange={e => setEditName(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSaveName()}
                className="text-xs border border-amber-300 rounded px-2 py-1 flex-1 focus:ring-1 focus:ring-amber-500 outline-none"
                autoFocus
              />
              <button onClick={handleSaveName} className="text-amber-600 hover:text-amber-700">
                <Check size={14} />
              </button>
              <button onClick={() => setEditing(false)} className="text-gray-400 hover:text-gray-600">
                <X size={14} />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1 mt-1 group">
              <p className="text-xs text-gray-500">{negocioNombre || 'Mi Negocio'}</p>
              <button
                onClick={() => { setEditName(negocioNombre || ''); setEditing(true); }}
                className="text-gray-300 hover:text-amber-600 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <Pencil size={10} />
              </button>
            </div>
          )}
          <NegocioSwitcher />
        </div>
        <nav className="p-4 space-y-2 flex-1 overflow-y-auto">
          {links.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors touch-target ${
                  active
                    ? 'bg-amber-50 text-amber-700 border border-amber-200'
                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                }`}
              >
                <Icon size={20} />
                <span className="flex-1">{label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="p-4 border-t border-gray-100">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-gray-500 hover:bg-red-50 hover:text-red-600 transition-colors w-full"
          >
            <LogOut size={18} />
            Cerrar sesión
          </button>
        </div>
      </aside>
    </>
  );
}
