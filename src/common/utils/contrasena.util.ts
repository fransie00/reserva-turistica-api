/*
 * Política de contraseñas (OWASP A2:2017): largo mínimo y rechazo de las comunes. No exige mezclar
 * mayúsculas o símbolos, que empuja a patrones previsibles. La lista es corta y local: no es una
 * base de contraseñas filtradas.
 */
export const MIN_CARACTERES = 10;
/** bcrypt ignora todo lo que pase de aquí. */
export const MAX_BYTES = 72;

/** Se rechazan solas o seguidas de números y signos: "password123", "Bienvenido2026!". */
const PALABRAS_COMUNES = new Set([
  'password',
  'passw0rd',
  'contraseña',
  'contrasena',
  'qwerty',
  'qwertyuiop',
  'asdfghjkl',
  'admin',
  'administrador',
  'bienvenido',
  'welcome',
  'iloveyou',
  'teamo',
  'tequiero',
  'chile',
  'colocolo',
  'santiago',
  'futbol',
  'princesa',
  'sunshine',
  'football',
  'letmein',
  'abc',
  'abcdefghij',
  'explora',
  'reserva',
  'turismo',
]);

const SECUENCIAS = ['01234567890123456789', '98765432109876543210'];

const esComun = (clave: string): boolean => {
  const texto = clave.toLowerCase();
  const sinFinal = texto.replace(/[\d\W_]+$/u, '');
  return (
    /^(.)\1+$/u.test(texto) ||
    SECUENCIAS.some((s) => s.includes(texto)) ||
    PALABRAS_COMUNES.has(texto) ||
    PALABRAS_COMUNES.has(sinFinal)
  );
};

/** Devuelve el motivo del rechazo, o null si la contraseña sirve. */
export function problemaDeContrasena(clave: unknown): string | null {
  if (typeof clave !== 'string' || [...clave].length < MIN_CARACTERES) {
    return `La contraseña debe tener al menos ${MIN_CARACTERES} caracteres`;
  }
  if (Buffer.byteLength(clave, 'utf8') > MAX_BYTES) {
    return 'La contraseña es demasiado larga';
  }
  return esComun(clave) ? 'Esa contraseña es muy común. Elige otra.' : null;
}
