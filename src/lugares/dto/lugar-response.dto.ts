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

/** Lo que ve un cliente: añade la empresa que lo ofrece y sus servicios activos. */
export interface LugarDetalleDto extends LugarDto {
  empresa: {
    id: number;
    nombre_comercial: string;
    contacto: { email: string; telefono: string | null };
  };
  servicios: ServicioPublicoDto[];
}
