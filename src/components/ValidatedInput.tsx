import React from 'react';

interface ValidatedInputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

export function ValidatedInput({
  label,
  error,
  className = '',
  ...props
}: ValidatedInputProps) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-medium text-gray-500">{label}</label>
      <input
        className={`px-3 py-2 border rounded text-sm ${
          error ? 'border-red-500' : 'border-gray-200'
        } focus:outline-none focus:ring-2 ${error ? 'focus:ring-red-500' : 'focus:ring-amber-500'} ${className}`}
        {...props}
      />
      {error && <p className="text-red-500 text-xs">{error}</p>}
    </div>
  );
}
