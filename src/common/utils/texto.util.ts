/** Para comparar búsquedas sin distinguir mayúsculas ni tildes. */
export const normalizar = (texto: string): string =>
  texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
