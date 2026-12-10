# Atomicity Verification

Opening path persists obligation → balanced journal → journal_entry_id update → audit/event/outbox inside runCommand transaction.
Duplicate source_command_id rejected by journal unique index.
Failure before commit leaves no partial journal/obligation (shared command TX).
