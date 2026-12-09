# P1.4 Command API Contract
`POST /v1/biz/commands` + `Idempotency-Key` (+ optional `X-Expected-Version`).
Envelope reconciles P1.2/`runCommand`. Actor server-derived.
Mapped persistent commands: **130**. UI-only: ['RejectRetailOrderCreation'].
Forbids Retail customer orders and Own Campaign client invoice/collection.
Registry: `command-api-map.json`
