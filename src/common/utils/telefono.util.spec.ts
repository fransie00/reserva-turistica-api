import { formatearTelefono } from './telefono.util.js';

describe('formatearTelefono', () => {
  it.each([
    ['912345678', '+56 9 1234 5678'],
    ['+56 9 1234 5678', '+56 9 1234 5678'],
    ['56912345678', '+56 9 1234 5678'],
    ['+56352200000', '+56 35 220 0000'],
    ['32 220 0000', '+56 32 220 0000'],
    ['+56 2 2123 4567', '+56 2 2123 4567'],
  ])('acepta %s', (entrada, esperado) => {
    expect(formatearTelefono(entrada)).toBe(esperado);
  });

  it.each([
    '',
    '9 1234 567',
    '9 1234 56789',
    '+56 8 1234 5678',
    '+56 36 220 0000',
    '+1 9123 45678',
    '+912345678',
    '9-1234-5678',
    'abc912345678',
  ])('rechaza "%s"', (entrada) => {
    expect(formatearTelefono(entrada)).toBeNull();
  });
});
