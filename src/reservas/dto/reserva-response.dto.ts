import type { EstadoReserva } from '../../generated/prisma/enums.js';

/** Reserva como la ve el cliente que la solicitó. */
export interface ReservaClienteDto {
  id: number;
  estado: EstadoReserva;
  /** `YYYY-MM-DD` */
  fecha: string;
  hora_inicio: string;
  hora_fin: string;
  cantidad_personas: number;
  acompanantes: { nombre_completo: string; rut: string }[];
  fecha_solicitud: Date;
  /** Solo tiene valor si la reserva está rechazada. */
  motivo_rechazo: string | null;
  /** Solo tiene valor si la reserva está cancelada. */
  motivo_cancelacion: string | null;
  servicio: { id: number; nombre: string };
  lugar: { id: number; nombre: string };
  empresa: {
    nombre_comercial: string;
    /** Solo en reservas canceladas con motivo, para que el cliente pueda escribirle. */
    contacto: { email: string; telefono: string | null } | null;
  };
}
