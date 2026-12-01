-- Журнал делопроизводства. Демонстрационные карточки сюда не записываются.

CREATE TABLE "office_snapshot" (
    "id" INTEGER NOT NULL,
    "rev" INTEGER NOT NULL DEFAULT 0,
    "payload" JSONB NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "office_snapshot_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "office_blobs" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "mime" TEXT NOT NULL DEFAULT '',
    "size" INTEGER NOT NULL,
    "path" TEXT NOT NULL,
    "user_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "office_blobs_pkey" PRIMARY KEY ("id")
);
