-- CreateEnum
CREATE TYPE "EstadoBloque" AS ENUM ('disponible', 'completo', 'cerrado');

-- CreateEnum
CREATE TYPE "EstadoReserva" AS ENUM ('pendiente', 'aceptada', 'rechazada', 'cancelada');

-- CreateTable
CREATE TABLE "bloques_horarios" (
    "id" SERIAL NOT NULL,
    "servicio_id" INTEGER NOT NULL,
    "fecha" DATE NOT NULL,
    "hora_inicio" TEXT NOT NULL,
    "hora_fin" TEXT NOT NULL,
    "cupos_totales" INTEGER NOT NULL,
    "cupos_disponibles" INTEGER NOT NULL,
    "estado" "EstadoBloque" NOT NULL DEFAULT 'disponible',

    CONSTRAINT "bloques_horarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reservas" (
    "id" SERIAL NOT NULL,
    "cliente_id" INTEGER NOT NULL,
    "bloque_id" INTEGER NOT NULL,
    "cantidad_personas" INTEGER NOT NULL,
    "notas" TEXT,
    "estado" "EstadoReserva" NOT NULL DEFAULT 'pendiente',
    "motivo_rechazo" TEXT,
    "fecha_solicitud" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_respuesta" TIMESTAMP(3),

    CONSTRAINT "reservas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "bloques_horarios_servicio_id_fecha_hora_inicio_key" ON "bloques_horarios"("servicio_id", "fecha", "hora_inicio");

-- CreateIndex
CREATE INDEX "reservas_cliente_id_fecha_solicitud_idx" ON "reservas"("cliente_id", "fecha_solicitud");

-- CreateIndex
CREATE INDEX "reservas_bloque_id_idx" ON "reservas"("bloque_id");

-- AddForeignKey
ALTER TABLE "bloques_horarios" ADD CONSTRAINT "bloques_horarios_servicio_id_fkey" FOREIGN KEY ("servicio_id") REFERENCES "servicios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservas" ADD CONSTRAINT "reservas_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservas" ADD CONSTRAINT "reservas_bloque_id_fkey" FOREIGN KEY ("bloque_id") REFERENCES "bloques_horarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
