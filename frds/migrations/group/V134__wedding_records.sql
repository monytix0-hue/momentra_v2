-- V134: Moment-scoped wedding records for Group Wedding HTML kinds
-- that do not already have a dedicated Group table.
-- Additive. Does not seed demo rows.

CREATE TABLE IF NOT EXISTS collaboration.wedding_record (
    wedding_record_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    moment_id UUID NOT NULL,
    kind TEXT NOT NULL,
    title TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'OPEN',
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    version BIGINT NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT fk_wedding_record__group_moment
        FOREIGN KEY (moment_id)
        REFERENCES collaboration.group_moment_context(moment_id)
        ON DELETE RESTRICT,
    CONSTRAINT ck_wedding_record__kind CHECK (kind IN (
        'ceremonies', 'families', 'guests', 'quotations', 'contracts',
        'deliverables', 'invoices', 'payments', 'shopping', 'rooms',
        'transport', 'seating', 'run', 'reminders', 'documents',
        'approvals', 'business'
    )),
    CONSTRAINT ck_wedding_record__title CHECK (char_length(title) BETWEEN 1 AND 500),
    CONSTRAINT ck_wedding_record__status CHECK (char_length(status) BETWEEN 1 AND 80),
    CONSTRAINT ck_wedding_record__version CHECK (version > 0)
);

CREATE INDEX IF NOT EXISTS ix_wedding_record__moment_kind
    ON collaboration.wedding_record (moment_id, kind, created_at DESC);

COMMENT ON TABLE collaboration.wedding_record IS
    'Live wedding records for ceremonies, guests, vendor commercial docs, logistics, seating, run sheet, reminders, documents, approvals, and business connection.';
