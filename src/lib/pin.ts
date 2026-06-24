import { createHash } from 'crypto';

// Hash de un solo sentido para el PIN del dueño. Nunca guardamos el PIN en claro.
export function hashPin(pin: string): string {
  return createHash('sha256').update(`milettis-pin:${pin}`).digest('hex');
}

export function isValidPinFormat(pin: unknown): pin is string {
  return typeof pin === 'string' && /^\d{4,8}$/.test(pin);
}
