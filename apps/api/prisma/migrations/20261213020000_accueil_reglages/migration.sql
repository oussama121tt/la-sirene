-- Bannière de l'accueil et réseaux sociaux : vides = valeurs par défaut / masqués.
ALTER TABLE "ShopSettings"
  ADD COLUMN "heroTitle" TEXT,
  ADD COLUMN "heroSlogan" TEXT,
  ADD COLUMN "heroText" TEXT,
  ADD COLUMN "heroCtaLabel" TEXT,
  ADD COLUMN "heroCtaHref" TEXT,
  ADD COLUMN "socialFacebook" TEXT,
  ADD COLUMN "socialInstagram" TEXT,
  ADD COLUMN "socialTiktok" TEXT;
