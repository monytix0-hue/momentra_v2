# ANDROID_FINAL_ACCEPTANCE_REPORT

**App:** `com.example.momentra` `0.1.0-nr01` / `1`  
**Source tree:** `Mobile apps/APK_NXT`  
**Device:** A059 `192.168.29.36:38053` (USB also `00158357G000049`)  
**Isolated API:** `0.0.0.0:3000`, `ALLOW_DEV_AUTH=0`  
**Isolated DB:** `momentra-nxt032f-postgres` → `127.0.0.1:55432`

## Artifact

| Item | Value |
|---|---|
| APK | `Mobile apps/APK_NXT/app/build/outputs/apk/debug/app-debug.apk` |
| SHA-256 | `ee74ea2da202cd89b2c49fc1118339fe4a47937a52a85d60d2a891d96984b1f4` |
| BuildConfig API | `http://127.0.0.1:3000/` (debug local property) |
| Install | Success `2026-12-18 10:33:22` |
| Evidence | `evidence/builds/apk-sha256.txt`, `evidence/device/install.txt`, `evidence/builds/assemble-debug.log` |

## Device journeys this session

| Journey | Result |
|---|---|
| Launch after install | PASS |
| Open Money Quick Add from Add family card | PASS |
| Pay bill with NXT Bank + amount 100 | PASS — PAID bill + one `BILL_PAYMENT` |
| Sequential second Save | PASS — button `Saved`; delta stayed 1 |
| Full 03.2F matrix re-run | NOT_EXECUTED (prior package evidence retained) |

## Verdict

**PASS WITH GAPS** — new APK identity confirmed; duplicate Pay bill closed on device; broader Personal completion still open.
