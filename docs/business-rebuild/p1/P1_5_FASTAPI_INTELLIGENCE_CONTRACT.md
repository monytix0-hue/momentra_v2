# P1.5 FastAPI Intelligence Contract

Optional FastAPI compute plane for narrative/forecast — no CRUD, no unrestricted DB.

## Insight contracts (5)

| insightId | kind | input | output |
|---|---|---|---|
| AI-PERF-EXPLAIN | performance_explanation | verified_metric_snapshot | explanation |
| AI-TARGET-EXPLAIN | target_progress_explanation | verified_metric_snapshot | explanation |
| AI-ATTN-SUMMARY | attention_summarization | attention_signals | explanation |
| AI-STORY | moment_story_generation | story_snapshot_schema | explanation |
| AI-CAMP-EXPLAIN | campaign_performance | verified_metric_snapshot | explanation |

## Hard limits

- AI must not calculate independent authoritative revenue, stock, tax, or cost figures.
- AI must not create transactions or invent causes.
- Separate observed facts from possible explanations.
- Notes, uploads, and creative content are untrusted inputs.
- Define failure fallback when AI unavailable (`INT-P15-ATC-049`).

Registry: `ai-insight-registry.json`.
