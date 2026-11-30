import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const raiz = join(import.meta.dirname, '../..');

const archivos = (carpeta: string): string[] =>
  readdirSync(join(raiz, carpeta), { recursive: true, encoding: 'utf8' })
    .filter(
      (f) =>
        f.endsWith('.ts') &&
        !f.endsWith('.spec.ts') &&
        !f.startsWith('generated'),
    )
    .map((f) => join(raiz, carpeta, f));

const codigo = [...archivos('src'), ...archivos('prisma')];

// OWASP A1:2017: formas de ejecutar texto como código o como SQL.
const PROHIBIDO: [string, RegExp][] = [
  [
    'SQL sin parametrizar ($queryRawUnsafe / $executeRawUnsafe)',
    /\$(query|execute)RawUnsafe/,
  ],
  ['SQL insertado como texto (Prisma.raw)', /Prisma\.raw\s*\(/],
  [
    'ejecución de texto como código (eval / new Function)',
    /\beval\s*\(|new Function\s*\(/,
  ],
  ['comandos del sistema (child_process)', /child_process/],
];

describe('prevención de inyección', () => {
  it('revisa el código de la aplicación', () => {
    expect(codigo.length).toBeGreaterThan(30);
  });

  it.each(PROHIBIDO)('no usa %s', (_nombre, patron) => {
    const encontrados = codigo
      .filter((f) => patron.test(readFileSync(f, 'utf8')))
      .map((f) => relative(raiz, f));
    expect(encontrados).toEqual([]);
  });
});
