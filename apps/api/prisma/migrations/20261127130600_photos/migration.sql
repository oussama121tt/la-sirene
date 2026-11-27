-- DropIndex
DROP INDEX "ProductImage_productId_idx";

-- AlterTable : renommage, pour ne perdre aucune valeur.
ALTER TABLE "Category" RENAME COLUMN "imageUrl" TO "imageKey";

-- AlterTable
ALTER TABLE "ProductImage" DROP COLUMN "url",
ADD COLUMN     "height" INTEGER NOT NULL,
ADD COLUMN     "storageKey" TEXT NOT NULL,
ADD COLUMN     "width" INTEGER NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "ProductImage_storageKey_key" ON "ProductImage"("storageKey");

-- CreateIndex
CREATE INDEX "ProductImage_productId_position_idx" ON "ProductImage"("productId", "position");
