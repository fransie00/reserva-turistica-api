/** Lo que ve cualquier visitante o cliente: solo empresas verificadas, sin RUT ni datos del dueño. */
export interface EmpresaPublicaDto {
  id: number;
  nombre_comercial: string;
  descripcion: string | null;
  categoria: string;
  direccion: string | null;
  ciudad: string;
}

/** Lo que ve la propia empresa y el admin. */
export interface EmpresaPrivadaDto extends EmpresaPublicaDto {
  rut: string;
  verificada: boolean;
}

/** Vista del admin: incluye al dueño de la cuenta. */
export interface EmpresaAdminDto extends EmpresaPrivadaDto {
  usuario: {
    id: number;
    nombre_completo: string;
    email: string;
    activo: boolean;
  };
}
