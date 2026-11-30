import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import sharp from 'sharp';
import { borrarDeLaNube, subirALaNube, usaNube } from './nube-imagenes.js';

export const MAX_IMAGENES = 5;
export const MAX_BYTES_IMAGEN = 5 * 1024 * 1024;

export const directorioSubidas = (): string =>
  resolve(process.env.UPLOADS_DIR || 'uploads');

/** Lo que usamos del archivo que entrega multer (en memoria). */
export interface ArchivoSubido {
  buffer: Buffer;
}

/** El tipo se decide por el contenido: el nombre y el mimetype los controla quien sube el archivo. */
function extensionDe(b: Buffer): 'jpg' | 'png' | 'webp' | null {
  if (b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'jpg';
  if (
    b
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return 'png';
  }
  if (
    b.toString('latin1', 0, 4) === 'RIFF' &&
    b.toString('latin1', 8, 12) === 'WEBP'
  )
    return 'webp';
  return null;
}

/** Unos 40 megapíxeles: más que cualquier cámara de teléfono habitual, pero acota la memoria. */
const MAX_PIXELES = 40_000_000;

/**
 * Vuelve a escribir la foto a partir de sus píxeles (OWASP A3 y A7:2017). Así se comprueba que de verdad es
 * una imagen y completa, y se descarta lo que traiga pegado y los metadatos, como la ubicación GPS.
 */
async function reconstruir(
  buffer: Buffer,
  formato: 'jpg' | 'png' | 'webp',
): Promise<Buffer> {
  try {
    const imagen = sharp(buffer, {
      limitInputPixels: MAX_PIXELES,
      failOn: 'error',
    })
      // Aplica la orientación de la cámara antes de perder ese dato.
      .rotate();
    if (formato === 'jpg') return await imagen.jpeg({ quality: 90 }).toBuffer();
    if (formato === 'webp')
      return await imagen.webp({ quality: 90 }).toBuffer();
    return await imagen.png().toBuffer();
  } catch {
    throw new BadRequestException(
      'Una de las imágenes está dañada o es demasiado grande',
    );
  }
}

@Injectable()
export class AlmacenImagenes {
  private readonly logger = new Logger(AlmacenImagenes.name);

  /** Valida todas antes de escribir la primera. Devuelve los nombres de archivo generados. */
  async guardar(archivos: ArchivoSubido[]): Promise<string[]> {
    // Una por una: decodificar varias fotos grandes a la vez gastaría demasiada memoria.
    const listos: { buffer: Buffer; nombre: string }[] = [];
    for (const { buffer } of archivos) {
      const extension = extensionDe(buffer);
      if (!extension)
        throw new BadRequestException('Las imágenes deben ser JPG, PNG o WebP');
      listos.push({
        buffer: await reconstruir(buffer, extension),
        nombre: `${randomUUID()}.${extension}`,
      });
    }
    const nombres = listos.map((a) => a.nombre);
    try {
      if (!usaNube()) {
        await mkdir(directorioSubidas(), { recursive: true });
      }
      // Espera a todas antes de fallar: si no, una subida en curso quedaría sin borrar.
      const resultados = await Promise.allSettled(
        listos.map((a) =>
          usaNube()
            ? subirALaNube(a.nombre, a.buffer)
            : writeFile(join(directorioSubidas(), a.nombre), a.buffer),
        ),
      );
      const fallo = resultados.find((r) => r.status === 'rejected');
      if (fallo) throw fallo.reason;
    } catch (error) {
      await this.borrar(nombres);
      throw error;
    }
    return nombres;
  }

  /** Nunca falla: un archivo huérfano no debe romper una operación ya confirmada. */
  async borrar(nombres: string[]): Promise<void> {
    await Promise.all(
      nombres.map((nombre) =>
        (usaNube()
          ? borrarDeLaNube(nombre)
          : unlink(join(directorioSubidas(), nombre))
        ).catch((error: unknown) =>
          this.logger.warn(
            `No se pudo borrar la imagen ${nombre}: ${
              (error as { message?: string }).message ?? String(error)
            }`,
          ),
        ),
      ),
    );
  }
}
