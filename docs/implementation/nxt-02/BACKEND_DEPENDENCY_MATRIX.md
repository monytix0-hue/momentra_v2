# BACKEND_DEPENDENCY_MATRIX

| Capability | Dependency | Status |
|---|---|---|
| Email/password auth | Firebase Auth | Wired |
| Google auth | Firebase + Google Sign-In | Wired |
| Sign up + verify email | Firebase | Wired (verify UX) |
| Password reset email | Firebase | Wired (generic confirm) |
| Reset via oobCode | Firebase deep link | Gated / preview |
| Bootstrap identity | GET me/bootstrap | Wired; honest fail |
| Business runtime | BIZ_V1_RUNTIME | Fail-closed |
| V129–V132 | Migrations | Unintegrated / gated |
| Data export / delete | Backend contracts | Gated |
| Connected services | Integrations | Gated |
