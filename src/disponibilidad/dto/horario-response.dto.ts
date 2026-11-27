import type { EstadoServicio } from '../../generated/prisma/client.js';

export interface SalidasDia {
  /** 1 = lunes ... 7 = domingo */
  dia: number;
  horas: string[];
}

export interface HorarioDto {
  id: number;
  nombre: string;
  salidas: SalidasDia[];
  /** Servicios para los que es este horario. */
  servicios: { id: number; nombre: string }[];
  /** Aplicaciones que todavía no terminan. Fechas `YYYY-MM-DD`. */
  aplicaciones: {
    servicio: { id: number; nombre: string };
    desde: string;
    hasta: string;
    cupos: number;
  }[];
}

export interface ResultadoServicioDto {
  servicio_id: number;
  /** Si viene, este servicio no se pudo aplicar (los demás sí). */
  error?: string;
  /** Bloques creados, o los que se crearían si es una simulación. */
  bloques: number;
  omitidos_existentes: number;
  omitidos_pasados: number;
  /** Salidas ya publicadas en esas fechas a otras horas: se mantienen. */
  otras_salidas: number;
}

export interface AplicacionDto {
  resultados: ResultadoServicioDto[];
  simulado: boolean;
}

/** Cómo está cubierto cada servicio de la empresa. */
export interface ResumenServicioDto {
  id: number;
  nombre: string;
  estado: EstadoServicio;
  lugar: { id: number; nombre: string; capacidad: number };
  duracion_minutos: number;
  horarios: { id: number; nombre: string }[];
  /** Cupos de la última aplicación. */
  cupos: number | null;
  /** Última fecha con bloques publicados (`YYYY-MM-DD`). */
  hasta: string | null;
  proximos: number;
}

/** Salidas publicadas de un servicio que no pertenecen a ningún horario. */
export interface SalidasSueltasDto {
  servicio: { id: number; nombre: string; estado: EstadoServicio };
  salidas: SalidasDia[];
  /** Primera y última fecha (`YYYY-MM-DD`). */
  desde: string;
  hasta: string;
  cupos_min: number;
  cupos_max: number;
  total: number;
}

/** Qué pasaría al eliminar un horario. Solo cuenta las salidas que aún no empiezan. */
export interface ImpactoDto {
  nombre: string;
  /** Sin reservas: se borran. */
  salidas_a_eliminar: number;
  /** Con historial de reservas: se anulan. */
  salidas_a_anular: number;
  /** Reservas pendientes o aceptadas que se cancelarán. */
  reservas: {
    id: number;
    estado: 'pendiente' | 'aceptada';
    /** `YYYY-MM-DD` */
    fecha: string;
    hora_inicio: string;
    servicio: string;
    cantidad_personas: number;
    cliente: {
      nombre_completo: string;
      email: string;
      telefono: string | null;
    };
  }[];
}
