import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { type Observable, tap } from 'rxjs';
import { EVENTO } from './evento.decorator.js';
import { type Peticion, registrar } from './registro.js';

/** Anota las acciones marcadas con `@Evento()` cuando terminan bien. */
@Injectable()
export class RegistroEventosInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(
    contexto: ExecutionContext,
    siguiente: CallHandler,
  ): Observable<unknown> {
    const evento = this.reflector.get<string | undefined>(
      EVENTO,
      contexto.getHandler(),
    );
    if (!evento) return siguiente.handle();

    const peticion = contexto.switchToHttp().getRequest<Peticion>();
    return siguiente.handle().pipe(
      tap((respuesta) => {
        const cuerpo = peticion.body as { verificada?: unknown } | undefined;
        const creado = (respuesta as { usuario?: { id?: number } } | undefined)
          ?.usuario?.id;
        registrar('log', evento, peticion, {
          // En login y registro todavía no hay sesión: el id viene en la respuesta.
          ...(peticion.user ? {} : { usuario: creado }),
          ...(typeof cuerpo?.verificada === 'boolean'
            ? { verificada: cuerpo.verificada }
            : {}),
        });
      }),
    );
  }
}
