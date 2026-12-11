-- Étape 4.9 : agrégat quotidien des ventes, pour le tableau de bord.
CREATE TABLE "DailySales" (
    "day" TEXT NOT NULL,
    "orderCount" INTEGER NOT NULL DEFAULT 0,
    "cancelledCount" INTEGER NOT NULL DEFAULT 0,
    "returnedCount" INTEGER NOT NULL DEFAULT 0,
    "revenue" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "itemsSold" INTEGER NOT NULL DEFAULT 0,
    "couponUsedCount" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "DailySales_pkey" PRIMARY KEY ("day")
);
