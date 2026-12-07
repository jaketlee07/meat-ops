# Verification ledger: lot-locations

Base: `main` at `44597c5`, the merge of PR #72 (stock-by-batch).

## Lock-order probe, before the spec (2026-12-07)

- A throwaway Vitest file on stack B, the tree of `44597c5`, held each of `produce_batch`, `record_sale`, `adjust_lot`, `correct_receipt`, and `reverse_batch` open on the sale fixture's lots and ran a draft `move_lot` against it, in both orders, reading `pg_locks` while the waiter waited. The file was deleted after the run, and the folder's `git status` was clean.
- Result: no cycle. `design.md` section 4 gives the table and the argument, and AC-0015 and AC-0016 write the order as criteria.

## Spec-stage reviews, before approval (2026-12-07)

- Reports live in the ignored `.context/reviews/0ab325a5-979b-4cce-a5ff-b382c4360ff6/` in the main folder. Each round's disposition file names every finding and its repair.
- `security-reviewer` (round 1, the security pass the coordinating session asked for): 1 Concern and 2 Nits, all refuted by adjudication. Nothing changed.
- `shaping-reviewer`: 8, then 4, then 2, then Clean (round 4). Round 4's one note on a plan pointer was repaired with its own wording.
- `adversarial-reviewer`: 12 sustained of 14 after adjudication, then 3, then 4, then 1 Nit (round 4). Every sustained finding was repaired. Rounds 2 to 4 were accepted in full, so none went to adjudication. Round 2's three findings repeated shaping's, and round 4's Nit was the same plan pointer as shaping's note. That one-line plan repair was not read again.
- Two round 3 runs ended on a server error (HTTP 529) before reporting; both were run again on the same snapshot.
- The alignment lint (`lint-contract-item-alignment.py --no-since`) reports 0 findings, and spec, plan, and design hold 0 em dashes.
- The coordinating session (meat-ops-69) approved the spec, plan, and design on 2026-12-07 on the owner's delegation, with every default the approval request listed, after checking the hashes spec `ab9e1dcd`, plan `eca09d9c`, design `55c367af`, and ledger `eb47f297`.
