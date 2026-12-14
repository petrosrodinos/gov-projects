-- One table for everything an organization saves (opportunities, consultations, awards, contracts).
-- Previously "saved" was a flag on opportunity_trackings (opportunities + consultations only); that flag is moved here.

-- CreateEnum
CREATE TYPE "SavedItemType" AS ENUM ('OPPORTUNITY', 'CONSULTATION', 'AWARD', 'CONTRACT');

-- CreateTable
CREATE TABLE "saved_items" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "item_type" "SavedItemType" NOT NULL,
    "opportunity_id" TEXT,
    "consultation_id" TEXT,
    "award_id" TEXT,
    "contract_id" TEXT,
    "saved_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "saved_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "saved_items_organization_id_item_type_created_at_idx" ON "saved_items"("organization_id", "item_type", "created_at");
CREATE INDEX "saved_items_opportunity_id_idx" ON "saved_items"("opportunity_id");
CREATE INDEX "saved_items_consultation_id_idx" ON "saved_items"("consultation_id");
CREATE INDEX "saved_items_award_id_idx" ON "saved_items"("award_id");
CREATE INDEX "saved_items_contract_id_idx" ON "saved_items"("contract_id");

-- CreateIndex
CREATE UNIQUE INDEX "saved_items_organization_id_opportunity_id_key" ON "saved_items"("organization_id", "opportunity_id");
CREATE UNIQUE INDEX "saved_items_organization_id_consultation_id_key" ON "saved_items"("organization_id", "consultation_id");
CREATE UNIQUE INDEX "saved_items_organization_id_award_id_key" ON "saved_items"("organization_id", "award_id");
CREATE UNIQUE INDEX "saved_items_organization_id_contract_id_key" ON "saved_items"("organization_id", "contract_id");

-- AddForeignKey
ALTER TABLE "saved_items" ADD CONSTRAINT "saved_items_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "saved_items" ADD CONSTRAINT "saved_items_opportunity_id_fkey" FOREIGN KEY ("opportunity_id") REFERENCES "opportunities"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "saved_items" ADD CONSTRAINT "saved_items_consultation_id_fkey" FOREIGN KEY ("consultation_id") REFERENCES "consultations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "saved_items" ADD CONSTRAINT "saved_items_award_id_fkey" FOREIGN KEY ("award_id") REFERENCES "awards"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "saved_items" ADD CONSTRAINT "saved_items_contract_id_fkey" FOREIGN KEY ("contract_id") REFERENCES "contracts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Exactly one target per row, and it must match item_type (Prisma does not model CHECK constraints, so it is added here).
ALTER TABLE "saved_items" ADD CONSTRAINT "saved_items_one_target_chk" CHECK (
    (CASE WHEN "opportunity_id" IS NOT NULL THEN 1 ELSE 0 END
   + CASE WHEN "consultation_id" IS NOT NULL THEN 1 ELSE 0 END
   + CASE WHEN "award_id" IS NOT NULL THEN 1 ELSE 0 END
   + CASE WHEN "contract_id" IS NOT NULL THEN 1 ELSE 0 END) = 1
    AND (
        ("item_type" = 'OPPORTUNITY' AND "opportunity_id" IS NOT NULL)
     OR ("item_type" = 'CONSULTATION' AND "consultation_id" IS NOT NULL)
     OR ("item_type" = 'AWARD' AND "award_id" IS NOT NULL)
     OR ("item_type" = 'CONTRACT' AND "contract_id" IS NOT NULL)
    )
);

-- Backfill: move every existing saved flag into saved_items (the original save time is the best we have: updated_at).
INSERT INTO "saved_items" ("id", "organization_id", "item_type", "opportunity_id", "created_at")
SELECT gen_random_uuid()::text, "organization_id", 'OPPORTUNITY', "opportunity_id", "updated_at"
FROM "opportunity_trackings"
WHERE "is_saved" = true AND "opportunity_id" IS NOT NULL;

INSERT INTO "saved_items" ("id", "organization_id", "item_type", "consultation_id", "created_at")
SELECT gen_random_uuid()::text, "organization_id", 'CONSULTATION', "consultation_id", "updated_at"
FROM "opportunity_trackings"
WHERE "is_saved" = true AND "consultation_id" IS NOT NULL;

-- Consultation tracking rows only ever carried the saved flag, so they have nothing left to keep.
DELETE FROM "opportunity_trackings" WHERE "consultation_id" IS NOT NULL;

-- opportunity_trackings is now purely workflow state for opportunities.
ALTER TABLE "opportunity_trackings" DROP CONSTRAINT "opportunity_trackings_one_target_chk";
ALTER TABLE "opportunity_trackings" DROP CONSTRAINT "opportunity_trackings_consultation_id_fkey";
DROP INDEX "opportunity_trackings_consultation_id_idx";
DROP INDEX "opportunity_trackings_organization_id_consultation_id_key";
ALTER TABLE "opportunity_trackings" DROP COLUMN "consultation_id", DROP COLUMN "is_saved", ALTER COLUMN "opportunity_id" SET NOT NULL;

-- Audit history: the per-type "<type>.saved" actions become one pair of actions (the metadata flag told add from remove).
UPDATE "audit_logs"
SET "action" = CASE WHEN ("metadata"->>'saved')::boolean THEN 'saved_item.added' ELSE 'saved_item.removed' END,
    "metadata" = "metadata" - 'saved'
WHERE "action" IN ('opportunity.saved', 'consultation.saved');
