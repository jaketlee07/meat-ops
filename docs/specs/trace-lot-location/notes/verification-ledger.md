# Verification ledger: trace-lot-location

Base: `main` at `cb43764`. The spec depends on lot-locations, approved at `aa101a6` on `feat/lot-locations` and not yet merged.

## Layout check, before the spec (2026-12-07)

- A read of `src/app/trace/lot-trace.tsx` and `src/app/globals.css` on `main`: the finished stock list's container is a direct child of the lot section, its four column minimums total 27rem, and with its three gaps and side padding it needs about 30.1rem against its 31rem switch.
- With the overview's lot section width (the viewport less 296 px), that container is 61.5rem at 1280 px and the default text size, so a five-column switch near 39rem keeps AC-0006's table. The plan's Quality attributes give the other widths.

## Spec-stage reviews, round 1 (2026-12-07)

- Raw reports are in the ignored `.context/reviews/969e689b-6079-4ab0-aaac-a5368a6e2570/` in the main folder: `1-shaping-reviewer-raw.md` (3 Medium, 5 Low, 3 advisory) and `1-adversarial-reviewer-raw.md` (5 Concerns, 7 Nits). The reviews were parked from 2026-12-07 08:10 UTC for PR #74's rebase and resumed after it.
- Every finding was accepted against the code at `cb43764`, so none went to adjudication. Several were raised by both reviewers.

| Finding | Repair |
| --- | --- |
| The lot's facts card holds exactly six pairs where the section is lot-wide (shaping 1, adversarial 4) | New AC-0018: three columns, Location after the six, every value whole; six facts keep two rows of three. T2 touches `src/app/facts.tsx`, with a design line for the seven-pair form. |
| The AC-0005 test never reads the `dt` labels (shaping 2, adversarial 2) | T2 checks each item's `dt` list ends "Lbs on hand", "Location". |
| "Reads as a table" had no observable, and the test read only the header (shaping 3, adversarial 1) | The criteria's preamble defines it as `expectTable` checks it, and T2 runs `expectTable` with five names at 1280 px. |
| Nothing proved the four-column list and its 31rem switch while no location is loaded (adversarial 3) | AC-0001 adds a four-name table at 600 px, a width only the 31rem switch keeps as a table. |
| `Risk triggers: none` despite the dependent task chain (adversarial 5) | `multi-feature`, as the trigger's wording fires on dependent tasks. |
| AC-0013's test did not say whether a location is loaded (shaping 4) | Each refusal runs with and without a location loaded. |
| T3 writes the ledger but did not touch it (shaping 5, adversarial 12) | T3 touches the ledger. |
| AC-0014 cannot fail first, so it is not TDD (shaping 6) | Testing Strategy calls it a goal-based regression check. |
| AC-0010 copied the WCAG values (shaping 7) | It cites `TEXT_SPACING` in `test/e2e/stock-by-lot.spec.ts`. |
| Durable Outputs missed two lasting facts (shaping 8) | The `src/app/` row's evidence names the four-column look kept beside the five-column variant, and the `test/e2e/` row's `look-checks.ts` list stays true. |
| AC-0007 checked labels, not names (adversarial 6) | AC-0007 and its test also refuse the location's name. |
| Widths at 20 px text were wrong (adversarial 7) | The plan gives 370 px less at 20 px: 45.5rem at 1280 px and 32.7rem at 1024 px. |
| The speed line counted one request and two reads (shaping advisory, adversarial 8) | Two requests in parallel, with their row bounds. |
| `getLotTrace` already selects the lot's id (shaping advisory, adversarial 9) | The plan says only its result and the `finished_goods` select change. |
| The plan described loading a test location two ways (adversarial 10) | Constraints names the lot-locations helper, which inserts through `pg`. |
| T1 had no full run after changing `src/lib/` (adversarial 11) | T1's Done when adds `test/ask-answers.test.ts` and the full run. |
| The Outcome said Trace "works" exactly as before (shaping advisory) | It says Trace "looks" exactly as before. |

## Spec-stage reviews, round 2 (2026-12-07)

- A delta round on the round 1 repairs, judged on the current text, since no round 1 snapshot was kept. Raw reports: `2-shaping-reviewer-raw.md` (16 of 17 repairs resolved; 1 Medium, 3 Low) and `2-adversarial-reviewer-raw.md` (2 Concerns, 3 Nits), in the same folder. The round 2 subject is kept in `round2-subject/` there. Every finding was accepted, so none went to adjudication.

| Finding | Repair |
| --- | --- |
| AC-0018 kept only the six facts' shape, so a build could reorder them on every lot trace (shaping 1, adversarial 1) | AC-0018 pins today's places: Raw product, Received, Cost per lb on the first row and Vendor, Weight received, Raw on hand on the second, whether or not a location is loaded. T2 checks the places by box with no location loaded and for an emptied lot, and the Approach names that check. |
| "Read as the six facts and then Location" repeated AC-0002 (shaping 2) | Removed. AC-0002 owns the order. |
| "AC-0008's location loaded" did not put the long name on lot B (shaping 3, adversarial 3) | AC-0018 and AC-0010 say "In AC-0008's case", and T2 seeds AC-0008's moves for both. |
| AC-0010 said "still shows as a table", which the preamble does not define (shaping 4) | It names the width where the list's header line shows. |
| The `test/e2e/` row's `look-checks.ts` import list is already incomplete, so "stays true" could not hold (adversarial 2) | The Durable Outputs evidence and the plan's map ask for the list made whole: every importing file and what it imports, the new suite included. At `cb43764` seven files import from it. |
| T1 labelled the AC-0014 case TDD (adversarial 4) | T1's Tests header names AC-0014 as the goal-based regression check. |
| What Changes left out `src/app/facts.tsx` (adversarial 5, advisory) | Added. |

## Spec-stage reviews, round 3 (2026-12-07)

- A delta round on the round 2 diff (`round3-delta-spec.md.diff` and `round3-delta-plan.md.diff`, with the subject in `round3-subject/`). Raw reports: `3-shaping-reviewer-raw.md` (all 7 round 2 repairs resolved; 2 Low) and `3-adversarial-reviewer-raw.md` (2 Nits), in the same folder. Both raised the same two findings, and both were accepted.

| Finding | Repair |
| --- | --- |
| AC-0018's second and third sentences lost the 1280 px scope, and "a lot's facts" also covers a sale trace's raw lot blocks (shaping 1, adversarial 1) | One subject and one scope: "a lot trace's facts", with "There," carrying 1280 px and the default text size into the other two sentences. |
| AC-0011's "that table" no longer pointed to anything in AC-0010 (shaping 2, adversarial 2) | "in that list". |

## Spec-stage reviews, round 4 (2026-12-07)

- A delta round on the two-line round 3 diff (`round4-delta-spec.md.diff`, with the subject in `round4-subject/`). `4-shaping-reviewer-raw.md`: Clean, both repairs resolved. `4-adversarial-reviewer-raw.md`: its clean sentinel, with no finding.
- Finding trend over four rounds: shaping 8, 4, 2, 0; adversarial 12, 5, 2, 0. Every finding was accepted and repaired, so none went to adjudication.

## Deletion pass (2026-12-07)

- Review added these criteria and plan items:
  - AC-0018, the lot facts' layout with and without Location.
  - The criteria preamble's "reads as a table" definition, and AC-0001's 600 px table check.
  - The location-name check in AC-0007, and both location states in AC-0013's test.
  - `src/app/facts.tsx` in T2, the ledger in T3, and T1's full run.
  - `Risk triggers: multi-feature`.
  - The `test/e2e/` row's `look-checks.ts` import list made whole.
- Each traces to a defect a reviewer showed against the code at `cb43764`, or to a rule in `AGENTS.md`. None touches a non-goal: recording a move, move history, who moved a lot, a field at entry, recall notices, or a location on a sale's trace or in the raw lot finder. Nothing was cut.

## Approval (2026-12-07)

- The coordinating session (meat-ops-69) approved the spec and plan on 2026-12-07 on the owner's delegation, with defaults 1 to 3 of the approval request (`multi-feature`, the `look-checks.ts` import list made whole, cards at 1024 px with 20 px text), after checking the hashes spec `16de908b`, plan `d4da53b0`, ledger `b7adab3c`, and intent `254fb77f`.
