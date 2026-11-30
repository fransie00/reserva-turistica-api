import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const leer = (archivo: string): string =>
  readFileSync(join(import.meta.dirname, '../..', archivo), 'utf8');

// Estos archivos se suben a git: nunca deben traer secretos con valor.
const ejemplo = leer('.env.example');
const compose = leer('docker-compose.yml');

const SECRETOS = [
  'JWT_SECRET',
  'ADMIN_PASSWORD',
  'SMTP_PASS',
  'POSTGRES_PASSWORD',
  'DEMO_PASSWORD',
  'CLOUDINARY_URL',
];

describe('.env.example', () => {
  it.each(SECRETOS)('deja %s vacío', (nombre) => {
    // No se compara el valor para que un fallo no imprima el secreto.
    expect(new RegExp(`^${nombre}=""\\s*$`, 'm').test(ejemplo)).toBe(true);
  });

  it('no incluye contraseña en DATABASE_URL', () => {
    expect(/^DATABASE_URL="postgresql:\/\/[^:@"]+:@/m.test(ejemplo)).toBe(true);
  });

  it('declara todas las variables que usa docker-compose.yml', () => {
    const usadas = [...compose.matchAll(/(?<!\$)\$\{(\w+)/g)].map((m) => m[1]);
    const faltan = usadas.filter(
      (n) => !new RegExp(`^${n}=`, 'm').test(ejemplo),
    );
    expect(faltan).toEqual([]);
  });
});

describe('docker-compose.yml', () => {
  it('no tiene contraseñas escritas', () => {
    const escritas = compose
      .split('\n')
      .filter((l) => /PASSWORD:|PASS:|SECRET:/.test(l) && !/:\s*\$\{/.test(l))
      .map((l) => l.split(':')[0].trim());
    expect(escritas).toEqual([]);
    expect(/postgresql:\/\/[^$\s]/.test(compose)).toBe(false);
  });

  it('publica PostgreSQL solo en el propio equipo', () => {
    expect(compose).toContain('"127.0.0.1:5432:5432"');
  });
});
