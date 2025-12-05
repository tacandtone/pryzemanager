-- AlterTable
ALTER TABLE "price_book_versions" ADD COLUMN     "current_stage_id" TEXT;

-- AlterTable
ALTER TABLE "price_books" ADD COLUMN     "lifecycle_config_id" TEXT;

-- CreateTable
CREATE TABLE "lifecycle_configs" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lifecycle_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lifecycle_stages" (
    "id" TEXT NOT NULL,
    "lifecycle_config_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "description" TEXT,
    "is_initial" BOOLEAN NOT NULL DEFAULT false,
    "is_final" BOOLEAN NOT NULL DEFAULT false,
    "requires_approval" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lifecycle_stages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lifecycle_transitions" (
    "id" TEXT NOT NULL,
    "lifecycle_config_id" TEXT NOT NULL,
    "from_stage_id" TEXT NOT NULL,
    "to_stage_id" TEXT NOT NULL,
    "requires_approval" BOOLEAN NOT NULL DEFAULT false,
    "auto_transition" BOOLEAN NOT NULL DEFAULT false,
    "conditions" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lifecycle_transitions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "approval_steps" (
    "id" TEXT NOT NULL,
    "lifecycle_config_id" TEXT NOT NULL,
    "stage_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "required_role_id" TEXT,
    "required_permission" TEXT,
    "min_approvers" INTEGER NOT NULL DEFAULT 1,
    "allow_self_approval" BOOLEAN NOT NULL DEFAULT false,
    "timeout_hours" INTEGER,
    "description" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "approval_steps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "version_approval_steps" (
    "id" TEXT NOT NULL,
    "version_id" TEXT NOT NULL,
    "approval_step_id" TEXT NOT NULL,
    "status" "approval_state" NOT NULL DEFAULT 'REQUESTED',
    "requested_by" TEXT NOT NULL,
    "requested_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_by" TEXT,
    "completed_at" TIMESTAMP(3),
    "comment" TEXT,

    CONSTRAINT "version_approval_steps_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "lifecycle_stages_lifecycle_config_id_order_idx" ON "lifecycle_stages"("lifecycle_config_id", "order");

-- CreateIndex
CREATE UNIQUE INDEX "lifecycle_stages_lifecycle_config_id_key_key" ON "lifecycle_stages"("lifecycle_config_id", "key");

-- CreateIndex
CREATE UNIQUE INDEX "lifecycle_stages_lifecycle_config_id_order_key" ON "lifecycle_stages"("lifecycle_config_id", "order");

-- CreateIndex
CREATE UNIQUE INDEX "lifecycle_transitions_lifecycle_config_id_from_stage_id_to__key" ON "lifecycle_transitions"("lifecycle_config_id", "from_stage_id", "to_stage_id");

-- CreateIndex
CREATE INDEX "approval_steps_lifecycle_config_id_stage_id_idx" ON "approval_steps"("lifecycle_config_id", "stage_id");

-- CreateIndex
CREATE UNIQUE INDEX "approval_steps_lifecycle_config_id_stage_id_order_key" ON "approval_steps"("lifecycle_config_id", "stage_id", "order");

-- CreateIndex
CREATE INDEX "version_approval_steps_version_id_status_idx" ON "version_approval_steps"("version_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "version_approval_steps_version_id_approval_step_id_key" ON "version_approval_steps"("version_id", "approval_step_id");

-- AddForeignKey
ALTER TABLE "price_books" ADD CONSTRAINT "price_books_lifecycle_config_id_fkey" FOREIGN KEY ("lifecycle_config_id") REFERENCES "lifecycle_configs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_book_versions" ADD CONSTRAINT "price_book_versions_current_stage_id_fkey" FOREIGN KEY ("current_stage_id") REFERENCES "lifecycle_stages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lifecycle_configs" ADD CONSTRAINT "lifecycle_configs_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lifecycle_stages" ADD CONSTRAINT "lifecycle_stages_lifecycle_config_id_fkey" FOREIGN KEY ("lifecycle_config_id") REFERENCES "lifecycle_configs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lifecycle_transitions" ADD CONSTRAINT "lifecycle_transitions_lifecycle_config_id_fkey" FOREIGN KEY ("lifecycle_config_id") REFERENCES "lifecycle_configs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lifecycle_transitions" ADD CONSTRAINT "lifecycle_transitions_from_stage_id_fkey" FOREIGN KEY ("from_stage_id") REFERENCES "lifecycle_stages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lifecycle_transitions" ADD CONSTRAINT "lifecycle_transitions_to_stage_id_fkey" FOREIGN KEY ("to_stage_id") REFERENCES "lifecycle_stages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_steps" ADD CONSTRAINT "approval_steps_lifecycle_config_id_fkey" FOREIGN KEY ("lifecycle_config_id") REFERENCES "lifecycle_configs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_steps" ADD CONSTRAINT "approval_steps_stage_id_fkey" FOREIGN KEY ("stage_id") REFERENCES "lifecycle_stages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_steps" ADD CONSTRAINT "approval_steps_required_role_id_fkey" FOREIGN KEY ("required_role_id") REFERENCES "roles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "version_approval_steps" ADD CONSTRAINT "version_approval_steps_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "price_book_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "version_approval_steps" ADD CONSTRAINT "version_approval_steps_approval_step_id_fkey" FOREIGN KEY ("approval_step_id") REFERENCES "approval_steps"("id") ON DELETE CASCADE ON UPDATE CASCADE;
