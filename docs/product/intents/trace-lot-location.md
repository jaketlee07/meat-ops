# Trace shows where each lot a recall touches sits now

- **Slug:** trace-lot-location
- **Level:** feature
- **Owner:** jaketlee07
- **Status:** Draft
- **Scale:** app
- **Maturity:** brownfield
- **Parent intent:** capability:warehouse-locations
- **Depends on:** intent:lot-locations

## Outcome

To be framed. From the parent: recalls get faster. Trace already names the lots a recall touches, and with locations it also says where each sits, so pulling them no longer means searching every location.

This slice: Trace shows the current location of each raw lot and finished lot it lists, or "No location yet".

## Opportunity

From the parent: be seen by customers and inspectors as a processor that can put a hand on any lot fast.

## Boundary

- A read only. It adds no engine operation and changes no stored data.
- It shows only a location `lot-locations` recorded, and never guesses one.

## Non-goals

- Recording a move, and the location list. `lot-locations` owns those.
- Recall-notice drafting, which is roadmap (SYSTEM-SPEC §10).

## Projection

- Not an engine slice. It builds any time after `lot-locations` merges.

## Source

- Mode: chat-only
- Locator: capability:warehouse-locations, decomposed 2026-12-07
- Revision: 2026-12-07
- Authority: transferred-to-repository
