import 'reflect-metadata';
import {
  BadRequestException,
  Body,
  CanActivate,
  Controller,
  ExecutionContext,
  ForbiddenException,
  Get,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
  Param,
  Post,
  UnauthorizedException,
  UseGuards,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuthController } from '../auth/auth.controller.js';
import { EmpresasController } from '../empresas/empresas.controller.js';
import { SolicitudesController } from '../reservas/solicitudes.controller.js';
import { EVENTO, Evento } from './evento.decorator.js';
import { RegistroEventosModule } from './registro-eventos.module.js';

@Injectable()
class ConSesion implements CanActivate {
  canActivate(contexto: ExecutionContext): boolean {
    contexto.switchToHttp().getRequest().user = { id: 7, rol: 'cliente' };
    return true;
  }
}

@Controller()
class PruebaController {
  @Post('auth/login')
  @Evento('login_exitoso')
  login(@Body() cuerpo: { email: string; password: string }) {
    if (cuerpo.password !== 'buena') throw new UnauthorizedException();
    return { access_token: 'token-secreto', usuario: { id: 3 } };
  }

  @Post('auth/restablecer-password')
  restablecer() {
    throw new BadRequestException();
  }

  @Get('privado')
  privado() {
    throw new UnauthorizedException();
  }

  @Get('admin')
  @UseGuards(ConSesion)
  admin() {
    throw new ForbiddenException();
  }

  @Get('limitado')
  limitado() {
    throw new HttpException('x', 429);
  }

  @Get('cosas/:id')
  @UseGuards(ConSesion)
  cosa() {
    throw new NotFoundException();
  }

  @Post('empresas/:id/verificacion')
  @UseGuards(ConSesion)
  @Evento('verificacion_empresa_cambiada')
  verificar(@Param('id') id: string) {
    return { id };
  }

  @Get('publico')
  publico() {
    return 'ok';
  }
}

describe('registro de eventos de seguridad', () => {
  let app: INestApplication;
  let lineas: {
    nivel: string;
    evento: Record<string, unknown>;
    texto: string;
  }[];

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      imports: [RegistroEventosModule],
      controllers: [PruebaController],
    }).compile();
    app = modulo.createNestApplication();
    await app.init();
  });

  afterAll(() => app.close());

  beforeEach(() => {
    lineas = [];
    for (const nivel of ['log', 'warn', 'error'] as const) {
      vi.spyOn(Logger.prototype, nivel).mockImplementation(
        (mensaje: unknown) => {
          const texto = String(mensaje);
          if (texto.startsWith('{'))
            lineas.push({ nivel, texto, evento: JSON.parse(texto) });
        },
      );
    }
  });

  afterEach(() => vi.restoreAllMocks());

  const http = () => request(app.getHttpServer());

  it('registra el login fallido con el correo oculto', async () => {
    await http()
      .post('/auth/login')
      .send({ email: 'Ana.Perez@mail.com', password: 'mala' })
      .expect(401);
    expect(lineas).toHaveLength(1);
    expect(lineas[0].nivel).toBe('warn');
    expect(lineas[0].evento).toMatchObject({
      evento: 'login_fallido',
      cuenta: 'a***@mail.com',
      estado: 401,
    });
    expect(lineas[0].evento.ip).toBeDefined();
  });

  it('registra el login exitoso con el id del usuario', async () => {
    await http()
      .post('/auth/login')
      .send({ email: 'ana@mail.com', password: 'buena' })
      .expect(201);
    expect(lineas[0].evento).toMatchObject({
      evento: 'login_exitoso',
      usuario: 3,
    });
  });

  it.each([
    ['/privado', 401, 'sin_autenticacion', undefined],
    ['/admin', 403, 'permiso_denegado', 7],
    ['/cosas/99', 404, 'recurso_no_encontrado', 7],
  ])('registra el rechazo en %s', async (ruta, estado, evento, usuario) => {
    await http().get(ruta).expect(estado);
    expect(lineas[0].evento).toMatchObject({ evento, estado, metodo: 'GET' });
    expect(lineas[0].evento.usuario).toBe(usuario);
  });

  it('registra el restablecimiento con un enlace inválido', async () => {
    await http()
      .post('/auth/restablecer-password')
      .send({ token: 'enlace-secreto' })
      .expect(400);
    expect(lineas[0].evento).toMatchObject({
      evento: 'restablecimiento_fallido',
      estado: 400,
    });
    expect(lineas[0].texto).not.toContain('enlace-secreto');
  });

  it('marca como alerta los bloqueos por exceso de intentos', async () => {
    await http().get('/limitado').expect(429);
    expect(lineas[0].nivel).toBe('error');
    expect(lineas[0].evento).toMatchObject({
      evento: 'limite_superado',
      alerta: true,
    });
  });

  it('registra un cambio sensible con quién, sobre qué y el valor', async () => {
    await http()
      .post('/empresas/4/verificacion')
      .send({ verificada: false })
      .expect(201);
    expect(lineas[0].evento).toMatchObject({
      evento: 'verificacion_empresa_cambiada',
      usuario: 7,
      objetivo: '4',
      verificada: false,
    });
  });

  it('nunca escribe contraseñas, tokens, query ni RUT', async () => {
    await http().post('/auth/login').send({
      email: 'ana@mail.com',
      password: 'ClaveSecreta',
      rut: '12345678-5',
    });
    await http()
      .post('/auth/login')
      .send({ email: 'ana@mail.com', password: 'buena' });
    await http()
      .get('/privado?token=abc123secreto')
      .set('Authorization', 'Bearer cabecera-secreta');
    const todo = lineas.map((l) => l.texto).join('\n');
    expect(lineas).toHaveLength(3);
    expect(todo).not.toMatch(
      /ClaveSecreta|buena|token-secreto|abc123secreto|cabecera-secreta|12345678/,
    );
  });

  it('no deja que el correo inyecte líneas en el log', async () => {
    await http()
      .post('/auth/login')
      .send({ email: 'a\n[FALSO] x@y.cl', password: 'mala' });
    expect(lineas[0].texto).not.toContain('\n');
  });

  it('no registra las consultas normales', async () => {
    await http().get('/publico').expect(200);
    expect(lineas).toEqual([]);
  });

  it.each([
    [AuthController, 'login', 'login_exitoso'],
    [AuthController, 'register', 'cuenta_creada'],
    [AuthController, 'logout', 'sesion_cerrada'],
    [AuthController, 'olvidePassword', 'recuperacion_solicitada'],
    [AuthController, 'restablecerPassword', 'password_restablecida'],
    [AuthController, 'actualizarPerfil', 'perfil_actualizado'],
    [
      EmpresasController,
      'cambiarVerificacion',
      'verificacion_empresa_cambiada',
    ],
    [EmpresasController, 'guardarMiEmpresa', 'empresa_guardada'],
    [SolicitudesController, 'aceptar', 'solicitud_aceptada'],
    [SolicitudesController, 'rechazar', 'solicitud_rechazada'],
  ])('la ruta %o.%s está marcada', (controlador, metodo, evento) => {
    const manejador = (
      controlador.prototype as unknown as Record<string, object>
    )[metodo];
    expect(Reflect.getMetadata(EVENTO, manejador)).toBe(evento);
  });
});
