# P1.5 Surface Reconciliation

Reconciles P1.1 surface-registry read surfaces with P1.4 query contracts and P1.5 widgets.

## Coverage

| Item | Count |
|---|---:|
| P1.4 read surfaces | 99 |
| Mapped widgets | 99 |
| Mapped read surfaces | 99 |
| Unmapped read surfaces | 0 |

## Navigation placement

| Tab | Widgets |
|---|---|
| ConnectedMoments | 4 |
| Life | 14 |
| Memory | 20 |
| Moments | 16 |
| Pulse | 22 |
| Shared | 12 |
| Surface | 11 |

## Classification

| Classification | Count |
|---|---|
| read_only | 99 |

## Mapping rules

- Every `read_only` surface gets exactly one widget ID.
- Not every widget is a metric card — relationship/list/Memory surfaces may use `nonMetricPayload`.
- Not every metric appears as its own widget; batch Pulse/Moments widgets compose multiple metric IDs.
- RejectRetailOrderCreation remains UI-only forbidden capability (not a persistent command mapping failure).
- Architecture diagrams remain **NOT_SUPPLIED**.

## Registries

- `surface-widget-map.json`
- `widget-registry.json`
- `widget-metric-map.json`
