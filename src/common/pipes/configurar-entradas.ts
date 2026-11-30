import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { EntradaSeguraPipe } from './entrada-segura.pipe.js';

/** Revisión de toda entrada del cliente. El orden importa: primero lo que rompería la validación. */
export function configurarEntradas(app: NestExpressApplication): void {
  app.useGlobalPipes(
    new EntradaSeguraPipe(),
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
}
