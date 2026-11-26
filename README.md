# Reserva Turística API (MVP)

API backend desarrollada con **NestJS** para una plataforma de agendamiento de citas y actividades en lugares turísticos. Conecta a **clientes (turistas)** con **empresas turísticas** y permite la administración/moderación del sistema mediante un rol **admin**.

## 1. Propósito del Proyecto (MVP)

El sistema resuelve el agendamiento de horas o cupos turísticos bajo el siguiente flujo principal:

1. **Landing / Catálogo público:** Muestra empresas verificadas, sus servicios activos y los bloques horarios disponibles.
2. **Autenticación y roles:** Gestiona acceso mediante inicio de sesión y roles iniciales: `admin`, `empresa` y `cliente`.
3. **Gestión de oferta por empresa:** Las empresas se registran, configuran su perfil y servicios, y publican bloques horarios con cupos.
4. **Solicitud de cita por cliente:** Los clientes consultan horarios disponibles y solicitan una reserva (indicando cantidad de personas y notas opcionales).
5. **Confirmación o rechazo por empresa:** La empresa revisa sus solicitudes pendientes y las **acepta** (descontando cupos) o **rechaza** (indicando motivo), generando avisos/notificaciones al cliente.
6. **Historiales y control:**
   - El **cliente** consulta el historial de sus reservas y sus estados.
   - La **empresa** visualiza los clientes que han reservado y el detalle de cada cita.
   - El **admin** gestiona usuarios/empresas (como la verificación para aparecer en la landing).

## 2. Stack Tecnológico

- **Framework:** NestJS (TypeScript)
- **Gestor de paquetes:** pnpm
- **Base de datos:** PostgreSQL (modelada en 3FN; ver esquema DBML en la documentación del proyecto)
- **Autenticación:** JWT + Guards/Decorators por rol (a implementar)

## 3. Modelo de Datos de Referencia

Entidades principales del MVP:

- `roles`: `admin`, `empresa`, `cliente`.
- `usuarios`: cuentas de acceso, `rut` (único), datos básicos (`nombre_completo`, `email`, `telefono`), `rol_id`, estado `activo`.
- `empresas`: perfil comercial vinculado 1:1 a `usuarios`, `rut` de la empresa (único), datos de ubicación/categoría, `verificada` (aprobación para landing).
- `servicios`: experiencias o actividades de cada empresa (`duracion_minutos`, `precio`, `activo`).
- `bloques_horarios`: disponibilidad por fecha, rango horario, `cupos_totales`, `cupos_disponibles` y `estado` (`disponible`, `completo`, `cerrado`).
- `reservas`: solicitudes de clientes sobre un bloque (`pendiente`, `aceptada`, `rechazada`, `cancelada`), `motivo_rechazo`, `fecha_solicitud`, `fecha_respuesta`.
- `notificaciones`: avisos internos para clientes y empresas ante cambios o nuevas solicitudes.

## 4. Alcance a Implementar en la API

### Módulos sugeridos
- `auth`: registro, login, validación de formato/unicidad de `rut`, hashing de contraseñas, emisión/validación de JWT y perfil actual.
- `usuarios` y `roles`: gestión de cuentas, asignación de roles y activación/desactivación.
- `empresas`: creación/edición de perfil de empresa (incluyendo su `rut` comercial), listado público de verificadas para la landing y verificación por `admin`.
- `servicios`: CRUD de servicios turísticos asociados a una empresa.
- `bloques-horarios`: publicación y gestión de disponibilidad, fechas, horas y cupos.
- `reservas`: creación de solicitud por `cliente`, consulta de historial del cliente, consulta de agenda/reservas de la `empresa`, y aceptación/rechazo por `empresa`.
- `notificaciones`: consulta y marcado de lectura de avisos generados por el flujo de reservas.

### Reglas de negocio clave
- **Landing pública:** Solo exponer empresas con `verificada = true`, servicios activos y bloques disponibles con fecha actual o futura.
- **Identificación por RUT:** Tanto `usuarios` como `empresas` cuentan con campo `rut` único (distinguiendo el RUT personal del representante/cliente y el RUT comercial de la empresa).
- **Estado inicial de reserva:** Toda nueva solicitud nace en `pendiente` y notifica a la empresa.
- **Aceptar reserva:** Cambia estado a `aceptada`, registra `fecha_respuesta`, descuenta `cupos_disponibles` en el bloque (marcando `completo` si llega a `0`) y notifica al cliente.
- **Rechazar reserva:** Cambia estado a `rechazada`, exige/registra `motivo_rechazo`, registra `fecha_respuesta` y notifica al cliente.
- **Autorización por rol:** Proteger endpoints según `admin`, `empresa` o `cliente`, asegurando que una empresa solo gestione sus propios servicios, bloques y reservas, y un cliente solo vea/gestione las suyas.

## 5. Puesta en Marcha

```bash
# Instalar dependencias
pnpm install

# Levantar en modo desarrollo
pnpm start:dev
```

## 6. Convenciones para Desarrollo y Asistencia con IA

- Mantener separación clara de responsabilidades por módulo en NestJS (`controller`, `service`, DTOs, entidades/repositorios, guards).
- Validar entradas con DTOs y `ValidationPipe` (incluyendo formato válido de RUT chileno).
- Respetar los nombres de entidades, estados y reglas de negocio definidos en este documento antes de proponer cambios de esquema.

# cambio de prueba
# prueba 2 