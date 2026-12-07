# Network check program-lookup test

- **Status:** Fulfilled
- **Slug:** local-ports-review-nits


## Outcome

Every rule the network check applies to its program lookup can turn a test red when it breaks, including the rules for the file entries after the first.

## Boundary

- `localStackRefusal` in test/network.ts refuses the output of `lsof -a -p <pid> -d txt -Fn` unless every pair after the pid line is `ftxt` followed by an absolute path.
- Every malformed program-lookup case in test/network.test.ts (lines 219 to 236 at 1258b07) breaks the first pair, so a parser that checked only the first pair would stay green. Settled in PR #85: review-nits-2026-12 AC-0024: two cases with a well-formed first pair and a broken later one.
- The executable comes from the first pair either way, so the firewall decision does not change. Only the proof that unrecognized output refuses is missing for the later pairs.

## Owner

- jaketlee07

## Unresolved questions

- None.

## Projection

- A direct-light change: one or two cases with a valid first pair and a broken later pair (a label other than `ftxt`, or a path that is not absolute), each expecting the "Could not read the program serving port" refusal.


## Closure

- **Decided:** 2026-12-07, by the coordinating session (meat-ops-69) on the owner's delegation.
- **Evidence reviewed:** PR #85, merged as `7f9a7f0` on 2026-12-07 (America/Chicago); `docs/specs/review-nits-2026-12/spec.md`, Shipped, whose Intent closeout row names this intent; its verification ledger's red checks, full runs, three build review rounds, and close-out section.
- **Still open after closure:** none.
- **Follow-ons:** `parallel-builds-review-nits` holds a related gap the review found: the network check gets the `DB_URL`'s own port, not `pg`'s last `port` parameter.

## Source

- Mode: repo-origin
- Locator: docs/specs/local-ports/notes/verification-ledger.md
- Revision: 1258b07
- Authority: repo-origin
