import type { ServicioPublicoDto } from '../../servicios/dto/servicio-response.dto.js';

export interface LugarDto {
  id: number;
  nombre: string;
  descripcion: string;
  direccion: string;
  ciudad: string;
  capacidad: number;
  horarios: { dia: number; apertura: string; cierre: string }[];
  imagenes: { id: number; url: string }[];
}

/** Catálogo: añade el nombre de la empresa que lo ofrece. */
export interface LugarPublicoDto extends LugarDto {
  empresa: { id: number; nombre_comercial: string };
}

/** Detalle del catálogo: añade los servicios vigentes del lugar. */
export interface LugarDetalleDto extends LugarPublicoDto {
  servicios: ServicioPublicoDto[];
}
