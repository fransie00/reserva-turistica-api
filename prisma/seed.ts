import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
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
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
