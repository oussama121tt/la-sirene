-- CreateTable
CREATE TABLE "ProductBestseller" (
    "productId" TEXT NOT NULL,
    "units" INTEGER NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ProductBestseller_pkey" PRIMARY KEY ("productId")
);

-- CreateIndex
CREATE INDEX "ProductBestseller_units_idx" ON "ProductBestseller"("units");

-- AddForeignKey
ALTER TABLE "ProductBestseller" ADD CONSTRAINT "ProductBestseller_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
