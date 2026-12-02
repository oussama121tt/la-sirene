-- CreateTable
CREATE TABLE "ShopSettings" (
    "id" TEXT NOT NULL DEFAULT 'shop',
    "name" TEXT NOT NULL DEFAULT 'La Sirène',
    "phone" TEXT,
    "address" TEXT,
    "hours" TEXT,
    "deliveryTimes" TEXT,
    "returnsPolicy" TEXT,
    "about" TEXT,
    "defaultFee" DECIMAL(12,3),
    "freeAbove" DECIMAL(12,3),
    "feePerGovernorate" JSONB,
    "emailOrderReceived" BOOLEAN NOT NULL DEFAULT true,
    "emailOrderShipped" BOOLEAN NOT NULL DEFAULT true,
    "emailOrderCancelled" BOOLEAN NOT NULL DEFAULT true,
    "adminAlertEmail" TEXT,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ShopSettings_pkey" PRIMARY KEY ("id")
);
