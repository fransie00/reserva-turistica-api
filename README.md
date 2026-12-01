# Reserva Turística API

API backend de **Explora**, una plataforma para reservar experiencias turísticas. Conecta a **clientes (turistas)** con **empresas turísticas** y permite moderar el sistema con un rol **admin**. El frontend está en el repositorio `reservas-turisticas-web`.

## 1. Flujo principal

1. **Catálogo público:** lugares turísticos de empresas verificadas, con sus servicios y salidas disponibles.
2. **Autenticación y roles:** registro e inicio de sesión con JWT y tres roles: `admin`, `empresa` y `cliente`. Incluye recuperación de contraseña por correo.
3. **Oferta de la empresa:** la empresa registra su perfil, sus lugares (con fotos), sus servicios y sus horarios reutilizables. Los horarios se aplican a fechas concretas y generan bloques con cupos.
4. **Reserva del cliente:** el cliente elige una salida e indica cantidad de personas y acompañantes.
5. **Respuesta de la empresa:** acepta (descuenta cupos) o rechaza (con motivo) cada solicitud.
6. **Moderación:** el admin verifica o revoca empresas; solo las verificadas aparecen en el catálogo.

## 2. Stack

- **NestJS 12** (TypeScript, ESM) sobre Node 22
- **PostgreSQL 16** con **Prisma 7** (adaptador `pg`)
- **JWT + Passport**, contraseñas con `bcrypt`, validación con `class-validator`
- **@nestjs/throttler** para limitar intentos de login y recuperación
- **Cloudinary** (opcional) o carpeta `uploads/` para las fotos; `sharp` procesa las imágenes
- **Vitest** para pruebas, **oxlint** y **prettier** para calidad de código
- **pnpm** (versión fijada en `package.json`), **Docker** y **docker-compose**

## 3. Puesta en marcha

Requisitos: Node 22, pnpm y Docker.

```bash
pnpm install
cp .env.example .env        # completa POSTGRES_PASSWORD, DATABASE_URL y JWT_SECRET
make db                     # levanta solo PostgreSQL
pnpm prisma:generate        # genera el cliente de Prisma en src/generated
pnpm prisma migrate deploy  # aplica las migraciones
pnpm prisma:seed            # crea los roles y el admin si hay credenciales
pnpm start:dev              # http://localhost:3000
```

Para correr todo en contenedores (base de datos y API):

```bash
make up      # levanta servicios; `make` lista el resto de atajos
make build   # reconstruye la API tras cambiar código
```

Al arrancar, el contenedor aplica las migraciones pendientes, siembra los roles (idempotente) y lanza la API. Corre sin privilegios de root.

### Scripts

| Comando | Descripción |
| --- | --- |
| `pnpm start:dev` | Desarrollo con recarga |
| `pnpm build` / `pnpm start:prod` | Compila y ejecuta `dist/main` |
| `pnpm test` / `pnpm test:cov` | Pruebas unitarias / con cobertura |
| `pnpm test:e2e` | Pruebas e2e |
| `pnpm lint` / `pnpm format` | oxlint / prettier |
| `pnpm prisma:migrate` | Crea y aplica una migración en desarrollo |
| `pnpm prisma:studio` | Explorador visual de la base |

## 4. Variables de entorno

Todas se documentan en `.env.example`. Las principales:

| Variable | Obligatoria | Uso |
| --- | --- | --- |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Sí (Docker) | Crean la base en docker-compose. La clave solo con letras y números |
| `DATABASE_URL` | Sí | Conexión de Prisma fuera de Docker |
| `JWT_SECRET` | Sí | Secreto propio de cada entorno (`openssl rand -base64 48`) |
| `JWT_EXPIRES_IN` | No | Vigencia del token (por defecto `1d`) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_RUT`, `ADMIN_NOMBRE` | No | Crean el primer administrador si están todos definidos |
| `SMTP_USER`, `SMTP_PASS` | No | Correo de recuperación (SMTP de Google, con contraseña de aplicación) |
| `WEB_URL` | No | URL pública de la web, usada en el enlace del correo (por defecto `http://localhost:3001`) |
| `CLOUDINARY_URL` | No | `cloudinary://API_KEY:API_SECRET@CLOUD_NAME`. Vacío guarda las fotos en `uploads/` |
| `SEED_DEMO_DATA`, `DEMO_PASSWORD` | No | Empresas de ejemplo, solo en desarrollo |

Nunca subas `.env` al repositorio.

## 5. Modelo de datos

Definido en `prisma/schema.prisma`, con migraciones en `prisma/migrations/`.

- `Rol` y `Usuario`: cuentas con `rut` único y rol (`admin`, `empresa`, `cliente`).
- `Empresa`: perfil comercial 1:1 con un usuario; `verificada` controla su aparición en el catálogo.
- `LugarTuristico` e `ImagenLugar`: lugares de la empresa con hasta 5 fotos.
- `Servicio`: actividad de un lugar. Estados: `disponible`, `pausado`, `cancelado`.
- `Horario` y `AplicacionHorario`: plantillas de salidas por día de la semana, reutilizables y aplicables a un rango de fechas.
- `BloqueHorario`: salida concreta con fecha, hora y cupos. Estados: `disponible`, `completo`, `cerrado`.
- `Reserva` y `Acompanante`: solicitud del cliente sobre un bloque. Estados: `pendiente`, `aceptada`, `rechazada`, `cancelada`.
- `TokenRecuperacion`: tokens de un solo uso para restablecer la contraseña.

## 6. Endpoints

Sin prefijo global. Salvo los marcados como públicos, requieren `Authorization: Bearer <token>`.

| Módulo | Rutas | Acceso |
| --- | --- | --- |
| `auth` | `POST /auth/register`, `login`, `logout`, `olvide-password`, `restablecer-password`; `GET/PATCH /auth/profile` | Público (profile y logout con sesión) |
| `lugares` | `GET /lugares`, `/lugares/tipos`, `/lugares/:id` | Catálogo público |
| `lugares` | `GET /lugares/mios`, `POST`, `PUT /:id`, `DELETE /:id` | `empresa` |
| `lugares` | `GET /lugares/:id/disponibilidad` | `cliente` |
| `empresas` | `GET /empresas`, `/empresas/:id` | Público (solo verificadas) |
| `empresas` | `GET/PUT /empresas/mi-empresa` | `empresa` |
| `empresas` | `GET /empresas/admin/todas`, `PATCH /empresas/:id/verificacion` | `admin` |
| `servicios` | `GET /servicios/mios`, `POST`, `PUT /:id`, `PATCH /:id/estado` | `empresa` |
| `horarios` | `GET /horarios/mios`, `sueltas`, `resumen`; `POST`, `PUT /:id`, `POST /:id/aplicar`, `POST /:id/eliminar`, `GET /:id/impacto` | `empresa` |
| `bloques` | `GET /bloques/mios`, `PATCH /bloques/:id/estado` | `empresa` |
| `reservas` | `GET /reservas/mias`, `POST /reservas` | `cliente` |
| `solicitudes` | `GET /solicitudes`, `PATCH /:id/aceptar`, `PATCH /:id/rechazar` | `empresa` |

## 7. Reglas de negocio clave

- El catálogo solo muestra empresas con `verificada = true`; si se revoca la verificación, sus fotos dejan de servirse.
- Toda reserva nace `pendiente`. Aceptar descuenta cupos (el bloque pasa a `completo` al llegar a 0); rechazar exige un motivo.
- Un cliente puede reservar como máximo 5 cupos por salida.
- Una empresa solo gestiona sus propios lugares, servicios, horarios y solicitudes; un cliente solo ve sus reservas.
- El RUT chileno se valida con su dígito verificador, y los teléfonos y contraseñas siguen una política definida en `src/common`.

## 8. Seguridad

El código referencia la lista **OWASP Top 10 2017** en sus comentarios. Medidas implementadas: cabeceras HTTP de seguridad, limitación de intentos de login, política de contraseñas, secreto JWT obligatorio, cierre de sesión que invalida el token, validación y saneamiento de entradas, registro de eventos y rechazos, manejo de errores sin filtrar detalles, contenedor sin root y dependencias fijadas con lockfile. Las pruebas de `src/seguridad/` verifican varias de ellas.

## 9. Estructura

```
src/
  auth/ empresas/ lugares/ servicios/ disponibilidad/ reservas/   módulos de negocio
  seguridad/   cabeceras, registro de eventos y pruebas de seguridad
  common/      validadores, pipes y utilidades (RUT, teléfono, contraseña)
  prisma/      PrismaService
  generated/   cliente de Prisma (se genera con pnpm prisma:generate)
prisma/        schema.prisma, migraciones y seed
test/          pruebas e2e
```

## 10. Convenciones

- Una carpeta por módulo (`controller`, `service`, `dto`, guards). Los tests unitarios van junto al código como `*.spec.ts`.
- Proyecto ESM: los imports relativos terminan en `.js`.
- Valida entradas con DTOs y respeta los nombres de entidades y estados de este documento antes de cambiar el esquema.
- Un fix o feature por rama; los commits y PR los gestiona cada desarrollador.
