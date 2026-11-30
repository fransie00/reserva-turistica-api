import {
  BadRequestException,
  Injectable,
  type ArgumentMetadata,
  type PipeTransform,
} from '@nestjs/common';

/** Ningún formulario de la aplicación anida más de tres o cuatro niveles. */
const MAX_NIVELES = 20;

/**
 * Rechaza (OWASP A6 y A8:2017) lo que haría fallar al servidor antes de llegar a las validaciones:
 * el carácter nulo, que PostgreSQL no admite, y estructuras tan anidadas que agotan la pila.
 * Recorre con una lista y no con recursión, para no sufrir el mismo problema.
 */
@Injectable()
export class EntradaSeguraPipe implements PipeTransform {
  transform(valor: unknown, { type }: ArgumentMetadata): unknown {
    // Los decoradores propios (p. ej. el usuario autenticado) no traen datos del cliente.
    if (type === 'custom') return valor;

    const pendientes: [unknown, number][] = [[valor, 0]];
    while (pendientes.length > 0) {
      const [actual, nivel] = pendientes.pop()!;
      if (typeof actual === 'string') {
        this.revisar(actual);
      } else if (
        typeof actual === 'object' &&
        actual !== null &&
        !Buffer.isBuffer(actual)
      ) {
        if (nivel >= MAX_NIVELES) {
          throw new BadRequestException('La entrada tiene demasiados niveles');
        }
        for (const [clave, hijo] of Object.entries(actual)) {
          this.revisar(clave);
          pendientes.push([hijo, nivel + 1]);
        }
      }
    }
    return valor;
  }

  private revisar(texto: string): void {
    if (texto.includes('\u0000')) {
      throw new BadRequestException(
        'La entrada contiene caracteres no permitidos',
      );
    }
  }
}
