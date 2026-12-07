# A lot's location is picked as the receipt or batch is entered

- **Slug:** lot-location-at-entry
- **Level:** feature
- **Owner:** jaketlee07
- **Status:** Draft
- **Scale:** app
- **Maturity:** brownfield
- **Parent intent:** capability:warehouse-locations
- **Depends on:** intent:lot-locations, intent:lot-count-and-write-off

## Outcome

To be framed. From the parent: each lot's place is recorded when it happens. Entering a receipt or a batch is the one moment someone is already recording that lot, so a new lot gets its first location then, instead of showing "No location yet" until someone moves it.

This slice: Receiving, invoice Save receipts, and Production offer an optional Location field. It is never required and never pre-filled. Left blank, the lot shows "No location yet". A delivery on an invoice takes one location for the whole draft.

## Opportunity

From the parent: the business owner wants to know where every lot is, and the parent's spot check counts every lot left unplaced as a miss.

## Boundary

- The parent's limit as changed on 2026-12-07: Receiving, invoice Save receipts, and Production offer an optional location, and Sales does not ask for one.
- `receive_lot` and `produce_batch` gain an optional location parameter. The change is additive: null by default, golden numbers unchanged, and every lot's unit cost untouched (SYSTEM-SPEC §6 and §11).
- Receiving, Production, and Sales stay as quick to fill as they are today, with no new required field. On Production the field comes last, after the crew fields, so the Tab order gains one stop at the end.
- The locations to pick from are the list `lot-locations` holds.

## Non-goals

- The location list, the move operation, and where Today shows a lot. `lot-locations` owns those.
- A location on Sales, and Production or Sales drawing stock by location.

## Projection

- Engine slice, second in the serial engine order, after `lot-locations`.
- It builds after `lot-count-and-write-off` merges, since both change Receiving.
- The parent's 2-week spot check starts once this slice and `lot-locations` have both shipped.

## Source

- Mode: chat-only
- Locator: capability:warehouse-locations, split from lot-locations 2026-12-07
- Revision: 2026-12-07
- Authority: transferred-to-repository
