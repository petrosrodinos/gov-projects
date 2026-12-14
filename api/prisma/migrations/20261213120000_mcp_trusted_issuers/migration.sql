-- CreateTable
CREATE TABLE "mcp_trusted_issuers" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "issuer" TEXT NOT NULL,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mcp_trusted_issuers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "mcp_trusted_issuers_organization_id_key" ON "mcp_trusted_issuers"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "mcp_trusted_issuers_issuer_key" ON "mcp_trusted_issuers"("issuer");

-- AddForeignKey
ALTER TABLE "mcp_trusted_issuers" ADD CONSTRAINT "mcp_trusted_issuers_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
