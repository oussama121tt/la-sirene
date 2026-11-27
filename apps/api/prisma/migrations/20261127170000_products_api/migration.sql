-- Recherche par fragment de nom, SKU ou code-barres. Extension « de confiance »
-- livrée avec PostgreSQL : aucun droit de super-utilisateur n'est requis.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

DROP INDEX "Product_status_idx";
DROP INDEX "ProductVariant_productId_idx";

ALTER TABLE "Product" ADD COLUMN "searchText" TEXT NOT NULL DEFAULT '',
ADD COLUMN "shortDescription" TEXT,
ALTER COLUMN "brandId" DROP NOT NULL;

ALTER TABLE "ProductVariant" ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "position" INTEGER NOT NULL DEFAULT 0,
ALTER COLUMN "price" DROP NOT NULL;

-- Produits déjà présents : texte de recherche et ordre des variantes.
UPDATE "Product" p SET "searchText" = trim(regexp_replace(translate(replace(replace(lower(concat_ws(' ', p.name, (SELECT string_agg(concat_ws(' ', v.sku, v.ean), ' ') FROM "ProductVariant" v WHERE v."productId" = p.id))), 'œ', 'oe'), 'æ', 'ae'), 'àáâãäåçèéêëìíîïñòóôõöùúûüýÿ', 'aaaaaaceeeeiiiinooooouuuuyy'), '[^a-z0-9]+', ' ', 'g'));

UPDATE "ProductVariant" v SET "position" = ranked.n
FROM (SELECT id, row_number() OVER (PARTITION BY "productId" ORDER BY "createdAt", sku) - 1 AS n FROM "ProductVariant") ranked
WHERE v.id = ranked.id;

CREATE INDEX "Product_status_createdAt_idx" ON "Product"("status", "createdAt");
CREATE INDEX "Product_createdAt_idx" ON "Product"("createdAt");
CREATE INDEX "Product_searchText_idx" ON "Product" USING GIN ("searchText" gin_trgm_ops);
CREATE INDEX "ProductVariant_productId_position_idx" ON "ProductVariant"("productId", "position");
