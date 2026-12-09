-- CreateTable
CREATE TABLE "HeroImage" (
    "slot" INTEGER NOT NULL,
    "imageKey" TEXT NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "HeroImage_pkey" PRIMARY KEY ("slot")
);

-- Trois emplacements au plus, numérotés de 1 à 3.
ALTER TABLE "HeroImage" ADD CONSTRAINT "HeroImage_slot_check" CHECK ("slot" BETWEEN 1 AND 3);
