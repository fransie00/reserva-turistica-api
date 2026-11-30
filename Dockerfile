# Etapa 1: Construcción (Build)
FROM node:22-alpine AS builder

WORKDIR /app

# Manifiestos, lockfile y permisos de build scripts de pnpm (bcrypt, prisma, esbuild)
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# Instala la versión de pnpm fijada en package.json y verifica su huella (OWASP A9:2017)
RUN corepack enable && corepack install
RUN pnpm install --frozen-lockfile

COPY . .

# Genera el cliente de Prisma (src/generated) antes de compilar.
# La URL es solo un marcador: generate no se conecta a la base.
RUN DATABASE_URL="postgresql://build:build@localhost:5432/build" pnpm prisma generate \
 && pnpm run build

# Etapa 2: Producción / Ejecución
FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
# Necesarios para migrar y sembrar al arrancar
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder /app/src/generated ./src/generated
COPY --from=builder /app/src/common ./src/common

# Sin privilegios de root (OWASP A6:2017). El código queda en solo lectura para este usuario;
# lo único que puede escribir es la carpeta de imágenes subidas.
RUN mkdir -p /app/uploads && chown node:node /app/uploads
USER node

EXPOSE 3000

# Aplica migraciones pendientes, siembra los roles (idempotente) y arranca la API
CMD ["sh", "-c", "./node_modules/.bin/prisma migrate deploy && ./node_modules/.bin/tsx prisma/seed.ts && node dist/main"]
