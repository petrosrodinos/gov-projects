-- Saving consultations reuses the opportunity tracking table instead of adding a new one:
-- a row now targets either an opportunity or a consultation.

-- AlterTable
ALTER TABLE "opportunity_trackings" ALTER COLUMN "opportunity_id" DROP NOT NULL,
ADD COLUMN     "consultation_id" TEXT;

-- CreateIndex
CREATE INDEX "opportunity_trackings_consultation_id_idx" ON "opportunity_trackings"("consultation_id");

-- CreateIndex
CREATE UNIQUE INDEX "opportunity_trackings_organization_id_consultation_id_key" ON "opportunity_trackings"("organization_id", "consultation_id");

-- AddForeignKey
ALTER TABLE "opportunity_trackings" ADD CONSTRAINT "opportunity_trackings_consultation_id_fkey" FOREIGN KEY ("consultation_id") REFERENCES "consultations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Exactly one target per row (Prisma does not model CHECK constraints, so it is added here).
ALTER TABLE "opportunity_trackings" ADD CONSTRAINT "opportunity_trackings_one_target_chk" CHECK (("opportunity_id" IS NULL) <> ("consultation_id" IS NULL));
