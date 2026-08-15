'use client';
import { useState, useEffect } from 'react';
import { Plus, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';

interface Receta {
  id: number;
  nombre: string;
  precio_venta: number;
  categoria_id?: number;
  categoria_nombre?: string;
  categoria_emoji?: string;
  subgrupo?: string;
}

interface Categoria {
  id: number;
  nombre: string;
  emoji: string;
  orden: number;
}

interface SelectorProductosProps {
  recetas: Receta[];
  onSelectProduct: (item: { nombre: string; receta_id?: number; precio_unitario: number; cantidad?: number }) => void;
}

type SelectMode = 'closed' | 'categoria' | 'custom' | 'receta';

export function SelectorProductos({ recetas, onSelectProduct }: SelectorProductosProps) {
  const [mode, setMode] = useState<SelectMode>('closed');
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [selectedCategoria, setSelectedCategoria] = useState<Categoria | null>(null);
  const [searchReceta, setSearchReceta] = useState('');
  const [customNombre, setCustomNombre] = useState('');
  const [customPrecio, setCustomPrecio] = useState('');
  const [cantidades, setCantidades] = useState<Record<number, number>>({});
  const [openSubs, setOpenSubs] = useState<Set<string>>(new Set());
  function toggleSub(s: string) { setOpenSubs(prev => { const n = new Set(prev); n.has(s) ? n.delete(s) : n.add(s); return n; }); }

  useEffect(() => {
    // Obtener categorías
    fetch('/api/recetas/categorias')
      .then(r => r.ok ? r.json() : [])
      .then(data => setCategorias(data.categorias || data || []))
      .catch(() => {});
  }, []);

  const SIN_CATEGORIA_ID = -1;

  const getRecetasByCategoria = (categoriaId: number) => {
    if (categoriaId === SIN_CATEGORIA_ID) {
      return recetas.filter(r => !r.categoria_id);
    }
    return recetas.filter(r => r.categoria_id === categoriaId);
  };

  // Incluye una categoría virtual "Sin categoría" si hay productos sin asignar,
  // para que nunca queden invisibles al cargar una venta.
  const categoriasParaMostrar: Categoria[] = [
    ...categorias,
    ...(recetas.some(r => !r.categoria_id)
      ? [{ id: SIN_CATEGORIA_ID, nombre: 'Sin categoría', emoji: '📦', orden: 999 }]
      : []),
  ];

  const filteredRecetas = selectedCategoria
    ? getRecetasByCategoria(selectedCategoria.id).filter(r =>
        r.nombre.toLowerCase().includes(searchReceta.toLowerCase())
      )
    : [];

  function setQty(id: number, delta: number) {
    setCantidades(prev => ({ ...prev, [id]: Math.max(0, (prev[id] || 0) + delta) }));
  }

  function cerrarCategoria() {
    setMode('closed');
    setSearchReceta('');
    setSelectedCategoria(null);
    setCantidades({});
  }

  function agregarSeleccion() {
    const enCat = selectedCategoria ? getRecetasByCategoria(selectedCategoria.id) : [];
    for (const r of enCat) {
      const q = cantidades[r.id] || 0;
      if (q > 0) onSelectProduct({ nombre: r.nombre, receta_id: r.id, precio_unitario: r.precio_venta, cantidad: q });
    }
    cerrarCategoria();
  }

  const recetasCat = selectedCategoria ? getRecetasByCategoria(selectedCategoria.id) : [];
  const totalSel = recetasCat.reduce((s, r) => s + (cantidades[r.id] || 0), 0);
  const montoSel = recetasCat.reduce((s, r) => s + (cantidades[r.id] || 0) * r.precio_venta, 0);

  // Dentro de la categoría: productos sueltos + subgrupos (mini-paneles desplegables)
  const sinSub = filteredRecetas.filter(r => !r.subgrupo);
  const subMap = new Map<string, Receta[]>();
  for (const r of filteredRecetas) { const s = r.subgrupo; if (s) { if (!subMap.has(s)) subMap.set(s, []); subMap.get(s)!.push(r); } }
  const subgruposList = Array.from(subMap.entries());
  const buscando = searchReceta.trim() !== '';

  function filaStepper(receta: Receta) {
    const q = cantidades[receta.id] || 0;
    return (
      <div key={receta.id}
        className={`flex items-center justify-between gap-2 px-3 py-2 rounded-md border ${q > 0 ? 'bg-orange-50 border-orange-200' : 'bg-slate-50 border-transparent'}`}>
        <div className="min-w-0">
          <div className="font-medium text-slate-900 truncate">{receta.nombre}</div>
          <div className="text-xs text-slate-600">${receta.precio_venta}</div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button onClick={() => setQty(receta.id, -1)} disabled={q === 0}
            className="w-8 h-8 rounded-md bg-slate-200 text-slate-700 text-lg font-bold leading-none disabled:opacity-40">−</button>
          <span className="w-6 text-center font-semibold text-slate-900">{q}</span>
          <button onClick={() => setQty(receta.id, 1)}
            className="w-8 h-8 rounded-md bg-orange-500 text-white text-lg font-bold leading-none">+</button>
        </div>
      </div>
    );
  }

  function handleAddCustom() {
    if (!customNombre.trim() || !customPrecio.trim()) {
      return;
    }

    onSelectProduct({
      nombre: customNombre,
      precio_unitario: parseInt(customPrecio) || 0,
    });

    setCustomNombre('');
    setCustomPrecio('');
    setMode('closed');
  }

  return (
    <div className="space-y-3">
      {mode === 'closed' && (
        <div className="flex gap-2">
          <button
            onClick={() => setMode('categoria')}
            className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2 rounded-md font-medium transition-colors flex items-center justify-between"
          >
            <span>Agregar de Recetas</span>
            <ChevronDown className="w-4 h-4" />
          </button>
          <button
            onClick={() => setMode('custom')}
            className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2 rounded-md font-medium transition-colors flex items-center justify-between"
          >
            <span>Producto Custom</span>
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Selector de Categorías */}
      {mode === 'categoria' && !selectedCategoria && (
        <div className="border border-slate-300 rounded-md p-3 space-y-2">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-medium text-slate-900">Selecciona una categoría</h3>
            <button
              onClick={() => setMode('closed')}
              className="text-slate-500 hover:text-slate-700 font-bold"
            >
              ✕
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto">
            {categoriasParaMostrar.length === 0 ? (
              <p className="text-slate-500 text-sm text-center py-4 col-span-2">No hay categorías</p>
            ) : (
              categoriasParaMostrar.map(cat => {
                const cantProductos = getRecetasByCategoria(cat.id).length;
                return (
                  <button
                    key={cat.id}
                    onClick={() => setSelectedCategoria(cat)}
                    className="p-3 rounded-md bg-gradient-to-br from-slate-50 to-slate-100 hover:from-orange-50 hover:to-orange-100 border border-slate-200 hover:border-orange-300 transition-colors text-center"
                  >
                    <div className="text-2xl mb-1">{cat.emoji}</div>
                    <div className="font-medium text-slate-900 text-sm">{cat.nombre}</div>
                    <div className="text-xs text-slate-500 mt-1">{cantProductos} producto{cantProductos !== 1 ? 's' : ''}</div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Selector de Recetas por Categoría */}
      {mode === 'categoria' && selectedCategoria && (
        <div className="border border-slate-300 rounded-md p-3 space-y-2">
          <div className="flex items-center gap-2 justify-between mb-3">
            <button
              onClick={() => { setSelectedCategoria(null); setSearchReceta(''); setCantidades({}); }}
              className="flex items-center gap-1 text-slate-600 hover:text-slate-900 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
              <span className="text-sm">Volver</span>
            </button>
            <h3 className="font-medium text-slate-900">
              {selectedCategoria.emoji} {selectedCategoria.nombre}
            </h3>
            <button onClick={cerrarCategoria} className="text-slate-500 hover:text-slate-700 font-bold">✕</button>
          </div>

          <input
            type="text"
            placeholder="Buscar producto..."
            value={searchReceta}
            onChange={(e) => setSearchReceta(e.target.value)}
            autoFocus
            className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"
          />

          <p className="text-xs text-slate-500">Poné la cantidad de cada uno y agregalos todos juntos.</p>

          <div className="max-h-56 overflow-y-auto space-y-1">
            {filteredRecetas.length === 0 ? (
              <p className="text-slate-500 text-sm text-center py-2">
                {recetasCat.length === 0 ? 'No hay productos en esta categoría' : 'No hay coincidencias'}
              </p>
            ) : (
              <>
                {sinSub.map(filaStepper)}
                {subgruposList.map(([sub, prods]) => {
                  const open = buscando || openSubs.has(sub);
                  const selEnSub = prods.reduce((s, r) => s + (cantidades[r.id] || 0), 0);
                  return (
                    <div key={sub} className="rounded-md border border-slate-200 overflow-hidden">
                      <button onClick={() => toggleSub(sub)}
                        className="flex w-full items-center justify-between px-3 py-2 bg-slate-100 hover:bg-slate-200 transition-colors">
                        <span className="font-medium text-slate-800">{sub}</span>
                        <span className="flex items-center gap-2 text-xs text-slate-500">
                          {selEnSub > 0
                            ? <span className="rounded-full bg-orange-500 px-2 py-0.5 font-semibold text-white">{selEnSub}</span>
                            : `${prods.length} opciones`}
                          {open ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                        </span>
                      </button>
                      {open && <div className="space-y-1 bg-white p-2">{prods.map(filaStepper)}</div>}
                    </div>
                  );
                })}
              </>
            )}
          </div>

          {totalSel > 0 && (
            <button onClick={agregarSeleccion}
              className="w-full bg-orange-500 hover:bg-orange-600 text-white px-4 py-2.5 rounded-md font-medium flex items-center justify-center gap-2">
              <Plus className="w-4 h-4" /> Agregar {totalSel} producto{totalSel !== 1 ? 's' : ''} · ${montoSel.toLocaleString('es-AR')}
            </button>
          )}
        </div>
      )}

      {/* Custom Product */}
      {mode === 'custom' && (
        <div className="border border-slate-300 rounded-md p-3 space-y-2">
          <div className="flex items-center gap-2 justify-between mb-2">
            <h3 className="font-medium">Agregar Producto Custom</h3>
            <button
              onClick={() => setMode('closed')}
              className="text-slate-500 hover:text-slate-700 font-bold"
            >
              ✕
            </button>
          </div>

          <input
            type="text"
            placeholder="Nombre del producto"
            value={customNombre}
            onChange={(e) => setCustomNombre(e.target.value)}
            autoFocus
            className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"
          />

          <div className="flex gap-2">
            <input
              type="number"
              placeholder="Precio"
              value={customPrecio}
              onChange={(e) => setCustomPrecio(e.target.value)}
              min="0"
              className="flex-1 px-3 py-2 border border-slate-300 rounded-md text-sm"
            />
            <button
              onClick={handleAddCustom}
              disabled={!customNombre.trim() || !customPrecio.trim()}
              className="bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white px-4 py-2 rounded-md font-medium flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Agregar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
