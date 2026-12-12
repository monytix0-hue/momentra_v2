---
title: "Raise skills lock to the investor-deck narrative, not the GST founder pack"
date: 2026-12-12
tags: [fundraising, skills, narrative]
---

## Decided
The 15 Momentra raise skills (`.claude/skills/raise-*`) plus the shared `raise-facts` lock treat the investor deck as the source of truth for investor-facing work: ₹5 crore pre-seed, Group-first entry with Business as the paid hypothesis, entity Resolving Point Technologies Pvt Ltd, business pricing ₹299/₹799/₹1,999 (labelled hypothesis). The GST-first founder pack is recorded only as a labelled alternative and must never be blended into the same document.

## Tried and ruled out
Blending the two stories, or defaulting to the GST pack because it has the more detailed unit economics. They contradict on the narrative, the price ladder (three coexist: ₹299/799/1999, ₹149/249/499, and $6.50), and whether a raise is needed at all (₹5 Cr vs ~₹22 lakh bootstrap, "no external raise required").

## Watch out
Several numbers look like traction and are not. The 7% buy rate and the CFO model are simulated or projections and must not reach investor copy. The single trip (20 participants, 68 expenses) is one organiser-reported case, not retention. The businesses × ₹799 × 12 table is arithmetic, not booked ARR. The simulated board voted Not yet (3.0/10) and did not endorse the round.

In the code: `.claude/skills/raise-facts/SKILL.md` holds the lock and the conflict list; the deck source is `founder/Momentra_Investor_Deck_MFM_Content_Draft.md` and `founder/investor-deck-v3/build.cjs`; the GST alternative is `founder/one-pager.md`, `founder/cfo.md`, `founder/numbers.json`.
