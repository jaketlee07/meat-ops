# Corrections after production

- **Status:** Fulfilled
- **Slug:** corrections-consumed-receipts


## Outcome

The owner can correct a receipt whose cost or weight was wrong after production used it, and can reverse a production batch, without breaking conservation or traceability.

## Boundary

- A lot's recorded unit cost stays immutable; corrections are new, auditable records.
- Stock, averages, batch costs, and trace stay consistent after a correction.

## Owner

- jaketlee07

## Unresolved questions

- How are batch costs and sale cost snapshots restated when a consumed lot's cost changes?
- What happens to a reversal when some of the batch's finished goods were already sold?

## Projection

- A spec through new-spec, sequenced by the owner.


## Source

- Mode: repo-origin
- Locator: docs/specs/foundation-hardening/spec.md
- Revision: adcb0a0
- Authority: repo-origin
