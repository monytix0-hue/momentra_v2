#!/usr/bin/env python3
"""Verify sequential Pay bill Save cannot create a second BILL_PAYMENT after the duplicate guard."""
from __future__ import annotations

import importlib.util
import os
import subprocess
import sys
import time
from pathlib import Path

SERIAL = os.environ.get("ANDROID_SERIAL", "192.168.29.36:38053")
os.environ["ANDROID_SERIAL"] = SERIAL
EVIDENCE = Path("/mnt/Coding/momentra/docs/implementation/nxt-personal-completion/evidence/device")
EVIDENCE.mkdir(parents=True, exist_ok=True)

HELPER = Path("/mnt/Coding/momentra/docs/implementation/nxt-03.2f/evidence/device/drive_e2e.py")
spec = importlib.util.spec_from_file_location("drive_e2e", HELPER)
drive = importlib.util.module_from_spec(spec)
assert spec.loader is not None
spec.loader.exec_module(drive)
drive.SERIAL = SERIAL
drive.EVIDENCE = EVIDENCE


def sql(query: str) -> str:
    return subprocess.check_output(
        [
            "docker",
            "exec",
            "momentra-nxt032f-postgres",
            "psql",
            "-U",
            "momentra_test",
            "-d",
            "momentra_wp_p21_test",
            "-tAc",
            query,
        ],
        text=True,
    ).strip()


def shot(name: str) -> None:
    path = drive.screenshot(name)
    print(f"shot {path.name}")


def main() -> int:
    drive.adb("reverse", "tcp:3000", "tcp:3000", check=False)
    before = sql(
        "SELECT count(*) FROM finance.expense WHERE origin = 'BILL_PAYMENT' AND status <> 'VOIDED'"
    )
    print(f"bill_payment_before={before}")
    shot("01_launch")

    # Open Add → Money → Pay bill
    for label in ("Add", "+", "＋"):
        try:
            drive.tap_label(label, timeout=4)
            break
        except Exception:
            continue
    time.sleep(0.8)
    shot("02_add")
    # Family Money card / Pay bill mode
    for label in ("Money", "Pay bill"):
        if drive.has_label(label):
            drive.tap_label(label)
            time.sleep(0.5)
    if not drive.has_label("Pay bill") and drive.has_label("Expense"):
        # mode grid may already be Money family
        pass
    if drive.has_label("Pay bill"):
        drive.tap_label("Pay bill")
        time.sleep(0.6)
    shot("03_pay_bill_sheet")

    # Fill title + amount
    labels = drive.labels()
    print("labels_sample=" + " | ".join(labels[:40]))
    # Tap name field heuristically by label
    for field in ("Give it a name", "Income source", "What did you buy? (optional)"):
        if drive.has_label(field):
            drive.tap_label(field)
            break
    drive.clear_focused_field()
    drive.type_text("NXT dup guard")
    # Amount field
    for field in labels:
        if field.startswith("Amount"):
            drive.tap_label(field)
            break
    drive.clear_focused_field()
    drive.type_text("55")
    shot("04_filled")

    # First save
    if drive.has_label("Save Pay bill"):
        drive.tap_label("Save Pay bill")
    elif drive.has_label("Save"):
        drive.tap_label("Save")
    else:
        raise SystemExit("Save button missing")
    time.sleep(2.5)
    shot("05_after_first_save")
    mid_labels = drive.labels()
    print("after_first=" + " | ".join([l for l in mid_labels if "Saved" in l or "Save" in l or "error" in l.lower() or "bill" in l.lower()][:30]))

    # Second save attempt — must be disabled or no-op
    if drive.has_label("Saved"):
        print("save_button_state=Saved")
        try:
            drive.tap_label("Saved")
            time.sleep(1.5)
        except Exception as err:
            print(f"saved_tap_blocked={err}")
    elif drive.has_label("Save Pay bill"):
        print("save_button_state=Save_Pay_bill_still_enabled")
        drive.tap_label("Save Pay bill")
        time.sleep(2.0)
    shot("06_after_second_attempt")

    after = sql(
        "SELECT count(*) FROM finance.expense WHERE origin = 'BILL_PAYMENT' AND status <> 'VOIDED'"
    )
    titles = sql(
        "SELECT count(*) FROM personal.bill WHERE title = 'NXT dup guard'"
    )
    print(f"bill_payment_after={after}")
    print(f"nxt_dup_guard_bills={titles}")
    delta = int(after) - int(before)
    print(f"bill_payment_delta={delta}")
    if delta == 1 and int(titles) == 1:
        print("VERDICT=PASS")
        return 0
    if delta == 0:
        print("VERDICT=FAIL_NO_PAYMENT")
        return 2
    print("VERDICT=FAIL_DUPLICATE")
    return 1


if __name__ == "__main__":
    sys.exit(main())
