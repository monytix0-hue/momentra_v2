# BUSINESS_SHARED_COMPONENT_DEPENDENCY_MAP

**Phase:** NXT-B00

## Native shell reuse (do not rebuild)

| Component | Location | Business use |
|---|---|---|
| Root shell + context switcher | `APK_NXT/.../RootShell.kt`, `Momentra_next/.../RootShellView.swift` | Business context entry |
| Unified Obsidian shell tokens | `UnifiedObsidian` / AmbientDarkC | Neutral chrome (#101012 / #19191C / …) |
| Design system theme BUSINESS | `DesignSystemThemeId.BUSINESS` | Mint accent `#00DCA0` |
| Context sheets/fields/buttons | `MomentraContextChrome` + design components | Company/Moment sheets |
| Global settings / auth | Global hosts | Account management (foundation) |
| Illustration registry / GlobalV11Art | shared | Empty/hero art (mapped kinds) |
| Bootstrap identity | `BootstrapModels` (+ `businessMoments`) | Empty scenario machine |

## Pack shared modules → backend / native dependency

| Pack module | Depends on | Backend today | Native today |
|---|---|---|---|
| Master data | Company + active Moment | Master commands/queries on `/v1/biz` | MasterDataHost (B03) |
| Transaction lifecycle | Masters + posting templates + approvals | Command gateway + P28 set | Industry hosts + Quick Add |
| Connected Moments | Multi-moment authz | `GET …/connected-moments` (stock_transfer); generic link **BLOCKED** | BusinessSharedModulesHost Connected (B08) |
| Action Center / Search | Approvals + obligations | `GET …/action-center` + `GET …/search` | SharedModules Action/Search (B08) |
| Reports / Document Center | Source-backed facts | Partial report entry points; document-center **BLOCKED** | SharedModules Reports/Docs gated (B08) |
| Intelligence | Deterministic facts (no unrestricted AI DB) | `GET …/intelligence-facts` | SharedModules Intel (B08) |
| Plans / Share update / Mkt execution | Schema approval | **AWAITING** — see nxt-b08 approval package | Gated Unavailable |

## Industry → shared dependency order (pack)

```
Foundation (theme/account/states)
  → Workspace (company/moment/empty)
    → Shared masters + transaction sheets
      → Trading baseline
        → Retail (reuses commercial core; blocks obsolete orders)
        → Manufacturing (reuses core + production/job-work)
        → Marketing (two Moment types; Own forbids client AR)
          → Shared intelligence surfaces
            → Business Stories ↔ Memory
```

## Isolation rules

- Switching company or Moment must clear/isolate: cached lists, in-flight forms, nested nav, Quick Add drafts  
- Personal and Group caches must not leak Business records  
- Fail-closed writes when runtime off or capability missing  

## Explicit non-dependencies

- WebView of pack HTML  
- Legacy apk Business shell tree  
- Restaurant/Services modules (missing authorities)  
