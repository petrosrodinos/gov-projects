-- CreateEnum
CREATE TYPE "Language" AS ENUM ('el', 'en');

-- Users: Greek is the default UI/AI language for everyone (existing users included).
ALTER TABLE "users" ADD COLUMN "language" "Language" NOT NULL DEFAULT 'el';

-- AI output generated before this migration was written in English: tag it as such.
ALTER TABLE "opportunity_analyses" ADD COLUMN "language" "Language" NOT NULL DEFAULT 'en';
DROP INDEX "opportunity_analyses_opportunity_id_kind_source_data_versio_key";
CREATE UNIQUE INDEX "opportunity_analyses_opportunity_id_kind_language_source_da_key" ON "opportunity_analyses"("opportunity_id", "kind", "language", "source_data_version", "prompt_version");

ALTER TABLE "document_analyses" ADD COLUMN "language" "Language" NOT NULL DEFAULT 'en';
DROP INDEX "document_analyses_document_id_source_data_version_prompt_ve_key";
CREATE UNIQUE INDEX "document_analyses_document_id_language_source_data_version__key" ON "document_analyses"("document_id", "language", "source_data_version", "prompt_version");

ALTER TABLE "consultation_comment_summaries" ADD COLUMN "language" "Language" NOT NULL DEFAULT 'en';
DROP INDEX "consultation_comment_summaries_consultation_id_key";
CREATE UNIQUE INDEX "consultation_comment_summaries_consultation_id_language_key" ON "consultation_comment_summaries"("consultation_id", "language");

ALTER TABLE "opportunity_matches" ADD COLUMN "explanation_language" "Language";
UPDATE "opportunity_matches" SET "explanation_language" = 'en' WHERE "explanation" IS NOT NULL;

ALTER TABLE "bid_analyses" ADD COLUMN "language" "Language" NOT NULL DEFAULT 'en';
ALTER TABLE "price_analyses" ADD COLUMN "language" "Language" NOT NULL DEFAULT 'en';
ALTER TABLE "proposals" ADD COLUMN "language" "Language" NOT NULL DEFAULT 'en';
