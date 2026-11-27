import type { EstadoBloque } from '../../generated/prisma/enums.js';

interface BloqueBaseDto {
  id: number;
  /** `YYYY-MM-DD` */
  fecha: string;
  hora_inicio: string;
  hora_fin: string;
  cupos_disponibles: number;
}

/** Bloque reservable, como lo ve el cliente. */
export interface BloqueDisponibleDto extends BloqueBaseDto {
  servicio_id: number;
}

/** Vista de la empresa que lo publicó. */
export interface BloqueEmpresaDto extends BloqueBaseDto {
  cupos_totales: number;
  estado: EstadoBloque;
  servicio: { id: number; nombre: string };
  lugar: { id: number; nombre: string };
}

export interface BloquesDelMesDto<T> {
  /** `YYYY-MM` */
  mes: string;
  bloques: T[];
}
