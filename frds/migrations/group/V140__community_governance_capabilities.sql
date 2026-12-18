-- V140: Governance capabilities for Community activity/RSVP/attendance.
-- Additive; no existing columns touched.

INSERT INTO core.capability (capability_id, code, display_name, description, owning_service, resource_type, action_type, sensitivity_level, approval_eligible, status, created_at, updated_at)
VALUES
  (gen_random_uuid(), 'ACTIVITY_CREATE', 'Create Activity Series/Occurrence', 'Create activity series and occurrences for a moment.', 'COLLABORATION', 'ACTIVITY_SERIES', 'CREATE', 'STANDARD', false, 'ACTIVE', now(), now()),
  (gen_random_uuid(), 'RSVP_REGISTER', 'Register RSVP', 'Register or cancel an RSVP for an activity occurrence.', 'COLLABORATION', 'ACTIVITY_REGISTRATION', 'CREATE', 'STANDARD', false, 'ACTIVE', now(), now()),
  (gen_random_uuid(), 'RSVP_CANCEL', 'Cancel RSVP', 'Cancel an RSVP for an activity occurrence.', 'COLLABORATION', 'ACTIVITY_REGISTRATION', 'MANAGE', 'STANDARD', false, 'ACTIVE', now(), now())
ON CONFLICT (code) DO UPDATE
SET display_name = EXCLUDED.display_name,
    description = EXCLUDED.description,
    owning_service = EXCLUDED.owning_service,
    resource_type = EXCLUDED.resource_type,
    action_type = EXCLUDED.action_type,
    sensitivity_level = EXCLUDED.sensitivity_level,
    approval_eligible = EXCLUDED.approval_eligible,
    status = EXCLUDED.status,
    updated_at = now();

INSERT INTO core.capability (capability_id, code, display_name, description, owning_service, resource_type, action_type, sensitivity_level, approval_eligible, status, created_at, updated_at)
VALUES
  (gen_random_uuid(), 'ATTENDANCE_RECORD', 'Record Attendance', 'Record attendance for a moment occurrence.', 'COLLABORATION', 'ATTENDANCE', 'RECORD', 'STANDARD', false, 'ACTIVE', now(), now())
ON CONFLICT (code) DO UPDATE
SET display_name = EXCLUDED.display_name,
    description = EXCLUDED.description,
    owning_service = EXCLUDED.owning_service,
    resource_type = EXCLUDED.resource_type,
    action_type = EXCLUDED.action_type,
    sensitivity_level = EXCLUDED.sensitivity_level,
    approval_eligible = EXCLUDED.approval_eligible,
    status = EXCLUDED.status,
    updated_at = now();

-- Wire capabilities to GROUP domain / COMMUNITY_COORDINATION moment type.
INSERT INTO core.moment_type_capability (moment_type_capability_id, moment_type_id, capability_id, is_default, sort_order, status, created_at)
SELECT
  gen_random_uuid(),
  mt.moment_type_id,
  c.capability_id,
  false,
  100 + ROW_NUMBER() OVER (ORDER BY c.code),
  'ACTIVE',
  now()
FROM core.moment_type mt
JOIN core.capability c ON c.code IN ('ACTIVITY_CREATE', 'RSVP_REGISTER', 'RSVP_CANCEL', 'ATTENDANCE_RECORD')
WHERE mt.code = 'COMMUNITY_COORDINATION'
ON CONFLICT (moment_type_id, capability_id) DO NOTHING;
