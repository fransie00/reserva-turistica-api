-- AlterTable
ALTER TABLE "bloques_horarios" ADD COLUMN     "aplicacion_id" INTEGER;

-- CreateTable
CREATE TABLE "horarios" (
    "id" SERIAL NOT NULL,
    "empresa_id" INTEGER NOT NULL,
    "nombre" TEXT NOT NULL,
    "salidas" JSONB NOT NULL,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "horarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "aplicaciones_horario" (
    "id" SERIAL NOT NULL,
    "horario_id" INTEGER NOT NULL,
    "servicio_id" INTEGER NOT NULL,
    "desde" DATE NOT NULL,
    "hasta" DATE NOT NULL,
    "cupos" INTEGER NOT NULL,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "aplicaciones_horario_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "horarios_empresa_id_nombre_key" ON "horarios"("empresa_id", "nombre");

-- CreateIndex
CREATE INDEX "aplicaciones_horario_horario_id_idx" ON "aplicaciones_horario"("horario_id");

-- CreateIndex
CREATE INDEX "aplicaciones_horario_servicio_id_idx" ON "aplicaciones_horario"("servicio_id");

-- CreateIndex
CREATE INDEX "bloques_horarios_aplicacion_id_idx" ON "bloques_horarios"("aplicacion_id");

-- AddForeignKey
ALTER TABLE "bloques_horarios" ADD CONSTRAINT "bloques_horarios_aplicacion_id_fkey" FOREIGN KEY ("aplicacion_id") REFERENCES "aplicaciones_horario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "horarios" ADD CONSTRAINT "horarios_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "aplicaciones_horario" ADD CONSTRAINT "aplicaciones_horario_horario_id_fkey" FOREIGN KEY ("horario_id") REFERENCES "horarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "aplicaciones_horario" ADD CONSTRAINT "aplicaciones_horario_servicio_id_fkey" FOREIGN KEY ("servicio_id") REFERENCES "servicios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

