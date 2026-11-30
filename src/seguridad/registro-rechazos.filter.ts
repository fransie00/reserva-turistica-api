import { ArgumentsHost, Catch, HttpException } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { type Peticion, registrar } from './registro.js';

/** Anota los rechazos y deja la respuesta tal como la daría Nest. */
@Catch()
export class RegistroRechazosFilter extends BaseExceptionFilter {
  override catch(error: unknown, host: ArgumentsHost): void {
    if (host.getType() === 'http' && error instanceof HttpException) {
      this.anotar(
        error.getStatus(),
        host.switchToHttp().getRequest<Peticion>(),
      );
    }
    super.catch(error, host);
  }

  private anotar(estado: number, peticion: Peticion): void {
    const ruta = (peticion.route as { path?: string } | undefined)?.path ?? '';
    const esLogin = ruta.endsWith('/auth/login');
    if (estado === 429) {
      registrar('error', 'limite_superado', peticion, { estado, alerta: true });
    } else if (esLogin && (estado === 401 || estado === 403)) {
      registrar('warn', 'login_fallido', peticion, { estado });
    } else if (ruta.endsWith('/auth/restablecer-password') && estado === 400) {
      registrar('warn', 'restablecimiento_fallido', peticion, { estado });
    } else if (estado === 401) {
      registrar('warn', 'sin_autenticacion', peticion, { estado });
    } else if (estado === 403) {
      registrar('warn', 'permiso_denegado', peticion, { estado });
    } else if (estado === 404 && peticion.user && peticion.params?.id) {
      // Un recurso ajeno responde 404: repetirlo con distintos ids es un posible sondeo.
      registrar('warn', 'recurso_no_encontrado', peticion, { estado });
    }
  }
}
