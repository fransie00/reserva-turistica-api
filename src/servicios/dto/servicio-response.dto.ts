import type { EstadoServicio } from '../../generated/prisma/enums.js';

interface ServicioBaseDto {
  id: number;
  nombre: string;
  tipo: string | null;
  descripcion: string;
  duracion_minutos: number;
  precio: number;
  estado: EstadoServicio;
}

/** Vista de la empresa dueña. `lugar.activo` es false si el lugar fue eliminado. */
export interface ServicioDto extends ServicioBaseDto {
  lugar: { id: number; nombre: string; activo: boolean };
}

/** Vista del cliente: solo se le entregan servicios activos. */
export interface ServicioPublicoDto extends Omit<ServicioBaseDto, 'estado'> {
  /** Días (1 = lunes) y horas de las próximas salidas con cupos. */
  horario: { dia: number; horas: string[] }[];
}
