-- CreateEnum
CREATE TYPE "PatientStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "RelativeKind" AS ENUM ('LEGAL_GUARDIAN', 'EMERGENCY_CONTACT', 'COMPANION');

-- CreateEnum
CREATE TYPE "AlertType" AS ENUM ('ALLERGY', 'CONDITION', 'WARNING');

-- CreateEnum
CREATE TYPE "AlertSeverity" AS ENUM ('LOW', 'MEDIUM', 'HIGH');

-- CreateEnum
CREATE TYPE "AlertStatus" AS ENUM ('ACTIVE', 'RESOLVED');

-- CreateEnum
CREATE TYPE "ConsentStatus" AS ENUM ('GRANTED', 'REVOKED', 'SUPERSEDED');

-- AlterTable
ALTER TABLE "organization" ADD COLUMN     "patient_sequence" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "patient" (
    "patient_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "social_name" TEXT,
    "search_name" TEXT NOT NULL,
    "birth_date" DATE NOT NULL,
    "sex" TEXT,
    "cpf" TEXT,
    "cns" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "zip_code" TEXT,
    "street" TEXT,
    "street_number" TEXT,
    "complement" TEXT,
    "district" TEXT,
    "city" TEXT,
    "state" TEXT,
    "status" "PatientStatus" NOT NULL DEFAULT 'ACTIVE',
    "row_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "patient_pkey" PRIMARY KEY ("patient_id")
);

-- CreateTable
CREATE TABLE "patient_relative" (
    "relative_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "patient_id" TEXT NOT NULL,
    "kind" "RelativeKind" NOT NULL,
    "relationship" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "cpf" TEXT,
    "can_consent" BOOLEAN NOT NULL DEFAULT false,
    "can_view_records" BOOLEAN NOT NULL DEFAULT false,
    "can_pick_up_documents" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "ended_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "patient_relative_pkey" PRIMARY KEY ("relative_id")
);

-- CreateTable
CREATE TABLE "patient_insurance" (
    "insurance_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "patient_id" TEXT NOT NULL,
    "insurer_name" TEXT NOT NULL,
    "plan_name" TEXT,
    "card_number" TEXT NOT NULL,
    "valid_until" DATE,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "patient_insurance_pkey" PRIMARY KEY ("insurance_id")
);

-- CreateTable
CREATE TABLE "clinical_alert" (
    "alert_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "patient_id" TEXT NOT NULL,
    "type" "AlertType" NOT NULL,
    "severity" "AlertSeverity" NOT NULL,
    "description" TEXT NOT NULL,
    "status" "AlertStatus" NOT NULL DEFAULT 'ACTIVE',
    "recorded_by" TEXT,
    "resolved_at" TIMESTAMP(3),
    "resolved_by" TEXT,
    "resolution_note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "clinical_alert_pkey" PRIMARY KEY ("alert_id")
);

-- CreateTable
CREATE TABLE "patient_consent" (
    "consent_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "patient_id" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "term_version" TEXT NOT NULL,
    "status" "ConsentStatus" NOT NULL DEFAULT 'GRANTED',
    "granted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "valid_until" TIMESTAMP(3),
    "granted_by_relative_id" TEXT,
    "collected_by" TEXT,
    "revoked_at" TIMESTAMP(3),
    "revoked_by" TEXT,
    "revoked_reason" TEXT,

    CONSTRAINT "patient_consent_pkey" PRIMARY KEY ("consent_id")
);

-- CreateTable
CREATE TABLE "patient_preference" (
    "patient_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "preferred_channel" TEXT,
    "accessibility_needs" TEXT[],
    "communication_notes" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "patient_preference_pkey" PRIMARY KEY ("patient_id")
);

-- CreateIndex
CREATE INDEX "patient_tenant_id_search_name_idx" ON "patient"("tenant_id", "search_name");

-- CreateIndex
CREATE INDEX "patient_tenant_id_birth_date_idx" ON "patient"("tenant_id", "birth_date");

-- CreateIndex
CREATE INDEX "patient_tenant_id_phone_idx" ON "patient"("tenant_id", "phone");

-- CreateIndex
CREATE UNIQUE INDEX "patient_patient_id_tenant_id_key" ON "patient"("patient_id", "tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "patient_tenant_id_code_key" ON "patient"("tenant_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "patient_tenant_id_cpf_key" ON "patient"("tenant_id", "cpf");

-- CreateIndex
CREATE UNIQUE INDEX "patient_tenant_id_cns_key" ON "patient"("tenant_id", "cns");

-- CreateIndex
CREATE INDEX "patient_relative_tenant_id_patient_id_idx" ON "patient_relative"("tenant_id", "patient_id");

-- CreateIndex
CREATE UNIQUE INDEX "patient_relative_relative_id_tenant_id_key" ON "patient_relative"("relative_id", "tenant_id");

-- CreateIndex
CREATE INDEX "patient_insurance_tenant_id_patient_id_idx" ON "patient_insurance"("tenant_id", "patient_id");

-- CreateIndex
CREATE UNIQUE INDEX "patient_insurance_patient_id_insurer_name_card_number_key" ON "patient_insurance"("patient_id", "insurer_name", "card_number");

-- CreateIndex
CREATE INDEX "clinical_alert_tenant_id_patient_id_status_idx" ON "clinical_alert"("tenant_id", "patient_id", "status");

-- CreateIndex
CREATE INDEX "patient_consent_tenant_id_patient_id_purpose_idx" ON "patient_consent"("tenant_id", "patient_id", "purpose");

-- CreateIndex
CREATE UNIQUE INDEX "patient_preference_patient_id_tenant_id_key" ON "patient_preference"("patient_id", "tenant_id");

-- CreateIndex
CREATE INDEX "audit_event_tenant_id_object_idx" ON "audit_event"("tenant_id", "object");

-- AddForeignKey
ALTER TABLE "patient_relative" ADD CONSTRAINT "patient_relative_patient_id_tenant_id_fkey" FOREIGN KEY ("patient_id", "tenant_id") REFERENCES "patient"("patient_id", "tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_insurance" ADD CONSTRAINT "patient_insurance_patient_id_tenant_id_fkey" FOREIGN KEY ("patient_id", "tenant_id") REFERENCES "patient"("patient_id", "tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clinical_alert" ADD CONSTRAINT "clinical_alert_patient_id_tenant_id_fkey" FOREIGN KEY ("patient_id", "tenant_id") REFERENCES "patient"("patient_id", "tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_consent" ADD CONSTRAINT "patient_consent_patient_id_tenant_id_fkey" FOREIGN KEY ("patient_id", "tenant_id") REFERENCES "patient"("patient_id", "tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_consent" ADD CONSTRAINT "patient_consent_granted_by_relative_id_tenant_id_fkey" FOREIGN KEY ("granted_by_relative_id", "tenant_id") REFERENCES "patient_relative"("relative_id", "tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_preference" ADD CONSTRAINT "patient_preference_patient_id_tenant_id_fkey" FOREIGN KEY ("patient_id", "tenant_id") REFERENCES "patient"("patient_id", "tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Nada de paciente é apagado: o banco recusa DELETE (inativar, revogar ou resolver muda só o status).
CREATE OR REPLACE FUNCTION patient_data_no_delete() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'exclusão não permitida em %: use inativar, revogar ou resolver', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER patient_no_delete BEFORE DELETE ON "patient"
FOR EACH ROW EXECUTE FUNCTION patient_data_no_delete();

CREATE TRIGGER patient_consent_no_delete BEFORE DELETE ON "patient_consent"
FOR EACH ROW EXECUTE FUNCTION patient_data_no_delete();

CREATE TRIGGER clinical_alert_no_delete BEFORE DELETE ON "clinical_alert"
FOR EACH ROW EXECUTE FUNCTION patient_data_no_delete();

CREATE TRIGGER patient_relative_no_delete BEFORE DELETE ON "patient_relative"
FOR EACH ROW EXECUTE FUNCTION patient_data_no_delete();
