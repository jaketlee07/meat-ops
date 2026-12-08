# Local stack: the API gateway resets PostgREST calls during test runs

- **Slug:** local-gateway-resets
- **Level:** feature
- **Owner:** jaketlee07
- **Status:** Draft

## Outcome

No test in a full `npm test` run on either local stack fails because the local API gateway (Kong) dropped its connection to PostgREST; or the owner records a rerun as the accepted remedy.

## Boundary

- What it looks like: the gateway logs a `502` with "upstream prematurely closed connection" or `recv() failed (104: Connection reset by peer)` from PostgREST, the app logs "An invalid response was received from the upstream server", and the Postgres log has nothing for that call. A test fails only when the reset hits a call it waits on; resets on other reads fail nothing.
- Sighting on 2026-10-18, in the corrections build on stack A, on Next.js 16.4.0: two `test/e2e/production.spec.ts` saves failed on `POST /rest/v1/rpc/produce_batch`, and the gateway logged the same error on reads that failed no test (`docs/specs/corrections/notes/verification-ledger.md`, "Wave 3 gates").
- Sighting on 2026-12-07, in the lot-location-at-entry build on stack B, on 16.4.2: two browser tests failed with the reset on `POST /rest/v1/rpc/check_operator`, and both passed in the next two full runs (`docs/specs/lot-location-at-entry/notes/verification-ledger.md`, "Build", full run 1).
- Sightings on 2026-12-08, in the next-advisory-upgrade build on stack A, on 16.4.6: in each of two full runs one browser save failed on a reset of `POST /rest/v1/rpc/produce_batch` (`test/e2e/production.spec.ts:767`, then `test/e2e/production-crew.spec.ts:205`), and each passed alone and in the other run. The gateway logged 15 resets or early closes in the first run and 8 in the second, the rest on reads; two later runs had 6 and 2, all on reads, and failed no test on them (`docs/specs/next-advisory-upgrade/notes/verification-ledger.md`, "T2").
- Counting them per run: `docker logs supabase_kong_meat-ops --since <run start> --until <run end> 2>&1 | grep -E 'reset by peer|prematurely'` (stack B: `supabase_kong_meat-ops-b`), then group the matches by their `request:` line to see which calls were hit.
- The rule in use since 2026-12-08: a reset that fails a test other than a `produce_batch` save, or the same test failing twice in a row, goes to the coordinating session before it is called this flake.
- The coordinating session (meat-ops-69) queued this at the next-advisory-upgrade close-out on 2026-12-08, on the owner's delegation. Nothing is scheduled.

## Unresolved questions

- What makes the gateway drop its connection to PostgREST? No cause has been probed.
- Should the fix be in the local stack's gateway settings, or should the test harness retry a call the gateway reset?

## Projection

- Not yet selected. A probe of the cause comes first.


## Source

- Mode: repo-origin
- Locator: docs/specs/next-advisory-upgrade/notes/verification-ledger.md
- Revision: 6fba93c
- Authority: repo-origin
