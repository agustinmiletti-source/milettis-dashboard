// Core pricing logic matching the Excel formulas exactly

export function precioUnitario(precioPresentacion: number, cantidad: number, unidad: string): number {
  if (!precioPresentacion || !cantidad) return 0;
  // precio_presentacion / cantidad / (1000 si es kg o l)
  const divisor = (unidad === 'kg' || unidad === 'l') ? 1000 : 1;
  return precioPresentacion / cantidad / divisor;
}

export function costoIngrediente(cantidadReceta: number, precioUnit: number, unidadReceta: string): number {
  // cantidad × precio_unitario (precio_unitario ya está en g/ml/u)
  return cantidadReceta * precioUnit;
}

export function margen(precioVenta: number, costoTotal: number): number | null {
  if (!precioVenta || precioVenta === 0) return null;
  return (precioVenta - costoTotal) / precioVenta;
}

export function ganancia(precioVenta: number, costoTotal: number): number | null {
  if (!precioVenta) return null;
  return precioVenta - costoTotal;
}

export function estadoMargen(m: number | null): string {
  if (m === null) return '⚪ Sin precio';
  if (m >= 0.6) return '🟢 Excelente';
  if (m >= 0.4) return '🟡 Aceptable';
  return '🔴 Revisar';
}
