# The business owner sees each batch's stage as it moves through the plant

- **Slug:** batch-stages-and-scanning
- **Level:** capability
- **Owner:** jaketlee07
- **Status:** Draft
- **Scale:** app
- **Maturity:** brownfield
- **Related intents:** capability:warehouse-locations
- **Shaping-reviewed:** 2026-12-06
- **Decomposed:** 2026-12-07 children

## Outcome

At any moment, the business owner sees which batches are in production, what stage each is at, and which are finished. What Meat Ops shows matches the floor, because each move is recorded as it happens.

- **Input (steerable):** the share of a day's batches started in Meat Ops when work on them begins, rather than entered after they are done. Today it is zero, since Produce a batch records a batch only once it is finished. The target is every batch.
- **Outcome (lagging):** on a day the owner watches the floor, at least 9 in 10 stage changes have a recorded time within 15 minutes of when the batch really moved. The proof fails if more than 1 in 10 is late or missing. The owner (the developer) makes this call.
- **Guardrail:** costing and traceability hold. The golden costing suite stays green, a batch's cost still comes from the raw lots it actually consumed, and every sale still traces to raw lots with a vendor and a received date (SYSTEM-SPEC §6). A batch the business owner enters in one sitting after it is made, as today, still saves in one step.

## Opportunity

The business owner wants to know, at any moment and from anywhere, what is in production, what stage each batch is at, and what is finished, without walking the floor or asking someone.

- **Functional job:** know at any moment which batches are in production, what stage each is at, and which are finished.
- **Emotional job:** feel in control of the plant from anywhere, never unsure what is running.
- **Social job:** be seen by staff, customers, and inspectors as a processor that knows where every batch is.
- **Struggling moment:** while a batch is being worked on, Meat Ops shows nothing of it. A batch appears only once the Production form records it finished, so to learn what is in production the business owner walks the floor or asks someone.

The owner's notes, as written: "what’s currently in production, what’s finished", "wants to scan incoming batches", and "scan system in and out and what phase the batch is at". The owner chose the struggling moment and the emotional and social jobs on 2026-12-06.

## Product-to-experience handoff

- **Affected journey or surface:** Production, which today records a batch in one step once it is made; the Today page's list of the day's batches; Trace, which follows a batch to its lots and sales; and wherever on the floor a batch's move is recorded.
- **User outcome and first-success behavior:** the business owner sees every batch in production with its current stage, and every finished batch. First success: a batch started on the floor shows as in production, moves through its stages, and reaches finished with no one typing it in afterward.
- **Product mechanism or proof:** a batch with a stage and a recorded time for each move. Batch and lot numbers are text today, and a label or a scan could carry them. A batch's cost, shrink, and finished lbs still come only from the engine.
- **Evidence for user-visible claims:** batch and lot numbers, the lots a batch consumed, and its cost are observed in the schema and the engine. The plant's stages are unknown. A shown stage is current only if moves are recorded on time, which stays assumed until the lagging check runs.
- **Constraints, prohibited claims, and material unknowns:** never show a cost, shrink, or yield worked out outside the engine (SYSTEM-SPEC §11), and never show a batch's finished lbs as stock to sell before the engine records the batch finished. The screen rules in `docs/architecture/overview.md` hold. Unknown: the stages, who records a move, and what reads a label.

## Boundary

- Today a batch is recorded in one step after it is made: Produce a batch consumes raw lots oldest-first and writes the finished lot at once (SYSTEM-SPEC §5). No in-production state or stage exists.
- Lot and batch numbers are text today (for example `L-20261106-1f9f5b`). Nothing prints a label or reads a scan.
- Writes go only through the engine's operations, and cost and shrink are computed only in the engine (SYSTEM-SPEC §11). The costing invariants in SYSTEM-SPEC §6 hold, oldest-first specific identification included.

## Non-goals

- Moving stock between warehouse locations, even when a scan records the move. `warehouse-locations` owns that.
- Showing which lots and batches make up stock on hand, and reports on stock. `stock-by-batch` and `stock-reports` own those.
- Putting the crew's labor into a batch's cost. `labor-cost-per-batch` owns that.

## Assumptions

- Riskiest (the owner's pick, 2026-12-06): whoever records a move can sign in. Today only the business owner and the developer have accounts (SYSTEM-SPEC §10), so floor staff recording moves brings users and roles into scope.
- The people moving batches on the floor record each move as it happens, every time. If recording is a chore, the shown stages drift from the floor and the outcome fails.
- The plant's stages are a short list that batches pass through in order. Lowered confidence: the business owner's real stages are not written down anywhere in the repository.
- Scanning a label, as the notes ask, records a move in a few seconds with no typing. Unverified.
- The floor has a network connection where moves are recorded. The offline queue is roadmap (SYSTEM-SPEC §9).
- "Incoming batches" in the notes means raw deliveries at the dock. Lowered confidence: it could mean batches arriving at their next stage.
- Open design question: how the engine holds a batch that has started but is not finished, while keeping oldest-first specific identification and the golden numbers in `docs/costing.md`.
- **Knowledge surface:** the in-repository doc set (`SYSTEM-SPEC.md` §5, §6, §9, §10, and §11; `docs/specs/production/spec.md`; the Draft intents from the same notes). No internal knowledge tool detected. No spec, brief, or RFC covers stages or scanning.

## De-risk

- **Door:** one-way. Batches saved with stages change what the engine stores, and floor sign-ins would add users beyond the MVP's two.
- **Approach:** prototype-led, the owner's choice on 2026-12-06 over the one-way default of validate-first. A demo keeps being built to show the business owner while the sign-in question is out. It uses only today's two accounts and made-up data.
- **What would have to be true:** the Assumptions above, with sign-in ranked riskiest.
- **Kill condition (predeclared 2026-12-06):** killed if the business owner rules out both staff accounts and a shared signed-in phone or tablet on the floor. Either one keeps the bet alive.
- **Verdict:** pending the business owner's answer.

```yaml
validation_hook:
  assumption: whoever records a move on the floor can sign in
  kill_condition: the business owner rules out both staff accounts and a shared signed-in phone or tablet on the floor
  activity: ask the business owner, with the demo in hand
```

```yaml
validation_hook:
  assumption: the people moving batches record each move as it happens
  kill_condition: on one normal production day, fewer than 8 of 10 stage changes are recorded within 15 minutes of the real move (predeclared 2026-12-06)
  activity: a floor trial of the demo after the sign-in verdict, using the sign-in it allows, while someone watching notes the real move times
```

## Unresolved questions

- What are the stages between receiving and finished?
- Who scans? If floor staff scan, they need their own sign-in, and users beyond the business owner and the developer are outside the MVP (SYSTEM-SPEC §10).
- Does scanning use a phone camera or a handheld scanner, and what prints the labels?
- When are raw lots consumed and the batch costed: when it starts, or when it finishes?
- Does scanning in an incoming batch replace Receiving's form and invoice reading, or sit beside them?
- no-allocating-path

## Projection

- Decomposed into feature intents on 2026-12-07, together with `warehouse-locations` (see Decomposition).

## Decomposition

The coordinating session (meat-ops-69) approved this cut on the owner's delegation on 2026-12-07.

- **`batch-in-production`** (feature, engine): the owner starts a batch when work begins, and it shows as in production until finishing records its finished lbs and makes its finished lot. A batch entered after it is made still saves in one step.
- **`batch-stages`** (feature, engine, depends on `batch-in-production`): the owner keeps a stage list in the app, records each in-production batch's move to its next stage with the time and who recorded it, and sees each batch's current stage on the Today page.
- **Parked: `batch-labels-and-scanning`.** No intent file until its questions are answered: phone camera or handheld scanner? What prints labels? Does scanning a delivery replace Receiving's form and invoice reading, or sit beside them? Do "incoming batches" mean dock deliveries? It would depend on `batch-stages` and `lot-locations`, since a scan that moves a lot calls `lot-locations`' move operation.
- **Parked: `floor-sign-in`** (staff accounts or a shared signed-in floor device). It is this intent's kill-condition question, and it adds users beyond the MVP's two (SYSTEM-SPEC §10).

Engine order, one engine build at a time: `lot-locations` and `lot-location-at-entry` (from `warehouse-locations`), then `batch-in-production`, then `batch-stages`. Both children are framed now. Their specs and builds wait until the business owner's floor sign-in answer clears the kill line in De-risk.

### Decomposition decisions

- Starting and finishing a batch is its own slice, because it already answers "what's currently in production, what's finished" with no stages. Stages add "what phase the batch is at" on top.
- Both buildable children use the recorded defaults: only today's two accounts record a move, and the stage list is the owner's own data. Neither needs the sign-in answer or the real stages to be built.
- Specs as well as builds wait for the sign-in answer. A spec pins a base commit and file lines, so one written now goes stale, and the work is wasted if the bet dies. The frames are cheap, and they help the owner's conversation with the business owner.
- `architect-design` was skipped at this level, because the cut does not depend on the engine design. It is offered at `batch-in-production`'s spec, scoped to whether raw lots are consumed and costed at start or at finish.
- Labels and scanning, and floor sign-in, are parked rather than cut, since each needs facts only the business owner has.

## Source

- Mode: chat-only
- Locator: owner-notes-pasted-in-chat
- Revision: 2026-12-06
- Authority: transferred-to-repository
