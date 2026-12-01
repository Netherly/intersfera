-- Учётные записи, должности и аварийная остановка. Старые строки остаются
-- рабочими: статус active, пароль уже задан, номер сеанса 1.

ALTER TABLE "users" ADD COLUMN "email" TEXT NOT NULL DEFAULT '';
ALTER TABLE "users" ADD COLUMN "position" TEXT NOT NULL DEFAULT '';
ALTER TABLE "users" ADD COLUMN "requested_position" TEXT NOT NULL DEFAULT '';
ALTER TABLE "users" ADD COLUMN "access_status" TEXT NOT NULL DEFAULT 'active';
ALTER TABLE "users" ADD COLUMN "session_version" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "users" ADD COLUMN "staff_number" TEXT NOT NULL DEFAULT '';
ALTER TABLE "users" ADD COLUMN "password_set" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "users" ADD COLUMN "block_reason" TEXT NOT NULL DEFAULT '';
ALTER TABLE "users" ADD COLUMN "blocked_at" TIMESTAMP(3);
ALTER TABLE "users" ADD COLUMN "dismissed_at" TIMESTAMP(3);
ALTER TABLE "users" ADD COLUMN "approved_at" TIMESTAMP(3);

CREATE INDEX "users_position_idx" ON "users"("position");
CREATE INDEX "users_access_status_idx" ON "users"("access_status");

UPDATE "users"
SET "staff_number" = 'СОТР-' || LPAD("id"::text, 4, '0'),
    "approved_at" = COALESCE("approved_at", "created_at")
WHERE "role" <> 'super_admin' AND "staff_number" = '';

UPDATE "users"
SET "position" = 'secretary'
WHERE "login" = 'clerk' AND "position" = '';

CREATE TABLE "platform_control" (
    "id" INTEGER NOT NULL,
    "emergency_active" BOOLEAN NOT NULL DEFAULT false,
    "emergency_authority" TEXT NOT NULL DEFAULT '',
    "emergency_reason" TEXT NOT NULL DEFAULT '',
    "emergency_started_at" TIMESTAMP(3),
    "emergency_started_by_id" INTEGER,
    "emergency_started_by_name" TEXT NOT NULL DEFAULT '',
    "emergency_revoked" INTEGER NOT NULL DEFAULT 0,
    "emergency_restored_at" TIMESTAMP(3),

    CONSTRAINT "platform_control_pkey" PRIMARY KEY ("id")
);

INSERT INTO "platform_control" ("id") VALUES (1);
