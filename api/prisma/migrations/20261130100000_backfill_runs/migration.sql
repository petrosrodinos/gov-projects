-- Durable, resumable historical backfills (run + per-dataset progress + per-day ledger).

-- CreateEnum
CREATE TYPE "BackfillStatus" AS ENUM ('PENDING', 'RUNNING', 'PAUSED', 'COMPLETED', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "BackfillDayStatus" AS ENUM ('DONE', 'FAILED');

-- CreateTable
CREATE TABLE "backfill_runs" (
    "id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "name" TEXT,
    "status" "BackfillStatus" NOT NULL DEFAULT 'PENDING',
    "date_from" DATE NOT NULL,
    "date_to" DATE NOT NULL,
    "datasets" TEXT[],
    "newest_first" BOOLEAN NOT NULL DEFAULT true,
    "requests_per_minute" INTEGER NOT NULL DEFAULT 200,
    "slice_pages" INTEGER NOT NULL DEFAULT 100,
    "max_day_attempts" INTEGER NOT NULL DEFAULT 3,
    "relink_when_done" BOOLEAN NOT NULL DEFAULT true,
    "records_fetched" INTEGER NOT NULL DEFAULT 0,
    "records_created" INTEGER NOT NULL DEFAULT 0,
    "records_updated" INTEGER NOT NULL DEFAULT 0,
    "records_skipped" INTEGER NOT NULL DEFAULT 0,
    "records_failed" INTEGER NOT NULL DEFAULT 0,
    "requests_made" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "created_by" TEXT,
    "started_at" TIMESTAMP(3),
    "paused_at" TIMESTAMP(3),
    "finished_at" TIMESTAMP(3),
    "last_activity_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "backfill_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "backfill_datasets" (
    "id" TEXT NOT NULL,
    "run_id" TEXT NOT NULL,
    "dataset" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "status" "BackfillStatus" NOT NULL DEFAULT 'PENDING',
    "total_days" INTEGER NOT NULL DEFAULT 0,
    "days_done" INTEGER NOT NULL DEFAULT 0,
    "days_failed" INTEGER NOT NULL DEFAULT 0,
    "current_day" DATE,
    "cursor" JSONB,
    "records_fetched" INTEGER NOT NULL DEFAULT 0,
    "records_created" INTEGER NOT NULL DEFAULT 0,
    "records_updated" INTEGER NOT NULL DEFAULT 0,
    "records_skipped" INTEGER NOT NULL DEFAULT 0,
    "records_failed" INTEGER NOT NULL DEFAULT 0,
    "requests_made" INTEGER NOT NULL DEFAULT 0,
    "last_error" TEXT,
    "started_at" TIMESTAMP(3),
    "finished_at" TIMESTAMP(3),
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "backfill_datasets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "backfill_days" (
    "run_id" TEXT NOT NULL,
    "dataset" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "status" "BackfillDayStatus" NOT NULL,
    "records_fetched" INTEGER NOT NULL DEFAULT 0,
    "requests_made" INTEGER NOT NULL DEFAULT 0,
    "attempts" INTEGER NOT NULL DEFAULT 1,
    "error" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "backfill_days_pkey" PRIMARY KEY ("run_id","dataset","day")
);

-- CreateIndex
CREATE INDEX "backfill_runs_source_id_status_idx" ON "backfill_runs"("source_id", "status");

-- CreateIndex
CREATE INDEX "backfill_runs_created_at_idx" ON "backfill_runs"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "backfill_datasets_run_id_dataset_key" ON "backfill_datasets"("run_id", "dataset");

-- CreateIndex
CREATE INDEX "backfill_days_run_id_status_idx" ON "backfill_days"("run_id", "status");

-- AddForeignKey
ALTER TABLE "backfill_runs" ADD CONSTRAINT "backfill_runs_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "procurement_sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "backfill_datasets" ADD CONSTRAINT "backfill_datasets_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "backfill_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "backfill_days" ADD CONSTRAINT "backfill_days_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "backfill_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
