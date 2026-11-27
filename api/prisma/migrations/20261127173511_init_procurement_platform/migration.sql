-- Extensions required for trigram search indexes
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;

-- CreateEnum
CREATE TYPE "AuthRole" AS ENUM ('USER', 'ADMIN', 'SUPER_ADMIN', 'SUPPORT');

-- CreateEnum
CREATE TYPE "DocumentType" AS ENUM ('LOGO', 'BANNER', 'IMAGE', 'VIDEO', 'AUDIO', 'PDF', 'DOCUMENT', 'OTHER');

-- CreateEnum
CREATE TYPE "OrgRole" AS ENUM ('OWNER', 'ADMIN', 'MEMBER', 'VIEWER');

-- CreateEnum
CREATE TYPE "ProcurementStatus" AS ENUM ('UPCOMING', 'ACTIVE', 'CLOSED', 'AWARDED', 'CONTRACTED', 'PAID', 'CANCELLED', 'HISTORICAL', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "ProcurementStage" AS ENUM ('CONSULTATION', 'REQUEST', 'TENDER', 'AWARD', 'CONTRACT', 'PAYMENT');

-- CreateEnum
CREATE TYPE "ProcedureType" AS ENUM ('OPEN', 'RESTRICTED', 'NEGOTIATED', 'DIRECT_AWARD', 'COMPETITIVE_DIALOGUE', 'INNOVATION_PARTNERSHIP', 'OTHER', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "ContractType" AS ENUM ('SUPPLIES', 'SERVICES', 'WORKS', 'STUDIES', 'MIXED', 'OTHER', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "SourceHealth" AS ENUM ('ONLINE', 'DEGRADED', 'OFFLINE', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "SyncStatus" AS ENUM ('QUEUED', 'RUNNING', 'SUCCEEDED', 'PARTIAL', 'FAILED');

-- CreateEnum
CREATE TYPE "ConsultationStatus" AS ENUM ('OPEN', 'CLOSED', 'CANCELLED', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "WorkflowStatus" AS ENUM ('NEW', 'REVIEWING', 'QUALIFIED', 'BID', 'NO_BID', 'PROPOSAL', 'SUBMITTED', 'WON', 'LOST');

-- CreateEnum
CREATE TYPE "BidDecision" AS ENUM ('BID', 'NO_BID', 'REVIEW');

-- CreateEnum
CREATE TYPE "MatchStatus" AS ENUM ('NEW', 'SEEN', 'DISMISSED');

-- CreateEnum
CREATE TYPE "TaskStatus" AS ENUM ('TODO', 'IN_PROGRESS', 'DONE', 'CANCELLED');

-- CreateEnum
CREATE TYPE "TaskPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'URGENT');

-- CreateEnum
CREATE TYPE "ProposalStatus" AS ENUM ('DRAFT', 'IN_REVIEW', 'APPROVED', 'SUBMITTED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('NEW_MATCH', 'HIGH_SCORE_MATCH', 'BUDGET_MATCH', 'DEADLINE_APPROACHING', 'NEW_CONSULTATION', 'STATUS_CHANGED', 'SIMILAR_HISTORICAL', 'ASSIGNMENT', 'MENTION', 'TASK_ASSIGNED', 'SAVED_SEARCH_RESULTS', 'SYSTEM');

-- CreateEnum
CREATE TYPE "NotificationChannel" AS ENUM ('IN_APP', 'EMAIL');

-- CreateEnum
CREATE TYPE "SearchVisibility" AS ENUM ('PRIVATE', 'ORGANIZATION');

-- CreateEnum
CREATE TYPE "ScheduleFrequency" AS ENUM ('NONE', 'DAILY', 'WEEKLY');

-- CreateEnum
CREATE TYPE "DocumentTextStatus" AS ENUM ('PENDING', 'PROCESSING', 'EXTRACTED', 'FAILED', 'UNSUPPORTED');

-- CreateEnum
CREATE TYPE "AnalysisKind" AS ENUM ('SUMMARY', 'REQUIREMENTS');

-- CreateEnum
CREATE TYPE "CommentKind" AS ENUM ('COMMENT', 'NOTE');

-- CreateEnum
CREATE TYPE "ProjectStatus" AS ENUM ('ACTIVE', 'PAUSED', 'ARCHIVED');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "password" TEXT NOT NULL,
    "full_name" TEXT,
    "role" "AuthRole" NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_login_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "password_reset_tokens" (
    "id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "user_uuid" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "used_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "documents" (
    "id" TEXT NOT NULL,
    "user_uuid" TEXT NOT NULL,
    "organization_id" TEXT,
    "proposal_id" TEXT,
    "filename" TEXT NOT NULL,
    "mimetype" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "url" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "type" "DocumentType" NOT NULL DEFAULT 'DOCUMENT',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organizations" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "country_code" TEXT NOT NULL DEFAULT 'GR',
    "vat_number" TEXT,
    "website" TEXT,
    "industries" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "services" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "products" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "geographic_coverage" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "cpv_codes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "keywords" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "capabilities" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "certifications" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "previous_projects" JSONB NOT NULL DEFAULT '[]',
    "employees_count" INTEGER,
    "team_description" TEXT,
    "annual_turnover" DOUBLE PRECISION,
    "relevant_experience" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "memberships" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "role" "OrgRole" NOT NULL DEFAULT 'MEMBER',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "memberships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invitations" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" "OrgRole" NOT NULL DEFAULT 'MEMBER',
    "token_hash" TEXT NOT NULL,
    "invited_by_id" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "accepted_at" TIMESTAMP(3),
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invitations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "countries" (
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "countries_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "procurement_systems" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "country_code" TEXT NOT NULL,
    "website" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "procurement_systems_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "procurement_sources" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "system_id" TEXT NOT NULL,
    "base_url" TEXT NOT NULL,
    "integration_method" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "health" "SourceHealth" NOT NULL DEFAULT 'UNKNOWN',
    "last_success_at" TIMESTAMP(3),
    "last_failure_at" TIMESTAMP(3),
    "last_error" TEXT,
    "last_health_check_at" TIMESTAMP(3),
    "avg_response_ms" INTEGER,
    "error_rate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "records_retrieved" INTEGER NOT NULL DEFAULT 0,
    "consecutive_failures" INTEGER NOT NULL DEFAULT 0,
    "circuit_open_until" TIMESTAMP(3),
    "config" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "procurement_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sync_checkpoints" (
    "id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "dataset" TEXT NOT NULL,
    "last_successful_sync" TIMESTAMP(3),
    "last_source_date" TIMESTAMP(3),
    "last_page" INTEGER,
    "source_cursor" JSONB,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sync_checkpoints_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sync_jobs" (
    "id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "dataset" TEXT,
    "job_type" TEXT NOT NULL,
    "status" "SyncStatus" NOT NULL DEFAULT 'QUEUED',
    "triggered_by" TEXT,
    "queue_job_id" TEXT,
    "started_at" TIMESTAMP(3),
    "finished_at" TIMESTAMP(3),
    "duration_ms" INTEGER,
    "records_fetched" INTEGER NOT NULL DEFAULT 0,
    "records_created" INTEGER NOT NULL DEFAULT 0,
    "records_updated" INTEGER NOT NULL DEFAULT 0,
    "records_skipped" INTEGER NOT NULL DEFAULT 0,
    "records_failed" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "cursor_before" JSONB,
    "cursor_after" JSONB,
    "params" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sync_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "integration_errors" (
    "id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "sync_job_id" TEXT,
    "endpoint" TEXT,
    "http_status" INTEGER,
    "message" TEXT NOT NULL,
    "details" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "integration_errors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "source_records" (
    "id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "dataset" TEXT NOT NULL,
    "source_record_id" TEXT NOT NULL,
    "source_url" TEXT,
    "content_hash" TEXT NOT NULL,
    "raw" JSONB,
    "published_at" TIMESTAMP(3),
    "source_updated_at" TIMESTAMP(3),
    "retrieved_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "opportunity_id" TEXT,
    "consultation_id" TEXT,
    "award_id" TEXT,
    "contract_id" TEXT,
    "payment_id" TEXT,

    CONSTRAINT "source_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cpvs" (
    "code" TEXT NOT NULL,
    "digits" TEXT NOT NULL,
    "parent_code" TEXT,
    "level" INTEGER NOT NULL,
    "description_el" TEXT NOT NULL,
    "description_en" TEXT,
    "category" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cpvs_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "authorities" (
    "id" TEXT NOT NULL,
    "country_code" TEXT NOT NULL DEFAULT 'GR',
    "external_key" TEXT,
    "vat_number" TEXT,
    "name" TEXT NOT NULL,
    "normalized_name" TEXT NOT NULL,
    "authority_type" TEXT,
    "activity" TEXT,
    "nuts_code" TEXT,
    "region_code" TEXT,
    "city" TEXT,
    "postal_code" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "authorities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "suppliers" (
    "id" TEXT NOT NULL,
    "country_code" TEXT NOT NULL DEFAULT 'GR',
    "vat_number" TEXT,
    "name" TEXT NOT NULL,
    "normalized_name" TEXT NOT NULL,
    "nuts_code" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "suppliers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "opportunities" (
    "id" TEXT NOT NULL,
    "country_code" TEXT NOT NULL DEFAULT 'GR',
    "title" TEXT NOT NULL,
    "normalized_title" TEXT NOT NULL,
    "description" TEXT,
    "status" "ProcurementStatus" NOT NULL DEFAULT 'UNKNOWN',
    "stage" "ProcurementStage" NOT NULL DEFAULT 'TENDER',
    "procedure_type" "ProcedureType" NOT NULL DEFAULT 'UNKNOWN',
    "procedure_type_raw" TEXT,
    "contract_type" "ContractType" NOT NULL DEFAULT 'UNKNOWN',
    "contract_type_raw" TEXT,
    "notice_type" TEXT,
    "legal_context" TEXT,
    "award_criteria" TEXT,
    "authority_id" TEXT,
    "reference_number" TEXT,
    "procedure_number" TEXT,
    "platform" TEXT,
    "estimated_value" DOUBLE PRECISION,
    "estimated_value_with_vat" DOUBLE PRECISION,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "award_value" DOUBLE PRECISION,
    "published_at" TIMESTAMP(3),
    "submission_deadline" TIMESTAMP(3),
    "award_date" TIMESTAMP(3),
    "contract_date" TIMESTAMP(3),
    "cancelled_at" TIMESTAMP(3),
    "nuts_code" TEXT,
    "region_code" TEXT,
    "city" TEXT,
    "cpv_codes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "main_cpv" TEXT,
    "duration_value" INTEGER,
    "duration_unit" TEXT,
    "requires_espd" BOOLEAN,
    "official_url" TEXT,
    "primary_source_code" TEXT NOT NULL,
    "source_record_id" TEXT NOT NULL,
    "retrieved_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "source_updated_at" TIMESTAMP(3),
    "content_hash" TEXT NOT NULL,
    "data_version" INTEGER NOT NULL DEFAULT 1,
    "related_references" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "embedding" DOUBLE PRECISION[] DEFAULT ARRAY[]::DOUBLE PRECISION[],
    "embedding_hash" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "opportunities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "consultations" (
    "id" TEXT NOT NULL,
    "country_code" TEXT NOT NULL DEFAULT 'GR',
    "source_code" TEXT NOT NULL,
    "source_record_id" TEXT NOT NULL,
    "reference_number" TEXT,
    "title" TEXT NOT NULL,
    "normalized_title" TEXT NOT NULL,
    "description" TEXT,
    "status" "ConsultationStatus" NOT NULL DEFAULT 'UNKNOWN',
    "authority_id" TEXT,
    "authority_name" TEXT,
    "published_at" TIMESTAMP(3),
    "comment_deadline" TIMESTAMP(3),
    "cpv_codes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "estimated_value" DOUBLE PRECISION,
    "consultation_type" TEXT,
    "official_url" TEXT,
    "opportunity_id" TEXT,
    "retrieved_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "source_updated_at" TIMESTAMP(3),
    "content_hash" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "consultations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "awards" (
    "id" TEXT NOT NULL,
    "country_code" TEXT NOT NULL DEFAULT 'GR',
    "source_code" TEXT NOT NULL,
    "reference_number" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "normalized_title" TEXT NOT NULL,
    "authority_id" TEXT,
    "opportunity_id" TEXT,
    "procedure_type" "ProcedureType" NOT NULL DEFAULT 'UNKNOWN',
    "contract_type" "ContractType" NOT NULL DEFAULT 'UNKNOWN',
    "award_value" DOUBLE PRECISION,
    "award_value_with_vat" DOUBLE PRECISION,
    "budget" DOUBLE PRECISION,
    "award_date" TIMESTAMP(3),
    "cpv_codes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "nuts_code" TEXT,
    "region_code" TEXT,
    "cancelled" BOOLEAN NOT NULL DEFAULT false,
    "official_url" TEXT,
    "document_url" TEXT,
    "related_references" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "retrieved_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "content_hash" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "awards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "award_suppliers" (
    "award_id" TEXT NOT NULL,
    "supplier_id" TEXT NOT NULL,

    CONSTRAINT "award_suppliers_pkey" PRIMARY KEY ("award_id","supplier_id")
);

-- CreateTable
CREATE TABLE "contracts" (
    "id" TEXT NOT NULL,
    "country_code" TEXT NOT NULL DEFAULT 'GR',
    "source_code" TEXT NOT NULL,
    "reference_number" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "normalized_title" TEXT NOT NULL,
    "authority_id" TEXT,
    "opportunity_id" TEXT,
    "procedure_type" "ProcedureType" NOT NULL DEFAULT 'UNKNOWN',
    "contract_type" "ContractType" NOT NULL DEFAULT 'UNKNOWN',
    "contract_number" TEXT,
    "contract_value" DOUBLE PRECISION,
    "contract_value_with_vat" DOUBLE PRECISION,
    "estimated_value" DOUBLE PRECISION,
    "signed_date" TIMESTAMP(3),
    "start_date" TIMESTAMP(3),
    "end_date" TIMESTAMP(3),
    "bids_submitted" INTEGER,
    "cpv_codes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "nuts_code" TEXT,
    "region_code" TEXT,
    "cancelled" BOOLEAN NOT NULL DEFAULT false,
    "notice_reference" TEXT,
    "official_url" TEXT,
    "related_references" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "retrieved_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "content_hash" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "contracts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contract_suppliers" (
    "contract_id" TEXT NOT NULL,
    "supplier_id" TEXT NOT NULL,

    CONSTRAINT "contract_suppliers_pkey" PRIMARY KEY ("contract_id","supplier_id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" TEXT NOT NULL,
    "country_code" TEXT NOT NULL DEFAULT 'GR',
    "source_code" TEXT NOT NULL,
    "reference_number" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "authority_id" TEXT,
    "supplier_id" TEXT,
    "contract_id" TEXT,
    "contract_reference" TEXT,
    "award_reference" TEXT,
    "amount" DOUBLE PRECISION,
    "amount_with_vat" DOUBLE PRECISION,
    "payment_date" TIMESTAMP(3),
    "cpv_codes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "region_code" TEXT,
    "cancelled" BOOLEAN NOT NULL DEFAULT false,
    "official_url" TEXT,
    "retrieved_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "content_hash" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "procurement_documents" (
    "id" TEXT NOT NULL,
    "opportunity_id" TEXT,
    "consultation_id" TEXT,
    "source_code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "document_type" TEXT,
    "source_url" TEXT NOT NULL,
    "published_at" TIMESTAMP(3),
    "retrieved_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "mime_type" TEXT,
    "size_bytes" INTEGER,
    "content_hash" TEXT,
    "page_count" INTEGER,
    "text_status" "DocumentTextStatus" NOT NULL DEFAULT 'PENDING',
    "text_error" TEXT,
    "text_extracted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "procurement_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "document_chunks" (
    "id" TEXT NOT NULL,
    "document_id" TEXT NOT NULL,
    "chunk_index" INTEGER NOT NULL,
    "page_from" INTEGER,
    "page_to" INTEGER,
    "content" TEXT NOT NULL,
    "token_count" INTEGER NOT NULL,
    "embedding" DOUBLE PRECISION[] DEFAULT ARRAY[]::DOUBLE PRECISION[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "document_chunks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "opportunity_analyses" (
    "id" TEXT NOT NULL,
    "opportunity_id" TEXT NOT NULL,
    "kind" "AnalysisKind" NOT NULL,
    "content" JSONB NOT NULL,
    "model" TEXT NOT NULL,
    "prompt_version" TEXT NOT NULL,
    "source_data_version" TEXT NOT NULL,
    "generated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "opportunity_analyses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "document_analyses" (
    "id" TEXT NOT NULL,
    "document_id" TEXT NOT NULL,
    "content" JSONB NOT NULL,
    "model" TEXT NOT NULL,
    "prompt_version" TEXT NOT NULL,
    "source_data_version" TEXT NOT NULL,
    "generated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "document_analyses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "projects" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "created_by_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "goals" TEXT,
    "status" "ProjectStatus" NOT NULL DEFAULT 'ACTIVE',
    "stages" "ProcurementStage"[] DEFAULT ARRAY['TENDER']::"ProcurementStage"[],
    "color" TEXT,
    "last_matched_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_filters" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "definition" JSONB NOT NULL,
    "semantic_criteria" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "project_filters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "saved_searches" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "project_id" TEXT,
    "created_by_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "scope" TEXT NOT NULL DEFAULT 'opportunities',
    "query" JSONB NOT NULL,
    "visibility" "SearchVisibility" NOT NULL DEFAULT 'PRIVATE',
    "schedule" "ScheduleFrequency" NOT NULL DEFAULT 'NONE',
    "notify" BOOLEAN NOT NULL DEFAULT false,
    "last_run_at" TIMESTAMP(3),
    "last_result_count" INTEGER,
    "last_result_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "saved_searches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "opportunity_matches" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "opportunity_id" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "rule_score" INTEGER NOT NULL,
    "ai_score" INTEGER,
    "breakdown" JSONB NOT NULL,
    "explanation" JSONB,
    "risk_level" TEXT,
    "status" "MatchStatus" NOT NULL DEFAULT 'NEW',
    "generated_by_ai" BOOLEAN NOT NULL DEFAULT false,
    "model" TEXT,
    "generated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "source_data_version" TEXT NOT NULL,
    "notified_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "opportunity_matches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "opportunity_trackings" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "opportunity_id" TEXT NOT NULL,
    "workflow_status" "WorkflowStatus" NOT NULL DEFAULT 'NEW',
    "is_saved" BOOLEAN NOT NULL DEFAULT false,
    "assignee_id" TEXT,
    "bid_decision" "BidDecision",
    "decided_by_id" TEXT,
    "decided_at" TIMESTAMP(3),
    "decision_note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "opportunity_trackings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comments" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "opportunity_id" TEXT NOT NULL,
    "author_id" TEXT NOT NULL,
    "kind" "CommentKind" NOT NULL DEFAULT 'COMMENT',
    "body" TEXT NOT NULL,
    "mentions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tasks" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "opportunity_id" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "owner_id" TEXT,
    "created_by_id" TEXT NOT NULL,
    "due_date" TIMESTAMP(3),
    "priority" "TaskPriority" NOT NULL DEFAULT 'MEDIUM',
    "status" "TaskStatus" NOT NULL DEFAULT 'TODO',
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bid_analyses" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "opportunity_id" TEXT NOT NULL,
    "project_id" TEXT,
    "created_by_id" TEXT NOT NULL,
    "decision" "BidDecision" NOT NULL,
    "score" INTEGER NOT NULL,
    "factors" JSONB NOT NULL,
    "strengths" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "risks" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "recommendation" TEXT NOT NULL,
    "generated_by_ai" BOOLEAN NOT NULL DEFAULT true,
    "model" TEXT NOT NULL,
    "prompt_version" TEXT NOT NULL,
    "source_data_version" TEXT NOT NULL,
    "generated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bid_analyses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "price_analyses" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "opportunity_id" TEXT NOT NULL,
    "created_by_id" TEXT NOT NULL,
    "estimated_budget" DOUBLE PRECISION,
    "comparable_count" INTEGER NOT NULL,
    "comparables" JSONB NOT NULL,
    "criteria" JSONB NOT NULL,
    "average" DOUBLE PRECISION,
    "median" DOUBLE PRECISION,
    "p25" DOUBLE PRECISION,
    "p75" DOUBLE PRECISION,
    "minimum" DOUBLE PRECISION,
    "maximum" DOUBLE PRECISION,
    "award_to_budget_ratio" DOUBLE PRECISION,
    "recommended_price" DOUBLE PRECISION,
    "range_low" DOUBLE PRECISION,
    "range_high" DOUBLE PRECISION,
    "confidence" INTEGER,
    "reasoning" TEXT NOT NULL,
    "override_price" DOUBLE PRECISION,
    "override_reason" TEXT,
    "overridden_by_id" TEXT,
    "overridden_at" TIMESTAMP(3),
    "generated_by_ai" BOOLEAN NOT NULL DEFAULT true,
    "model" TEXT,
    "source_data_version" TEXT NOT NULL,
    "generated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "price_analyses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "proposals" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "opportunity_id" TEXT NOT NULL,
    "project_id" TEXT,
    "created_by_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "status" "ProposalStatus" NOT NULL DEFAULT 'DRAFT',
    "current_version" INTEGER NOT NULL DEFAULT 1,
    "price" DOUBLE PRECISION,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "proposals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "proposal_versions" (
    "id" TEXT NOT NULL,
    "proposal_id" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "sections" JSONB NOT NULL,
    "price" DOUBLE PRECISION,
    "change_note" TEXT,
    "created_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "proposal_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT,
    "data" JSONB NOT NULL DEFAULT '{}',
    "project_id" TEXT,
    "opportunity_id" TEXT,
    "group_key" TEXT,
    "group_count" INTEGER NOT NULL DEFAULT 1,
    "read_at" TIMESTAMP(3),
    "emailed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_rules" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "project_id" TEXT,
    "user_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "events" "NotificationType"[],
    "min_score" INTEGER,
    "min_budget" DOUBLE PRECISION,
    "deadline_within_days" INTEGER,
    "channels" "NotificationChannel"[] DEFAULT ARRAY['IN_APP']::"NotificationChannel"[],
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notification_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_conversations" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "context" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_messages" (
    "id" TEXT NOT NULL,
    "conversation_id" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "citations" JSONB NOT NULL DEFAULT '[]',
    "intent" JSONB,
    "model" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_usage_logs" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT,
    "user_id" TEXT,
    "feature" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "input_tokens" INTEGER NOT NULL DEFAULT 0,
    "output_tokens" INTEGER NOT NULL DEFAULT 0,
    "cost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "cached" BOOLEAN NOT NULL DEFAULT false,
    "success" BOOLEAN NOT NULL DEFAULT true,
    "latency_ms" INTEGER,
    "error" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_usage_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "search_logs" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "query" TEXT NOT NULL,
    "structured" JSONB,
    "result_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "search_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT,
    "user_id" TEXT,
    "action" TEXT NOT NULL,
    "entity_type" TEXT,
    "entity_id" TEXT,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "ip_address" TEXT,
    "user_agent" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");

-- CreateIndex
CREATE INDEX "users_email_idx" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "password_reset_tokens_token_hash_key" ON "password_reset_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "password_reset_tokens_user_uuid_idx" ON "password_reset_tokens"("user_uuid");

-- CreateIndex
CREATE INDEX "password_reset_tokens_expires_at_idx" ON "password_reset_tokens"("expires_at");

-- CreateIndex
CREATE INDEX "documents_user_uuid_idx" ON "documents"("user_uuid");

-- CreateIndex
CREATE INDEX "documents_organization_id_idx" ON "documents"("organization_id");

-- CreateIndex
CREATE INDEX "documents_proposal_id_idx" ON "documents"("proposal_id");

-- CreateIndex
CREATE UNIQUE INDEX "organizations_slug_key" ON "organizations"("slug");

-- CreateIndex
CREATE INDEX "memberships_organization_id_idx" ON "memberships"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "memberships_user_id_organization_id_key" ON "memberships"("user_id", "organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "invitations_token_hash_key" ON "invitations"("token_hash");

-- CreateIndex
CREATE INDEX "invitations_organization_id_idx" ON "invitations"("organization_id");

-- CreateIndex
CREATE INDEX "invitations_email_idx" ON "invitations"("email");

-- CreateIndex
CREATE UNIQUE INDEX "procurement_systems_code_key" ON "procurement_systems"("code");

-- CreateIndex
CREATE UNIQUE INDEX "procurement_sources_code_key" ON "procurement_sources"("code");

-- CreateIndex
CREATE UNIQUE INDEX "sync_checkpoints_source_id_dataset_key" ON "sync_checkpoints"("source_id", "dataset");

-- CreateIndex
CREATE INDEX "sync_jobs_source_id_created_at_idx" ON "sync_jobs"("source_id", "created_at");

-- CreateIndex
CREATE INDEX "sync_jobs_status_idx" ON "sync_jobs"("status");

-- CreateIndex
CREATE INDEX "integration_errors_source_id_created_at_idx" ON "integration_errors"("source_id", "created_at");

-- CreateIndex
CREATE INDEX "source_records_opportunity_id_idx" ON "source_records"("opportunity_id");

-- CreateIndex
CREATE INDEX "source_records_award_id_idx" ON "source_records"("award_id");

-- CreateIndex
CREATE INDEX "source_records_contract_id_idx" ON "source_records"("contract_id");

-- CreateIndex
CREATE UNIQUE INDEX "source_records_source_id_dataset_source_record_id_key" ON "source_records"("source_id", "dataset", "source_record_id");

-- CreateIndex
CREATE UNIQUE INDEX "cpvs_digits_key" ON "cpvs"("digits");

-- CreateIndex
CREATE INDEX "cpvs_parent_code_idx" ON "cpvs"("parent_code");

-- CreateIndex
CREATE INDEX "cpvs_level_idx" ON "cpvs"("level");

-- CreateIndex
CREATE INDEX "cpvs_description_el_trgm" ON "cpvs" USING GIN ("description_el" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "cpvs_description_en_trgm" ON "cpvs" USING GIN ("description_en" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "authorities_vat_number_idx" ON "authorities"("vat_number");

-- CreateIndex
CREATE INDEX "authorities_region_code_idx" ON "authorities"("region_code");

-- CreateIndex
CREATE INDEX "authorities_authority_type_idx" ON "authorities"("authority_type");

-- CreateIndex
CREATE INDEX "authorities_name_trgm" ON "authorities" USING GIN ("normalized_name" gin_trgm_ops);

-- CreateIndex
CREATE UNIQUE INDEX "authorities_country_code_external_key_key" ON "authorities"("country_code", "external_key");

-- CreateIndex
CREATE INDEX "suppliers_name_trgm" ON "suppliers" USING GIN ("normalized_name" gin_trgm_ops);

-- CreateIndex
CREATE UNIQUE INDEX "suppliers_country_code_vat_number_key" ON "suppliers"("country_code", "vat_number");

-- CreateIndex
CREATE INDEX "opportunities_status_submission_deadline_idx" ON "opportunities"("status", "submission_deadline");

-- CreateIndex
CREATE INDEX "opportunities_published_at_idx" ON "opportunities"("published_at");

-- CreateIndex
CREATE INDEX "opportunities_stage_idx" ON "opportunities"("stage");

-- CreateIndex
CREATE INDEX "opportunities_authority_id_idx" ON "opportunities"("authority_id");

-- CreateIndex
CREATE INDEX "opportunities_region_code_idx" ON "opportunities"("region_code");

-- CreateIndex
CREATE INDEX "opportunities_estimated_value_idx" ON "opportunities"("estimated_value");

-- CreateIndex
CREATE INDEX "opportunities_procedure_number_idx" ON "opportunities"("procedure_number");

-- CreateIndex
CREATE INDEX "opportunities_reference_number_idx" ON "opportunities"("reference_number");

-- CreateIndex
CREATE INDEX "opportunities_cpv_codes_idx" ON "opportunities" USING GIN ("cpv_codes");

-- CreateIndex
CREATE INDEX "opportunities_title_trgm" ON "opportunities" USING GIN ("normalized_title" gin_trgm_ops);

-- CreateIndex
CREATE UNIQUE INDEX "opportunities_primary_source_code_source_record_id_key" ON "opportunities"("primary_source_code", "source_record_id");

-- CreateIndex
CREATE INDEX "consultations_status_comment_deadline_idx" ON "consultations"("status", "comment_deadline");

-- CreateIndex
CREATE INDEX "consultations_published_at_idx" ON "consultations"("published_at");

-- CreateIndex
CREATE INDEX "consultations_cpv_codes_idx" ON "consultations" USING GIN ("cpv_codes");

-- CreateIndex
CREATE INDEX "consultations_title_trgm" ON "consultations" USING GIN ("normalized_title" gin_trgm_ops);

-- CreateIndex
CREATE UNIQUE INDEX "consultations_source_code_source_record_id_key" ON "consultations"("source_code", "source_record_id");

-- CreateIndex
CREATE INDEX "awards_award_date_idx" ON "awards"("award_date");

-- CreateIndex
CREATE INDEX "awards_authority_id_idx" ON "awards"("authority_id");

-- CreateIndex
CREATE INDEX "awards_opportunity_id_idx" ON "awards"("opportunity_id");

-- CreateIndex
CREATE INDEX "awards_region_code_idx" ON "awards"("region_code");

-- CreateIndex
CREATE INDEX "awards_cpv_codes_idx" ON "awards" USING GIN ("cpv_codes");

-- CreateIndex
CREATE INDEX "awards_title_trgm" ON "awards" USING GIN ("normalized_title" gin_trgm_ops);

-- CreateIndex
CREATE UNIQUE INDEX "awards_source_code_reference_number_key" ON "awards"("source_code", "reference_number");

-- CreateIndex
CREATE INDEX "award_suppliers_supplier_id_idx" ON "award_suppliers"("supplier_id");

-- CreateIndex
CREATE INDEX "contracts_signed_date_idx" ON "contracts"("signed_date");

-- CreateIndex
CREATE INDEX "contracts_authority_id_idx" ON "contracts"("authority_id");

-- CreateIndex
CREATE INDEX "contracts_opportunity_id_idx" ON "contracts"("opportunity_id");

-- CreateIndex
CREATE INDEX "contracts_region_code_idx" ON "contracts"("region_code");

-- CreateIndex
CREATE INDEX "contracts_contract_value_idx" ON "contracts"("contract_value");

-- CreateIndex
CREATE INDEX "contracts_cpv_codes_idx" ON "contracts" USING GIN ("cpv_codes");

-- CreateIndex
CREATE INDEX "contracts_title_trgm" ON "contracts" USING GIN ("normalized_title" gin_trgm_ops);

-- CreateIndex
CREATE UNIQUE INDEX "contracts_source_code_reference_number_key" ON "contracts"("source_code", "reference_number");

-- CreateIndex
CREATE INDEX "contract_suppliers_supplier_id_idx" ON "contract_suppliers"("supplier_id");

-- CreateIndex
CREATE INDEX "payments_payment_date_idx" ON "payments"("payment_date");

-- CreateIndex
CREATE INDEX "payments_authority_id_idx" ON "payments"("authority_id");

-- CreateIndex
CREATE INDEX "payments_supplier_id_idx" ON "payments"("supplier_id");

-- CreateIndex
CREATE INDEX "payments_contract_id_idx" ON "payments"("contract_id");

-- CreateIndex
CREATE INDEX "payments_cpv_codes_idx" ON "payments" USING GIN ("cpv_codes");

-- CreateIndex
CREATE UNIQUE INDEX "payments_source_code_reference_number_key" ON "payments"("source_code", "reference_number");

-- CreateIndex
CREATE INDEX "procurement_documents_opportunity_id_idx" ON "procurement_documents"("opportunity_id");

-- CreateIndex
CREATE INDEX "procurement_documents_consultation_id_idx" ON "procurement_documents"("consultation_id");

-- CreateIndex
CREATE UNIQUE INDEX "procurement_documents_source_code_source_url_key" ON "procurement_documents"("source_code", "source_url");

-- CreateIndex
CREATE INDEX "document_chunks_content_trgm" ON "document_chunks" USING GIN ("content" gin_trgm_ops);

-- CreateIndex
CREATE UNIQUE INDEX "document_chunks_document_id_chunk_index_key" ON "document_chunks"("document_id", "chunk_index");

-- CreateIndex
CREATE INDEX "opportunity_analyses_opportunity_id_kind_idx" ON "opportunity_analyses"("opportunity_id", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "opportunity_analyses_opportunity_id_kind_source_data_versio_key" ON "opportunity_analyses"("opportunity_id", "kind", "source_data_version", "prompt_version");

-- CreateIndex
CREATE UNIQUE INDEX "document_analyses_document_id_source_data_version_prompt_ve_key" ON "document_analyses"("document_id", "source_data_version", "prompt_version");

-- CreateIndex
CREATE INDEX "projects_organization_id_status_idx" ON "projects"("organization_id", "status");

-- CreateIndex
CREATE INDEX "project_filters_project_id_idx" ON "project_filters"("project_id");

-- CreateIndex
CREATE INDEX "saved_searches_organization_id_idx" ON "saved_searches"("organization_id");

-- CreateIndex
CREATE INDEX "saved_searches_project_id_idx" ON "saved_searches"("project_id");

-- CreateIndex
CREATE INDEX "saved_searches_schedule_idx" ON "saved_searches"("schedule");

-- CreateIndex
CREATE INDEX "opportunity_matches_organization_id_score_idx" ON "opportunity_matches"("organization_id", "score");

-- CreateIndex
CREATE INDEX "opportunity_matches_opportunity_id_idx" ON "opportunity_matches"("opportunity_id");

-- CreateIndex
CREATE UNIQUE INDEX "opportunity_matches_project_id_opportunity_id_key" ON "opportunity_matches"("project_id", "opportunity_id");

-- CreateIndex
CREATE INDEX "opportunity_trackings_organization_id_workflow_status_idx" ON "opportunity_trackings"("organization_id", "workflow_status");

-- CreateIndex
CREATE INDEX "opportunity_trackings_assignee_id_idx" ON "opportunity_trackings"("assignee_id");

-- CreateIndex
CREATE UNIQUE INDEX "opportunity_trackings_organization_id_opportunity_id_key" ON "opportunity_trackings"("organization_id", "opportunity_id");

-- CreateIndex
CREATE INDEX "comments_organization_id_opportunity_id_created_at_idx" ON "comments"("organization_id", "opportunity_id", "created_at");

-- CreateIndex
CREATE INDEX "tasks_organization_id_status_idx" ON "tasks"("organization_id", "status");

-- CreateIndex
CREATE INDEX "tasks_owner_id_status_idx" ON "tasks"("owner_id", "status");

-- CreateIndex
CREATE INDEX "tasks_opportunity_id_idx" ON "tasks"("opportunity_id");

-- CreateIndex
CREATE INDEX "bid_analyses_organization_id_opportunity_id_generated_at_idx" ON "bid_analyses"("organization_id", "opportunity_id", "generated_at");

-- CreateIndex
CREATE INDEX "price_analyses_organization_id_opportunity_id_generated_at_idx" ON "price_analyses"("organization_id", "opportunity_id", "generated_at");

-- CreateIndex
CREATE INDEX "proposals_organization_id_status_idx" ON "proposals"("organization_id", "status");

-- CreateIndex
CREATE INDEX "proposals_opportunity_id_idx" ON "proposals"("opportunity_id");

-- CreateIndex
CREATE UNIQUE INDEX "proposal_versions_proposal_id_version_key" ON "proposal_versions"("proposal_id", "version");

-- CreateIndex
CREATE INDEX "notifications_user_id_organization_id_read_at_idx" ON "notifications"("user_id", "organization_id", "read_at");

-- CreateIndex
CREATE INDEX "notifications_group_key_idx" ON "notifications"("group_key");

-- CreateIndex
CREATE INDEX "notifications_created_at_idx" ON "notifications"("created_at");

-- CreateIndex
CREATE INDEX "notification_rules_organization_id_project_id_idx" ON "notification_rules"("organization_id", "project_id");

-- CreateIndex
CREATE INDEX "notification_rules_user_id_idx" ON "notification_rules"("user_id");

-- CreateIndex
CREATE INDEX "ai_conversations_organization_id_user_id_updated_at_idx" ON "ai_conversations"("organization_id", "user_id", "updated_at");

-- CreateIndex
CREATE INDEX "ai_messages_conversation_id_created_at_idx" ON "ai_messages"("conversation_id", "created_at");

-- CreateIndex
CREATE INDEX "ai_usage_logs_organization_id_created_at_idx" ON "ai_usage_logs"("organization_id", "created_at");

-- CreateIndex
CREATE INDEX "ai_usage_logs_feature_created_at_idx" ON "ai_usage_logs"("feature", "created_at");

-- CreateIndex
CREATE INDEX "search_logs_organization_id_created_at_idx" ON "search_logs"("organization_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_organization_id_created_at_idx" ON "audit_logs"("organization_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_user_id_created_at_idx" ON "audit_logs"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_action_idx" ON "audit_logs"("action");

-- AddForeignKey
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_user_uuid_fkey" FOREIGN KEY ("user_uuid") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_proposal_id_fkey" FOREIGN KEY ("proposal_id") REFERENCES "proposals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_invited_by_id_fkey" FOREIGN KEY ("invited_by_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procurement_systems" ADD CONSTRAINT "procurement_systems_country_code_fkey" FOREIGN KEY ("country_code") REFERENCES "countries"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procurement_sources" ADD CONSTRAINT "procurement_sources_system_id_fkey" FOREIGN KEY ("system_id") REFERENCES "procurement_systems"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sync_checkpoints" ADD CONSTRAINT "sync_checkpoints_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "procurement_sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sync_jobs" ADD CONSTRAINT "sync_jobs_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "procurement_sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "integration_errors" ADD CONSTRAINT "integration_errors_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "procurement_sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "source_records" ADD CONSTRAINT "source_records_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "procurement_sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "source_records" ADD CONSTRAINT "source_records_opportunity_id_fkey" FOREIGN KEY ("opportunity_id") REFERENCES "opportunities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "source_records" ADD CONSTRAINT "source_records_consultation_id_fkey" FOREIGN KEY ("consultation_id") REFERENCES "consultations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "source_records" ADD CONSTRAINT "source_records_award_id_fkey" FOREIGN KEY ("award_id") REFERENCES "awards"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "source_records" ADD CONSTRAINT "source_records_contract_id_fkey" FOREIGN KEY ("contract_id") REFERENCES "contracts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "source_records" ADD CONSTRAINT "source_records_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cpvs" ADD CONSTRAINT "cpvs_parent_code_fkey" FOREIGN KEY ("parent_code") REFERENCES "cpvs"("code") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "opportunities" ADD CONSTRAINT "opportunities_authority_id_fkey" FOREIGN KEY ("authority_id") REFERENCES "authorities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consultations" ADD CONSTRAINT "consultations_authority_id_fkey" FOREIGN KEY ("authority_id") REFERENCES "authorities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consultations" ADD CONSTRAINT "consultations_opportunity_id_fkey" FOREIGN KEY ("opportunity_id") REFERENCES "opportunities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "awards" ADD CONSTRAINT "awards_authority_id_fkey" FOREIGN KEY ("authority_id") REFERENCES "authorities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "awards" ADD CONSTRAINT "awards_opportunity_id_fkey" FOREIGN KEY ("opportunity_id") REFERENCES "opportunities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "award_suppliers" ADD CONSTRAINT "award_suppliers_award_id_fkey" FOREIGN KEY ("award_id") REFERENCES "awards"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "award_suppliers" ADD CONSTRAINT "award_suppliers_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_authority_id_fkey" FOREIGN KEY ("authority_id") REFERENCES "authorities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_opportunity_id_fkey" FOREIGN KEY ("opportunity_id") REFERENCES "opportunities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_suppliers" ADD CONSTRAINT "contract_suppliers_contract_id_fkey" FOREIGN KEY ("contract_id") REFERENCES "contracts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_suppliers" ADD CONSTRAINT "contract_suppliers_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_authority_id_fkey" FOREIGN KEY ("authority_id") REFERENCES "authorities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_contract_id_fkey" FOREIGN KEY ("contract_id") REFERENCES "contracts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procurement_documents" ADD CONSTRAINT "procurement_documents_opportunity_id_fkey" FOREIGN KEY ("opportunity_id") REFERENCES "opportunities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procurement_documents" ADD CONSTRAINT "procurement_documents_consultation_id_fkey" FOREIGN KEY ("consultation_id") REFERENCES "consultations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_chunks" ADD CONSTRAINT "document_chunks_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "procurement_documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "opportunity_analyses" ADD CONSTRAINT "opportunity_analyses_opportunity_id_fkey" FOREIGN KEY ("opportunity_id") REFERENCES "opportunities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_analyses" ADD CONSTRAINT "document_analyses_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "procurement_documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects" ADD CONSTRAINT "projects_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects" ADD CONSTRAINT "projects_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_filters" ADD CONSTRAINT "project_filters_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_searches" ADD CONSTRAINT "saved_searches_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_searches" ADD CONSTRAINT "saved_searches_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_searches" ADD CONSTRAINT "saved_searches_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "opportunity_matches" ADD CONSTRAINT "opportunity_matches_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "opportunity_matches" ADD CONSTRAINT "opportunity_matches_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "opportunity_matches" ADD CONSTRAINT "opportunity_matches_opportunity_id_fkey" FOREIGN KEY ("opportunity_id") REFERENCES "opportunities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "opportunity_trackings" ADD CONSTRAINT "opportunity_trackings_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "opportunity_trackings" ADD CONSTRAINT "opportunity_trackings_opportunity_id_fkey" FOREIGN KEY ("opportunity_id") REFERENCES "opportunities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "opportunity_trackings" ADD CONSTRAINT "opportunity_trackings_assignee_id_fkey" FOREIGN KEY ("assignee_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comments" ADD CONSTRAINT "comments_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comments" ADD CONSTRAINT "comments_opportunity_id_fkey" FOREIGN KEY ("opportunity_id") REFERENCES "opportunities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comments" ADD CONSTRAINT "comments_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_opportunity_id_fkey" FOREIGN KEY ("opportunity_id") REFERENCES "opportunities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bid_analyses" ADD CONSTRAINT "bid_analyses_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bid_analyses" ADD CONSTRAINT "bid_analyses_opportunity_id_fkey" FOREIGN KEY ("opportunity_id") REFERENCES "opportunities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bid_analyses" ADD CONSTRAINT "bid_analyses_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bid_analyses" ADD CONSTRAINT "bid_analyses_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_analyses" ADD CONSTRAINT "price_analyses_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_analyses" ADD CONSTRAINT "price_analyses_opportunity_id_fkey" FOREIGN KEY ("opportunity_id") REFERENCES "opportunities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_analyses" ADD CONSTRAINT "price_analyses_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proposals" ADD CONSTRAINT "proposals_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proposals" ADD CONSTRAINT "proposals_opportunity_id_fkey" FOREIGN KEY ("opportunity_id") REFERENCES "opportunities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proposals" ADD CONSTRAINT "proposals_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proposals" ADD CONSTRAINT "proposals_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proposal_versions" ADD CONSTRAINT "proposal_versions_proposal_id_fkey" FOREIGN KEY ("proposal_id") REFERENCES "proposals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proposal_versions" ADD CONSTRAINT "proposal_versions_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_opportunity_id_fkey" FOREIGN KEY ("opportunity_id") REFERENCES "opportunities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_rules" ADD CONSTRAINT "notification_rules_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_rules" ADD CONSTRAINT "notification_rules_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_rules" ADD CONSTRAINT "notification_rules_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_conversations" ADD CONSTRAINT "ai_conversations_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_conversations" ADD CONSTRAINT "ai_conversations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_messages" ADD CONSTRAINT "ai_messages_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "ai_conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_usage_logs" ADD CONSTRAINT "ai_usage_logs_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "search_logs" ADD CONSTRAINT "search_logs_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
