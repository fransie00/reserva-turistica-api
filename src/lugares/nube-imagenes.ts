import { v2 as cloudinary } from 'cloudinary';

/*
 * Fotos en Cloudinary, para servidores cuyo disco no se conserva. Se suben como `authenticated`:
 * solo se descargan con una URL firmada, que la API usa y nunca entrega, así que el control de
 * acceso de `/uploads` sigue valiendo (OWASP A5:2017).
 */

const CARPETA = 'explora/lugares';
const PRIVADA = { resource_type: 'image', type: 'authenticated' } as const;
const ESPERA_MS = 10_000;

/** Sin CLOUDINARY_URL las fotos se guardan en el disco local. */
export const usaNube = (): boolean => Boolean(process.env.CLOUDINARY_URL);

/**
 * El SDK lee CLOUDINARY_URL una sola vez, quizá antes de que se cargue el `.env`.
 * Por eso se vuelve a leer antes de cada operación.
 */
function nube(): typeof cloudinary {
  cloudinary.config(true);
  return cloudinary;
}

/** `uuid.jpg` -> identificador en Cloudinary y formato. */
function partes(nombre: string): { id: string; formato: string } {
  const [uuid, formato] = nombre.split('.');
  return { id: `${CARPETA}/${uuid}`, formato };
}

export function subirALaNube(nombre: string, buffer: Buffer): Promise<void> {
  return new Promise((resolve, reject) => {
    nube()
      .uploader.upload_stream(
        { ...PRIVADA, public_id: partes(nombre).id, timeout: ESPERA_MS },
        (error) =>
          error
            ? reject(new Error(`Cloudinary rechazó la foto: ${error.message}`))
            : resolve(),
      )
      .end(buffer);
  });
}

export async function borrarDeLaNube(nombre: string): Promise<void> {
  // `invalidate` quita también las copias que guarde su CDN.
  await nube().uploader.destroy(partes(nombre).id, {
    ...PRIVADA,
    invalidate: true,
  });
}

/** Devuelve `null` si la foto no está en Cloudinary. */
export async function descargarDeLaNube(
  nombre: string,
): Promise<Buffer | null> {
  const { id, formato } = partes(nombre);
  const url = nube().url(id, {
    ...PRIVADA,
    format: formato,
    sign_url: true,
    secure: true,
    analytics: false,
  });
  const respuesta = await fetch(url, {
    signal: AbortSignal.timeout(ESPERA_MS),
  });
  if (respuesta.status === 404) return null;
  if (!respuesta.ok) {
    // Sin la URL en el mensaje: lleva la firma.
    throw new Error(`Cloudinary respondió ${respuesta.status}`);
  }
  return Buffer.from(await respuesta.arrayBuffer());
}
