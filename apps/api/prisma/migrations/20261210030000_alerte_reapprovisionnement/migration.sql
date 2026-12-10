-- Alerte de réapprovisionnement (4.3) : un client est prévenu par e-mail
-- (jamais SMS) quand une variante en rupture revient en stock.
CREATE TABLE "RestockAlert" (
  "id" TEXT NOT NULL,
  "variantId" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
  CONSTRAINT "RestockAlert_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "RestockAlert_variantId_email_key" ON "RestockAlert"("variantId", "email");
CREATE INDEX "RestockAlert_email_idx" ON "RestockAlert"("email");

ALTER TABLE "RestockAlert"
  ADD CONSTRAINT "RestockAlert_variantId_fkey"
  FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
