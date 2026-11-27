import type { EstadoReserva } from '../../generated/prisma/enums.js';

/** Reserva como la ve la empresa que la recibe. */
export interface SolicitudDto {
  id: number;
  estado: EstadoReserva;
  /** `YYYY-MM-DD` */
  fecha: string;
  hora_inicio: string;
  hora_fin: string;
  cantidad_personas: number;
  acompanantes: { nombre_completo: string; rut: string }[];
  notas: string | null;
  fecha_solicitud: Date;
  motivo_rechazo: string | null;
  motivo_cancelacion: string | null;
  cliente: {
    nombre_completo: string;
    rut: string;
    email: string;
    telefono: string | null;
  };
  servicio: { id: number; nombre: string };
  lugar: { id: number; nombre: string };
}
