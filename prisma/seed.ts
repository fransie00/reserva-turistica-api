import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcrypt';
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
  if (process.env.SEED_DEMO_DATA === 'true') await sembrarDemo();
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
  if (ADMIN_PASSWORD.length < 8) {
    throw new Error('ADMIN_PASSWORD debe tener al menos 8 caracteres');
  }

  const email = ADMIN_EMAIL.trim().toLowerCase();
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
 * Crea cuentas `empresa` de demostración (contraseña: DEMO_PASSWORD o "demo12345") con su empresa ya verificada.
 * Es idempotente: no pisa lo que ya existe.
 */
async function sembrarDemo(): Promise<void> {
  const rol = await prisma.rol.findUniqueOrThrow({ where: { nombre: RolNombre.empresa } });
  const password_hash = await bcrypt.hash(process.env.DEMO_PASSWORD ?? 'demo12345', 10);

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

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
