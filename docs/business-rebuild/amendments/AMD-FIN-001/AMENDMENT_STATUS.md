# AMD-FIN-001 — Amendment Status Index

**Status:** APPROVED AND IMPLEMENTED  
**Architecture checkpoint:** `6ce24faf081c29a9ab76483f48d6c4ab7ec7f896`  
**Authoritative decisions:** `APPROVED_DECISIONS.md`, `EXIT_GATE.md`

## PROPOSAL.md integrity

`PROPOSAL.md` is the original checksummed design proposal (bytes preserved).  
It is **superseded as an approval instrument** by the approved implementation artifacts; the proposal file itself must remain byte-identical to the supplement manifest.

## Drift history (resolved under AMD-INT-001 C0)

| Item | Value |
|------|-------|
| Drift commit | `6ce24faf` prepended a SUPERSEDED banner to `PROPOSAL.md` |
| Substantive contract change in banner? | **No** — status line only |
| Restoration | Restored original bytes from `6ce24faf^` under AMD-INT-001 C0 |
| Manifest mutation | **None** — original `SUPPLEMENT_MANIFEST.json` checksums retained |

Do not re-introduce banners into `PROPOSAL.md`. Record supersession here only.
