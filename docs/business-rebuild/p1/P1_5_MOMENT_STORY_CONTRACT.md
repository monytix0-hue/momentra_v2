# P1.5 Moment Story Contract

Evidence-backed Moment Stories with immutable saved snapshots and versioned regeneration.

## Generation input snapshot

Schema: `story-snapshot-schema.json`

```json
{
  "schemaVersion": "1.0.0-draft",
  "required": [
    "companyId",
    "momentId",
    "period",
    "asOf",
    "sourceWatermark",
    "metricRegistryVersion",
    "metrics",
    "completeness",
    "permissions",
    "locale",
    "currencyContext"
  ],
  "aiRules": [
    "no_fabricated_facts",
    "narrative_distinct_from_facts",
    "regenerate_new_version"
  ]
}
```

## Required snapshot fields

companyId, momentId, period, asOf, sourceWatermark, metricRegistryVersion, metrics, completeness, permissions, locale, currencyContext.

## Rules

- AI must not invent figures or achievements.
- Generated narrative distinguishable from recorded facts.
- Regeneration creates a **new version**.
- Revoked authorization → previously generated confidential Stories must not remain readable.
- Incomplete data must be disclosed with evidence references.
- Export eligibility follows the same permission and restricted-Moment gates as live metrics.
