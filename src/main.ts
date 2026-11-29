import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule, ObserveInstrument } from './app.module.js';
import { directorioSubidas } from './lugares/almacen-imagenes.service.js';
import { activarCabecerasDeSeguridad } from './seguridad/cabeceras.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    instrument: ObserveInstrument,
  });
  activarCabecerasDeSeguridad(app);
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  // Imágenes subidas por las empresas
  app.useStaticAssets(directorioSubidas(), {
    prefix: '/uploads/',
    setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff'),
  });
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
