# The business owner starts a batch when work begins and sees it in production until it is finished

- **Slug:** batch-in-production
- **Level:** feature
- **Owner:** jaketlee07
- **Status:** Draft
- **Scale:** app
- **Maturity:** brownfield
- **Parent intent:** capability:batch-stages-and-scanning
- **Shaping-reviewed:** 2026-12-07

## Outcome

From the Today page and Production, the business owner sees which batches are in production and which are finished. A batch is started in Meat Ops when work on it begins, and finished when its finished lbs are weighed. Finishing makes its finished lot, as Produce a batch does today. A batch entered in one sitting after it is made still saves in one step.

- **Input (steerable):** the share of a day's batches started in Meat Ops when work on them begins, rather than saved in one step after they are made. Today it is zero, since a batch can only be saved once it is finished. The target is every batch.
- **Outcome (lagging):** the parent's check, with start and finish as the moves. On a day the owner watches the floor, at least 9 in 10 starts and finishes have a recorded time within 15 minutes of when work on the batch really began or ended. The owner (the developer) makes the call.
- **Guardrail:** costing and traceability hold (SYSTEM-SPEC §6). The golden costing suite stays green. A batch started and later finished costs exactly what the same batch saved in one step costs, given the same lots, lbs, yield, fees, and crew. Every sale still traces to raw lots with a vendor and a received date. Conservation holds while a batch is in production: every raw lb is in a lot or drawn by a batch. The one-step save stays as quick to fill as it is today. The Today page keeps every section it shows.

## Opportunity

The business owner wants to know, at any moment and from anywhere, what is being worked on and what is done, without walking the floor or asking someone. The owner's note, as written: "what’s currently in production, what’s finished".

- **Functional job:** know which batches are on the line now and which are finished.
- **Emotional job:** feel sure nothing is running that they cannot see.
- **Social job:** be seen by staff and customers as a processor that knows what is on the line.
- **Struggling moment:** while a batch is being worked on, Meat Ops shows nothing of it. A batch appears only once the Production form records it finished, so to learn what is in production the business owner walks the floor or asks someone.

## Product-to-experience handoff

- **Affected journey or surface:** Production, which gains a way to start a batch and a way to finish a started one beside today's one-step save; the Today page, which shows the batches in production; and Trace, which follows a batch to its lots and sales.
- **User outcome and first-success behavior:** the business owner sees every batch in production and every finished batch. First success: a batch started when work begins shows as in production on Today, and once finished shows its finished lot, with no one typing the whole batch in afterward.
- **Product mechanism or proof:** a batch with a recorded start time, and a finish that records its finished lbs and makes its finished lot. Its cost, shrink, and finished lbs still come only from the engine.
- **Evidence for user-visible claims:** a batch shows as in production only because someone recorded its start. Whether starts and finishes are recorded on time stays assumed until the lagging check runs.
- **Constraints, prohibited claims, and material unknowns:** never show a batch's finished lbs as stock to sell, or a cost per finished lb, before the engine records it finished, since both depend on the finished weight. Never show a cost worked out outside the engine (SYSTEM-SPEC §11). Unknown: whether raw meat leaves the cooler all at once when a batch starts, and how long a batch runs.

## Boundary

- Today Produce a batch consumes raw lots oldest-first and writes the finished lot in one step (SYSTEM-SPEC §5). No batch exists before it is finished.
- The parent's guardrail holds: a batch's cost comes from the raw lots it consumed (SYSTEM-SPEC §6, invariant 5), and the golden numbers in `docs/costing.md` do not change.
- This is an engine change. Starting and finishing are engine operations, and no screen writes a batch directly (SYSTEM-SPEC §11).
- Only today's two accounts start or finish a batch.
- `lot-location-at-entry` gives Produce a batch an optional location for the finished lot. That option must survive the split, on finish and on the one-step save.

## Non-goals

- Stages between start and finish. `batch-stages` owns those.
- Labels, scanning, and floor sign-in (parked in the parent's Decomposition).
- A batch finished in parts, with its finished lbs weighed over several days.
- Showing the value of meat on the line as its own figure on Today. The spec may add one if the chosen option takes drawn lbs out of Stock value.

## Assumptions

- Riskiest (the parent's): whoever records a start or a finish can sign in. Only the business owner and the developer have accounts (SYSTEM-SPEC §10). The parent's kill condition tests it.
- One of the two accounts learns when work on a batch begins and ends, in time to record it within 15 minutes.
- The raw lbs a batch will use are known when work begins. Lowered confidence: nothing in the repository says whether raw meat is pulled all at once or as the line needs it.
- A batch finishes once, with all its finished lbs weighed together.
- **Knowledge surface:** the in-repository doc set (`SYSTEM-SPEC.md` §5, §6, §10, and §11; `docs/costing.md`, Today's sales and stock value; the parent intent). No internal knowledge tool detected.

## Unresolved questions

- **The open engine question: when are raw lots consumed and the batch costed?** Recommended default: option A. The owner (the developer), or the coordinating session on their delegation, decides it at this intent's spec, with `architect-design` scoped to the change. One fact from the business owner would move it: whether raw meat leaves the cooler all at once when work begins.
  - **A. Draw at start, cost at finish (recommended).** Start draws the raw lbs from lots oldest-first and records which lots and how many lbs from each, as Produce a batch does today. Finish records the finished lbs (measured, or by shrink), the crew, and the fees, and makes the finished lot costed from the lots drawn at start.
    - For: raw stock and each lot's lbs match the cooler once meat goes on the line, so a lot count taken during production agrees. The lots recorded are the oldest on hand when work began. A second batch started the same day cannot draw the same lbs. The cost math is today's, split in two, so the golden numbers hold.
    - Against: drawn lbs leave raw stock and Stock value until finish, so Today's Stock value dips while a batch runs. Reverse a batch, Correct a receipt, and Adjust a lot must each handle a batch with drawn lots and no finished lot yet.
  - **B. Draw and cost at finish.** Start records only the product and that work began. Finish is today's Produce a batch.
    - For: the smallest engine change, and Stock value stays steady.
    - Against: raw stock still counts lbs already on the line, so a lot count during production disagrees with Meat Ops. Two batches started together can both plan on the same lbs. The lots recorded at finish are the oldest then, which may not be the ones pulled.
  - **C. Hold at start, draw and cost at finish.** Start picks the lots oldest-first and holds their lbs. Finish draws the held lbs and costs the batch.
    - For: the lots are right and Stock value stays steady.
    - Against: the most engine change. A held-lbs state is new, and every operation and view that reads lbs must respect it.
- Which production date a started-then-finished batch carries. Default: the date work began, with the finish recording its own time; if wrong, the day a batch shows under on Today moves.
- Whether a started batch can be cancelled before it is finished. Default: yes, through Reverse a batch, which returns any drawn lbs to their lots; if wrong, a started batch needs its own cancel.

## Projection

- Engine slice, third in the serial engine order, after `lot-locations` and `lot-location-at-entry`.
- Framed 2026-12-07. Its spec and build wait until the business owner's floor sign-in answer clears the parent's kill line, since a spec written now would go stale and the work is wasted if the bet dies. The recommended default above lets the spec start the day the answer clears it.

## Source

- Mode: chat-only
- Locator: capability:batch-stages-and-scanning, decomposed 2026-12-07
- Revision: 2026-12-07
- Authority: transferred-to-repository
