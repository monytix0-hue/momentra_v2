# NXT-01.1F — iOS Mac verification plan

**Current host:** Linux — all Mac gates **NOT_EXECUTED**.

## Source ready

- `Theme/MomentraTokens.swift`  
- `Theme/DesignSystemComponents.swift`  
- `Reference/Nxt01ReferenceScreens.swift`  
- `Reference/PersonalPulseScreen.swift` (full Pulse composition)  
- SignIn DEBUG entry (`#if DEBUG`)  
- Bundle id unchanged: `resolvingpoint.momentra`

## On macOS (when available)

```bash
cd "Mobile apps/Momentra_next"
xcodebuild -scheme Momentra_next -destination 'platform=iOS Simulator,name=iPhone 16' build test
# Capture simulator screenshots for the 12 references into
# docs/implementation/nxt-01.1/evidence/visual/ios/
```

Do not claim compile / simulator / visual PASS until those artifacts exist.
