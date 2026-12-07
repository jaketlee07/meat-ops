# The business owner records each batch's move to its next stage and sees its current stage

- **Slug:** batch-stages
- **Level:** feature
- **Owner:** jaketlee07
- **Status:** Draft
- **Scale:** app
- **Maturity:** brownfield
- **Parent intent:** capability:batch-stages-and-scanning
- **Depends on:** intent:batch-in-production
- **Shaping-reviewed:** 2026-12-07

## Outcome

From the Today page, the business owner sees what stage each batch in production is at. They keep a list of stages in the app, and record each batch's move to its next stage as it happens, with the time and who recorded it.

- **Input (steerable):** the share of in-production batches whose stage moves are recorded when they happen. Today it is zero, since no stage exists. The target is every move.
- **Outcome (lagging):** the parent's check. On a day the owner watches the floor, at least 9 in 10 stage changes have a recorded time within 15 minutes of when the batch really moved. The proof fails if more than 1 in 10 is late or missing. The owner (the developer) makes the call.
- **Guardrail:** a stage move changes no cost, shrink, lbs, or stock, so the golden costing suite stays green and the numbers in `docs/costing.md` do not change. Starting, finishing, and the one-step save stay as quick to fill as `batch-in-production` leaves them, with no new required field. The Today page keeps every section it shows. The browser suite's contrast, axe, and focus checks stay green.

## Opportunity

The business owner wants to know what step each batch on the line is at, without walking the floor or asking someone. The owner's note, as written: "scan system in and out and what phase the batch is at".

- **Functional job:** know what stage each batch in production is at.
- **Emotional job:** feel in control of the line from anywhere.
- **Social job:** be seen by staff, customers, and inspectors as a processor that knows where every batch is.
- **Struggling moment:** once `batch-in-production` ships, Meat Ops shows that a batch is on the line but not which step it is at. To learn that, the business owner walks the floor or asks someone.

## Product-to-experience handoff

- **Affected journey or surface:** the Today page, which shows each in-production batch's current stage; a place to record a batch's move to a stage; and a place where the owner keeps the stage list.
- **User outcome and first-success behavior:** the business owner sees each in-production batch at its current stage. First success: they set up their stages, record a batch's move to its next stage, and Today shows the batch at that stage.
- **Product mechanism or proof:** a stage list the owner keeps, and a record of each batch's moves: the stage, the time, and who recorded it.
- **Evidence for user-visible claims:** a batch's stage is only as current as its last recorded move. The stages are the owner's own data, and none exist today.
- **Constraints, prohibited claims, and material unknowns:** never show a stage for a batch that has none recorded, and never claim the floor matches: the screen shows the last recorded stage. A stage never changes a cost, a weight, or stock. Unknown: the real stages, and whether every batch passes through every stage in the same order.

## Boundary

- No stage exists today, and `batch-in-production` adds the in-production state this slice builds on.
- The stage list is the owner's own data, kept in the app, so the build and tests use made-up stages and need no real list.
- Recording a move is an engine operation, and no screen writes the record directly (SYSTEM-SPEC §11). Who recorded each move, and when, stays readable after later moves.
- Only today's two accounts record a move or change the stage list.
- A stage move changes no cost, shrink, or stock. Those still come only from the engine's costing operations (SYSTEM-SPEC §5 and §6).

## Non-goals

- Labels, scanning, and floor sign-in (parked in the parent's Decomposition).
- Moving stock between locations. `lot-locations` owns that.
- Time spent at each stage, and alerts for a batch stuck at a stage.
- Stages for finished stock or raw lots. Stages belong to batches in production only.

## Assumptions

- Riskiest (the parent's): whoever records a move can sign in. Only the business owner and the developer have accounts (SYSTEM-SPEC §10). The parent's kill condition tests it.
- The people moving batches record each move as it happens, every time. The parent's second validation hook tests it with a floor trial.
- The plant's stages are a short list that batches pass through in order. Lowered confidence: the real stages are not written down anywhere in the repository.
- The business owner looks at Today to learn a batch's stage, rather than asking someone.
- **Knowledge surface:** the in-repository doc set (`SYSTEM-SPEC.md` §5, §6, §10, and §11; the parent intent; `batch-in-production`). No internal knowledge tool detected.

## Unresolved questions

- Must a batch move only to the next stage in the list, or to any stage? Default: any stage in the list, with the next one offered first, so a skipped stage or a wrong move can be fixed by recording the right one; if wrong, the move refuses all but the next stage, and a wrong move needs its own undo.
- What a batch's stage is once it is finished. Default: finishing ends its stages, and it shows as finished, not at its last stage; if wrong, finished batches keep showing a stage.
- What happens to a stage that batches sit at when the owner removes it. Default: a stage is retired, never deleted, so past moves stay readable; if wrong, a removed stage's moves need a new home.

## Projection

- Engine slice, fourth in the serial engine order, after `batch-in-production`.
- Framed 2026-12-07. Its spec and build wait until the business owner's floor sign-in answer clears the parent's kill line.

## Source

- Mode: chat-only
- Locator: capability:batch-stages-and-scanning, decomposed 2026-12-07
- Revision: 2026-12-07
- Authority: transferred-to-repository
