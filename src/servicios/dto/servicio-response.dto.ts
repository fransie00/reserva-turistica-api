import type { EstadoServicio } from '../../generated/prisma/enums.js';

interface ServicioBaseDto {
  id: number;
  nombre: string;
  descripcion: string;
  duracion_minutos: number;
  precio: number;
  estado: EstadoServicio;
}

/** Vista de la empresa dueña. `lugar.activo` es false si el lugar fue eliminado. */
export interface ServicioDto extends ServicioBaseDto {
  lugar: { id: number; nombre: string; activo: boolean };
}

/** Vista del cliente. */
export interface ServicioPublicoDto extends ServicioBaseDto {
  reservable: boolean;
}
