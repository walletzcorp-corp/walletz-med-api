-- AlterTable
ALTER TABLE "app_user" ADD COLUMN     "phone" TEXT;

-- AlterTable
ALTER TABLE "organization" ADD COLUMN     "address_source" TEXT NOT NULL DEFAULT 'MANUAL',
ADD COLUMN     "catalog_sequence" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "city" TEXT,
ADD COLUMN     "code" TEXT,
ADD COLUMN     "complement" TEXT,
ADD COLUMN     "district" TEXT,
ADD COLUMN     "resource_sequence" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "specialty_sequence" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "state" TEXT,
ADD COLUMN     "street" TEXT,
ADD COLUMN     "street_number" TEXT,
ADD COLUMN     "unit_sequence" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "website" TEXT,
ADD COLUMN     "zip_code" TEXT;

-- CreateTable
CREATE TABLE "password_reset_token" (
    "reset_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "used_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_reset_token_pkey" PRIMARY KEY ("reset_id")
);

-- CreateTable
CREATE TABLE "unit_catalog_item" (
    "tenant_id" TEXT NOT NULL,
    "unit_id" TEXT NOT NULL,
    "service_code" TEXT NOT NULL,
    "available" BOOLEAN NOT NULL DEFAULT true,
    "price_cents" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "unit_catalog_item_pkey" PRIMARY KEY ("unit_id","service_code")
);

-- CreateTable
CREATE TABLE "resource_unit_share" (
    "tenant_id" TEXT NOT NULL,
    "resource_id" TEXT NOT NULL,
    "unit_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "resource_unit_share_pkey" PRIMARY KEY ("resource_id","unit_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "password_reset_token_token_hash_key" ON "password_reset_token"("token_hash");

-- CreateIndex
CREATE INDEX "password_reset_token_tenant_id_user_id_idx" ON "password_reset_token"("tenant_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "organization_code_key" ON "organization"("code");

-- CreateIndex
CREATE UNIQUE INDEX "resource_resource_id_tenant_id_key" ON "resource"("resource_id", "tenant_id");

-- AddForeignKey
ALTER TABLE "password_reset_token" ADD CONSTRAINT "password_reset_token_user_id_tenant_id_fkey" FOREIGN KEY ("user_id", "tenant_id") REFERENCES "app_user"("user_id", "tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unit_catalog_item" ADD CONSTRAINT "unit_catalog_item_unit_id_tenant_id_fkey" FOREIGN KEY ("unit_id", "tenant_id") REFERENCES "units"("unit_id", "tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resource_unit_share" ADD CONSTRAINT "resource_unit_share_resource_id_tenant_id_fkey" FOREIGN KEY ("resource_id", "tenant_id") REFERENCES "resource"("resource_id", "tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resource_unit_share" ADD CONSTRAINT "resource_unit_share_unit_id_tenant_id_fkey" FOREIGN KEY ("unit_id", "tenant_id") REFERENCES "units"("unit_id", "tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Preenche o código das organizações existentes (único e imutável a partir de agora).
UPDATE "organization" SET "code" = 'ORG-' || upper(substr(md5("organization_id"), 1, 8)) WHERE "code" IS NULL;
ALTER TABLE "organization" ALTER COLUMN "code" SET NOT NULL;

-- Contadores dos códigos automáticos partem do total já existente na organização.
UPDATE "organization" o SET
  "unit_sequence" = (SELECT count(*) FROM "units" u WHERE u."organization_id" = o."organization_id"),
  "resource_sequence" = (SELECT count(*) FROM "resource" r WHERE r."tenant_id" = o."tenant_id"),
  "catalog_sequence" = (SELECT count(*) FROM "catalog_service" c WHERE c."tenant_id" = o."tenant_id"),
  "specialty_sequence" = (SELECT count(*) FROM "specialty" sp WHERE sp."tenant_id" = o."tenant_id");
