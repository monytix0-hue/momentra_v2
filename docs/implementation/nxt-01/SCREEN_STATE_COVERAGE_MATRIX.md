# NXT-01 — Screen & state coverage matrix (Layer C)

**Rule:** No invented screen IDs. Baseline locators from `docs/audit/a01-a04/screen_registry_191_from_master_v1_7.csv` (**191**).
**Layer C expansion:** `420` rows in `evidence/layer_c_enumeration.json` — state kinds attached only when present in locator text or observed in authority HTML for sheet/modal/picker families.
**ZIP discrepancy:** On-disk pack is `momentra screens/` extracted from `momentra screens.zip`. Separate file named `momentra screens(1).zip` was **not found**; same pack used.

**COMPLETE count:** **0** (full visual+functional gates not closed for all locators).

## HTML keyword observation (authority files)

| Keyword | Present in ≥1 authority |
|---------|-------------------------|
| empty | yes |
| loading | yes |
| error | yes |
| success | yes |
| confirm | yes |
| sheet | yes |
| nested | yes |
| modal | yes |
| offline | yes |
| skeleton | yes |
| dropdown | no |
| picker | yes |
| drilldown | yes |
| story | yes |
| deferred | yes |
| forbidden | no |

## NXT-01F reference screens

| Reference | Prototype | Android evidence | iOS |
|-----------|-----------|------------------|-----|
| Splash | Global V1.4 | `evidence/visual/android/03_ref_splash.png` | Source only · NOT_EXECUTED compile |
| Context switcher | Master V1.7 | `04_ref_context.png` | Source only |
| Personal Pulse | Personal V4.5 | `05_ref_personal_pulse.png` | Source only · PREVIEW_FIXTURE |
| Business Pulse | Business V6 | `06_ref_business_pulse.png` · fail-closed | Source only |
| Sign-in / index | Global | `01_signin.png`, `02_reference_index.png` | Source only |

HTML captures (390×844): `evidence/visual/html/{master,global,personal,business,group_community}_390x844.png`

## Full 191 locator index

| screenId | category | title | design_authority |
|----------|----------|-------|------------------|
| `master-index` | Master index | Master preview index | Master V1.7 |
| `welcome` | Authentication | Welcome | Global V1.4 |
| `signin` | Authentication | Sign in | Global V1.4 |
| `signup` | Authentication | Create account | Global V1.4 |
| `verify` | Authentication | Verify email | Global V1.4 |
| `forgot` | Authentication | Reset password | Global V1.4 |
| `resetSent` | Authentication | Reset link sent | Global V1.4 |
| `resetPassword` | Authentication | Set new password | Global V1.4 |
| `authSuccess` | Authentication | Signed in | Global V1.4 |
| `authInvalid` | Authentication | Invalid credentials | Global V1.4 |
| `authExpired` | Authentication | Session expired | Global V1.4 |
| `authLocked` | Authentication | Account temporarily locked | Global V1.4 |
| `onIntro` | Onboarding | 01 · What is Momentra? | Global V1.4 |
| `onIntroPersonal` | Onboarding | 02 · Your everyday life | Global V1.4 |
| `onIntroGroup` | Onboarding | 03 · Better together | Global V1.4 |
| `onIntroBusiness` | Onboarding | 04 · Business in moments | Business V6 |
| `onIntroFlow` | Onboarding | 05 · Record once, see what changes | Global V1.4 |
| `onIntroMemory` | Onboarding | 06 · From moments to memories | Global V1.4 |
| `onProfile` | Onboarding | Make it yours | Global V1.4 |
| `onRegion` | Onboarding | Region & currency | Global V1.4 |
| `onContext` | Onboarding | Choose your starting context | Global V1.4 |
| `onNotice` | Onboarding | Notification primer | Global V1.4 |
| `onSecurity` | Onboarding | Secure your space | Global V1.4 |
| `onDone` | Onboarding | You’re ready | Global V1.4 |
| `personal-empty-Pulse` | Personal · First use | Pulse · First use | Personal V4.5 |
| `personal-empty-Moments` | Personal · First use | Moments · First use | Personal V4.5 |
| `personal-empty-Add` | Personal · First use | Quick Adds · First use | Personal V4.5 |
| `personal-empty-Life` | Personal · First use | Life · First use | Personal V4.5 |
| `personal-empty-Memory` | Personal · First use | Memory · First use | Personal V4.5 |
| `personal-record-accounts` | Personal · Record states | No accounts yet | Personal V4.5 |
| `personal-record-expenses` | Personal · Record states | No expenses recorded | Personal V4.5 |
| `personal-record-income` | Personal · Record states | No income recorded | Personal V4.5 |
| `personal-record-bills` | Personal · Record states | No upcoming bills | Personal V4.5 |
| `personal-record-budgets` | Personal · Record states | No spending plan | Personal V4.5 |
| `personal-record-goals` | Personal · Record states | No personal goals | Personal V4.5 |
| `personal-record-plans` | Personal · Record states | No upcoming plans | Personal V4.5 |
| `personal-record-habits` | Personal · Record states | No habits tracked | Personal V4.5 |
| `personal-record-activity` | Personal · Record states | No activity recorded | Personal V4.5 |
| `personal-record-workouts` | Personal · Record states | No workouts recorded | Personal V4.5 |
| `personal-record-sleep` | Personal · Record states | No sleep history | Personal V4.5 |
| `personal-record-memories` | Personal · Record states | No memories saved | Personal V4.5 |
| `personal-record-wishlist` | Personal · Record states | Your wishlist is empty | Personal V4.5 |
| `noGroups` | Group · Empty | No Group Moments | Group V9 / Community V2.3 |
| `noGroups-Moments` | Group · Empty | No Group Moments · Moments | Group V9 / Community V2.3 |
| `noGroups-Add` | Group · Empty | No Group Moments · Add | Group V9 / Community V2.3 |
| `noGroups-Life` | Group · Empty | No Group Moments · Life | Group V9 / Community V2.3 |
| `noGroups-Memory` | Group · Empty | No Group Moments · Memory | Group V9 / Community V2.3 |
| `biz-none-Pulse` | Business · No company yet | Pulse · No company yet | Business V6 |
| `biz-none-Moments` | Business · No company yet | Moments · No company yet | Business V6 |
| `biz-none-Add` | Business · No company yet | Quick Adds · No company yet | Business V6 |
| `biz-none-Life` | Business · No company yet | Life · No company yet | Business V6 |
| `biz-none-Memory` | Business · No company yet | Memory · No company yet | Business V6 |
| `biz-empty-Pulse` | Business · No Moment activated | Pulse · No Moment activated | Business V6 |
| `biz-empty-Moments` | Business · No Moment activated | Moments · No Moment activated | Business V6 |
| `biz-empty-Add` | Business · No Moment activated | Quick Adds · No Moment activated | Business V6 |
| `biz-empty-Life` | Business · No Moment activated | Life · No Moment activated | Business V6 |
| `biz-empty-Memory` | Business · No Moment activated | Memory · No Moment activated | Business V6 |
| `biz-unselected-Pulse` | Business · No Moment selected | Pulse · No Moment selected | Business V6 |
| `biz-unselected-Moments` | Business · No Moment selected | Moments · No Moment selected | Business V6 |
| `biz-unselected-Add` | Business · No Moment selected | Quick Adds · No Moment selected | Business V6 |
| `biz-unselected-Life` | Business · No Moment selected | Life · No Moment selected | Business V6 |
| `biz-unselected-Memory` | Business · No Moment selected | Memory · No Moment selected | Business V6 |
| `groupTemplates` | Group · Empty | Choose a Group Moment | Group V9 / Community V2.3 |
| `groupSetup` | Group · Empty | Quick Group setup | Group V9 / Community V2.3 |
| `groupDraft` | Group · Empty | Saved setup / Resume | Group V9 / Community V2.3 |
| `inviteJoin` | Group · Invitations | Join with link or code | Group V9 / Community V2.3 |
| `invitePreview` | Group · Invitations | Invitation preview | Group V9 / Community V2.3 |
| `invitePending` | Group · Invitations | Join request pending | Group V9 / Community V2.3 |
| `inviteExpired` | Group · Invitations | Invitation expired | Group V9 / Community V2.3 |
| `inviteInvalid` | Group · Invitations | Invalid invitation | Group V9 / Community V2.3 |
| `guestRSVP` | Group · Invitations | Guest RSVP (no login) | Group V9 / Community V2.3 |
| `guestConfirm` | Group · Invitations | RSVP recorded | Group V9 / Community V2.3 |
| `joinSuccess` | Group · Invitations | Welcome to the group | Group V9 / Community V2.3 |
| `inviteRemoved` | Group · Invitations | Membership removed | Group V9 / Community V2.3 |
| `trip-Pulse` | Group · Shared Experiences | Trip · Pulse | Group V9 / Community V2.3 |
| `trip-Moments` | Group · Shared Experiences | Trip · Moments | Group V9 / Community V2.3 |
| `trip-Add` | Group · Shared Experiences | Trip · Add | Group V9 / Community V2.3 |
| `trip-Life` | Group · Shared Experiences | Trip · Life | Group V9 / Community V2.3 |
| `trip-Memory` | Group · Shared Experiences | Trip · Memory | Group V9 / Community V2.3 |
| `wedding-Pulse` | Group · Shared Experiences | Wedding · Pulse | Group V9 / Community V2.3 |
| `wedding-Moments` | Group · Shared Experiences | Wedding · Moments | Group V9 / Community V2.3 |
| `wedding-Add` | Group · Shared Experiences | Wedding · Add | Group V9 / Community V2.3 |
| `wedding-Life` | Group · Shared Experiences | Wedding · Life | Group V9 / Community V2.3 |
| `wedding-Memory` | Group · Shared Experiences | Wedding · Memory | Group V9 / Community V2.3 |
| `celebration-Pulse` | Group · Shared Experiences | Celebration · Pulse | Group V9 / Community V2.3 |
| `celebration-Moments` | Group · Shared Experiences | Celebration · Moments | Group V9 / Community V2.3 |
| `celebration-Add` | Group · Shared Experiences | Celebration · Add | Group V9 / Community V2.3 |
| `celebration-Life` | Group · Shared Experiences | Celebration · Life | Group V9 / Community V2.3 |
| `celebration-Memory` | Group · Shared Experiences | Celebration · Memory | Group V9 / Community V2.3 |
| `offsite-Pulse` | Group · Shared Experiences | Team Offsite · Pulse | Group V9 / Community V2.3 |
| `offsite-Moments` | Group · Shared Experiences | Team Offsite · Moments | Group V9 / Community V2.3 |
| `offsite-Add` | Group · Shared Experiences | Team Offsite · Add | Group V9 / Community V2.3 |
| `offsite-Life` | Group · Shared Experiences | Team Offsite · Life | Group V9 / Community V2.3 |
| `offsite-Memory` | Group · Shared Experiences | Team Offsite · Memory | Group V9 / Community V2.3 |
| `flatmates-Pulse` | Group · Shared Living | Flatmates · Pulse | Group V9 / Community V2.3 |
| `flatmates-Moments` | Group · Shared Living | Flatmates · Moments | Group V9 / Community V2.3 |
| `flatmates-Add` | Group · Shared Living | Flatmates · Add | Group V9 / Community V2.3 |
| `flatmates-Life` | Group · Shared Living | Flatmates · Life | Group V9 / Community V2.3 |
| `flatmates-Memory` | Group · Shared Living | Flatmates · Memory | Group V9 / Community V2.3 |
| `family-Pulse` | Group · Shared Living | Family · Pulse | Group V9 / Community V2.3 |
| `family-Moments` | Group · Shared Living | Family · Moments | Group V9 / Community V2.3 |
| `family-Add` | Group · Shared Living | Family · Add | Group V9 / Community V2.3 |
| `family-Life` | Group · Shared Living | Family · Life | Group V9 / Community V2.3 |
| `family-Memory` | Group · Shared Living | Family · Memory | Group V9 / Community V2.3 |
| `coliving-Pulse` | Group · Shared Living | Co-living · Pulse | Group V9 / Community V2.3 |
| `coliving-Moments` | Group · Shared Living | Co-living · Moments | Group V9 / Community V2.3 |
| `coliving-Add` | Group · Shared Living | Co-living · Add | Group V9 / Community V2.3 |
| `coliving-Life` | Group · Shared Living | Co-living · Life | Group V9 / Community V2.3 |
| `coliving-Memory` | Group · Shared Living | Co-living · Memory | Group V9 / Community V2.3 |
| `customliving-Pulse` | Group · Shared Living | Custom Living · Pulse | Group V9 / Community V2.3 |
| `customliving-Moments` | Group · Shared Living | Custom Living · Moments | Group V9 / Community V2.3 |
| `customliving-Add` | Group · Shared Living | Custom Living · Add | Group V9 / Community V2.3 |
| `customliving-Life` | Group · Shared Living | Custom Living · Life | Group V9 / Community V2.3 |
| `customliving-Memory` | Group · Shared Living | Custom Living · Memory | Group V9 / Community V2.3 |
| `purchase-Pulse` | Group · Shared Pursuits | Shared Purchase · Pulse | Group V9 / Community V2.3 |
| `purchase-Moments` | Group · Shared Pursuits | Shared Purchase · Moments | Group V9 / Community V2.3 |
| `purchase-Add` | Group · Shared Pursuits | Shared Purchase · Add | Group V9 / Community V2.3 |
| `purchase-Life` | Group · Shared Pursuits | Shared Purchase · Life | Group V9 / Community V2.3 |
| `purchase-Memory` | Group · Shared Pursuits | Shared Purchase · Memory | Group V9 / Community V2.3 |
| `goals-Pulse` | Group · Shared Pursuits | Shared Goals · Pulse | Group V9 / Community V2.3 |
| `goals-Moments` | Group · Shared Pursuits | Shared Goals · Moments | Group V9 / Community V2.3 |
| `goals-Add` | Group · Shared Pursuits | Shared Goals · Add | Group V9 / Community V2.3 |
| `goals-Life` | Group · Shared Pursuits | Shared Goals · Life | Group V9 / Community V2.3 |
| `goals-Memory` | Group · Shared Pursuits | Shared Goals · Memory | Group V9 / Community V2.3 |
| `community-Pulse` | Group · Community | Community · Pulse | Group V9 / Community V2.3 |
| `community-Moments` | Group · Community | Community · Moments | Group V9 / Community V2.3 |
| `community-Add` | Group · Community | Community · Add | Group V9 / Community V2.3 |
| `community-Life` | Group · Community | Community · Life | Group V9 / Community V2.3 |
| `community-Memory` | Group · Community | Community · Memory | Group V9 / Community V2.3 |
| `empty-expenses` | Group · Record states | No expenses | Group V9 / Community V2.3 |
| `empty-budget` | Group · Record states | Budget not set | Group V9 / Community V2.3 |
| `empty-fund` | Group · Record states | No contributions | Group V9 / Community V2.3 |
| `empty-settle` | Group · Record states | No settlements | Group V9 / Community V2.3 |
| `empty-people` | Group · Record states | No members added | Group V9 / Community V2.3 |
| `empty-booking` | Group · Record states | No bookings | Group V9 / Community V2.3 |
| `empty-plan` | Group · Record states | No planned activities | Group V9 / Community V2.3 |
| `empty-poll` | Group · Record states | No polls | Group V9 / Community V2.3 |
| `empty-documents` | Group · Record states | No documents | Group V9 / Community V2.3 |
| `empty-discussion` | Group · Record states | No discussion | Group V9 / Community V2.3 |
| `empty-announcements` | Group · Record states | No announcements | Group V9 / Community V2.3 |
| `empty-memory` | Group · Record states | No memories | Group V9 / Community V2.3 |
| `empty-comparison` | Group · Record states | Comparison unavailable | Group V9 / Community V2.3 |
| `empty-search` | Group · Record states | No matching results | Group V9 / Community V2.3 |
| `empty-archive` | Group · Record states | No archived Moments | Group V9 / Community V2.3 |
| `empty-tasksDone` | Group · Record states | All caught up | Group V9 / Community V2.3 |
| `empty-pendingApprovals` | Group · Record states | No pending approvals | Group V9 / Community V2.3 |
| `empty-guestList` | Group · Record states | No guests | Group V9 / Community V2.3 |
| `state-splash` | App states | Cold start | Master V1.7 |
| `state-loadPersonal` | App states | Personal loading skeleton | Master V1.7 |
| `state-loadGroup` | App states | Group loading skeleton | Master V1.7 |
| `state-loadBusiness` | App states | Business loading skeleton | Business V6 |
| `state-refresh` | App states | Pull to refresh | Master V1.7 |
| `state-saving` | App states | Saving record | Master V1.7 |
| `state-upload` | App states | Upload in progress | Master V1.7 |
| `state-offline` | App states | Offline mode | Master V1.7 |
| `state-queued` | App states | Offline changes queued | Master V1.7 |
| `state-sync` | App states | Sync in progress | Master V1.7 |
| `state-syncConflict` | App states | Conflicting changes | Master V1.7 |
| `state-partial` | App states | Partial data | Master V1.7 |
| `state-noResults` | App states | Search no results | Master V1.7 |
| `state-noNotifications` | App states | No notifications | Master V1.7 |
| `state-notifications` | App states | Notifications & updates | Master V1.7 |
| `state-permission` | App states | Permission not granted | Master V1.7 |
| `state-readOnly` | App states | Read-only access | Master V1.7 |
| `state-restricted` | App states | Access denied | Master V1.7 |
| `state-notFound` | App states | Record unavailable | Master V1.7 |
| `state-archived` | App states | Archived Moment | Master V1.7 |
| `state-completed` | App states | Completed Moment | Master V1.7 |
| `state-networkError` | App states | Connection failed | Master V1.7 |
| `state-serverError` | App states | Server error | Master V1.7 |
| `state-maintenance` | App states | Maintenance | Master V1.7 |
| `state-updateAvailable` | App states | Update available | Master V1.7 |
| `state-updateRequired` | App states | Update required | Master V1.7 |
| `state-saveFailed` | App states | Save failed | Master V1.7 |
| `state-validation` | App states | Form validation | Master V1.7 |
| `state-discard` | App states | Unsaved changes | Master V1.7 |
| `state-delete` | App states | Destructive confirmation | Master V1.7 |
| `state-deviceLock` | App states | App locked | Master V1.7 |
| `state-logout` | App states | Sign out | Master V1.7 |
| `toasts` | Feedback | Toast & snackbar states | Master V1.7 |
| `banners` | Feedback | Banners & inline alerts | Master V1.7 |
| `dialogConfirm` | Feedback | Confirmation & undo | Master V1.7 |
| `settings-settings` | Settings | Global settings | Master V1.7 |
| `settings-profile` | Settings | Profile & account | Master V1.7 |
| `settings-preferences` | Settings | Language & regional settings | Master V1.7 |
| `settings-appearance` | Settings | Appearance & accessibility | Master V1.7 |
| `settings-security` | Settings | Privacy & security | Master V1.7 |
| `settings-notificationSettings` | Settings | Notifications | Master V1.7 |
| `settings-connections` | Settings | Connected services | Master V1.7 |
| `settings-data` | Settings | Data & privacy | Master V1.7 |
| `settings-help` | Settings | Help & support | Master V1.7 |
