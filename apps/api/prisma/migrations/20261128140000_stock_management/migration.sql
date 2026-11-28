CREATE TYPE "StockAdjustmentReason" AS ENUM ('INITIAL', 'INVENTORY', 'BREAKAGE', 'LOSS', 'ENTRY_ERROR', 'OTHER');
CREATE TYPE "NotificationType" AS ENUM ('LOW_STOCK', 'OUT_OF_STOCK');
CREATE TYPE "DeliveryStatus" AS ENUM ('PENDING', 'SENT', 'FAILED');

ALTER TABLE "ProductVariant" ADD COLUMN "outOfStockNotifiedAt" TIMESTAMPTZ(3);
CREATE INDEX "ProductVariant_stock_idx" ON "ProductVariant"("stock");

-- Mouvements déjà présents : « quantity » devient « delta », sans perte.
ALTER TABLE "StockMovement" RENAME COLUMN "quantity" TO "delta";
ALTER TABLE "StockMovement"
  ADD COLUMN "stockBefore" INTEGER,
  ADD COLUMN "stockAfter" INTEGER,
  ADD COLUMN "motif" "StockAdjustmentReason",
  ADD COLUMN "reference" TEXT,
  ADD COLUMN "costPrice" DECIMAL(12,3),
  ADD COLUMN "operationId" TEXT;

-- Stock avant et après, reconstitués à rebours depuis le stock actuel.
UPDATE "StockMovement" m SET
  "stockAfter" = ranked.after,
  "stockBefore" = ranked.after - m.delta
FROM (
  SELECT s.id, v.stock - COALESCE(SUM(s.delta) OVER (
    PARTITION BY s."variantId" ORDER BY s."createdAt" DESC, s.id DESC
    ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING), 0) AS after
  FROM "StockMovement" s JOIN "ProductVariant" v ON v.id = s."variantId"
) ranked
WHERE m.id = ranked.id;

UPDATE "StockMovement" SET "motif" = 'INITIAL'
WHERE "reason" = 'ADJUSTMENT' AND "note" = 'Stock initial';

ALTER TABLE "StockMovement"
  ALTER COLUMN "stockBefore" SET NOT NULL,
  ALTER COLUMN "stockAfter" SET NOT NULL;

CREATE TABLE "StockOperation" (
  "id" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "actorId" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "payloadHash" TEXT NOT NULL,
  "result" JSONB,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StockOperation_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "StockOperation_key_key" ON "StockOperation"("key");

CREATE TABLE "AdminNotification" (
  "id" TEXT NOT NULL,
  "type" "NotificationType" NOT NULL,
  "variantId" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "readAt" TIMESTAMPTZ(3),
  "delivery" "DeliveryStatus" NOT NULL DEFAULT 'PENDING',
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AdminNotification_pkey" PRIMARY KEY ("id")
);

DROP INDEX "StockMovement_variantId_idx";
CREATE INDEX "StockMovement_variantId_createdAt_idx" ON "StockMovement"("variantId", "createdAt");
CREATE INDEX "StockMovement_createdAt_idx" ON "StockMovement"("createdAt");
CREATE INDEX "StockMovement_reason_createdAt_idx" ON "StockMovement"("reason", "createdAt");
CREATE INDEX "StockMovement_operationId_idx" ON "StockMovement"("operationId");
CREATE INDEX "AdminNotification_readAt_createdAt_idx" ON "AdminNotification"("readAt", "createdAt");
CREATE INDEX "AdminNotification_variantId_idx" ON "AdminNotification"("variantId");

ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_operationId_fkey"
  FOREIGN KEY ("operationId") REFERENCES "StockOperation"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AdminNotification" ADD CONSTRAINT "AdminNotification_variantId_fkey"
  FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
