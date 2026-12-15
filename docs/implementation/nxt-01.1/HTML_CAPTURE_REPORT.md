# NXT-01.1B — HTML capture report

**Status:** PASS  
**Engine:** Chrome (puppeteer-core) — not Firefox headless  
**Viewport:** 390 × 844 @ DPR 2  
**Motion:** animations/transitions disabled via injected CSS  
**Timeouts:** navigation 45s; eval 8s; settle 900ms  

## Results (12/12 OK)

| ID | File | Notes |
|----|------|-------|
| 01_splash | `evidence/visual/html/01_splash_390x844.png` | Global V1.4 |
| 02_onboarding | `02_onboarding_390x844.png` | Global V1.4 |
| 03_context_switcher | `03_context_switcher_390x844.png` | Master V1.7 |
| 04_personal_pulse | `04_personal_pulse_390x844.png` | Personal V4.5 Pulse |
| 05_group_pulse | `05_group_pulse_390x844.png` | Group/Community |
| 06_business_pulse | `06_business_pulse_390x844.png` | Business V6 |
| 07_quick_add_hub | `07_quick_add_hub_390x844.png` | Personal Add |
| 08_expense_qa | `08_expense_qa_390x844.png` | Personal expense attempt |
| 09_nested_sheet | `09_nested_sheet_390x844.png` | Sheet attempt |
| 10_activity | `10_activity_390x844.png` | Activity |
| 11_memory | `11_memory_390x844.png` | Memory |
| 12_empty | `12_empty_390x844.png` | Global empty/states |

Manifest: `evidence/visual/html/capture_manifest.json`.  
Script: `evidence/tools/capture_refs.js`.

## Gaps

Some Personal navigations may land on closest reachable state when JS APIs differ; failures are recorded in manifest (none this run). Duplicate Global shots for splash/onboarding/empty share the same Global authority file when specific sub-views are not uniquely addressable without interactive reviewer chrome.
