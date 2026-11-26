import { aFechaTexto, ahoraEnChile, diaSemana } from '../common/utils/fecha.util.js';

export interface Horario {
  dia: number;
  apertura: string;
  cierre: string;
}

export interface Tramo {
  fecha: Date;
  hora_inicio: string;
  hora_fin: string;
}

/** El bloque cae en un día de atención y dentro de la apertura y el cierre. */
export function dentroDelHorario(tramo: Tramo, horarios: Horario[]): boolean {
  const horario = horarios.find((h) => h.dia === diaSemana(tramo.fecha));
  return (
    horario !== undefined &&
    tramo.hora_inicio >= horario.apertura &&
    tramo.hora_fin <= horario.cierre
  );
}

/** Todavía no empieza (hora de Chile). */
export function esFuturo(tramo: Tramo, ahora = ahoraEnChile()): boolean {
  const fecha = aFechaTexto(tramo.fecha);
  return fecha > ahora.fecha || (fecha === ahora.fecha && tramo.hora_inicio > ahora.hora);
}
