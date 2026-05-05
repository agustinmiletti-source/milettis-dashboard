'use client';

import { useEffect, useState } from 'react';

interface NegocioOption {
  negocio_id: number;
  nombre: string;
  role: string;
  status: string;
  active: boolean;
}

export function NegocioSwitcher() {
  const [negocios, setNegocios] = useState<NegocioOption[]>([]);
  const [activeNegocioId, setActiveNegocioId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/negocio/mis-negocios')
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        const activeOptions = (data?.negocios || []).filter((n: NegocioOption) => n.status === 'active');
        setNegocios(activeOptions);
        setActiveNegocioId(data?.active_negocio_id || null);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  async function handleChange(event: React.ChangeEvent<HTMLSelectElement>) {
    const negocioId = Number(event.target.value);
    if (!Number.isInteger(negocioId) || negocioId === activeNegocioId) return;

    setSaving(true);
    const res = await fetch('/api/negocio/seleccionar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ negocio_id: negocioId }),
    });

    if (res.ok) {
      setActiveNegocioId(negocioId);
      window.location.reload();
      return;
    }

    setSaving(false);
  }

  if (loading || negocios.length <= 1) return null;

  return (
    <div className="mt-3">
      <select
        value={activeNegocioId || ''}
        onChange={handleChange}
        disabled={saving}
        className="w-full rounded-lg border border-gray-200 bg-white px-2.5 py-2 text-xs font-medium text-gray-700 outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-100 disabled:opacity-60"
        aria-label="Seleccionar negocio"
      >
        {negocios.map(negocio => (
          <option key={negocio.negocio_id} value={negocio.negocio_id}>
            {negocio.nombre} ({negocio.role})
          </option>
        ))}
      </select>
    </div>
  );
}
