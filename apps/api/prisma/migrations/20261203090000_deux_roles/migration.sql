-- Deux rôles seulement : ADMIN et EMPLOYE. Catalogue, préparation et support
-- deviennent tous EMPLOYE (les comptes existants gardent leur accès au travail
-- courant, sans les réglages ni les prix d'achat).
ALTER TYPE "AdminRole" RENAME TO "AdminRole_old";
CREATE TYPE "AdminRole" AS ENUM ('ADMIN', 'EMPLOYE');
ALTER TABLE "AdminUser"
  ALTER COLUMN "role" TYPE "AdminRole"
  USING (CASE WHEN "role"::text = 'ADMIN' THEN 'ADMIN' ELSE 'EMPLOYE' END)::"AdminRole";
DROP TYPE "AdminRole_old";
