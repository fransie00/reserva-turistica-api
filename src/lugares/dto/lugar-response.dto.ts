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
