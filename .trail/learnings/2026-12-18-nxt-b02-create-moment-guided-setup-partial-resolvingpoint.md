# NXT-B02 Create Moment guided setup PARTIAL; live gates blocked without Docker

## Decided
NXT-B02 ships Create Moment (4 categories / 5 types with Marketing Client vs Own split), industry guided-setup stages from BusinessMomentCatalog, draft→validate→activate client bindings on APK_NXT and Momentra_next, and minimum activated Moment landing empties. Docs under docs/implementation/nxt-b02/. Stop before NXT-B03.

## Tried and ruled out
Standing disposable Postgres/Redis via Docker on this host — docker.sock missing; API on :3010 with disposable overrides could not connect to 55432. Did not invent discard/archive APIs or OpenAPI contracts. Did not process protected outbox 498|0|40489f….

## Watch out
Reusable API starter: backend/api/scripts/nxt-b02-api-start.mjs forces PORT/DB/Redis/BIZ_V1_RUNTIME after dotenv override. GRADLE_USER_HOME=/tmp/nxt-b01-gradle-home for offline builds. iOS Mac compile still required for acceptance.
