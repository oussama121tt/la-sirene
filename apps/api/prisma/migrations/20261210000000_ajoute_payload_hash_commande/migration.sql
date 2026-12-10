-- Détecte une même clé Idempotency-Key réutilisée pour une commande différente.
ALTER TABLE "Order" ADD COLUMN "payloadHash" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Order" ALTER COLUMN "payloadHash" DROP DEFAULT;
