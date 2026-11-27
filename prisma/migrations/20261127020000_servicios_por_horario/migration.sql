-- CreateTable
CREATE TABLE "_HorarioToServicio" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL,

    CONSTRAINT "_HorarioToServicio_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "_HorarioToServicio_B_index" ON "_HorarioToServicio"("B");

-- AddForeignKey
ALTER TABLE "_HorarioToServicio" ADD CONSTRAINT "_HorarioToServicio_A_fkey" FOREIGN KEY ("A") REFERENCES "horarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_HorarioToServicio" ADD CONSTRAINT "_HorarioToServicio_B_fkey" FOREIGN KEY ("B") REFERENCES "servicios"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Los horarios ya aplicados quedan asignados a esos servicios.
INSERT INTO "_HorarioToServicio" ("A", "B")
SELECT DISTINCT "horario_id", "servicio_id" FROM "aplicaciones_horario";
