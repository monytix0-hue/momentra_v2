# NXT-00.1 — Native write boundary

**Effective for all subsequent NXT implementation until revised in writing.**

---

## Write allowlist (may modify after NXT-00.1 review opens NXT-01)

| Path | Purpose |
|------|---------|
| `Mobile apps/APK_NXT/**` | Android Next host (NR01 authority) |
| `Mobile apps/Momentra_next/**` | iOS Next host (NR01 authority) |
| `docs/implementation/nxt-*/**` | NXT audit / phase docs |

---

## Read-only (unless separately approved)

Everything else, including but not limited to:

- `Mobile apps/apk/**`, `Mobile apps/momentra/**` (legacy native)  
- Root `apk/`, `momentra/` (legacy path variants in WT)  
- `backend/**`, `frds/**`, `openapi/**`, workers, intelligence-api  
- `design/**` Generated outputs; prefer pipeline for token regen  
- `momentra screens/**` (design authority — do not “fix” HTML to match code)  
- `.worktrees/**` (reference only; do not use as write target for NXT)  
- `admin-dashboard/**`, `web/**`, Firebase rules, Docker production config  
- Secrets: `.env`, `local.properties`, keystores, `*firebase-adminsdk*`, `.secrets/`  

---

## Allowed operations inside allowlist

- Screen / shell / theme / test source edits for Next hosts  
- Android Gradle / iOS pbxproj edits **that do not change applicationId / bundle id** without identity approval  
- Documentation under `docs/implementation/nxt-*/`  

## Forbidden without new approval

- Copying entire NR03 trees into allowlist paths  
- Changing `applicationId` / `PRODUCT_BUNDLE_IDENTIFIER` / Firebase plist package fields  
- Backend or migration changes (even if Personal-related)  
- Deleting legacy apps to “make space”  
- Committing secrets  

---

## Enforcement note for agents

If a task requests edits outside this allowlist, **stop and ask**. NXT-00.1 establishes the boundary; it does not grant backend or legacy exceptions.
