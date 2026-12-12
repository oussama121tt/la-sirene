-- CreateTable
CREATE TABLE "Universe" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "intro" TEXT,
    "imageKey" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Universe_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Universe_slug_key" ON "Universe"("slug");
CREATE INDEX "Universe_position_idx" ON "Universe"("position");

-- AlterTable
ALTER TABLE "Category" ADD COLUMN "universeId" TEXT;

-- CreateIndex
CREATE INDEX "Category_universeId_position_idx" ON "Category"("universeId", "position");

-- AddForeignKey
ALTER TABLE "Category" ADD CONSTRAINT "Category_universeId_fkey" FOREIGN KEY ("universeId") REFERENCES "Universe"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Pêche existe d'office (identifiant fixe) : toutes les familles et techniques
-- actuelles lui appartiennent.
INSERT INTO "Universe" ("id", "name", "slug", "position", "updatedAt")
VALUES ('universe-peche', 'Pêche', 'peche', 0, CURRENT_TIMESTAMP)
ON CONFLICT DO NOTHING;

UPDATE "Category" SET "universeId" = 'universe-peche' WHERE "parentId" IS NULL;
