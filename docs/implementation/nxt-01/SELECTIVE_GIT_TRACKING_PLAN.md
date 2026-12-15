# NXT-01A — Selective Git tracking plan

**Gate:** Stop for approval before `git add` / commit / push.

## Proposed include (when approved)

```
Mobile apps/APK_NXT/          # source, gradle wrapper, resources, fonts
Mobile apps/Momentra_next/    # Swift sources, Assets (non-secret), xcodeproj
docs/implementation/nxt-01/   # reports + evidence (exclude huge rebuilds if needed)
```

Prefer path-scoped add after review:

```bash
git add "Mobile apps/APK_NXT" "Mobile apps/Momentra_next" docs/implementation/nxt-01
```

## Must exclude

| Pattern | Reason |
|---------|--------|
| `**/local.properties` | Machine SDK paths |
| `**/.env`, `**/*firebase-adminsdk*`, `**/*.jks`, `**/google-services.json` secrets beyond committed client config policy | Credentials |
| `**/build/`, `**/.gradle/`, `**/.kotlin/` | Build artifacts |
| `**/DerivedData/`, `**/*.xcuserstate`, `**/xcuserdata/` | Xcode local |
| `**/node_modules/`, `**/.idea/` (optional) | IDE / deps |
| Backup `*.tar.gz` if too large for git | Prefer Git LFS or keep local-only under evidence |

Ensure host `.gitignore` covers build + local props (APK_NXT already has `.gitignore`).

## Do not track in this NXT-01 commit wave

- Legacy `apk/`, `momentra/` trees
- Unrelated dirty root files listed in baseline report
- Production admin keys / env files

## Approval checklist

- [ ] Review `git status --porcelain -- "Mobile apps/" docs/implementation/nxt-01`
- [ ] Confirm no secrets in staged set
- [ ] Explicit user approval to stage/commit
