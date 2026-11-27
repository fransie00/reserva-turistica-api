import type { ServicioPublicoDto } from '../../servicios/dto/servicio-response.dto.js';

export interface LugarDto {
  id: number;
  nombre: string;
  descripcion: string;
  direccion: string;
  ciudad: string;
  capacidad: number;
  imagenes: { id: number; url: string }[];
}

/** Catálogo: añade el nombre de la empresa que lo ofrece. */
export interface LugarPublicoDto extends LugarDto {
  empresa: { id: number; nombre_comercial: string };
}

/** Listado del catálogo: añade la primera fecha con cupos. */
export interface LugarCatalogoDto extends LugarPublicoDto {
  /** `YYYY-MM-DD`, o null si no hay nada publicado. */
  proxima_fecha: string | null;
}

/** Detalle del catálogo: añade los servicios vigentes del lugar. */
export interface LugarDetalleDto extends LugarPublicoDto {
  servicios: ServicioPublicoDto[];
}
