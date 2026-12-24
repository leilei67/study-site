+++
title = "CSES"

[extra]
weight = 3
subject = "P"
classification = "Algorithms (CSES Problem Set)"
icon = "⚙️"
units = ["DPA", "DPB"]
description = "The CSES Problem Set, one submodule per section: standard algorithms, from dynamic programming upwards."
+++
## Module summary

The CSES Problem Set is a collection of standard algorithmic problems with an online judge
(cses.fi/problemset, 1 s and 512 MB per test). This module follows it section by section.
Each problem has a hint ladder and a solution with C++ code; solve on the judge first and open hints when stuck.

## Submodules

- **DPA · DP I: states and transitions**: tasks 1–12 of the Dynamic Programming section.
  Split on the last step, ordered and unordered counting, knapsack, two sequences.
- **DPB · DP II: richer states**: tasks 13–23. Intervals, subsets (bitmasks), profiles, digits,
  and transitions that need a range query.

## Notable problems

**Coin Combinations II** (CSES 1636): an important problem in DPA; the loop order decides whether you count ordered or unordered sums.

**Book Shop** (CSES 1158): an important problem in DPA; the 0/1 knapsack.

**Removal Game** (CSES 1097) and **Increasing Subsequence** (CSES 1145): the important problems in DPB.
