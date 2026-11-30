import {
  BadRequestException,
  Injectable,
  type PipeTransform,
} from '@nestjs/common';

/** Mayor entero que admite una columna `Int` de PostgreSQL. */
const MAXIMO = 2_147_483_647;

/** Id de la ruta (OWASP A6:2017): fuera de rango responde 400 en vez de fallar en la base de datos. */
@Injectable()
export class IdPipe implements PipeTransform<string, number> {
  transform(valor: string): number {
    const id = /^\d{1,10}$/.test(valor) ? Number(valor) : 0;
    if (id < 1 || id > MAXIMO)
      throw new BadRequestException('Identificador no válido');
    return id;
  }
}
