-- V139: Community activity series / occurrence / registration tables.
-- Dedicated tables for capacity/waitlist logic that group_record cannot enforce.
-- Additive; no existing columns touched.

CREATE TABLE collaboration.activity_series (
    series_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    moment_id UUID NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    schedule TEXT NOT NULL DEFAULT 'One-off',
    recurrence_rule TEXT NOT NULL DEFAULT 'FREQ=ONCE',
    status TEXT NOT NULL DEFAULT 'ACTIVE',
    version BIGINT NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT fk_activity_series__moment
        FOREIGN KEY (moment_id)
        REFERENCES collaboration.group_moment_context(moment_id)
        ON DELETE RESTRICT,
    CONSTRAINT ck_activity_series__status
        CHECK (status IN ('ACTIVE','CANCELLED','COMPLETED','ARCHIVED')),
    CONSTRAINT ck_activity_series__version CHECK (version > 0)
);

CREATE TABLE collaboration.activity_occurrence (
    occurrence_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    series_id UUID NOT NULL,
    moment_id UUID NOT NULL,
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,
    capacity INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'SCHEDULED',
    version BIGINT NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT fk_activity_occurrence__series
        FOREIGN KEY (series_id)
        REFERENCES collaboration.activity_series(series_id)
        ON DELETE CASCADE,
    CONSTRAINT fk_activity_occurrence__moment
        FOREIGN KEY (moment_id)
        REFERENCES collaboration.group_moment_context(moment_id)
        ON DELETE RESTRICT,
    CONSTRAINT ck_activity_occurrence__ends_after_starts
        CHECK (ends_at > starts_at),
    CONSTRAINT ck_activity_occurrence__status
        CHECK (status IN ('SCHEDULED','IN_PROGRESS','COMPLETED','CANCELLED','ARCHIVED')),
    CONSTRAINT ck_activity_occurrence__version CHECK (version > 0)
);

CREATE INDEX ix_activity_occurrence__moment ON collaboration.activity_occurrence(moment_id, starts_at DESC);
CREATE INDEX ix_activity_occurrence__series ON collaboration.activity_occurrence(series_id, starts_at DESC);

CREATE TABLE collaboration.activity_registration (
    registration_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    occurrence_id UUID NOT NULL,
    moment_id UUID NOT NULL,
    participant_id UUID NOT NULL,
    status TEXT NOT NULL DEFAULT 'CONFIRMED',
    registered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT fk_activity_registration__occurrence
        FOREIGN KEY (occurrence_id)
        REFERENCES collaboration.activity_occurrence(occurrence_id)
        ON DELETE CASCADE,
    version BIGINT NOT NULL DEFAULT 1,
    CONSTRAINT fk_activity_registration__participant
        FOREIGN KEY (participant_id, moment_id)
        REFERENCES collaboration.moment_participant(participant_id, moment_id)
        ON DELETE RESTRICT,
    CONSTRAINT uq_activity_registration__occurrence_participant
        UNIQUE (occurrence_id, participant_id),
    CONSTRAINT ck_activity_registration__status
        CHECK (status IN ('CONFIRMED','WAITLISTED','REJECTED','CANCELLED')),
    CONSTRAINT ck_activity_registration__version CHECK (version > 0)
);

CREATE INDEX ix_activity_registration__occurrence ON collaboration.activity_registration(occurrence_id, status, registered_at DESC);

COMMENT ON TABLE collaboration.activity_series IS 'Recurring activity series for a group moment (Community / any vertical).';
COMMENT ON TABLE collaboration.activity_occurrence IS 'Single occurrence of an activity series, with capacity for RSVP.';
COMMENT ON TABLE collaboration.activity_registration IS 'RSVP registration for an occurrence; CONFIRMED up to capacity, WAITLISTED beyond.';
COMMENT ON COLUMN collaboration.activity_occurrence.capacity IS 'Maximum number of CONFIRMED registrations for this occurrence.';
