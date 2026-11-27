import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { BadRequestException, Injectable, Logger } from '@nestjs/common';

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

@Injectable()
export class AlmacenImagenes {
  private readonly logger = new Logger(AlmacenImagenes.name);

  /** Valida todas antes de escribir la primera. Devuelve los nombres de archivo generados. */
  async guardar(archivos: ArchivoSubido[]): Promise<string[]> {
    const listos = archivos.map(({ buffer }) => {
      const extension = extensionDe(buffer);
      if (!extension)
        throw new BadRequestException('Las imágenes deben ser JPG, PNG o WebP');
      return { buffer, nombre: `${randomUUID()}.${extension}` };
    });
    const nombres = listos.map((a) => a.nombre);
    try {
      await mkdir(directorioSubidas(), { recursive: true });
      await Promise.all(
        listos.map((a) =>
          writeFile(join(directorioSubidas(), a.nombre), a.buffer),
        ),
      );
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
        unlink(join(directorioSubidas(), nombre)).catch((error: unknown) =>
          this.logger.warn(
            `No se pudo borrar la imagen ${nombre}: ${String(error)}`,
          ),
        ),
      ),
    );
  }
}
