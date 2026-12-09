# P1.5 Widget Response and States

## Typed widget response

Fields: widgetId, metricId, metricDefinitionVersion, status, value, unit, currency, period, comparison, trend, progress, completeness, missingEvidenceSummary, sourceReference, actionReference, asOfTimestamp, projectionWatermark, freshnessState.

- Decimal-safe financial values.
- Typed null for unavailable metrics — **never** fabricate zero for non-null UI convenience.
- Machine-readable state codes + localizable display metadata.
- No arbitrary HTML / layout code in payloads.

## Shared application states

| State | Meaning |
|---|---|
| READY | Value available and authorized |
| EMPTY | No records exist (authorized empty) |
| NOT_CONFIGURED | Capability/config missing |
| INCOMPLETE | Records exist; required evidence missing |
| NOT_APPLICABLE | Capability/Moment does not support metric |
| RESTRICTED | User lacks permission — no leakage |
| STALE | Projection temporarily behind watermark |
| PROCESSING | Rebuild/refresh in flight |
| ERROR | Query failure |

Schema artifact: `widget-response-schemas.json`.

```json
{
  "schemaVersion": "1.0.0-draft",
  "WidgetResponse": {
    "type": "object",
    "required": [
      "widgetId",
      "status",
      "asOf",
      "projectionWatermark",
      "freshnessState"
    ],
    "properties": {
      "widgetId": {
        "type": "string"
      },
      "metricId": {
        "type": [
          "string",
          "null"
        ]
      },
      "metricDefinitionVersion": {
        "type": "string"
      },
      "status": {
        "enum": [
          "READY",
          "EMPTY",
          "NOT_CONFIGURED",
          "INCOMPLETE",
          "NOT_APPLICABLE",
          "RESTRICTED",
          "STALE",
          "PROCESSING",
          "ERROR"
        ]
      },
      "value": {
        "type": [
          "string",
          "number",
          "null"
        ],
        "description": "decimal string for money"
      },
      "completeness": {
        "type": "object"
      },
      "sourceReference": {
        "type": "object"
      }
    }
  },
  "BatchWidgetsResponse": {
    "type": "object",
    "properties": {
      "widgets": {
        "type": "array",
        "items": {
          "$ref": "#/WidgetResponse"
        }
      }
    }
  }
}
```
