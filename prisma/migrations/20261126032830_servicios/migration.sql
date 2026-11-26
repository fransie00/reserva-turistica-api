-- CreateEnum
CREATE TYPE "EstadoServicio" AS ENUM ('disponible', 'pausado', 'cancelado');

-- CreateTable
CREATE TABLE "servicios" (
    "id" SERIAL NOT NULL,
    "lugar_id" INTEGER NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "duracion_minutos" INTEGER NOT NULL,
    "precio" INTEGER NOT NULL,
    "estado" "EstadoServicio" NOT NULL DEFAULT 'disponible',
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "servicios_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "servicios_lugar_id_estado_idx" ON "servicios"("lugar_id", "estado");

-- AddForeignKey
ALTER TABLE "servicios" ADD CONSTRAINT "servicios_lugar_id_fkey" FOREIGN KEY ("lugar_id") REFERENCES "lugares_turisticos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
