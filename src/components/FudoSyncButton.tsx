'use client';
import { useState } from 'react';
import { Loader, Wifi, Check, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';

interface FudoSyncButtonProps {
  mes: string;
  onSyncSuccess?: () => void;
}

export function FudoSyncButton({ mes, onSyncSuccess }: FudoSyncButtonProps) {
  const [loading, setLoading] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [syncData, setSyncData] = useState<{ sincronizadas: number; monto_total: number } | null>(null);

  const handleSync = async () => {
    if (!mes) return;

    setLoading(true);
    setSyncStatus('loading');

    try {
      const res = await fetch('/api/fudo/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mes, fuerza_resync: false }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Error al sincronizar');
      }

      setSyncData(data);
      setSyncStatus('success');
      toast.success(`${data.sincronizadas} ventas sincronizadas de FUDO`);

      // Reset status after 3 seconds
      setTimeout(() => setSyncStatus('idle'), 3000);

      // Call callback to refresh parent data
      if (onSyncSuccess) {
        setTimeout(onSyncSuccess, 500);
      }
    } catch (error) {
      setSyncStatus('error');
      toast.error(error instanceof Error ? error.message : 'Error al sincronizar');
      setTimeout(() => setSyncStatus('idle'), 3000);
    } finally {
      setLoading(false);
    }
  };

  const getButtonContent = () => {
    switch (syncStatus) {
      case 'loading':
        return (
          <>
            <Loader size={14} className="animate-spin" />
            Sincronizando...
          </>
        );
      case 'success':
        return (
          <>
            <Check size={14} />
            ¡Sincronizado!
          </>
        );
      case 'error':
        return (
          <>
            <AlertCircle size={14} />
            Error
          </>
        );
      default:
        return (
          <>
            <Wifi size={14} />
            Sincronizar FUDO
          </>
        );
    }
  };

  const getButtonStyle = () => {
    switch (syncStatus) {
      case 'success':
        return 'bg-green-600 hover:bg-green-700 text-white';
      case 'error':
        return 'bg-red-100 text-red-700';
      default:
        return 'bg-orange-100 hover:bg-orange-200 text-orange-800';
    }
  };

  return (
    <button
      onClick={handleSync}
      disabled={loading || syncStatus === 'success'}
      className={`text-sm px-4 py-1.5 rounded-lg flex items-center gap-1 transition font-medium ${getButtonStyle()}`}
      title="Sincroniza las ventas del POS FUDO para este mes"
    >
      {getButtonContent()}
    </button>
  );
}
