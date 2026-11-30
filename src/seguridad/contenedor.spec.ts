import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const dockerfile = readFileSync('Dockerfile', 'utf8');
/** Solo cuenta la etapa final: es la imagen que se ejecuta. */
const ejecucion = dockerfile.slice(dockerfile.lastIndexOf('\nFROM '));

describe('Contenedor de la API (OWASP A6:2017)', () => {
  it('no se ejecuta como root', () => {
    const usuarios = [...ejecucion.matchAll(/^USER\s+(\S+)/gm)];
    expect(usuarios.at(-1)?.[1]).toBe('node');
  });

  it('deja la carpeta de imágenes al usuario que escribe en ella', () => {
    expect(ejecucion).toMatch(/chown node:node \/app\/uploads/);
  });
});
