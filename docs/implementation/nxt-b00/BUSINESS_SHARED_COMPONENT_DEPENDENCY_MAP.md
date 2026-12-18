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
| Master data | Company + active Moment | Master commands/queries on `/v1/biz` | Absent |
| Transaction lifecycle | Masters + posting templates + approvals | Command gateway + partial P28 set | Absent |
| Connected Moments | Multi-moment authz | **OpenAPI bind TBD** | Absent |
| Action Center / Search | Notifications + search index | **OpenAPI bind TBD** | Absent |
| Reports / Document Center | Source-backed facts | **OpenAPI bind TBD** | Absent |
| Intelligence | intelligence-api (no unrestricted DB) | Separate plane | Absent |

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
