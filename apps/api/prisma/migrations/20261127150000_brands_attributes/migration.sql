-- CreateEnum
CREATE TYPE "AttributeLevel" AS ENUM ('PRODUCT', 'VARIANT');

-- AlterEnum : renommage et ajout, sans perdre de valeur.
ALTER TYPE "AttributeType" RENAME VALUE 'ENUM' TO 'SELECT';
ALTER TYPE "AttributeType" ADD VALUE 'MULTISELECT' AFTER 'SELECT';

-- AlterTable
ALTER TABLE "AttributeDefinition" ADD COLUMN     "decimals" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "level" "AttributeLevel" NOT NULL DEFAULT 'PRODUCT',
ADD COLUMN     "max" DECIMAL(12,3),
ADD COLUMN     "min" DECIMAL(12,3),
ADD COLUMN     "required" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Brand" RENAME COLUMN "logoUrl" TO "logoKey";
ALTER TABLE "Brand" ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "position" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "ProductVariant" ADD COLUMN     "attributes" JSONB NOT NULL DEFAULT '{}';

-- CreateIndex
CREATE INDEX "Brand_position_idx" ON "Brand"("position");
