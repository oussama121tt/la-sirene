-- AlterTable
ALTER TABLE "Order" ADD COLUMN "clientRequestId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Order_clientRequestId_key" ON "Order"("clientRequestId");

-- Rend la colonne obligatoire : pas de ligne existante (table vide avant cette migration).
ALTER TABLE "Order" ALTER COLUMN "clientRequestId" SET NOT NULL;
