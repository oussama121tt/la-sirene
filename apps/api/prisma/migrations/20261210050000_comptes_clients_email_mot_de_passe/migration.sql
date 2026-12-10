-- Correction de conception (4.4) : le compte client doit être par e-mail et
-- mot de passe (argon2id, comme AdminUser), pas par téléphone et SMS — voir
-- docs/journal-session.md. Aucune donnée réelle n'existe encore dans ces
-- tables (fonctionnalité non publiée) : migration directe, sans conversion.

-- Fonctionnalité non publiée : vider les tables plutôt que convertir des
-- lignes qui n'ont jamais servi de données réelles (téléphone seul, sans
-- e-mail ni mot de passe, désormais invalide).
TRUNCATE TABLE "CustomerSession", "CustomerAddress", "Customer" CASCADE;

DROP TABLE IF EXISTS "OtpCode";

DROP INDEX IF EXISTS "Customer_phone_key";
DROP INDEX IF EXISTS "Customer_email_key";

ALTER TABLE "Customer"
  ALTER COLUMN "phone" DROP NOT NULL,
  ALTER COLUMN "email" SET NOT NULL,
  ALTER COLUMN "fullName" SET NOT NULL,
  ADD COLUMN "passwordHash" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "emailVerifiedAt" TIMESTAMPTZ(3),
  ADD COLUMN "failedLoginCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "lockedUntil" TIMESTAMPTZ(3),
  ADD COLUMN "lastLoginAt" TIMESTAMPTZ(3);

ALTER TABLE "Customer" ALTER COLUMN "passwordHash" DROP DEFAULT;

CREATE UNIQUE INDEX "Customer_email_key" ON "Customer"("email");

CREATE TYPE "EmailCodePurpose" AS ENUM ('SIGNUP', 'EMAIL_CHANGE');

CREATE TABLE "EmailCode" (
  "id" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "purpose" "EmailCodePurpose" NOT NULL,
  "customerId" TEXT,
  "codeHash" TEXT NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "expiresAt" TIMESTAMPTZ(3) NOT NULL,
  "consumedAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
  CONSTRAINT "EmailCode_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "EmailCode_email_purpose_createdAt_idx" ON "EmailCode"("email", "purpose", "createdAt");

CREATE TABLE "PasswordResetToken" (
  "id" TEXT NOT NULL,
  "customerId" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMPTZ(3) NOT NULL,
  "consumedAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
  CONSTRAINT "PasswordResetToken_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PasswordResetToken_tokenHash_key" ON "PasswordResetToken"("tokenHash");
CREATE INDEX "PasswordResetToken_customerId_idx" ON "PasswordResetToken"("customerId");

ALTER TABLE "PasswordResetToken"
  ADD CONSTRAINT "PasswordResetToken_customerId_fkey"
  FOREIGN KEY ("customerId") REFERENCES "Customer"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "WishlistItem" (
  "id" TEXT NOT NULL,
  "customerId" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
  CONSTRAINT "WishlistItem_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "WishlistItem_customerId_productId_key" ON "WishlistItem"("customerId", "productId");
CREATE INDEX "WishlistItem_productId_idx" ON "WishlistItem"("productId");

ALTER TABLE "WishlistItem"
  ADD CONSTRAINT "WishlistItem_customerId_fkey"
  FOREIGN KEY ("customerId") REFERENCES "Customer"("id")
  ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "WishlistItem_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "Product"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
