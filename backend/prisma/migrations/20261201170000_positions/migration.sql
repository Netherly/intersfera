-- Справочник должностей. Коды прежних мест сохранены, чтобы текущие сотрудники не отвязались.

CREATE TABLE "positions" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "workplace" TEXT NOT NULL,
    "role_name" TEXT NOT NULL,
    "departments" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "positions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "positions_code_key" ON "positions"("code");

INSERT INTO "positions" ("code", "title", "workplace", "role_name", "departments", "is_system", "sort_order") VALUES
('director', 'Исполнительный директор', 'director', 'Директор', ARRAY['appeals', 'legal', 'accounting', 'technical'], true, 0),
('arb', 'Юрист по арбитражным делам', 'legal', 'Юрист', ARRAY['legal'], false, 1),
('debt', 'Юрист по взысканию задолженности', 'legal', 'Юрист', ARRAY['legal'], false, 2),
('engineer', 'Главный инженер', 'technical', 'Техник', ARRAY['technical'], false, 3),
('techclerk', 'Делопроизводитель технического отдела', 'techclerk', 'Сотрудник', ARRAY['technical', 'appeals'], false, 4),
('accountant', 'Бухгалтер', 'accounting', 'Бухгалтер', ARRAY['accounting'], false, 5),
('secretary', 'Делопроизводитель', 'appeals', 'Сотрудник', ARRAY['appeals'], false, 6),
('kashuba', 'Инженер по эксплуатации', 'technical', 'Техник', ARRAY['technical'], false, 7),
('resident1', 'Специалист по работе с населением · участок 1', 'appeals', 'Сотрудник', ARRAY['appeals'], false, 8),
('resident2', 'Специалист по работе с населением · участок 2', 'appeals', 'Сотрудник', ARRAY['appeals'], false, 9),
('cleaning', 'Специалист службы клининга', 'appeals', 'Сотрудник', ARRAY['appeals'], false, 10);
