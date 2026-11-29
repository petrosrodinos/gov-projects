-- AlterTable
ALTER TABLE "consultations" ADD COLUMN     "comment_count" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "comments_synced_at" TIMESTAMP(3),
ADD COLUMN     "summary_lock_until" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "consultation_comments" (
    "id" TEXT NOT NULL,
    "consultation_id" TEXT NOT NULL,
    "source_comment_id" INTEGER NOT NULL,
    "author_name" TEXT,
    "title" TEXT,
    "body" TEXT NOT NULL,
    "posted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "consultation_comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "consultation_comment_summaries" (
    "id" TEXT NOT NULL,
    "consultation_id" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "key_points" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "comment_count" INTEGER NOT NULL,
    "model" TEXT NOT NULL,
    "prompt_version" TEXT NOT NULL,
    "generated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "consultation_comment_summaries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "consultation_comments_consultation_id_posted_at_idx" ON "consultation_comments"("consultation_id", "posted_at");

-- CreateIndex
CREATE UNIQUE INDEX "consultation_comments_consultation_id_source_comment_id_key" ON "consultation_comments"("consultation_id", "source_comment_id");

-- CreateIndex
CREATE UNIQUE INDEX "consultation_comment_summaries_consultation_id_key" ON "consultation_comment_summaries"("consultation_id");

-- AddForeignKey
ALTER TABLE "consultation_comments" ADD CONSTRAINT "consultation_comments_consultation_id_fkey" FOREIGN KEY ("consultation_id") REFERENCES "consultations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consultation_comment_summaries" ADD CONSTRAINT "consultation_comment_summaries_consultation_id_fkey" FOREIGN KEY ("consultation_id") REFERENCES "consultations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
