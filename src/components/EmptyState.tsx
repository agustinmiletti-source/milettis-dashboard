import { ReactNode } from 'react';

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  actionLabel: string;
  actionOnClick: () => void;
  tips?: string[];
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  actionOnClick,
  tips,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center min-h-96 bg-white rounded-xl border border-gray-200 p-8 text-center">
      <div className="mb-4 text-gray-300">{icon}</div>
      <h2 className="text-xl font-bold text-gray-900 mb-2">{title}</h2>
      <p className="text-gray-500 mb-6 max-w-sm">{description}</p>

      <button
        onClick={actionOnClick}
        className="px-6 py-2 bg-amber-600 text-white rounded-lg font-medium hover:bg-amber-700 transition mb-6"
      >
        {actionLabel}
      </button>

      {tips && tips.length > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm text-blue-800 max-w-sm">
          <p className="font-medium mb-2">💡 Tips útiles:</p>
          <ul className="space-y-1 text-left">
            {tips.map((tip, idx) => (
              <li key={idx}>• {tip}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
