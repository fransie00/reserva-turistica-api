import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcrypt';
import { problemaDeContrasena } from '../src/common/utils/contrasena.util.js';
import {
  calcularDigitoVerificador,
  esRutValido,
  normalizarRut,
} from '../src/common/utils/rut.util.js';
import { PrismaClient, RolNombre } from '../src/generated/prisma/client.js';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL no está definida');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

const roles: ReadonlyArray<{ nombre: RolNombre; descripcion: string }> = [
  { nombre: RolNombre.admin, descripcion: 'Administrador del sistema' },
  { nombre: RolNombre.empresa, descripcion: 'Empresa turística' },
  { nombre: RolNombre.cliente, descripcion: 'Cliente / turista' },
];

async function main(): Promise<void> {
  for (const rol of roles) {
    await prisma.rol.upsert({
      where: { nombre: rol.nombre },
      update: {},
      create: rol,
    });
  }
  console.log(`Roles verificados: ${roles.map((r) => r.nombre).join(', ')}`);
  await sembrarAdmin();
  if (process.env.SEED_DEMO_DATA === 'true') {
    const clave = process.env.DEMO_PASSWORD ?? '';
    if (clave.length < 8) {
      console.log('Demo: define DEMO_PASSWORD (mínimo 8 caracteres), se omite.');
      return;
    }
    await sembrarDemo(clave);
    await sembrarReservasDemo(clave);
  }
}

/**
 * Crea el primer administrador si ADMIN_EMAIL, ADMIN_PASSWORD y ADMIN_RUT están definidos.
 * Es idempotente: si ya existe un usuario con ese email no lo modifica (no pisa su contraseña).
 */
async function sembrarAdmin(): Promise<void> {
  const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_RUT, ADMIN_NOMBRE } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD || !ADMIN_RUT) {
    console.log('Admin: ADMIN_EMAIL/ADMIN_PASSWORD/ADMIN_RUT no definidos, se omite.');
    return;
  }

  const rut = normalizarRut(ADMIN_RUT) as string;
  if (!esRutValido(rut)) throw new Error(`ADMIN_RUT inválido: ${ADMIN_RUT}`);
  const email = ADMIN_EMAIL.trim().toLowerCase();
  // La política solo se exige al crearlo: un administrador existente no impide arrancar.
  const existe = await prisma.usuario.findUnique({ where: { email }, select: { id: true } });
  const problema = problemaDeContrasena(ADMIN_PASSWORD);
  if (!existe && problema) throw new Error(`ADMIN_PASSWORD: ${problema}`);
  const rolAdmin = await prisma.rol.findUniqueOrThrow({
    where: { nombre: RolNombre.admin },
  });

  const admin = await prisma.usuario.upsert({
    where: { email },
    update: {},
    create: {
      rol_id: rolAdmin.id,
      rut,
      nombre_completo: ADMIN_NOMBRE?.trim() || 'Administrador',
      email,
      password_hash: await bcrypt.hash(ADMIN_PASSWORD, 10),
    },
  });
  console.log(`Admin listo: ${admin.email}`);
}

const conDv = (cuerpo: string): string => `${cuerpo}-${calcularDigitoVerificador(cuerpo)}`;

const empresasDemo = [
  {
    email: 'demo.volcan@reserva.cl',
    nombre: 'Carlos Muñoz',
    rutPersona: conDv('10000001'),
    rutEmpresa: conDv('76000001'),
    nombre_comercial: 'Aventura Volcán Villarrica',
    categoria: 'Aventura',
    ciudad: 'Pucón',
    direccion: 'Av. O’Higgins 1200',
    descripcion:
      'Ascenso guiado al volcán, rafting en el río Trancura y kayak en el lago Villarrica, con equipo completo y guías certificados.',
  },
  {
    email: 'demo.vino@reserva.cl',
    nombre: 'Marcela Rojas',
    rutPersona: conDv('10000002'),
    rutEmpresa: conDv('76000002'),
    nombre_comercial: 'Ruta del Vino Casablanca',
    categoria: 'Gastronomía',
    ciudad: 'Casablanca',
    direccion: 'Camino Lo Orozco km 4',
    descripcion:
      'Recorridos por viñedos del valle con degustación de vinos blancos y espumantes, maridaje con productos locales y almuerzo campestre.',
  },
  {
    email: 'demo.patagonia@reserva.cl',
    nombre: 'Andrés Soto',
    rutPersona: conDv('10000003'),
    rutEmpresa: conDv('76000003'),
    nombre_comercial: 'Trekking Patagonia Austral',
    categoria: 'Naturaleza',
    ciudad: 'Puerto Natales',
    direccion: 'Bulnes 345',
    descripcion:
      'Excursiones de uno o varios días por la Patagonia: miradores, glaciares y avistamiento de fauna con transporte desde el pueblo.',
  },
];

/**
 * Datos de ejemplo para ver el catálogo con contenido. Solo corre con SEED_DEMO_DATA=true.
 * Crea cuentas `empresa` de demostración (contraseña: DEMO_PASSWORD) con su empresa ya verificada.
 * Es idempotente: no pisa lo que ya existe.
 */
async function sembrarDemo(clave: string): Promise<void> {
  const rol = await prisma.rol.findUniqueOrThrow({ where: { nombre: RolNombre.empresa } });
  const password_hash = await bcrypt.hash(clave, 10);

  for (const d of empresasDemo) {
    const usuario = await prisma.usuario.upsert({
      where: { email: d.email },
      update: {},
      create: {
        rol_id: rol.id,
        rut: d.rutPersona,
        nombre_completo: d.nombre,
        email: d.email,
        password_hash,
      },
    });
    await prisma.empresa.upsert({
      where: { rut: d.rutEmpresa },
      update: {},
      create: {
        usuario_id: usuario.id,
        rut: d.rutEmpresa,
        nombre_comercial: d.nombre_comercial,
        categoria: d.categoria,
        ciudad: d.ciudad,
        direccion: d.direccion,
        descripcion: d.descripcion,
        verificada: true,
      },
    });
  }
  console.log(`Demo: ${empresasDemo.length} empresas verificadas de ejemplo.`);
}

/**
 * Cliente de demostración con una reserva en cada estado, para probar "Mis Reservas"
 * mientras no exista el flujo de solicitud. Solo se crean si ese cliente no tiene ninguna.
 */
async function sembrarReservasDemo(clave: string): Promise<void> {
  const rol = await prisma.rol.findUniqueOrThrow({ where: { nombre: RolNombre.cliente } });
  const cliente = await prisma.usuario.upsert({
    where: { email: 'demo.cliente@reserva.cl' },
    update: {},
    create: {
      rol_id: rol.id,
      rut: conDv('10000004'),
      nombre_completo: 'Camila Pérez',
      email: 'demo.cliente@reserva.cl',
      password_hash: await bcrypt.hash(clave, 10),
    },
  });
  if (await prisma.reserva.count({ where: { cliente_id: cliente.id } })) return;

  const empresa = await prisma.empresa.findUniqueOrThrow({
    where: { rut: empresasDemo[0].rutEmpresa },
  });
  const lugar =
    (await prisma.lugarTuristico.findFirst({ where: { empresa_id: empresa.id } })) ??
    (await prisma.lugarTuristico.create({
      data: {
        empresa_id: empresa.id,
        nombre: 'Base Volcán Villarrica',
        descripcion: 'Punto de partida de las excursiones al volcán.',
        direccion: empresa.direccion ?? 'Sin dirección',
        ciudad: empresa.ciudad,
        capacidad: 20,
      },
    }));
  const servicio =
    (await prisma.servicio.findFirst({ where: { lugar_id: lugar.id } })) ??
    (await prisma.servicio.create({
      data: {
        lugar_id: lugar.id,
        nombre: 'Ascenso guiado al volcán',
        tipo: 'Aventura',
        descripcion: 'Ascenso de día completo con guía y equipo.',
        duracion_minutos: 480,
        precio: 95000,
      },
    }));

  const ejemplos = [
    { dias: 7, estado: 'pendiente', motivo_rechazo: null },
    { dias: 14, estado: 'aceptada', motivo_rechazo: null },
    {
      dias: 21,
      estado: 'rechazada',
      motivo_rechazo: 'Ese día el volcán estará cerrado por pronóstico de viento fuerte.',
    },
  ] as const;

  for (const e of ejemplos) {
    const fecha = new Date(new Date().toISOString().slice(0, 10));
    fecha.setUTCDate(fecha.getUTCDate() + e.dias);
    const bloque = await prisma.bloqueHorario.upsert({
      where: {
        servicio_id_fecha_hora_inicio: { servicio_id: servicio.id, fecha, hora_inicio: '09:00' },
      },
      update: {},
      create: {
        servicio_id: servicio.id,
        fecha,
        hora_inicio: '09:00',
        hora_fin: '17:00',
        cupos_totales: 10,
        // Pendientes y aceptadas ocupan cupos
        cupos_disponibles: e.estado === 'rechazada' ? 10 : 8,
      },
    });
    await prisma.reserva.create({
      data: {
        cliente_id: cliente.id,
        bloque_id: bloque.id,
        cantidad_personas: 2,
        estado: e.estado,
        motivo_rechazo: e.motivo_rechazo,
        fecha_respuesta: e.estado === 'pendiente' ? null : new Date(),
      },
    });
  }
  console.log(`Demo: reservas de ejemplo para ${cliente.email}.`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
