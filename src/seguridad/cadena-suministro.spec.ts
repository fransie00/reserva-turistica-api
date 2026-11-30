import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const leer = (archivo: string): string =>
  readFileSync(join(import.meta.dirname, '../..', archivo), 'utf8');

// OWASP A9:2017: la herramienta que instala las dependencias no puede cambiar sola.
describe('versión de pnpm', () => {
  it('está fijada en package.json con su huella de integridad', () => {
    const { packageManager } = JSON.parse(leer('package.json')) as {
      packageManager?: string;
    };
    expect(packageManager).toMatch(
      /^pnpm@\d+\.\d+\.\d+\+sha512\.[0-9a-f]{128}$/,
    );
  });

  it('el Dockerfile instala la de package.json y no la última', () => {
    const dockerfile = leer('Dockerfile');
    expect(dockerfile).not.toContain('@latest');
    expect(dockerfile).toContain('corepack install');
  });
});
