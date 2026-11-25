import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { UsuarioPublicoDto } from '../dto/auth-response.dto.js';

type RequestConUsuario = Request & { user?: UsuarioPublicoDto };

/** Inyecta el usuario autenticado (o una de sus propiedades, p. ej. `@CurrentUser('id')`). */
export const CurrentUser = createParamDecorator(
  (campo: keyof UsuarioPublicoDto | undefined, ctx: ExecutionContext) => {
    const usuario = ctx.switchToHttp().getRequest<RequestConUsuario>().user;
    return campo && usuario ? usuario[campo] : usuario;
  },
);
