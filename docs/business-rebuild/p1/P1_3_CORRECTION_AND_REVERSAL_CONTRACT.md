# P1.3 Correction and Reversal Contract

- Posted records immutable
- Corrections via reversing + replacement rows with `reversal_of_*` / `correction_of_*`
- Identify downstream dependencies (allocations, consumptions, transfers) before allow
- If original stock consumed: correction may require compensating movements; reject silent rewrite
- Preserve source references and audit evidence (AT-29, AT-30)
