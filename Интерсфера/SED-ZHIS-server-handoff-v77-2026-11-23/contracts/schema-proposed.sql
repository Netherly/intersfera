-- СЭД ЖИС v77. Проект базовой схемы PostgreSQL 17. Не заменяет прикладные проверки прав и переходов.
BEGIN;

-- Должности
CREATE TABLE positions (
    id uuid PRIMARY KEY,
    code text NOT NULL,
    title text NOT NULL,
    active boolean NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (code),
    CHECK (revision > 0)
);

-- Личные учётные записи
CREATE TABLE users (
    id uuid PRIMARY KEY,
    login text NOT NULL,
    full_name text NOT NULL,
    email text,
    password_hash text,
    status text NOT NULL,
    auth_version integer NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (login),
    CHECK (revision > 0)
);

-- Назначения на должности
CREATE TABLE user_positions (
    id uuid PRIMARY KEY,
    user_id uuid NOT NULL,
    position_id uuid NOT NULL,
    valid_from timestamptz NOT NULL,
    valid_to timestamptz,
    assigned_by uuid NOT NULL,
    reason text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Устройства СЭД
CREATE TABLE devices (
    id uuid PRIMARY KEY,
    user_id uuid NOT NULL,
    label text NOT NULL,
    status text NOT NULL,
    last_seen_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Сеансы
CREATE TABLE sessions (
    id uuid PRIMARY KEY,
    user_id uuid NOT NULL,
    device_id uuid,
    token_hash text NOT NULL,
    auth_version integer NOT NULL,
    expires_at timestamptz NOT NULL,
    revoked_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (token_hash),
    CHECK (revision > 0)
);

-- Замещение
CREATE TABLE delegations (
    id uuid PRIMARY KEY,
    from_position_id uuid NOT NULL,
    to_position_id uuid NOT NULL,
    valid_from timestamptz NOT NULL,
    valid_to timestamptz NOT NULL,
    permissions jsonb NOT NULL,
    scope jsonb NOT NULL,
    status text NOT NULL,
    approved_by uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Аварийные остановки доступа
CREATE TABLE access_stops (
    id uuid PRIMARY KEY,
    authority_position_id uuid NOT NULL,
    reason text NOT NULL,
    started_by uuid NOT NULL,
    started_at timestamptz NOT NULL,
    resumed_by uuid,
    resumed_at timestamptz,
    scope jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Журнал действий
CREATE TABLE audit_events (
    id uuid PRIMARY KEY,
    actor_user_id uuid,
    actor_position_id uuid,
    actor_snapshot jsonb NOT NULL,
    event_type text NOT NULL,
    entity_type text NOT NULL,
    entity_id uuid,
    event_at timestamptz NOT NULL,
    before_data jsonb,
    after_data jsonb,
    request_id text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Единый реестр домов
CREATE TABLE houses (
    id uuid PRIMARY KEY,
    address text NOT NULL,
    status text NOT NULL,
    technical_attributes jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Варианты адреса дома
CREATE TABLE house_aliases (
    id uuid PRIMARY KEY,
    house_id uuid NOT NULL,
    alias text NOT NULL,
    normalized_alias text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (normalized_alias),
    CHECK (revision > 0)
);

-- Закрепление домов
CREATE TABLE house_assignments (
    id uuid PRIMARY KEY,
    house_id uuid NOT NULL,
    position_id uuid NOT NULL,
    assignment_kind text NOT NULL,
    valid_from date NOT NULL,
    valid_to date,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Корреспонденты и контрагенты
CREATE TABLE counterparties (
    id uuid PRIMARY KEY,
    display_name text NOT NULL,
    category text NOT NULL,
    legal_name text,
    contacts jsonb NOT NULL,
    active boolean NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Виды документов
CREATE TABLE document_kinds (
    id uuid PRIMARY KEY,
    code text NOT NULL,
    title text NOT NULL,
    custom boolean NOT NULL,
    active boolean NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (code),
    CHECK (revision > 0)
);

-- Файлы закрытого хранилища
CREATE TABLE files (
    id uuid PRIMARY KEY,
    storage_key text NOT NULL,
    original_name text NOT NULL,
    mime_type text NOT NULL,
    size_bytes bigint NOT NULL,
    sha256 text NOT NULL,
    scan_status text NOT NULL,
    uploaded_by uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (storage_key),
    CHECK (revision > 0)
);

-- Единые карточки документов
CREATE TABLE documents (
    id uuid PRIMARY KEY,
    module text NOT NULL,
    kind text NOT NULL,
    title text NOT NULL,
    house_id uuid,
    confidentiality text NOT NULL,
    current_version_id uuid,
    status text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Неизменяемые версии документов
CREATE TABLE document_versions (
    id uuid PRIMARY KEY,
    document_id uuid NOT NULL,
    version_no integer NOT NULL,
    file_id uuid NOT NULL,
    created_by uuid NOT NULL,
    signed boolean NOT NULL,
    metadata jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (document_id, version_no),
    CHECK (revision > 0)
);

-- Ссылки документов из модулей
CREATE TABLE document_links (
    id uuid PRIMARY KEY,
    document_id uuid NOT NULL,
    entity_type text NOT NULL,
    entity_id uuid NOT NULL,
    link_kind text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (document_id, entity_type, entity_id, link_kind),
    CHECK (revision > 0)
);

-- Политики доступа к документу
CREATE TABLE document_policies (
    id uuid PRIMARY KEY,
    document_id uuid NOT NULL,
    version_id uuid,
    policy jsonb NOT NULL,
    changed_by uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Основания производных документов
CREATE TABLE document_derivations (
    id uuid PRIMARY KEY,
    parent_version_id uuid NOT NULL,
    child_version_id uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (parent_version_id, child_version_id),
    CHECK (revision > 0)
);

-- Счётчики регистрации
CREATE TABLE registration_counters (
    id uuid PRIMARY KEY,
    series text NOT NULL,
    registration_year integer NOT NULL,
    last_value bigint NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (series, registration_year),
    CHECK (revision > 0)
);

-- Очередь задач
CREATE TABLE tasks (
    id uuid PRIMARY KEY,
    source_type text NOT NULL,
    source_id uuid NOT NULL,
    action_code text NOT NULL,
    assignee_position_id uuid NOT NULL,
    assigned_user_id uuid,
    due_at timestamptz,
    status text NOT NULL,
    return_reason text,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (source_type, source_id, action_code, assignee_position_id),
    CHECK (revision > 0)
);

-- Внутренние запросы
CREATE TABLE internal_requests (
    id uuid PRIMARY KEY,
    number text NOT NULL,
    sender_position_id uuid NOT NULL,
    recipient_position_id uuid NOT NULL,
    house_id uuid,
    subject text NOT NULL,
    instruction text NOT NULL,
    due_at timestamptz NOT NULL,
    status text NOT NULL,
    source_reference jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (number),
    CHECK (revision > 0)
);

-- Ответы на внутренние запросы
CREATE TABLE request_responses (
    id uuid PRIMARY KEY,
    request_id uuid NOT NULL,
    author_user_id uuid NOT NULL,
    version_id uuid,
    text text NOT NULL,
    status text NOT NULL,
    review_comment text,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Входящая и исходящая корреспонденция
CREATE TABLE correspondence (
    id uuid PRIMARY KEY,
    direction text NOT NULL,
    number text NOT NULL,
    registration_year integer NOT NULL,
    registered_on date NOT NULL,
    incoming_id uuid,
    document_id uuid NOT NULL,
    counterparty_id uuid NOT NULL,
    kind_id uuid NOT NULL,
    custom_kind text,
    house_id uuid,
    subject text NOT NULL,
    requires_answer boolean NOT NULL,
    initial_due date,
    due date,
    state text NOT NULL,
    reply_channel text NOT NULL,
    reply_address jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (direction, registration_year, number),
    CHECK (revision > 0)
);

-- Исполнители и соисполнители обращения
CREATE TABLE correspondence_assignments (
    id uuid PRIMARY KEY,
    correspondence_id uuid NOT NULL,
    position_id uuid NOT NULL,
    primary_assignee boolean NOT NULL,
    instruction text NOT NULL,
    project_due date,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (correspondence_id, position_id),
    CHECK (revision > 0)
);

-- Проекты ответа Word
CREATE TABLE response_projects (
    id uuid PRIMARY KEY,
    incoming_id uuid NOT NULL,
    version_id uuid NOT NULL,
    author_user_id uuid NOT NULL,
    status text NOT NULL,
    review_comment text,
    reviewed_by uuid,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Отправка ответа
CREATE TABLE dispatches (
    id uuid PRIMARY KEY,
    outgoing_id uuid NOT NULL,
    signed_version_id uuid NOT NULL,
    signer_position_id uuid NOT NULL,
    channel text NOT NULL,
    address_snapshot jsonb NOT NULL,
    state text NOT NULL,
    message_id text,
    submitted_at timestamptz,
    delivered_at timestamptz,
    last_error text,
    evidence jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Импорт писем выбранной папки
CREATE TABLE mail_imports (
    id uuid PRIMARY KEY,
    mailbox_key text NOT NULL,
    folder text NOT NULL,
    uid_validity text NOT NULL,
    mail_uid text NOT NULL,
    message_id text,
    content_hash text NOT NULL,
    incoming_id uuid,
    state text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (mailbox_key, folder, uid_validity, mail_uid),
    CHECK (revision > 0)
);

-- Надёжные фоновые задания
CREATE TABLE outbox_jobs (
    id uuid PRIMARY KEY,
    kind text NOT NULL,
    dedupe_key text NOT NULL,
    payload jsonb NOT NULL,
    state text NOT NULL,
    attempts integer NOT NULL,
    next_attempt_at timestamptz,
    last_error text,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (dedupe_key),
    CHECK (revision > 0)
);

-- Защита повторных команд
CREATE TABLE idempotency_records (
    id uuid PRIMARY KEY,
    actor_user_id uuid NOT NULL,
    operation text NOT NULL,
    key text NOT NULL,
    request_hash text NOT NULL,
    response jsonb NOT NULL,
    expires_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (actor_user_id, operation, key),
    CHECK (revision > 0)
);

-- Пакеты импорта АДС
CREATE TABLE ads_imports (
    id uuid PRIMARY KEY,
    source text NOT NULL,
    file_id uuid NOT NULL,
    source_timestamp timestamptz NOT NULL,
    content_hash text NOT NULL,
    state text NOT NULL,
    diagnostics jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (source, content_hash),
    CHECK (revision > 0)
);

-- Заявки АДС
CREATE TABLE ads_requests (
    id uuid PRIMARY KEY,
    source text NOT NULL,
    external_id text NOT NULL,
    house_id uuid,
    address_snapshot text NOT NULL,
    description text NOT NULL,
    external_status text NOT NULL,
    original_kind text NOT NULL,
    local_kind text NOT NULL,
    assigned_position_id uuid,
    due date,
    import_id uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (source, external_id),
    CHECK (revision > 0)
);

-- Заказ наряды
CREATE TABLE work_orders (
    id uuid PRIMARY KEY,
    number text NOT NULL,
    ads_request_id uuid,
    house_id uuid NOT NULL,
    document_id uuid NOT NULL,
    stage text NOT NULL,
    employee_snapshot text NOT NULL,
    work text NOT NULL,
    original_kind text NOT NULL,
    execution_kind text NOT NULL,
    responsibility text NOT NULL,
    initial_due date,
    current_due date,
    issued_at timestamptz,
    issued_payload jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (number),
    CHECK (revision > 0)
);

-- Версии пакета исполнителю
CREATE TABLE executor_packets (
    id uuid PRIMARY KEY,
    order_id uuid NOT NULL,
    version_no integer NOT NULL,
    state text NOT NULL,
    snapshot jsonb NOT NULL,
    issued_by uuid,
    issued_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (order_id, version_no),
    CHECK (revision > 0)
);

-- Итоги выезда
CREATE TABLE work_visits (
    id uuid PRIMARY KEY,
    order_id uuid NOT NULL,
    token text NOT NULL,
    decision text NOT NULL,
    result text NOT NULL,
    continuation_reason text,
    proposed_due date,
    proposed_changes jsonb NOT NULL,
    status text NOT NULL,
    accepted_by uuid NOT NULL,
    approved_by uuid,
    approved_at timestamptz,
    return_reason text,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (order_id, token),
    CHECK (revision > 0)
);

-- Получение бумажного акта
CREATE TABLE paper_receipts (
    id uuid PRIMARY KEY,
    order_id uuid NOT NULL,
    packet_id uuid,
    received_on date NOT NULL,
    signed_confirmed boolean NOT NULL,
    registered_by uuid NOT NULL,
    signer_text text,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (order_id),
    CHECK (revision > 0)
);

-- Дополнения к выданному наряду
CREATE TABLE execution_amendments (
    id uuid PRIMARY KEY,
    order_id uuid NOT NULL,
    visit_id uuid NOT NULL,
    before_conditions jsonb NOT NULL,
    after_conditions jsonb NOT NULL,
    reason text NOT NULL,
    approved_by uuid NOT NULL,
    approved_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (visit_id),
    CHECK (revision > 0)
);

-- Платные обращения
CREATE TABLE paid_requests (
    id uuid PRIMARY KEY,
    number text NOT NULL,
    intake_channel text NOT NULL,
    ads_request_id uuid,
    house_id uuid NOT NULL,
    premise text,
    customer_name text,
    customer_contacts jsonb NOT NULL,
    notes text NOT NULL,
    materials_source text NOT NULL,
    materials_cost numeric(18,2) NOT NULL,
    conversion jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (number),
    CHECK (revision > 0)
);

-- Связи платной карточки и нарядов
CREATE TABLE paid_order_links (
    id uuid PRIMARY KEY,
    paid_request_id uuid NOT NULL,
    order_id uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (order_id),
    CHECK (revision > 0)
);

-- Строки расчёта
CREATE TABLE paid_lines (
    id uuid PRIMARY KEY,
    paid_request_id uuid NOT NULL,
    catalog_code text NOT NULL,
    description text NOT NULL,
    unit text NOT NULL,
    quantity numeric(18,6) NOT NULL,
    unit_price numeric(18,2) NOT NULL,
    catalog_revision text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Согласие на стоимость
CREATE TABLE paid_agreements (
    id uuid PRIMARY KEY,
    paid_request_id uuid NOT NULL,
    version_no integer NOT NULL,
    total numeric(18,2) NOT NULL,
    consent_basis text NOT NULL,
    agreed_at timestamptz NOT NULL,
    recorded_by uuid NOT NULL,
    boundary_confirmed boolean NOT NULL,
    snapshot jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (paid_request_id, version_no),
    CHECK (revision > 0)
);

-- Ручные сведения об оплате
CREATE TABLE payment_records (
    id uuid PRIMARY KEY,
    paid_request_id uuid NOT NULL,
    amount numeric(18,2) NOT NULL,
    payment_on date NOT NULL,
    document_reference text NOT NULL,
    normalized_reference text NOT NULL,
    recorded_by uuid NOT NULL,
    accounting_status text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (paid_request_id, normalized_reference),
    CHECK (revision > 0)
);

-- Раздельные склады
CREATE TABLE warehouses (
    id uuid PRIMARY KEY,
    code text NOT NULL,
    title text NOT NULL,
    responsible_position_id uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (code),
    CHECK (revision > 0)
);

-- Номенклатура склада
CREATE TABLE stock_items (
    id uuid PRIMARY KEY,
    warehouse_id uuid NOT NULL,
    name text NOT NULL,
    unit text NOT NULL,
    minimum_quantity numeric(18,6) NOT NULL,
    active boolean NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Приходные документы
CREATE TABLE stock_receipts (
    id uuid PRIMARY KEY,
    warehouse_id uuid NOT NULL,
    supplier_id uuid,
    received_on date NOT NULL,
    document_kind text NOT NULL,
    document_number text NOT NULL,
    document_on date NOT NULL,
    document_id uuid,
    state text NOT NULL,
    recorded_by uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Строки прихода
CREATE TABLE stock_receipt_lines (
    id uuid PRIMARY KEY,
    receipt_id uuid NOT NULL,
    item_id uuid NOT NULL,
    quantity numeric(18,6) NOT NULL,
    unit_price numeric(18,2) NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Движения материалов
CREATE TABLE stock_movements (
    id uuid PRIMARY KEY,
    warehouse_id uuid NOT NULL,
    item_id uuid NOT NULL,
    kind text NOT NULL,
    quantity numeric(18,6) NOT NULL,
    effective_on date NOT NULL,
    employee_snapshot text,
    house_id uuid,
    order_id uuid,
    visit_id uuid,
    receipt_line_id uuid,
    reversal_of uuid,
    basis text NOT NULL,
    recorded_by uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Инвентаризации
CREATE TABLE stock_counts (
    id uuid PRIMARY KEY,
    warehouse_id uuid NOT NULL,
    effective_on date NOT NULL,
    state text NOT NULL,
    lines jsonb NOT NULL,
    approved_by uuid,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Акты списания
CREATE TABLE stock_writeoffs (
    id uuid PRIMARY KEY,
    warehouse_id uuid NOT NULL,
    order_id uuid,
    state text NOT NULL,
    document_id uuid,
    lines jsonb NOT NULL,
    approved_by uuid,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Юридические дела
CREATE TABLE legal_cases (
    id uuid PRIMARY KEY,
    kind text NOT NULL,
    number text,
    counterparty_id uuid,
    subject text NOT NULL,
    stage text NOT NULL,
    amount numeric(18,2) NOT NULL,
    owner_position_id uuid NOT NULL,
    next_action text NOT NULL,
    due date,
    archived boolean NOT NULL,
    archive_control jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Дома юридического дела
CREATE TABLE case_houses (
    id uuid PRIMARY KEY,
    case_id uuid NOT NULL,
    house_id uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (case_id, house_id),
    CHECK (revision > 0)
);

-- События и сроки дела
CREATE TABLE legal_events (
    id uuid PRIMARY KEY,
    case_id uuid NOT NULL,
    kind text NOT NULL,
    title text NOT NULL,
    event_at timestamptz,
    due date,
    document_id uuid,
    result text,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Версии расчёта задолженности
CREATE TABLE debt_calculations (
    id uuid PRIMARY KEY,
    case_id uuid NOT NULL,
    version_no integer NOT NULL,
    principal numeric(18,2) NOT NULL,
    penalty numeric(18,2) NOT NULL,
    period_from date NOT NULL,
    period_to date NOT NULL,
    status text NOT NULL,
    details jsonb NOT NULL,
    document_id uuid,
    confirmed_by uuid,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (case_id, version_no),
    CHECK (revision > 0)
);

-- Исполнительные производства
CREATE TABLE enforcement_proceedings (
    id uuid PRIMARY KEY,
    case_id uuid NOT NULL,
    number text,
    authority text NOT NULL,
    stage text NOT NULL,
    amount numeric(18,2) NOT NULL,
    recovered numeric(18,2) NOT NULL,
    next_action text NOT NULL,
    due date,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Единый реестр договоров
CREATE TABLE contracts (
    id uuid PRIMARY KEY,
    kind text NOT NULL,
    number text,
    counterparty_id uuid,
    title text NOT NULL,
    status text NOT NULL,
    responsible_position_id uuid NOT NULL,
    control_due date,
    document_id uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Редакции договоров
CREATE TABLE contract_versions (
    id uuid PRIMARY KEY,
    contract_id uuid NOT NULL,
    version_no integer NOT NULL,
    document_version_id uuid NOT NULL,
    valid_from date NOT NULL,
    valid_to date,
    status text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (contract_id, version_no),
    CHECK (revision > 0)
);

-- Дома договора
CREATE TABLE contract_houses (
    id uuid PRIMARY KEY,
    contract_id uuid NOT NULL,
    house_id uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (contract_id, house_id),
    CHECK (revision > 0)
);

-- Доверенности
CREATE TABLE legal_powers (
    id uuid PRIMARY KEY,
    number text NOT NULL,
    person_snapshot text NOT NULL,
    scope text NOT NULL,
    valid_from date NOT NULL,
    valid_to date NOT NULL,
    document_id uuid NOT NULL,
    status text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Расходы по юридическим делам
CREATE TABLE legal_expenses (
    id uuid PRIMARY KEY,
    case_id uuid NOT NULL,
    kind text NOT NULL,
    amount numeric(18,2) NOT NULL,
    status text NOT NULL,
    document_id uuid,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Работники клининга
CREATE TABLE cleaning_workers (
    id uuid PRIMARY KEY,
    full_name text NOT NULL,
    phone text,
    status text NOT NULL,
    notes text,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Работы сотрудника по домам
CREATE TABLE cleaning_worker_houses (
    id uuid PRIMARY KEY,
    worker_id uuid NOT NULL,
    house_id uuid NOT NULL,
    work_kind text NOT NULL,
    valid_from date NOT NULL,
    valid_to date,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Графики уборки и контроля
CREATE TABLE cleaning_schedules (
    id uuid PRIMARY KEY,
    house_id uuid NOT NULL,
    work_kind text NOT NULL,
    week_pattern jsonb NOT NULL,
    holiday_overrides jsonb NOT NULL,
    valid_from date NOT NULL,
    valid_to date,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Факты уборки и контроля
CREATE TABLE cleaning_facts (
    id uuid PRIMARY KEY,
    house_id uuid NOT NULL,
    schedule_id uuid NOT NULL,
    effective_on date NOT NULL,
    kind text NOT NULL,
    result text NOT NULL,
    checklist jsonb NOT NULL,
    worker_snapshot text NOT NULL,
    document_id uuid,
    recorded_by uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Замечания по уборке
CREATE TABLE cleaning_issues (
    id uuid PRIMARY KEY,
    house_id uuid NOT NULL,
    created_by uuid NOT NULL,
    assigned_position_id uuid NOT NULL,
    description text NOT NULL,
    due date NOT NULL,
    status text NOT NULL,
    result text,
    document_id uuid,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Отчёты по закреплённым домам
CREATE TABLE cleaning_reports (
    id uuid PRIMARY KEY,
    house_id uuid NOT NULL,
    period_from date NOT NULL,
    period_to date NOT NULL,
    recipient_position_id uuid NOT NULL,
    snapshot jsonb NOT NULL,
    document_id uuid,
    acknowledged_by uuid,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Подготовка дома к сезону
CREATE TABLE readiness_cases (
    id uuid PRIMARY KEY,
    house_id uuid NOT NULL,
    season text NOT NULL,
    responsible_position_id uuid NOT NULL,
    state text NOT NULL,
    due date NOT NULL,
    passport_due date,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (house_id, season),
    CHECK (revision > 0)
);

-- Работы подготовки дома
CREATE TABLE readiness_work_items (
    id uuid PRIMARY KEY,
    case_id uuid NOT NULL,
    title text NOT NULL,
    status text NOT NULL,
    due date,
    result text,
    document_id uuid,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Документы сезонного комплекта
CREATE TABLE readiness_requirements (
    id uuid PRIMARY KEY,
    case_id uuid NOT NULL,
    kind text NOT NULL,
    required boolean NOT NULL,
    document_version_id uuid,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Сдача комплекта
CREATE TABLE readiness_submissions (
    id uuid PRIMARY KEY,
    case_id uuid NOT NULL,
    submitted_on date NOT NULL,
    recipient text NOT NULL,
    channel text NOT NULL,
    reference text NOT NULL,
    snapshot jsonb NOT NULL,
    proof_version_id uuid NOT NULL,
    control_due date NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Возвраты комплекта
CREATE TABLE readiness_returns (
    id uuid PRIMARY KEY,
    submission_id uuid NOT NULL,
    received_on date NOT NULL,
    remarks text NOT NULL,
    correction_due date NOT NULL,
    proof_version_id uuid,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    CHECK (revision > 0)
);

-- Паспорта готовности
CREATE TABLE readiness_passports (
    id uuid PRIMARY KEY,
    case_id uuid NOT NULL,
    number text NOT NULL,
    issuer text NOT NULL,
    issued_on date NOT NULL,
    received_on date NOT NULL,
    document_version_id uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (case_id),
    CHECK (revision > 0)
);

-- Сезоны единого договора РСО
CREATE TABLE contract_seasons (
    id uuid PRIMARY KEY,
    contract_id uuid NOT NULL,
    case_id uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (contract_id, case_id),
    CHECK (revision > 0)
);

-- Передача паспорта в ТО
CREATE TABLE readiness_handovers (
    id uuid PRIMARY KEY,
    case_id uuid NOT NULL,
    request_id uuid NOT NULL,
    snapshot jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    revision integer NOT NULL DEFAULT 1,
    UNIQUE (case_id),
    CHECK (revision > 0)
);
ALTER TABLE user_positions ADD CONSTRAINT fk_user_positions_user_id FOREIGN KEY (user_id) REFERENCES users(id);
ALTER TABLE user_positions ADD CONSTRAINT fk_user_positions_position_id FOREIGN KEY (position_id) REFERENCES positions(id);
ALTER TABLE user_positions ADD CONSTRAINT fk_user_positions_assigned_by FOREIGN KEY (assigned_by) REFERENCES users(id);
ALTER TABLE devices ADD CONSTRAINT fk_devices_user_id FOREIGN KEY (user_id) REFERENCES users(id);
ALTER TABLE sessions ADD CONSTRAINT fk_sessions_user_id FOREIGN KEY (user_id) REFERENCES users(id);
ALTER TABLE sessions ADD CONSTRAINT fk_sessions_device_id FOREIGN KEY (device_id) REFERENCES devices(id);
ALTER TABLE delegations ADD CONSTRAINT fk_delegations_from_position_id FOREIGN KEY (from_position_id) REFERENCES positions(id);
ALTER TABLE delegations ADD CONSTRAINT fk_delegations_to_position_id FOREIGN KEY (to_position_id) REFERENCES positions(id);
ALTER TABLE delegations ADD CONSTRAINT fk_delegations_approved_by FOREIGN KEY (approved_by) REFERENCES users(id);
ALTER TABLE access_stops ADD CONSTRAINT fk_access_stops_authority_position_id FOREIGN KEY (authority_position_id) REFERENCES positions(id);
ALTER TABLE access_stops ADD CONSTRAINT fk_access_stops_started_by FOREIGN KEY (started_by) REFERENCES users(id);
ALTER TABLE access_stops ADD CONSTRAINT fk_access_stops_resumed_by FOREIGN KEY (resumed_by) REFERENCES users(id);
ALTER TABLE audit_events ADD CONSTRAINT fk_audit_events_actor_user_id FOREIGN KEY (actor_user_id) REFERENCES users(id);
ALTER TABLE audit_events ADD CONSTRAINT fk_audit_events_actor_position_id FOREIGN KEY (actor_position_id) REFERENCES positions(id);
ALTER TABLE house_aliases ADD CONSTRAINT fk_house_aliases_house_id FOREIGN KEY (house_id) REFERENCES houses(id);
ALTER TABLE house_assignments ADD CONSTRAINT fk_house_assignments_house_id FOREIGN KEY (house_id) REFERENCES houses(id);
ALTER TABLE house_assignments ADD CONSTRAINT fk_house_assignments_position_id FOREIGN KEY (position_id) REFERENCES positions(id);
ALTER TABLE files ADD CONSTRAINT fk_files_uploaded_by FOREIGN KEY (uploaded_by) REFERENCES users(id);
ALTER TABLE documents ADD CONSTRAINT fk_documents_house_id FOREIGN KEY (house_id) REFERENCES houses(id);
ALTER TABLE documents ADD CONSTRAINT fk_documents_current_version_id FOREIGN KEY (current_version_id) REFERENCES document_versions(id);
ALTER TABLE document_versions ADD CONSTRAINT fk_document_versions_document_id FOREIGN KEY (document_id) REFERENCES documents(id);
ALTER TABLE document_versions ADD CONSTRAINT fk_document_versions_file_id FOREIGN KEY (file_id) REFERENCES files(id);
ALTER TABLE document_versions ADD CONSTRAINT fk_document_versions_created_by FOREIGN KEY (created_by) REFERENCES users(id);
ALTER TABLE document_links ADD CONSTRAINT fk_document_links_document_id FOREIGN KEY (document_id) REFERENCES documents(id);
ALTER TABLE document_policies ADD CONSTRAINT fk_document_policies_document_id FOREIGN KEY (document_id) REFERENCES documents(id);
ALTER TABLE document_policies ADD CONSTRAINT fk_document_policies_version_id FOREIGN KEY (version_id) REFERENCES document_versions(id);
ALTER TABLE document_policies ADD CONSTRAINT fk_document_policies_changed_by FOREIGN KEY (changed_by) REFERENCES users(id);
ALTER TABLE document_derivations ADD CONSTRAINT fk_document_derivations_parent_version_id FOREIGN KEY (parent_version_id) REFERENCES document_versions(id);
ALTER TABLE document_derivations ADD CONSTRAINT fk_document_derivations_child_version_id FOREIGN KEY (child_version_id) REFERENCES document_versions(id);
ALTER TABLE tasks ADD CONSTRAINT fk_tasks_assignee_position_id FOREIGN KEY (assignee_position_id) REFERENCES positions(id);
ALTER TABLE tasks ADD CONSTRAINT fk_tasks_assigned_user_id FOREIGN KEY (assigned_user_id) REFERENCES users(id);
ALTER TABLE internal_requests ADD CONSTRAINT fk_internal_requests_sender_position_id FOREIGN KEY (sender_position_id) REFERENCES positions(id);
ALTER TABLE internal_requests ADD CONSTRAINT fk_internal_requests_recipient_position_id FOREIGN KEY (recipient_position_id) REFERENCES positions(id);
ALTER TABLE internal_requests ADD CONSTRAINT fk_internal_requests_house_id FOREIGN KEY (house_id) REFERENCES houses(id);
ALTER TABLE request_responses ADD CONSTRAINT fk_request_responses_request_id FOREIGN KEY (request_id) REFERENCES internal_requests(id);
ALTER TABLE request_responses ADD CONSTRAINT fk_request_responses_author_user_id FOREIGN KEY (author_user_id) REFERENCES users(id);
ALTER TABLE request_responses ADD CONSTRAINT fk_request_responses_version_id FOREIGN KEY (version_id) REFERENCES document_versions(id);
ALTER TABLE correspondence ADD CONSTRAINT fk_correspondence_incoming_id FOREIGN KEY (incoming_id) REFERENCES correspondence(id);
ALTER TABLE correspondence ADD CONSTRAINT fk_correspondence_document_id FOREIGN KEY (document_id) REFERENCES documents(id);
ALTER TABLE correspondence ADD CONSTRAINT fk_correspondence_counterparty_id FOREIGN KEY (counterparty_id) REFERENCES counterparties(id);
ALTER TABLE correspondence ADD CONSTRAINT fk_correspondence_kind_id FOREIGN KEY (kind_id) REFERENCES document_kinds(id);
ALTER TABLE correspondence ADD CONSTRAINT fk_correspondence_house_id FOREIGN KEY (house_id) REFERENCES houses(id);
ALTER TABLE correspondence_assignments ADD CONSTRAINT fk_correspondence_assignments_correspondence_id FOREIGN KEY (correspondence_id) REFERENCES correspondence(id);
ALTER TABLE correspondence_assignments ADD CONSTRAINT fk_correspondence_assignments_position_id FOREIGN KEY (position_id) REFERENCES positions(id);
ALTER TABLE response_projects ADD CONSTRAINT fk_response_projects_incoming_id FOREIGN KEY (incoming_id) REFERENCES correspondence(id);
ALTER TABLE response_projects ADD CONSTRAINT fk_response_projects_version_id FOREIGN KEY (version_id) REFERENCES document_versions(id);
ALTER TABLE response_projects ADD CONSTRAINT fk_response_projects_author_user_id FOREIGN KEY (author_user_id) REFERENCES users(id);
ALTER TABLE response_projects ADD CONSTRAINT fk_response_projects_reviewed_by FOREIGN KEY (reviewed_by) REFERENCES users(id);
ALTER TABLE dispatches ADD CONSTRAINT fk_dispatches_outgoing_id FOREIGN KEY (outgoing_id) REFERENCES correspondence(id);
ALTER TABLE dispatches ADD CONSTRAINT fk_dispatches_signed_version_id FOREIGN KEY (signed_version_id) REFERENCES document_versions(id);
ALTER TABLE dispatches ADD CONSTRAINT fk_dispatches_signer_position_id FOREIGN KEY (signer_position_id) REFERENCES positions(id);
ALTER TABLE mail_imports ADD CONSTRAINT fk_mail_imports_incoming_id FOREIGN KEY (incoming_id) REFERENCES correspondence(id);
ALTER TABLE idempotency_records ADD CONSTRAINT fk_idempotency_records_actor_user_id FOREIGN KEY (actor_user_id) REFERENCES users(id);
ALTER TABLE ads_imports ADD CONSTRAINT fk_ads_imports_file_id FOREIGN KEY (file_id) REFERENCES files(id);
ALTER TABLE ads_requests ADD CONSTRAINT fk_ads_requests_house_id FOREIGN KEY (house_id) REFERENCES houses(id);
ALTER TABLE ads_requests ADD CONSTRAINT fk_ads_requests_assigned_position_id FOREIGN KEY (assigned_position_id) REFERENCES positions(id);
ALTER TABLE ads_requests ADD CONSTRAINT fk_ads_requests_import_id FOREIGN KEY (import_id) REFERENCES ads_imports(id);
ALTER TABLE work_orders ADD CONSTRAINT fk_work_orders_ads_request_id FOREIGN KEY (ads_request_id) REFERENCES ads_requests(id);
ALTER TABLE work_orders ADD CONSTRAINT fk_work_orders_house_id FOREIGN KEY (house_id) REFERENCES houses(id);
ALTER TABLE work_orders ADD CONSTRAINT fk_work_orders_document_id FOREIGN KEY (document_id) REFERENCES documents(id);
ALTER TABLE executor_packets ADD CONSTRAINT fk_executor_packets_order_id FOREIGN KEY (order_id) REFERENCES work_orders(id);
ALTER TABLE executor_packets ADD CONSTRAINT fk_executor_packets_issued_by FOREIGN KEY (issued_by) REFERENCES users(id);
ALTER TABLE work_visits ADD CONSTRAINT fk_work_visits_order_id FOREIGN KEY (order_id) REFERENCES work_orders(id);
ALTER TABLE work_visits ADD CONSTRAINT fk_work_visits_accepted_by FOREIGN KEY (accepted_by) REFERENCES users(id);
ALTER TABLE work_visits ADD CONSTRAINT fk_work_visits_approved_by FOREIGN KEY (approved_by) REFERENCES users(id);
ALTER TABLE paper_receipts ADD CONSTRAINT fk_paper_receipts_order_id FOREIGN KEY (order_id) REFERENCES work_orders(id);
ALTER TABLE paper_receipts ADD CONSTRAINT fk_paper_receipts_packet_id FOREIGN KEY (packet_id) REFERENCES executor_packets(id);
ALTER TABLE paper_receipts ADD CONSTRAINT fk_paper_receipts_registered_by FOREIGN KEY (registered_by) REFERENCES users(id);
ALTER TABLE execution_amendments ADD CONSTRAINT fk_execution_amendments_order_id FOREIGN KEY (order_id) REFERENCES work_orders(id);
ALTER TABLE execution_amendments ADD CONSTRAINT fk_execution_amendments_visit_id FOREIGN KEY (visit_id) REFERENCES work_visits(id);
ALTER TABLE execution_amendments ADD CONSTRAINT fk_execution_amendments_approved_by FOREIGN KEY (approved_by) REFERENCES users(id);
ALTER TABLE paid_requests ADD CONSTRAINT fk_paid_requests_ads_request_id FOREIGN KEY (ads_request_id) REFERENCES ads_requests(id);
ALTER TABLE paid_requests ADD CONSTRAINT fk_paid_requests_house_id FOREIGN KEY (house_id) REFERENCES houses(id);
ALTER TABLE paid_order_links ADD CONSTRAINT fk_paid_order_links_paid_request_id FOREIGN KEY (paid_request_id) REFERENCES paid_requests(id);
ALTER TABLE paid_order_links ADD CONSTRAINT fk_paid_order_links_order_id FOREIGN KEY (order_id) REFERENCES work_orders(id);
ALTER TABLE paid_lines ADD CONSTRAINT fk_paid_lines_paid_request_id FOREIGN KEY (paid_request_id) REFERENCES paid_requests(id);
ALTER TABLE paid_agreements ADD CONSTRAINT fk_paid_agreements_paid_request_id FOREIGN KEY (paid_request_id) REFERENCES paid_requests(id);
ALTER TABLE paid_agreements ADD CONSTRAINT fk_paid_agreements_recorded_by FOREIGN KEY (recorded_by) REFERENCES users(id);
ALTER TABLE payment_records ADD CONSTRAINT fk_payment_records_paid_request_id FOREIGN KEY (paid_request_id) REFERENCES paid_requests(id);
ALTER TABLE payment_records ADD CONSTRAINT fk_payment_records_recorded_by FOREIGN KEY (recorded_by) REFERENCES users(id);
ALTER TABLE warehouses ADD CONSTRAINT fk_warehouses_responsible_position_id FOREIGN KEY (responsible_position_id) REFERENCES positions(id);
ALTER TABLE stock_items ADD CONSTRAINT fk_stock_items_warehouse_id FOREIGN KEY (warehouse_id) REFERENCES warehouses(id);
ALTER TABLE stock_receipts ADD CONSTRAINT fk_stock_receipts_warehouse_id FOREIGN KEY (warehouse_id) REFERENCES warehouses(id);
ALTER TABLE stock_receipts ADD CONSTRAINT fk_stock_receipts_supplier_id FOREIGN KEY (supplier_id) REFERENCES counterparties(id);
ALTER TABLE stock_receipts ADD CONSTRAINT fk_stock_receipts_document_id FOREIGN KEY (document_id) REFERENCES documents(id);
ALTER TABLE stock_receipts ADD CONSTRAINT fk_stock_receipts_recorded_by FOREIGN KEY (recorded_by) REFERENCES users(id);
ALTER TABLE stock_receipt_lines ADD CONSTRAINT fk_stock_receipt_lines_receipt_id FOREIGN KEY (receipt_id) REFERENCES stock_receipts(id);
ALTER TABLE stock_receipt_lines ADD CONSTRAINT fk_stock_receipt_lines_item_id FOREIGN KEY (item_id) REFERENCES stock_items(id);
ALTER TABLE stock_movements ADD CONSTRAINT fk_stock_movements_warehouse_id FOREIGN KEY (warehouse_id) REFERENCES warehouses(id);
ALTER TABLE stock_movements ADD CONSTRAINT fk_stock_movements_item_id FOREIGN KEY (item_id) REFERENCES stock_items(id);
ALTER TABLE stock_movements ADD CONSTRAINT fk_stock_movements_house_id FOREIGN KEY (house_id) REFERENCES houses(id);
ALTER TABLE stock_movements ADD CONSTRAINT fk_stock_movements_order_id FOREIGN KEY (order_id) REFERENCES work_orders(id);
ALTER TABLE stock_movements ADD CONSTRAINT fk_stock_movements_visit_id FOREIGN KEY (visit_id) REFERENCES work_visits(id);
ALTER TABLE stock_movements ADD CONSTRAINT fk_stock_movements_receipt_line_id FOREIGN KEY (receipt_line_id) REFERENCES stock_receipt_lines(id);
ALTER TABLE stock_movements ADD CONSTRAINT fk_stock_movements_reversal_of FOREIGN KEY (reversal_of) REFERENCES stock_movements(id);
ALTER TABLE stock_movements ADD CONSTRAINT fk_stock_movements_recorded_by FOREIGN KEY (recorded_by) REFERENCES users(id);
ALTER TABLE stock_counts ADD CONSTRAINT fk_stock_counts_warehouse_id FOREIGN KEY (warehouse_id) REFERENCES warehouses(id);
ALTER TABLE stock_counts ADD CONSTRAINT fk_stock_counts_approved_by FOREIGN KEY (approved_by) REFERENCES users(id);
ALTER TABLE stock_writeoffs ADD CONSTRAINT fk_stock_writeoffs_warehouse_id FOREIGN KEY (warehouse_id) REFERENCES warehouses(id);
ALTER TABLE stock_writeoffs ADD CONSTRAINT fk_stock_writeoffs_order_id FOREIGN KEY (order_id) REFERENCES work_orders(id);
ALTER TABLE stock_writeoffs ADD CONSTRAINT fk_stock_writeoffs_document_id FOREIGN KEY (document_id) REFERENCES documents(id);
ALTER TABLE stock_writeoffs ADD CONSTRAINT fk_stock_writeoffs_approved_by FOREIGN KEY (approved_by) REFERENCES users(id);
ALTER TABLE legal_cases ADD CONSTRAINT fk_legal_cases_counterparty_id FOREIGN KEY (counterparty_id) REFERENCES counterparties(id);
ALTER TABLE legal_cases ADD CONSTRAINT fk_legal_cases_owner_position_id FOREIGN KEY (owner_position_id) REFERENCES positions(id);
ALTER TABLE case_houses ADD CONSTRAINT fk_case_houses_case_id FOREIGN KEY (case_id) REFERENCES legal_cases(id);
ALTER TABLE case_houses ADD CONSTRAINT fk_case_houses_house_id FOREIGN KEY (house_id) REFERENCES houses(id);
ALTER TABLE legal_events ADD CONSTRAINT fk_legal_events_case_id FOREIGN KEY (case_id) REFERENCES legal_cases(id);
ALTER TABLE legal_events ADD CONSTRAINT fk_legal_events_document_id FOREIGN KEY (document_id) REFERENCES documents(id);
ALTER TABLE debt_calculations ADD CONSTRAINT fk_debt_calculations_case_id FOREIGN KEY (case_id) REFERENCES legal_cases(id);
ALTER TABLE debt_calculations ADD CONSTRAINT fk_debt_calculations_document_id FOREIGN KEY (document_id) REFERENCES documents(id);
ALTER TABLE debt_calculations ADD CONSTRAINT fk_debt_calculations_confirmed_by FOREIGN KEY (confirmed_by) REFERENCES users(id);
ALTER TABLE enforcement_proceedings ADD CONSTRAINT fk_enforcement_proceedings_case_id FOREIGN KEY (case_id) REFERENCES legal_cases(id);
ALTER TABLE contracts ADD CONSTRAINT fk_contracts_counterparty_id FOREIGN KEY (counterparty_id) REFERENCES counterparties(id);
ALTER TABLE contracts ADD CONSTRAINT fk_contracts_responsible_position_id FOREIGN KEY (responsible_position_id) REFERENCES positions(id);
ALTER TABLE contracts ADD CONSTRAINT fk_contracts_document_id FOREIGN KEY (document_id) REFERENCES documents(id);
ALTER TABLE contract_versions ADD CONSTRAINT fk_contract_versions_contract_id FOREIGN KEY (contract_id) REFERENCES contracts(id);
ALTER TABLE contract_versions ADD CONSTRAINT fk_contract_versions_document_version_id FOREIGN KEY (document_version_id) REFERENCES document_versions(id);
ALTER TABLE contract_houses ADD CONSTRAINT fk_contract_houses_contract_id FOREIGN KEY (contract_id) REFERENCES contracts(id);
ALTER TABLE contract_houses ADD CONSTRAINT fk_contract_houses_house_id FOREIGN KEY (house_id) REFERENCES houses(id);
ALTER TABLE legal_powers ADD CONSTRAINT fk_legal_powers_document_id FOREIGN KEY (document_id) REFERENCES documents(id);
ALTER TABLE legal_expenses ADD CONSTRAINT fk_legal_expenses_case_id FOREIGN KEY (case_id) REFERENCES legal_cases(id);
ALTER TABLE legal_expenses ADD CONSTRAINT fk_legal_expenses_document_id FOREIGN KEY (document_id) REFERENCES documents(id);
ALTER TABLE cleaning_worker_houses ADD CONSTRAINT fk_cleaning_worker_houses_worker_id FOREIGN KEY (worker_id) REFERENCES cleaning_workers(id);
ALTER TABLE cleaning_worker_houses ADD CONSTRAINT fk_cleaning_worker_houses_house_id FOREIGN KEY (house_id) REFERENCES houses(id);
ALTER TABLE cleaning_schedules ADD CONSTRAINT fk_cleaning_schedules_house_id FOREIGN KEY (house_id) REFERENCES houses(id);
ALTER TABLE cleaning_facts ADD CONSTRAINT fk_cleaning_facts_house_id FOREIGN KEY (house_id) REFERENCES houses(id);
ALTER TABLE cleaning_facts ADD CONSTRAINT fk_cleaning_facts_schedule_id FOREIGN KEY (schedule_id) REFERENCES cleaning_schedules(id);
ALTER TABLE cleaning_facts ADD CONSTRAINT fk_cleaning_facts_document_id FOREIGN KEY (document_id) REFERENCES documents(id);
ALTER TABLE cleaning_facts ADD CONSTRAINT fk_cleaning_facts_recorded_by FOREIGN KEY (recorded_by) REFERENCES users(id);
ALTER TABLE cleaning_issues ADD CONSTRAINT fk_cleaning_issues_house_id FOREIGN KEY (house_id) REFERENCES houses(id);
ALTER TABLE cleaning_issues ADD CONSTRAINT fk_cleaning_issues_created_by FOREIGN KEY (created_by) REFERENCES users(id);
ALTER TABLE cleaning_issues ADD CONSTRAINT fk_cleaning_issues_assigned_position_id FOREIGN KEY (assigned_position_id) REFERENCES positions(id);
ALTER TABLE cleaning_issues ADD CONSTRAINT fk_cleaning_issues_document_id FOREIGN KEY (document_id) REFERENCES documents(id);
ALTER TABLE cleaning_reports ADD CONSTRAINT fk_cleaning_reports_house_id FOREIGN KEY (house_id) REFERENCES houses(id);
ALTER TABLE cleaning_reports ADD CONSTRAINT fk_cleaning_reports_recipient_position_id FOREIGN KEY (recipient_position_id) REFERENCES positions(id);
ALTER TABLE cleaning_reports ADD CONSTRAINT fk_cleaning_reports_document_id FOREIGN KEY (document_id) REFERENCES documents(id);
ALTER TABLE cleaning_reports ADD CONSTRAINT fk_cleaning_reports_acknowledged_by FOREIGN KEY (acknowledged_by) REFERENCES users(id);
ALTER TABLE readiness_cases ADD CONSTRAINT fk_readiness_cases_house_id FOREIGN KEY (house_id) REFERENCES houses(id);
ALTER TABLE readiness_cases ADD CONSTRAINT fk_readiness_cases_responsible_position_id FOREIGN KEY (responsible_position_id) REFERENCES positions(id);
ALTER TABLE readiness_work_items ADD CONSTRAINT fk_readiness_work_items_case_id FOREIGN KEY (case_id) REFERENCES readiness_cases(id);
ALTER TABLE readiness_work_items ADD CONSTRAINT fk_readiness_work_items_document_id FOREIGN KEY (document_id) REFERENCES documents(id);
ALTER TABLE readiness_requirements ADD CONSTRAINT fk_readiness_requirements_case_id FOREIGN KEY (case_id) REFERENCES readiness_cases(id);
ALTER TABLE readiness_requirements ADD CONSTRAINT fk_readiness_requirements_document_version_id FOREIGN KEY (document_version_id) REFERENCES document_versions(id);
ALTER TABLE readiness_submissions ADD CONSTRAINT fk_readiness_submissions_case_id FOREIGN KEY (case_id) REFERENCES readiness_cases(id);
ALTER TABLE readiness_submissions ADD CONSTRAINT fk_readiness_submissions_proof_version_id FOREIGN KEY (proof_version_id) REFERENCES document_versions(id);
ALTER TABLE readiness_returns ADD CONSTRAINT fk_readiness_returns_submission_id FOREIGN KEY (submission_id) REFERENCES readiness_submissions(id);
ALTER TABLE readiness_returns ADD CONSTRAINT fk_readiness_returns_proof_version_id FOREIGN KEY (proof_version_id) REFERENCES document_versions(id);
ALTER TABLE readiness_passports ADD CONSTRAINT fk_readiness_passports_case_id FOREIGN KEY (case_id) REFERENCES readiness_cases(id);
ALTER TABLE readiness_passports ADD CONSTRAINT fk_readiness_passports_document_version_id FOREIGN KEY (document_version_id) REFERENCES document_versions(id);
ALTER TABLE contract_seasons ADD CONSTRAINT fk_contract_seasons_contract_id FOREIGN KEY (contract_id) REFERENCES contracts(id);
ALTER TABLE contract_seasons ADD CONSTRAINT fk_contract_seasons_case_id FOREIGN KEY (case_id) REFERENCES readiness_cases(id);
ALTER TABLE readiness_handovers ADD CONSTRAINT fk_readiness_handovers_case_id FOREIGN KEY (case_id) REFERENCES readiness_cases(id);
ALTER TABLE readiness_handovers ADD CONSTRAINT fk_readiness_handovers_request_id FOREIGN KEY (request_id) REFERENCES internal_requests(id);
CREATE INDEX ix_tasks_position_due ON tasks(assignee_position_id, status, due_at);
CREATE INDEX ix_work_orders_ads ON work_orders(ads_request_id);
CREATE INDEX ix_correspondence_due ON correspondence(state,due);
CREATE INDEX ix_stock_movements_item ON stock_movements(warehouse_id,item_id,effective_on);
CREATE INDEX ix_outbox_due ON outbox_jobs(state,next_attempt_at);
ALTER TABLE stock_movements ADD CHECK (quantity > 0);
ALTER TABLE paid_lines ADD CHECK (quantity > 0 AND unit_price >= 0);
ALTER TABLE payment_records ADD CHECK (amount > 0);
ALTER TABLE stock_receipt_lines ADD CHECK (quantity > 0 AND unit_price >= 0);
COMMIT;
