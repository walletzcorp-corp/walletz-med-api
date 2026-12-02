-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('INVITED', 'ACTIVE', 'BLOCKED', 'CLOSED');

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('PLATFORM_ADMIN', 'ORG_ADMIN', 'UNIT_MANAGER', 'TECH_RESPONSIBLE', 'PROFESSIONAL', 'RECEPTION', 'FINANCE_STOCK', 'AUDITOR', 'SUPPORT');

-- CreateEnum
CREATE TYPE "MembershipStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'ENDED');

-- CreateEnum
CREATE TYPE "InviteStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REVOKED');

-- CreateEnum
CREATE TYPE "LinkStatus" AS ENUM ('PENDING', 'ACTIVE', 'EXPIRED', 'SUSPENDED', 'ENDED');

-- CreateEnum
CREATE TYPE "ProfessionalStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "ResourceType" AS ENUM ('ROOM', 'CHAIR', 'EQUIPMENT');

-- CreateEnum
CREATE TYPE "ResourceStatus" AS ENUM ('DRAFT', 'ACTIVE', 'BLOCKED', 'INACTIVE');

-- CreateEnum
CREATE TYPE "CatalogKind" AS ENUM ('SERVICE', 'PROCEDURE');

-- CreateEnum
CREATE TYPE "ConfigStatus" AS ENUM ('DRAFT', 'APPROVED', 'PUBLISHED', 'SUPERSEDED');

-- CreateEnum
CREATE TYPE "SupportAccessStatus" AS ENUM ('REQUESTED', 'APPROVED', 'REJECTED', 'REVOKED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "OrgStatus" ADD VALUE 'VALIDATING';
ALTER TYPE "OrgStatus" ADD VALUE 'SUSPENDED';

-- DropForeignKey
ALTER TABLE "units" DROP CONSTRAINT "units_organization_id_fkey";

-- AlterTable
ALTER TABLE "audit_event" ADD COLUMN     "actor_role" TEXT,
ADD COLUMN     "actor_type" TEXT NOT NULL DEFAULT 'USER',
ADD COLUMN     "changes" JSONB,
ADD COLUMN     "origin" TEXT;

-- AlterTable
ALTER TABLE "organization" ADD COLUMN     "brand_logo_url" TEXT,
ADD COLUMN     "brand_primary_color" TEXT,
ADD COLUMN     "contact_email" TEXT,
ADD COLUMN     "contact_phone" TEXT,
ADD COLUMN     "custom_domain" TEXT,
ALTER COLUMN "status" SET DEFAULT 'DRAFT';

-- AlterTable
ALTER TABLE "units" ADD COLUMN     "phone" TEXT,
ADD COLUMN     "responsible_name" TEXT,
ADD COLUMN     "tenant_id" TEXT;

-- Preenche o tenant das unidades já existentes a partir da organização (base legada).
UPDATE "units" u SET "tenant_id" = o."tenant_id" FROM "organization" o WHERE o."organization_id" = u."organization_id";
ALTER TABLE "units" ALTER COLUMN "tenant_id" SET NOT NULL;

-- CreateTable
CREATE TABLE "app_user" (
    "user_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "password_hash" TEXT,
    "status" "UserStatus" NOT NULL DEFAULT 'INVITED',
    "mfa_secret" TEXT,
    "mfa_enabled" BOOLEAN NOT NULL DEFAULT false,
    "failed_logins" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMP(3),
    "row_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "app_user_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "membership" (
    "membership_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "unit_id" TEXT,
    "role" "Role" NOT NULL,
    "starts_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ends_at" TIMESTAMP(3),
    "status" "MembershipStatus" NOT NULL DEFAULT 'ACTIVE',

    CONSTRAINT "membership_pkey" PRIMARY KEY ("membership_id")
);

-- CreateTable
CREATE TABLE "invite" (
    "invite_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "status" "InviteStatus" NOT NULL DEFAULT 'PENDING',
    "invited_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "accepted_at" TIMESTAMP(3),

    CONSTRAINT "invite_pkey" PRIMARY KEY ("invite_id")
);

-- CreateTable
CREATE TABLE "professional" (
    "professional_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "user_id" TEXT,
    "name" TEXT NOT NULL,
    "council_type" TEXT NOT NULL,
    "council_number" TEXT NOT NULL,
    "council_uf" TEXT NOT NULL,
    "status" "ProfessionalStatus" NOT NULL DEFAULT 'ACTIVE',
    "row_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "professional_pkey" PRIMARY KEY ("professional_id")
);

-- CreateTable
CREATE TABLE "specialty" (
    "specialty_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "specialty_pkey" PRIMARY KEY ("specialty_id")
);

-- CreateTable
CREATE TABLE "professional_specialty" (
    "tenant_id" TEXT NOT NULL,
    "professional_id" TEXT NOT NULL,
    "specialty_id" TEXT NOT NULL,

    CONSTRAINT "professional_specialty_pkey" PRIMARY KEY ("professional_id","specialty_id")
);

-- CreateTable
CREATE TABLE "professional_link" (
    "link_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "professional_id" TEXT NOT NULL,
    "unit_id" TEXT NOT NULL,
    "function" TEXT NOT NULL,
    "starts_at" TIMESTAMP(3) NOT NULL,
    "ends_at" TIMESTAMP(3),
    "status" "LinkStatus" NOT NULL DEFAULT 'PENDING',
    "row_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "professional_link_pkey" PRIMARY KEY ("link_id")
);

-- CreateTable
CREATE TABLE "resource" (
    "resource_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "unit_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "type" "ResourceType" NOT NULL,
    "name" TEXT NOT NULL,
    "location" TEXT,
    "capacity" INTEGER NOT NULL DEFAULT 1,
    "constraints" TEXT,
    "status" "ResourceStatus" NOT NULL DEFAULT 'DRAFT',
    "valid_from" TIMESTAMP(3),
    "valid_to" TIMESTAMP(3),
    "row_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "resource_pkey" PRIMARY KEY ("resource_id")
);

-- CreateTable
CREATE TABLE "catalog_service" (
    "service_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "specialty_id" TEXT,
    "code" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "kind" "CatalogKind" NOT NULL,
    "name" TEXT NOT NULL,
    "duration_minutes" INTEGER NOT NULL,
    "requirements" TEXT,
    "status" "ConfigStatus" NOT NULL DEFAULT 'DRAFT',
    "valid_from" TIMESTAMP(3),
    "valid_to" TIMESTAMP(3),
    "approved_by" TEXT,
    "published_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "catalog_service_pkey" PRIMARY KEY ("service_id")
);

-- CreateTable
CREATE TABLE "price_rule" (
    "price_rule_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "service_id" TEXT NOT NULL,
    "payer_type" TEXT NOT NULL,
    "amount_cents" INTEGER NOT NULL,
    "currency" TEXT NOT NULL,
    "valid_from" TIMESTAMP(3) NOT NULL,
    "valid_to" TIMESTAMP(3),
    "approved_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "price_rule_pkey" PRIMARY KEY ("price_rule_id")
);

-- CreateTable
CREATE TABLE "support_access" (
    "support_access_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "support_user_id" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "SupportAccessStatus" NOT NULL DEFAULT 'REQUESTED',
    "starts_at" TIMESTAMP(3) NOT NULL,
    "ends_at" TIMESTAMP(3) NOT NULL,
    "requested_by" TEXT NOT NULL,
    "approved_by" TEXT,
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "support_access_pkey" PRIMARY KEY ("support_access_id")
);

-- CreateTable
CREATE TABLE "status_history" (
    "history_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "object_type" TEXT NOT NULL,
    "object_id" TEXT NOT NULL,
    "from_status" TEXT,
    "to_status" TEXT NOT NULL,
    "reason" TEXT,
    "actor_id" TEXT,
    "occurred_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "status_history_pkey" PRIMARY KEY ("history_id")
);

-- CreateTable
CREATE TABLE "domain_event" (
    "event_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "unit_id" TEXT,
    "type" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "correlation_id" TEXT NOT NULL,
    "occurred_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processed_at" TIMESTAMP(3),

    CONSTRAINT "domain_event_pkey" PRIMARY KEY ("event_id")
);

-- CreateTable
CREATE TABLE "idempotency_key" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "route" TEXT NOT NULL,
    "status_code" INTEGER NOT NULL,
    "response" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "idempotency_key_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "app_user_email_key" ON "app_user"("email");

-- CreateIndex
CREATE UNIQUE INDEX "app_user_user_id_tenant_id_key" ON "app_user"("user_id", "tenant_id");

-- CreateIndex
CREATE INDEX "membership_tenant_id_user_id_idx" ON "membership"("tenant_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "invite_token_hash_key" ON "invite"("token_hash");

-- CreateIndex
CREATE INDEX "invite_tenant_id_user_id_idx" ON "invite"("tenant_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "professional_professional_id_tenant_id_key" ON "professional"("professional_id", "tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "professional_tenant_id_council_type_council_number_council__key" ON "professional"("tenant_id", "council_type", "council_number", "council_uf");

-- CreateIndex
CREATE UNIQUE INDEX "specialty_specialty_id_tenant_id_key" ON "specialty"("specialty_id", "tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "specialty_tenant_id_code_key" ON "specialty"("tenant_id", "code");

-- CreateIndex
CREATE INDEX "professional_link_tenant_id_unit_id_idx" ON "professional_link"("tenant_id", "unit_id");

-- CreateIndex
CREATE UNIQUE INDEX "resource_unit_id_code_key" ON "resource"("unit_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "catalog_service_service_id_tenant_id_key" ON "catalog_service"("service_id", "tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "catalog_service_tenant_id_code_version_key" ON "catalog_service"("tenant_id", "code", "version");

-- CreateIndex
CREATE INDEX "support_access_tenant_id_idx" ON "support_access"("tenant_id");

-- CreateIndex
CREATE INDEX "status_history_tenant_id_object_type_object_id_idx" ON "status_history"("tenant_id", "object_type", "object_id");

-- CreateIndex
CREATE INDEX "domain_event_tenant_id_type_idx" ON "domain_event"("tenant_id", "type");

-- CreateIndex
CREATE UNIQUE INDEX "idempotency_key_tenant_id_key_route_key" ON "idempotency_key"("tenant_id", "key", "route");

-- CreateIndex
CREATE INDEX "audit_event_tenant_id_occurred_at_idx" ON "audit_event"("tenant_id", "occurred_at");

-- CreateIndex
CREATE UNIQUE INDEX "organization_cnpj_digits_key" ON "organization"("cnpj_digits");

-- CreateIndex
CREATE UNIQUE INDEX "organization_custom_domain_key" ON "organization"("custom_domain");

-- CreateIndex
CREATE UNIQUE INDEX "organization_organization_id_tenant_id_key" ON "organization"("organization_id", "tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "units_unit_id_tenant_id_key" ON "units"("unit_id", "tenant_id");

-- AddForeignKey
ALTER TABLE "units" ADD CONSTRAINT "units_organization_id_tenant_id_fkey" FOREIGN KEY ("organization_id", "tenant_id") REFERENCES "organization"("organization_id", "tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "app_user" ADD CONSTRAINT "app_user_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membership" ADD CONSTRAINT "membership_user_id_tenant_id_fkey" FOREIGN KEY ("user_id", "tenant_id") REFERENCES "app_user"("user_id", "tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membership" ADD CONSTRAINT "membership_unit_id_tenant_id_fkey" FOREIGN KEY ("unit_id", "tenant_id") REFERENCES "units"("unit_id", "tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invite" ADD CONSTRAINT "invite_user_id_tenant_id_fkey" FOREIGN KEY ("user_id", "tenant_id") REFERENCES "app_user"("user_id", "tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "professional_specialty" ADD CONSTRAINT "professional_specialty_professional_id_tenant_id_fkey" FOREIGN KEY ("professional_id", "tenant_id") REFERENCES "professional"("professional_id", "tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "professional_specialty" ADD CONSTRAINT "professional_specialty_specialty_id_tenant_id_fkey" FOREIGN KEY ("specialty_id", "tenant_id") REFERENCES "specialty"("specialty_id", "tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "professional_link" ADD CONSTRAINT "professional_link_professional_id_tenant_id_fkey" FOREIGN KEY ("professional_id", "tenant_id") REFERENCES "professional"("professional_id", "tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "professional_link" ADD CONSTRAINT "professional_link_unit_id_tenant_id_fkey" FOREIGN KEY ("unit_id", "tenant_id") REFERENCES "units"("unit_id", "tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resource" ADD CONSTRAINT "resource_unit_id_tenant_id_fkey" FOREIGN KEY ("unit_id", "tenant_id") REFERENCES "units"("unit_id", "tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_service" ADD CONSTRAINT "catalog_service_specialty_id_tenant_id_fkey" FOREIGN KEY ("specialty_id", "tenant_id") REFERENCES "specialty"("specialty_id", "tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_rule" ADD CONSTRAINT "price_rule_service_id_tenant_id_fkey" FOREIGN KEY ("service_id", "tenant_id") REFERENCES "catalog_service"("service_id", "tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Auditoria append-only: o banco recusa alteração e exclusão de eventos.
CREATE OR REPLACE FUNCTION audit_event_immutable() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'tabela append-only: % não é permitido', TG_OP;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_event_no_update_delete
BEFORE UPDATE OR DELETE ON "audit_event"
FOR EACH ROW EXECUTE FUNCTION audit_event_immutable();

-- Mesma garantia para o histórico de estados.
CREATE TRIGGER status_history_no_update_delete
BEFORE UPDATE OR DELETE ON "status_history"
FOR EACH ROW EXECUTE FUNCTION audit_event_immutable();
