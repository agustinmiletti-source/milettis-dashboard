import React from 'react';

interface NumberInputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export function NumberInput({
  label,
  error,
  className = '',
  value,
  onChange,
  ...props
}: NumberInputProps) {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const rawValue = input.value;

    // Allow empty string
    if (rawValue === '') {
      onChange?.(e);
      return;
    }

    // Parse as number
    const numValue = parseFloat(rawValue);
    if (!isNaN(numValue)) {
      onChange?.(e);
    }
  };

  return (
    <div className="flex flex-col gap-1">
      {label && (
        <label className={`text-xs font-medium ${
          error ? 'text-red-500' : 'text-gray-500'
        }`}>
          {label}
        </label>
      )}
      <input
        type="number"
        value={value}
        onChange={handleChange}
        className={`px-3 py-2 border rounded text-sm ${
          error ? 'border-red-500' : 'border-gray-200'
        } focus:outline-none focus:ring-2 ${error ? 'focus:ring-red-500' : 'focus:ring-amber-500'} ${className}`}
        {...props}
      />
      {error && <p className="text-red-500 text-xs">{error}</p>}
    </div>
  );
}
