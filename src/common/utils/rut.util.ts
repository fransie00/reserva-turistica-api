const RUT_FORMATO = /^\d{7,8}-[\dK]$/;

/**
 * Normaliza un RUT chileno a la forma canónica `12345678-K`:
 * sin puntos, con guion y dígito verificador en mayúscula.
 * Si el valor no es un string, lo devuelve sin cambios (lo rechazará el validador).
 */
export function normalizarRut(valor: unknown): unknown {
  if (typeof valor !== 'string') return valor;
  const limpio = valor.replace(/[.\s-]/g, '').toUpperCase();
  if (limpio.length < 2) return limpio;
  return `${limpio.slice(0, -1)}-${limpio.slice(-1)}`;
}

/** Calcula el dígito verificador (módulo 11) para el cuerpo numérico de un RUT. */
export function calcularDigitoVerificador(cuerpo: string): string {
  let suma = 0;
  let multiplicador = 2;
  for (let i = cuerpo.length - 1; i >= 0; i--) {
    suma += Number(cuerpo[i]) * multiplicador;
    multiplicador = multiplicador === 7 ? 2 : multiplicador + 1;
  }
  const resto = 11 - (suma % 11);
  if (resto === 11) return '0';
  if (resto === 10) return 'K';
  return String(resto);
}

/** Valida un RUT ya normalizado: formato `12345678-K` y dígito verificador correcto. */
export function esRutValido(rut: string): boolean {
  if (!RUT_FORMATO.test(rut)) return false;
  const [cuerpo, dv] = rut.split('-');
  return calcularDigitoVerificador(cuerpo) === dv;
}
