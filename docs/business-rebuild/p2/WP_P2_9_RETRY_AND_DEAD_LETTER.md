# WP-P2.9 Retry and Dead-Letter

## Classification (`failure-classification.ts`)
Temporary infrastructure / DB / queue connectivity → retryable.  
Invalid envelope / unsupported version / unauthorized tenant / business validation / permanent → not retried indefinitely.

## Dead letter
`events.dead_letter_event` retains outbox/event/consumer ids, reason codes, timestamps.  
Evidence redacted (no raw sensitive payloads). No unrestricted manual replay API in P2.9.
