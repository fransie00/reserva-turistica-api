import { UnauthorizedException, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { opcionesDeLimite } from './limite-intentos.js';
import { RecuperacionService } from './recuperacion.service.js';

describe('límite de intentos en autenticación', () => {
  let app: INestApplication;

  // Una app nueva por prueba: los contadores viven en memoria.
  beforeEach(async () => {
    const modulo = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot(opcionesDeLimite)],
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: {
            login: () => Promise.reject(new UnauthorizedException()),
            register: () => Promise.resolve({}),
            getProfile: () => Promise.resolve({}),
          },
        },
        {
          provide: RecuperacionService,
          useValue: { solicitar: vi.fn(), restablecer: vi.fn() },
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = modulo.createNestApplication();
    await app.init();
  });

  afterEach(() => app.close());

  const enviar = (ruta: string, cuerpo: object = {}) =>
    request(app.getHttpServer()).post(ruta).send(cuerpo);

  const repetir = async (
    veces: number,
    ruta: string,
    cuerpo: (i: number) => object,
  ) => {
    const codigos: number[] = [];
    for (let i = 0; i < veces; i++) {
      codigos.push((await enviar(ruta, cuerpo(i))).status);
    }
    return codigos;
  };

  const intento = (email: string) => ({ email, password: 'incorrecta' });

  it('bloquea el undécimo intento sobre la misma cuenta', async () => {
    const codigos = await repetir(10, '/auth/login', () => intento('ana@x.cl'));
    expect(codigos).toEqual(Array(10).fill(401));

    const bloqueado = await enviar('/auth/login', intento('ana@x.cl'));
    expect(bloqueado.status).toBe(429);
    expect(bloqueado.body.message).toBe(
      'Demasiados intentos. Espera unos minutos y vuelve a intentarlo.',
    );
  });

  it('no deja saltarse el límite cambiando mayúsculas o espacios', async () => {
    await repetir(10, '/auth/login', () => intento('ana@x.cl'));
    const r = await enviar('/auth/login', intento('  ANA@X.cl '));
    expect(r.status).toBe(429);
  });

  it('el bloqueo de una cuenta no afecta a otra', async () => {
    await repetir(11, '/auth/login', () => intento('ana@x.cl'));
    const r = await enviar('/auth/login', intento('beto@x.cl'));
    expect(r.status).toBe(401);
  });

  it('frena a un origen que prueba muchas cuentas distintas', async () => {
    const codigos = await repetir(101, '/auth/login', (i) =>
      intento(`u${i}@x.cl`),
    );
    expect(codigos.slice(0, 100)).toEqual(Array(100).fill(401));
    expect(codigos[100]).toBe(429);
  });

  it.each([
    ['/auth/register', 201],
    ['/auth/olvide-password', 200],
    ['/auth/restablecer-password', 200],
  ])('limita %s a 20 envíos por origen', async (ruta, ok) => {
    const codigos = await repetir(21, ruta, (i) => ({ email: `u${i}@x.cl` }));
    expect(codigos.slice(0, 20)).toEqual(Array(20).fill(ok));
    expect(codigos[20]).toBe(429);
  });

  it('no limita las rutas de una sesión ya iniciada', async () => {
    for (let i = 0; i < 30; i++) {
      await request(app.getHttpServer()).get('/auth/profile').expect(200);
    }
  });
});
