-- CreateTable
CREATE TABLE "acompanantes" (
    "id" SERIAL NOT NULL,
    "reserva_id" INTEGER NOT NULL,
    "nombre_completo" TEXT NOT NULL,
    "rut" TEXT NOT NULL,

    CONSTRAINT "acompanantes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "acompanantes_reserva_id_idx" ON "acompanantes"("reserva_id");

-- AddForeignKey
ALTER TABLE "acompanantes" ADD CONSTRAINT "acompanantes_reserva_id_fkey" FOREIGN KEY ("reserva_id") REFERENCES "reservas"("id") ON DELETE CASCADE ON UPDATE CASCADE;
