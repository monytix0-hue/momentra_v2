-- V135: Moment-scoped Group records for Celebration, Offsite, Living,
-- Pursuits, and Community HTML kinds that do not already have a dedicated table.
-- Additive. Does not seed demo rows. Wedding stays on wedding_record.

CREATE TABLE IF NOT EXISTS collaboration.group_record (
    group_record_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    moment_id UUID NOT NULL,
    kind TEXT NOT NULL,
    title TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'OPEN',
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    version BIGINT NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT fk_group_record__group_moment
        FOREIGN KEY (moment_id)
        REFERENCES collaboration.group_moment_context(moment_id)
        ON DELETE RESTRICT,
    CONSTRAINT ck_group_record__kind CHECK (kind IN (
        'agenda', 'guests', 'rsvp', 'menu', 'games', 'documents',
        'sessions', 'registration', 'rooms', 'claims',
        'chores', 'bills', 'residents', 'maintenance',
        'options', 'quotations', 'delivery',
        'milestones', 'checkins', 'evidence',
        'activities', 'issues', 'initiatives', 'resources', 'reservations',
        'shifts', 'committees', 'funds', 'fees', 'help', 'feedback',
        'linkedMoments'
    )),
    CONSTRAINT ck_group_record__title CHECK (char_length(title) BETWEEN 1 AND 500),
    CONSTRAINT ck_group_record__status CHECK (char_length(status) BETWEEN 1 AND 80),
    CONSTRAINT ck_group_record__version CHECK (version > 0)
);

CREATE INDEX IF NOT EXISTS ix_group_record__moment_kind
    ON collaboration.group_record (moment_id, kind, created_at DESC);

COMMENT ON TABLE collaboration.group_record IS
    'Live specialist Group records for remaining verticals. TRIP and WEDDING keep their own hosts and tables.';
