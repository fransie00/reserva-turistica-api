import { BadRequestException } from '@nestjs/common';
import { v2 as cloudinary } from 'cloudinary';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { AlmacenImagenes } from './almacen-imagenes.service.js';

const base = () =>
  sharp({
    create: { width: 40, height: 20, channels: 3, background: '#2e7d9a' },
  });

describe('integridad de las imágenes subidas', () => {
  const almacen = new AlmacenImagenes();
  let carpeta: string;

  beforeEach(() => {
    carpeta = mkdtempSync(join(tmpdir(), 'subidas-'));
    process.env.UPLOADS_DIR = carpeta;
    delete process.env.CLOUDINARY_URL;
  });

  afterEach(() => {
    delete process.env.UPLOADS_DIR;
    rmSync(carpeta, { recursive: true, force: true });
  });

  const guardada = async (
    buffer: Buffer,
  ): Promise<{ nombre: string; datos: Buffer }> => {
    const [nombre] = await almacen.guardar([{ buffer }]);
    return { nombre, datos: readFileSync(join(carpeta, nombre)) };
  };

  it.each(['jpeg', 'png', 'webp'] as const)(
    'guarda una foto %s válida',
    async (formato) => {
      const { datos } = await guardada(await base()[formato]().toBuffer());
      await expect(sharp(datos).metadata()).resolves.toMatchObject({
        format: formato,
        width: 40,
        height: 20,
      });
    },
  );

  it('quita la ubicación y demás metadatos', async () => {
    const conGps = await base()
      .jpeg()
      .withExif({ IFD3: { GPSLatitudeRef: 'S', GPSLatitude: '33/1 35/1 0/1' } })
      .toBuffer();
    expect((await sharp(conGps).metadata()).exif).toBeDefined();
    const { datos } = await guardada(conGps);
    expect((await sharp(datos).metadata()).exif).toBeUndefined();
  });

  it('respeta la orientación de la cámara antes de quitar los metadatos', async () => {
    const girada = await base()
      .jpeg()
      .withMetadata({ orientation: 6 })
      .toBuffer();
    const { datos } = await guardada(girada);
    await expect(sharp(datos).metadata()).resolves.toMatchObject({
      width: 20,
      height: 40,
    });
  });

  it('descarta lo que venga pegado después de la imagen', async () => {
    const pegado = Buffer.concat([
      await base().png().toBuffer(),
      Buffer.from('<script>x</script>'),
    ]);
    const { datos } = await guardada(pegado);
    expect(datos.includes('<script>')).toBe(false);
  });

  it.each([
    [
      'HTML con cabecera de PNG',
      async () =>
        Buffer.concat([
          Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
          Buffer.from('<html></html>'),
        ]),
    ],
    [
      'una foto cortada',
      async () => (await base().jpeg().toBuffer()).subarray(0, 200),
    ],
    [
      'una imagen descomunal',
      async () =>
        sharp({
          create: {
            width: 8000,
            height: 8000,
            channels: 3,
            background: '#000',
          },
        })
          .png()
          .toBuffer(),
    ],
    ['un archivo que no es imagen', async () => Buffer.from('hola')],
  ])('rechaza %s sin guardar nada', async (_caso, crear) => {
    const valida = await base().png().toBuffer();
    await expect(
      almacen.guardar([{ buffer: valida }, { buffer: await crear() }]),
    ).rejects.toThrow(BadRequestException);
    expect(readdirSync(carpeta)).toEqual([]);
  });
});

describe('imágenes en Cloudinary', () => {
  const almacen = new AlmacenImagenes();
  const foto = () => base().png().toBuffer();

  /** Simula la subida: cada llamada responde con el siguiente resultado. */
  const simularSubida = (...errores: (Error | undefined)[]) =>
    vi
      .spyOn(cloudinary.uploader, 'upload_stream')
      .mockImplementation((_opciones, avisar) => {
        const error = errores.shift();
        return {
          end: () => avisar?.(error as never, undefined),
        } as never;
      });
  const simularBorrado = () =>
    vi.spyOn(cloudinary.uploader, 'destroy').mockResolvedValue({});

  beforeEach(() => {
    process.env.CLOUDINARY_URL = 'cloudinary://clave:secreto@nube';
  });

  afterEach(() => {
    delete process.env.CLOUDINARY_URL;
    vi.restoreAllMocks();
  });

  it('sube la foto como privada', async () => {
    const subida = simularSubida(undefined);
    const [nombre] = await almacen.guardar([{ buffer: await foto() }]);
    expect(subida.mock.calls[0][0]).toMatchObject({
      type: 'authenticated',
      public_id: `explora/lugares/${nombre.split('.')[0]}`,
    });
  });

  it('si una subida falla, borra todas y propaga el error', async () => {
    simularSubida(undefined, new Error('sin cupo'));
    const borrado = simularBorrado();
    const buffer = await foto();
    await expect(almacen.guardar([{ buffer }, { buffer }])).rejects.toThrow(
      'sin cupo',
    );
    expect(borrado).toHaveBeenCalledTimes(2);
  });

  it('borra la foto y su copia en la CDN', async () => {
    const borrado = simularBorrado();
    await almacen.borrar(['abc.png']);
    expect(borrado).toHaveBeenCalledWith('explora/lugares/abc', {
      resource_type: 'image',
      type: 'authenticated',
      invalidate: true,
    });
  });
});
