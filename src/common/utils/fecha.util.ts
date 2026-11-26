/** Zona horaria del negocio: define qué es "hoy" aunque el servidor corra en UTC. */
const ZONA = 'America/Santiago';

const formato = new Intl.DateTimeFormat('sv-SE', {
  timeZone: ZONA,
  dateStyle: 'short',
  timeStyle: 'short',
});

/** Fecha (`YYYY-MM-DD`) y hora (`HH:mm`) actuales en Chile. */
export function ahoraEnChile(ahora: Date = new Date()): { fecha: string; hora: string } {
  const [fecha, hora] = formato.format(ahora).split(' ');
  return { fecha, hora };
}

/** `YYYY-MM-DD` → medianoche UTC, que es como Prisma maneja una columna DATE. */
export const aFechaDb = (fecha: string): Date => new Date(`${fecha}T00:00:00Z`);

export const aFechaTexto = (fecha: Date): string => fecha.toISOString().slice(0, 10);

/** 1 = lunes ... 7 = domingo, igual que en horarios_lugar. */
export const diaSemana = (fecha: Date): number => fecha.getUTCDay() || 7;
