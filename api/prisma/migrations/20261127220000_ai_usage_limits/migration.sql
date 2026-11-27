-- Orphaned user references (deleted users) would violate the new foreign key.
UPDATE "ai_usage_logs" SET "user_id" = NULL WHERE "user_id" IS NOT NULL AND "user_id" NOT IN (SELECT "id" FROM "users");

-- AlterTable
ALTER TABLE "ai_usage_logs" ADD COLUMN     "blocked" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "prompt_version" TEXT;

-- AlterTable
ALTER TABLE "organizations" ADD COLUMN     "ai_monthly_budget" DOUBLE PRECISION,
ADD COLUMN     "ai_monthly_call_limit" INTEGER;

-- CreateIndex
CREATE INDEX "ai_usage_logs_created_at_idx" ON "ai_usage_logs"("created_at");

-- CreateIndex
CREATE INDEX "ai_usage_logs_user_id_created_at_idx" ON "ai_usage_logs"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "ai_usage_logs_model_created_at_idx" ON "ai_usage_logs"("model", "created_at");

-- AddForeignKey
ALTER TABLE "ai_usage_logs" ADD CONSTRAINT "ai_usage_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

