-- AlterTable
ALTER TABLE "ShopSettings"
  ADD COLUMN "legalName" TEXT,
  ADD COLUMN "taxId" TEXT,
  ADD COLUMN "tradeRegister" TEXT,
  ADD COLUMN "legalEmail" TEXT,
  ADD COLUMN "publisherName" TEXT,
  ADD COLUMN "hostName" TEXT,
  ADD COLUMN "hostAddress" TEXT,
  ADD COLUMN "hostPhone" TEXT,
  ADD COLUMN "returnDelay" TEXT,
  ADD COLUMN "jurisdiction" TEXT,
  ADD COLUMN "retentionOrders" TEXT,
  ADD COLUMN "retentionAccounts" TEXT,
  ADD COLUMN "retentionReviews" TEXT,
  ADD COLUMN "cgvText" TEXT,
  ADD COLUMN "mentionsText" TEXT,
  ADD COLUMN "privacyText" TEXT,
  ADD COLUMN "cookiesText" TEXT;
