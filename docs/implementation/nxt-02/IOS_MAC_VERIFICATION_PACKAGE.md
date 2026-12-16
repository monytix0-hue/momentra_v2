# IOS_MAC_VERIFICATION_PACKAGE

## NOT_EXECUTED on Linux
- Xcode build
- Simulator launch
- XCTest
- Authentication / navigation / screenshot / visual regression

## Repro on macOS
```bash
open "Mobile apps/Momentra_next/Momentra_next.xcodeproj"
# Scheme: Momentra_next · Simulator iPhone 16 (or equivalent)
# Build & run; walk Welcome → Sign in → Settings
# Capture 390×844 logical screenshots; compare to docs/implementation/nxt-02/evidence/visual/html/
```
