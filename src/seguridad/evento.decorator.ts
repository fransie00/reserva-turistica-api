import { SetMetadata } from '@nestjs/common';

export const EVENTO = 'evento-de-seguridad';

/** Registra en el log de seguridad cada vez que la ruta termina bien. */
export const Evento = (nombre: string) => SetMetadata(EVENTO, nombre);
