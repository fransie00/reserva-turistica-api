import {
  aFechaDb,
  aFechaTexto,
  ahoraEnChile,
} from '../common/utils/fecha.util.js';

export interface Tramo {
  fecha: Date;
  hora_inicio: string;
  hora_fin: string;
}

/** Todavía no empieza (hora de Chile). */
export function esFuturo(
  tramo: Pick<Tramo, 'fecha' | 'hora_inicio'>,
  ahora = ahoraEnChile(),
): boolean {
  const fecha = aFechaTexto(tramo.fecha);
  return (
    fecha > ahora.fecha ||
    (fecha === ahora.fecha && tramo.hora_inicio > ahora.hora)
  );
}

/** La misma regla que `esFuturo`, como filtro de base de datos. */
export function porComenzar(ahora = ahoraEnChile()) {
  const hoy = aFechaDb(ahora.fecha);
  return {
    OR: [
      { fecha: { gt: hoy } },
      { fecha: hoy, hora_inicio: { gt: ahora.hora } },
    ],
  };
}

export const aMinutos = (hora: string): number => {
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
};

export const aHora = (minutos: number): string =>
  [Math.floor(minutos / 60), minutos % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');

/** `YYYY-MM` → desde el día 1 (incluido) hasta el 1 del mes siguiente (excluido). */
export function rangoDelMes(mes: string): { gte: Date; lt: Date } {
  const gte = aFechaDb(`${mes}-01`);
  const lt = new Date(gte);
  lt.setUTCMonth(lt.getUTCMonth() + 1);
  return { gte, lt };
}
