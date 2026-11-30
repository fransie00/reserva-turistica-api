import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule, ObserveInstrument } from './app.module.js';
import { configurarEntradas } from './common/pipes/configurar-entradas.js';
import { directorioSubidas } from './lugares/almacen-imagenes.service.js';
import { servirImagenes } from './lugares/imagenes-visibles.js';
import { PrismaService } from './prisma/prisma.service.js';
import { activarCabecerasDeSeguridad } from './seguridad/cabeceras.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    instrument: ObserveInstrument,
  });
  activarCabecerasDeSeguridad(app);
  configurarEntradas(app);
  // Imágenes subidas por las empresas
  servirImagenes(app, app.get(PrismaService), directorioSubidas());
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
