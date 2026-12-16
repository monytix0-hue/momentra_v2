# PERSONAL_PULSE_REPORT

## Composition
Android `PersonalPulseLive` keeps the Personal V4.5 wrap37 Pulse: header chrome, Personal/Group/Business switcher, Money, Movement, Recovery, Coming Up, journeys, attention, today's activity. Last Pulse assignment also appends **Action center**, **Decision studio**, and **Connections**. iOS `PersonalPulseLive` now includes the same extra rows.

Approved widgets remain visible when backend sections are empty. Production money uses live payload or `—`. DEBUG fixture amounts appear only in the DEBUG gallery.

## Production device (A059)
File: `evidence/visual/android/03_production_pulse.png`, `14_relaunch_pulse.png`, `15_production_pulse_activity.png`.

Observed:
- Life in motion. / Your day so far
- MONEY live amount after load: `0.00` (first capture still showed loading em dash)
- MOVEMENT `0` minutes
- RECOVERY `1h 10m` live sleep
- COMING UP Make a little plan / Nothing scheduled
- Journeys from live moments
- Scroll: All activity, Action center, Decision studio, Connections
- No Personal QR
- Profile opens Global settings

Parse error `Expected JsonObject but was JsonArray` on accounts is fixed: `PersonalApi.getAccounts` is `SuccessEnvelope<JsonElement>`.

## Gaps
- HTML fixture wallet illustration is present; live Pulse still uses Material/bottom-nav chrome from Global shell (New / bell / profile) rather than HTML `+` / person-only header.
- First production capture still showed `Loading Pulse…`.
- Widget drilldowns open domain overlays; HTML ring/moon illustration treatment is PARTIAL.
- iOS visual NOT_EXECUTED.
