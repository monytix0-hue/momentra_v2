# GLOBAL_NAVIGATION_CONTRACT

## Production path (Android + iOS)
1. **Splash** (`state-splash` / cold start) → Welcome
2. **Welcome** → Discover tour | Create account | Sign in
3. **Discover** (onIntro…onIntroMemory) → return Welcome / Sign in
4. **Sign in / Sign up / Forgot / Reset sent / Reset password / Verify**
5. Auth outcomes: success → first-use setup; invalid/expired/locked panels
6. **First-use setup:** onProfile → onRegion → onContext → onNotice → onSecurity(/PIN) → onDone
7. **Shell:** context switcher + bottom nav + Global Quick Add entry + Profile → Settings hub
8. **App lock:** `state-deviceLock` when local PIN enabled
9. **Sign out confirm:** `dialogConfirm` / logout state

## DEBUG
- Sign-in exposes NXT-02 Global gallery (all 68 catalogue screens) and NXT-01 references.
- DEBUG gallery alone does **not** establish production completeness.

## Fail-closed
- Business runtime inactive → Business unavailable panel
- Group deferred beyond NXT-02 Global content
- V129–V132 unintegrated
