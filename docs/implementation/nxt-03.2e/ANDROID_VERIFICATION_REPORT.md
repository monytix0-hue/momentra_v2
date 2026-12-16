# ANDROID_VERIFICATION_REPORT

**Package:** NXT-03.2E  
**App:** `Mobile apps/APK_NXT`  
**applicationId:** `com.example.momentra`  
**Device:** A059 serial `00158357G000049`  
**JAVA_HOME:** `/home/santosh/.local/jdk/jdk-17.0.13+11`

## Build

`./gradlew :app:assembleDebug :app:testDebugUnitTest` completed `BUILD SUCCESSFUL in 2m 52s`.

Log: `evidence/native/android-assemble.log`

APK path:

`/mnt/Coding/momentra/Mobile apps/APK_NXT/app/build/outputs/apk/debug/app-debug.apk`

Closeout SHA-256 of that file:

`5d443db21e272a92130b5bfc1a91ac9e5675e54e0383b8c36fce8483641d755c`

File mtime: `2026-12-16 15:14:46 +0530`.

An earlier evidence file recorded `7df38d39cae153de693346856c1a31a27ef1ada7a61b3f0ae9ec533e1bdb0753` for the same path. Closeout rehash of the assembled APK is `5d443db2...`. Install used the assemble output and reported `Success`.

## Unit tests

18 tests, 0 failures. Summary: `evidence/native/unit-tests.txt`.

## Install

```text
Performing Streamed Install
Success
```

## Screens captured

| File | Surface |
|---|---|
| `48_relaunch.png` | Pulse loading empty state |
| `50_personal.png` / `71_pulse.png` | Personal Pulse with production planning 404 banners |
| `51_explore.png` / `54_mymoney.png` / `59_mymoney.png` | MyMoney tiles including Budgets and Bills |
| `55_budgets.png` | master4 Budgets empty state and Save |
| `60_bills.png` | master4 Bills empty state and Save |
| `62_add.png` / `72_add.png` | Capture families and shortcuts |
| `75_money_group.png` | Money Quick Adds including Pay bill |
| `76_pay_bill.png` | Pay bill sheet with account picker |
| `68_plan_group.png` | Make a plan Quick Adds including New goal |
| `69_new_goal.png` | New goal sheet with target fields |

`uiautomator dump` failed idle because Pulse animations never idle. Screenshots were used instead.

## Production data

The debug APK targets production HTTPS. Planning routes returned 404 on device load. Native remaining and planning lists therefore stayed empty. This is recorded as an NXT-03.2F E2E gap, not as isolated API failure.

Save was not posted from Budgets, Bills, Pay bill or New goal.
