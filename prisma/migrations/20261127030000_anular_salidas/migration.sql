-- AlterTable
ALTER TABLE "bloques_horarios" ADD COLUMN     "anulado" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "reservas" ADD COLUMN     "motivo_cancelacion" TEXT;

