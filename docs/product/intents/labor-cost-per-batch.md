# A batch's cost shows the labor of the crew that worked it

- **Slug:** labor-cost-per-batch
- **Level:** feature
- **Owner:** jaketlee07
- **Status:** Fulfilled
- **Scale:** app
- **Maturity:** brownfield
- **Related intents:** capability:batch-stages-and-scanning
- **Shaping-reviewed:** 2026-12-06

## Outcome

The business owner sees what each batch really cost, labor included, so the batches that cost the most stand out instead of matching every other batch of the same product.

- **Input (steerable):** the share of batches saved with the crew that worked them. Today it is zero, since Production takes no crew. The target is every batch.
- **Outcome (lagging):** over 2 weeks of real batches, a product's cost per finished lb shows the gap between batches run with bigger and smaller crews, and the owner can name that period's most costly batches from Meat Ops alone. The proof fails if same-product batches show the same labor whatever the crew, or if naming the costly batches needs a spreadsheet or the crew sheet. The owner (the developer) makes this call.
- **Guardrail:** the seven costing invariants (SYSTEM-SPEC §6) and today's golden numbers in `docs/costing.md` hold unchanged. A lot's unit cost never changes (SYSTEM-SPEC §11). The Production form stays quick to fill on the floor: what it asks today, its Tab order, and its 44 px controls hold.

## Opportunity

The business owner wants to know what each batch really cost, labor included, so prices cover it and the costly batches stand out.

- **Functional job:** know each batch's true cost per finished lb, including the labor of the crew that worked it.
- **Emotional job:** feel sure each batch's cost is real and that prices cover it.
- **Social job:** be seen by customers as a processor that prices from real costs, not guesses.
- **Struggling moment:** labor is a flat per-lb fee on each product, so a batch run with a big crew shows the same cost per lb as one run with a small crew, and the batches that lose money don't stand out.

The owner's note, as written: "labor cost is variable based on how many employees is being used for that batch". The owner chose the struggling moment and the emotional and social jobs on 2026-12-06.

## Product-to-experience handoff

- **Affected journey or surface:** Production's form and its saved-batch result, Recent batches, Trace's batch cost, and a place to set the hourly labor rate.
- **User outcome and first-success behavior:** the business owner records the crew that worked a batch and sees its cost per finished lb include that labor. First success: two batches of the same product, one run with a bigger crew, show different costs per finished lb.
- **Product mechanism or proof:** once an hourly labor rate is set, the engine costs a batch's labor from its crew-hours, in place of the product's `labor` fee for that batch, and adds it beside raw cost. A batch with no crew keeps today's cost. Raw lots keep their unit cost.
- **Evidence for user-visible claims:** the per-lb labor fee and the cost build-up are observed in `docs/costing.md`. How the plant counts labor today, and its pay rates, are unknown.
- **Constraints, prohibited claims, and material unknowns:** every cost comes from the engine (SYSTEM-SPEC §11). Never present a batch's labor as its crew's when no crew was entered. Pay rates show only to the roles that already read costs.

## Boundary

- Today labor is a flat per-lb processing fee set on each finished product (`product_fees`, fee kind `processing`), added to the post-shrink raw cost (`docs/costing.md`).
- Cost is computed only in the database engine (SYSTEM-SPEC §11). A change to the formula changes the golden numbers in `docs/costing.md` and their tests, and `npm test` must pass.
- A lot's unit cost is never changed after it is recorded (SYSTEM-SPEC §11).

## Non-goals

- Payroll, time clocks, and paying the crew. Meat Ops records labor only to cost a batch.
- The other processing fees (cutting, defrosting, freezing, seasoning, overhead). They stay per-lb fees set on each product.
- Suggested prices. They keep using the per-lb fees.
- A batch's stages and who records a move. `batch-stages-and-scanning` owns those.

## Assumptions

- Riskiest (desirability): the labor in a batch varies enough between batches of the same product to change its cost per finished lb by an amount that changes a price or a decision. The note says labor varies with crew size, but not by how much. If it barely varies, the flat fee already serves.
- The crew that worked a batch is known when the batch is saved, and someone records it every time.
- A batch's crew-hours times one hourly rate is close enough to how the plant counts labor. How it counts labor today is unknown.
- **Knowledge surface:** the in-repository doc set (`docs/costing.md`: cost build-up, target margin, and golden numbers; `SYSTEM-SPEC.md` §5, §6, §10, and §11; the Draft intents from the same notes). No internal knowledge tool detected. No spec, brief, or RFC covers labor per batch.

## De-risk

The coordinating session (meat-ops-69) decided this section on the owner's delegation on 2026-12-06.

- **Door:** one-way by default, since the engine's cost formula changes. The limits below make it close to two-way: nothing changes until crew labor is used.
- **Approach:** prototype-led. Crew entry is built within the limits below, and its first 2 weeks of real use are the test. It does not wait on the business owner's records, since tests and gates are the owner's verdict (the owner's rule, 2026-11-08).
- **What would have to be true:** the Assumptions above, with labor's variation ranked riskiest.
- **Kill condition (predeclared 2026-12-06):** killed if, over the first 2 weeks of real use, the most-made product's heaviest batch takes less than 25% more crew-hours per finished lb than its lightest. Meat Ops' own records answer it, and the owner (the developer) makes the call. A kill leaves crew entry optional and unused. It does not trigger a revert.
- **Verdict:** pending the first 2 weeks of real use.

Limits the spec carries:

- A batch with no crew is costed exactly as today, so today's golden numbers and suggested prices do not change.
- Crew labor applies only once one hourly labor rate is set in the app. Until the business owner says how the plant counts labor, a batch's labor is its crew-hours times that rate, a default that can change.
- No rate value is seeded or invented. Test and demo data use a made-up rate, and the real one is entered in the app, never committed.
- Pay rates are readable only by the roles that already read costs.
- The engine adds labor beside raw cost. A lot's unit cost never changes.
- When a crew is entered, its labor per finished lb replaces the product's `labor` fee (fee type code `labor`, kind `processing`) for that batch only, and every other processing fee stays. A product with no `labor` fee simply adds the crew's labor. The spec makes that case an acceptance criterion, so labor is never counted twice and never dropped.

```yaml
validation_hook:
  assumption: labor varies enough between batches of the same product to matter
  kill_condition: over the first 2 weeks of real use, the most-made product's heaviest batch takes less than 25% more crew-hours per finished lb than its lightest
  activity: 2 weeks of real batches saved with their crews, then the owner reads each batch's crew-hours per finished lb from Meat Ops' records
```

## Unresolved questions

- How does the plant count labor today: crew size times hours times a pay rate, or a set cost per worker per batch? Until it is known, the default in De-risk applies.
- What is the hourly labor rate? Only the business owner knows it, and it is entered in the app.
- Who enters the crew for each batch, and when?
- no-allocating-path

## Projection

- One spec under `docs/specs/`, with a migration that adds crew labor to the engine. Today's golden numbers stay, and new ones cover crew labor.
- It builds only when no build of `batch-stages-and-scanning` or `warehouse-locations` runs, since all three change how the engine makes a batch.

## Closure

- **Decided:** 2026-12-07, by the coordinating session (meat-ops-69) on the owner's delegation.
- **Evidence reviewed:** PR #70, merged as `8520bfb` on 2026-12-06 (America/Chicago); `docs/specs/labor-cost-per-batch/spec.md`, Shipped, the intent's one delivery; its verification ledger's full run, reviews, and close-out section; the navigator's record query, which shows `spec:labor-cost-per-batch` under this intent with no delivery diagnostic.
- **Follow-ons:** `labor-cost-per-batch-review-nits` (Draft) holds the one review leftover; `hosted-real-data-load` keeps the `labor` fee code check.

## Source

- Mode: chat-only
- Locator: owner-notes-pasted-in-chat
- Revision: 2026-12-06
- Authority: transferred-to-repository
