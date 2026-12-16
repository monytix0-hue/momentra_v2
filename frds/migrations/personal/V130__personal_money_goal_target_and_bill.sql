-- P03 Personal Money: goal target amount/currency and personal bills.
BEGIN;

ALTER TABLE work.goal ADD COLUMN IF NOT EXISTS target_amount NUMERIC(19,4);
ALTER TABLE work.goal ADD COLUMN IF NOT EXISTS currency_code CHAR(3);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ck_goal__target_amount') THEN
    ALTER TABLE work.goal
      ADD CONSTRAINT ck_goal__target_amount CHECK (target_amount IS NULL OR target_amount >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ck_goal__currency_code') THEN
    ALTER TABLE work.goal
      ADD CONSTRAINT ck_goal__currency_code CHECK (currency_code IS NULL OR currency_code ~ '^[A-Z]{3}$');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS personal.bill (
    bill_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    moment_id UUID NOT NULL,
    user_id UUID NOT NULL,
    title TEXT NOT NULL,
    amount NUMERIC(19,4) NOT NULL,
    currency_code CHAR(3) NOT NULL,
    due_at TIMESTAMPTZ,
    status TEXT NOT NULL DEFAULT 'ACTIVE',
    financial_account_id UUID,
    last_paid_at TIMESTAMPTZ,
    payment_expense_id UUID,
    version BIGINT NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT fk_bill__moment FOREIGN KEY (moment_id) REFERENCES core.moment(moment_id) ON DELETE RESTRICT,
    CONSTRAINT fk_bill__user FOREIGN KEY (user_id) REFERENCES core.user_profile(user_id) ON DELETE RESTRICT,
    CONSTRAINT fk_bill__account FOREIGN KEY (financial_account_id) REFERENCES finance.financial_account(financial_account_id) ON DELETE RESTRICT,
    CONSTRAINT fk_bill__payment_expense FOREIGN KEY (payment_expense_id) REFERENCES finance.expense(expense_id) ON DELETE RESTRICT,
    CONSTRAINT ck_bill__amount CHECK (amount > 0),
    CONSTRAINT ck_bill__currency CHECK (currency_code ~ '^[A-Z]{3}$'),
    CONSTRAINT ck_bill__status CHECK (status IN ('DRAFT','ACTIVE','PAID','VOIDED','CANCELLED')),
    CONSTRAINT ck_bill__version CHECK (version > 0)
);

CREATE INDEX IF NOT EXISTS ix_bill__user_status ON personal.bill (user_id, status, due_at);
CREATE INDEX IF NOT EXISTS ix_bill__moment ON personal.bill (moment_id, status);

COMMIT;
