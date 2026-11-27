-- Renommage : les lignes existantes gardent leur valeur, sans perte.
ALTER TYPE "Availability" RENAME VALUE 'IN_STOCK' TO 'OUT_OF_STOCK';

-- Numéro de produit (SERIAL : séquence « Product_number_seq »). Les produits
-- déjà présents sont numérotés au passage ; leurs SKU ne changent pas.
ALTER TABLE "Product" ADD COLUMN "number" SERIAL NOT NULL;
CREATE UNIQUE INDEX "Product_number_key" ON "Product"("number");
