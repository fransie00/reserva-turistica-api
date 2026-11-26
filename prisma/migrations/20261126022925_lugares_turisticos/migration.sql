-- CreateTable
CREATE TABLE "lugares_turisticos" (
    "id" SERIAL NOT NULL,
    "empresa_id" INTEGER NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "direccion" TEXT NOT NULL,
    "ciudad" TEXT NOT NULL,
    "capacidad" INTEGER NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lugares_turisticos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "horarios_lugar" (
    "id" SERIAL NOT NULL,
    "lugar_id" INTEGER NOT NULL,
    "dia" INTEGER NOT NULL,
    "apertura" TEXT NOT NULL,
    "cierre" TEXT NOT NULL,

    CONSTRAINT "horarios_lugar_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "imagenes_lugar" (
    "id" SERIAL NOT NULL,
    "lugar_id" INTEGER NOT NULL,
    "archivo" TEXT NOT NULL,

    CONSTRAINT "imagenes_lugar_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "lugares_turisticos_empresa_id_activo_idx" ON "lugares_turisticos"("empresa_id", "activo");

-- CreateIndex
CREATE UNIQUE INDEX "horarios_lugar_lugar_id_dia_key" ON "horarios_lugar"("lugar_id", "dia");

-- CreateIndex
CREATE UNIQUE INDEX "imagenes_lugar_archivo_key" ON "imagenes_lugar"("archivo");

-- CreateIndex
CREATE INDEX "imagenes_lugar_lugar_id_idx" ON "imagenes_lugar"("lugar_id");

-- AddForeignKey
ALTER TABLE "lugares_turisticos" ADD CONSTRAINT "lugares_turisticos_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "horarios_lugar" ADD CONSTRAINT "horarios_lugar_lugar_id_fkey" FOREIGN KEY ("lugar_id") REFERENCES "lugares_turisticos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "imagenes_lugar" ADD CONSTRAINT "imagenes_lugar_lugar_id_fkey" FOREIGN KEY ("lugar_id") REFERENCES "lugares_turisticos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
