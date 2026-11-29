// Misma regla que reservas-turisticas-web/src/lib/telefono.ts

export const MENSAJE_TELEFONO =
  'Usa el formato de celular (+56 9 XXXX XXXX) o de teléfono fijo de empresa (ej. +56 35 220 0000)';

/** Celular (9), Santiago (2) o fijo regional (código de área + 7 dígitos). */
const NACIONAL =
  /^(?:[29]\d{8}|(?:3[2-5]|4[1-5]|5[123578]|6[13457]|7[1235])\d{7})$/;

/**
 * Devuelve el número en formato canónico (`+56 9 1234 5678`, `+56 2 2123 4567`,
 * `+56 35 220 0000`) o null si no es un teléfono chileno válido.
 * El prefijo +56 y los espacios son opcionales en la entrada.
 */
export function formatearTelefono(valor: string): string | null {
  if (!/^\s*\+?[\d\s]+$/.test(valor)) return null;
  let digitos = valor.replace(/\D/g, '');
  // Ningún código de área empieza con 56: siempre es el código de país.
  if (digitos.startsWith('56')) digitos = digitos.slice(2);
  else if (valor.trim().startsWith('+')) return null;
  if (!NACIONAL.test(digitos)) return null;

  const cortes = /^[29]/.test(digitos) ? [1, 5] : [2, 5];
  return `+56 ${digitos.slice(0, cortes[0])} ${digitos.slice(cortes[0], cortes[1])} ${digitos.slice(cortes[1])}`;
}
