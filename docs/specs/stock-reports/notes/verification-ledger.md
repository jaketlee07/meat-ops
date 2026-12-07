# Verification ledger: stock-reports

Execution evidence for `docs/specs/stock-reports/`, in the order observed. Every name and figure in the tests and probes is made up.

## Spec-stage reviews, before approval (2026-12-06 to 2026-12-07)

- Reports and each round's dispositions live in the ignored `.context/reviews/stock-reports-spec/` in the main folder. Each disposition file names every finding and its repair. No finding was disputed on its facts, so none went to adjudication.
- Findings by round, as shaping, adversarial, and security:
  - Round 1: 11, 11 with 1 blocker, and 1 nit.
  - Round 2: 5, 5, and Clean.
  - Round 3: 6, 1, and 1. All 8 came from the round 1 and round 2 repairs.
  - Round 4: 6, 2, and Clean. One changed what a criterion requires (AC-0034). The other 7 were wording or record fixes.
- Round 3 was not Clean, so the coordinating session, meat-ops-69, chose on the owner's delegation on 2026-12-07: a round 4 bounded to the round 3 repairs, with a stop rule, and the urgent banner and the "Alerts couldn't be checked." line shown on `/reports` (AC-0045, AC-0046).
- After round 4, meat-ops-69 chose on the owner's delegation on 2026-12-07 that print also hides "Alerts couldn't be checked." (AC-0034), and that no round 5 runs.
- meat-ops-69 approved the spec and plan on 2026-12-07, on the owner's delegation, after reading the last diff and recomputing AC-0004's figures (1.7728, 1.7463, and 1.6989).

## Round 4 repairs, unreviewed (2026-12-07)

The last diff runs from spec `bef9c9f3` and plan `bfb4b7de` (round 4's reviewed revision). It changes 4 spec lines and 3 plan lines, kept as `r5-spec.diff` and `r5-plan.diff` in the review folder.

- AC-0034: print hides the line "Alerts couldn't be checked." too, checked once with an urgent alert open and once with the watch failed. Plan T3's print test gains the failed-watch setup. This is meat-ops-69's decision above.
- The Decision record row and the screens row name the failure line beside the urgent banner.
- The Decision record row's Expected evidence asks for each home's sentence giving its reason, so T4's row-by-row read checks the four reasons before `close-work` does.
- Plan T3's AC-0047 line no longer says the tests "run unchanged". AC-0039 governs any change to them, as for every existing test.
- What Changes names the page shell change for `/reports` only, and the plan says Today and Alerts keep showing no banner.

## Deletion pass (2026-12-07)

- Review added these criteria and tasks:
  - AC-0045, AC-0046, and AC-0047.
  - The error view in AC-0032 and AC-0037.
  - The empty date cases in AC-0018, and AC-0029's data condition.
  - The read-only option in `test/db.ts`.
  - `src/app/reports/error.tsx` and `src/app/page-header.tsx` in T3.
- Each traces to a criterion, a defect a reviewer showed, or a meat-ops-69 decision. None touches a non-goal: sale prices, stock levels over time, a file download, or a menu link. Nothing was cut.

## Probes (rolled back, stack A)

- 2026-12-06: the report query over receipts made through `receive_lot`, `void_receipt`, and `correct_receipt` gave AC-0004's 1.7728 against a plain mean of 1.7463, and 1.6989 after the correction. The plan's Design (LLD) has the full result.
- 2026-12-07: Postgres accepted `set transaction read only` after the session's earlier statements, then refused an `update` inside a PL/pgSQL block with "cannot execute UPDATE in a read-only transaction".

## Notes for the build

- The security pass leaves two checks for the implementation review. AC-0014's test must use the read-only option on `inOperatorTransaction`, not a session of its own. `raw_cost_report`'s body must stay one query with no exception handler.
