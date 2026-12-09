# P1.8 Implementation Agent Guide

**Architecture version:** `momentra-business-v1-architecture`  
**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.8 design-only architecture freeze — `runtimeTestsExecuted=0`.  
**Design snapshot:** uncommitted working tree on branch `business-v4-clean`.  
**Exit posture:** PASS — ARCHITECTURE FROZEN — P2 IMPLEMENTATION READY

> Canonical machine-readable contracts: `registries/p18-freeze/`. Historical phase registries preserved under `registries/p17*`, `p16a`, `p15a`, etc.

## Cursor / Claude Code agents

1. Read `registries/p18-freeze/architecture-manifest.json` and assigned work package from `implementation-work-package-index.json`.
2. Load only referenced canonical registries from `canonical-registry-index.json`.
3. Verify dependency edges in `implementation-dependency-graph.json` before coding.
4. Preserve runtime boundary at baseline SHA; **no** unauthorized migrations, **no** V103, **no** route registration without P2 auth.
5. Record deviations via architecture change control; stop on contradictions.
6. Add acceptance evidence — do not mark NOT_EXECUTED contracts as passed without tests.
