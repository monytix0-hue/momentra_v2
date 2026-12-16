-- V133: Trip packing scope, assignee, and quantity on collaboration.planning_item.
-- Additive. Does not change RLS. Checklist category codes stay on category_code.

ALTER TABLE collaboration.planning_item
  ADD COLUMN IF NOT EXISTS packing_scope TEXT,
  ADD COLUMN IF NOT EXISTS assigned_participant_id UUID,
  ADD COLUMN IF NOT EXISTS quantity INTEGER NOT NULL DEFAULT 1;

ALTER TABLE collaboration.planning_item
  DROP CONSTRAINT IF EXISTS ck_planning_item__packing_scope;

ALTER TABLE collaboration.planning_item
  ADD CONSTRAINT ck_planning_item__packing_scope
  CHECK (packing_scope IS NULL OR packing_scope IN ('PERSONAL', 'SHARED'));

ALTER TABLE collaboration.planning_item
  DROP CONSTRAINT IF EXISTS ck_planning_item__quantity;

ALTER TABLE collaboration.planning_item
  ADD CONSTRAINT ck_planning_item__quantity
  CHECK (quantity >= 1);

ALTER TABLE collaboration.planning_item
  DROP CONSTRAINT IF EXISTS fk_planning_item__assigned_participant_moment;

ALTER TABLE collaboration.planning_item
  ADD CONSTRAINT fk_planning_item__assigned_participant_moment
  FOREIGN KEY (assigned_participant_id, moment_id)
  REFERENCES collaboration.moment_participant(participant_id, moment_id)
  ON DELETE RESTRICT;

COMMENT ON COLUMN collaboration.planning_item.packing_scope IS
  'PERSONAL or SHARED when the row is a packing item; null for itinerary and other planning rows.';
COMMENT ON COLUMN collaboration.planning_item.assigned_participant_id IS
  'Optional traveller assigned to a shared packing item.';
COMMENT ON COLUMN collaboration.planning_item.quantity IS
  'Packing quantity; default 1 for non-packing planning rows.';
