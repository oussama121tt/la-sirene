-- Notification "nouvelle commande" (4.3) : AdminNotification peut maintenant
-- porter sur une commande plutôt qu'une variante.
ALTER TYPE "NotificationType" ADD VALUE 'NEW_ORDER';

ALTER TABLE "AdminNotification" ALTER COLUMN "variantId" DROP NOT NULL;
ALTER TABLE "AdminNotification" ADD COLUMN "orderId" TEXT;

ALTER TABLE "AdminNotification"
  ADD CONSTRAINT "AdminNotification_orderId_fkey"
  FOREIGN KEY ("orderId") REFERENCES "Order"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "AdminNotification_orderId_idx" ON "AdminNotification"("orderId");
