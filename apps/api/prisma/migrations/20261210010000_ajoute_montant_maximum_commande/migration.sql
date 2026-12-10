-- Anti-abus (4.3) : montant maximum configurable, au-delà duquel la commande est refusée.
ALTER TABLE "ShopSettings" ADD COLUMN "maxOrderAmount" DECIMAL(12,3);
