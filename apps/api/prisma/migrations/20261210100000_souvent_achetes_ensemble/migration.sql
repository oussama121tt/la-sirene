-- CreateTable
CREATE TABLE "ProductAssociation" (
    "productId" TEXT NOT NULL,
    "relatedProductId" TEXT NOT NULL,
    "score" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ProductAssociation_pkey" PRIMARY KEY ("productId","relatedProductId")
);

-- CreateIndex
CREATE INDEX "ProductAssociation_relatedProductId_idx" ON "ProductAssociation"("relatedProductId");

-- AddForeignKey
ALTER TABLE "ProductAssociation" ADD CONSTRAINT "ProductAssociation_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductAssociation" ADD CONSTRAINT "ProductAssociation_relatedProductId_fkey" FOREIGN KEY ("relatedProductId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
