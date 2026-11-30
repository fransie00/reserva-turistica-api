import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import type { PrismaService } from '../prisma/prisma.service.js';
import { descargarDeLaNube, usaNube } from './nube-imagenes.js';

/** Los nombres los genera la aplicación: un UUID y la extensión según el contenido. */
const NOMBRE =
  /^\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.(?:jpg|png|webp))$/;

function ponerCabeceras(res: Response): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  // El navegador puede guardarla, pero debe preguntar antes de volver a usarla.
  res.setHeader('Cache-Control', 'no-cache');
}

/**
 * Imágenes de los lugares (OWASP A5:2017): solo se entregan mientras la empresa siga aprobada y con la
 * cuenta activa. Se consulta en cada petición, así revocarla tiene efecto inmediato.
 */
export function servirImagenes(
  app: NestExpressApplication,
  prisma: PrismaService,
  carpeta: string,
): void {
  app.use(
    '/uploads',
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const archivo = NOMBRE.exec(req.path)?.[1];
        const visible =
          archivo &&
          (await prisma.imagenLugar.findFirst({
            where: {
              archivo,
              lugar: {
                empresa: { verificada: true, usuario: { activo: true } },
              },
            },
            select: { id: true },
          }));
        const noEncontrada = () =>
          res
            .status(404)
            .json({ message: 'Imagen no encontrada', statusCode: 404 });
        if (!visible) {
          noEncontrada();
          return;
        }
        if (!usaNube() || !['GET', 'HEAD'].includes(req.method)) {
          next();
          return;
        }
        const foto = await descargarDeLaNube(archivo);
        if (!foto) {
          noEncontrada();
          return;
        }
        ponerCabeceras(res);
        res.type(archivo.slice(archivo.lastIndexOf('.') + 1)).send(foto);
      } catch (error) {
        next(error);
      }
    },
  );
  app.useStaticAssets(carpeta, {
    prefix: '/uploads/',
    setHeaders: ponerCabeceras,
  });
}
