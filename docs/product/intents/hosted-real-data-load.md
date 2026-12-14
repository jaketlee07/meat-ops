# Hosted project: load the business's real data

- **Status:** Draft
- **Slug:** hosted-real-data-load
- **Depends on:** intent:hosted-hardening-check


## Outcome

The hosted project holds the business's real catalog, the app reads it there, and no real business data enters git.

## Boundary

- Waits on the business owner. The developer does not have the real data yet, and this Mac has no `private/` folder. When the data arrives, it goes in the gitignored `private/` folder at the repository root until it is loaded (`AGENTS.md` hard rule 8).
- Opens with the seven steps under "Before real data loads" in [`docs/architecture/overview.md` "The hosted project"](../../architecture/overview.md#the-hosted-project), which the hardening check (`hosted-hardening-check.md`, Fulfilled), the developer's choice of Vercel's Hobby plan on 2026-12-08, that day's integration incident, and the developer's choice on 2026-12-14 to finish the open checks before hand-over set before any real data goes in.
- Every migration merged to `main` reaches the hosted project first, with the lag check and the re-checks in `docs/architecture/overview.md` "The hosted project".
- The hosted app on Vercel reads the hosted project, with its publishable key as `SUPABASE_ANON_KEY` (see API keys in the overview's "The hosted project"). This Mac's `.env` stays on the local stack.
- Each load is a hosted write and needs the developer's approval (`AGENTS.md` hard rule 7).
- The seed-data-privacy spec left when and how real data reaches the hosted project to the hosted rollout, which shipped without loading any; this intent now owns it.
- When real fee types are loaded, the real labor fee must use the fee type code `labor`, or crew labor counts beside it twice (see [`labor-cost-per-batch`](../../specs/labor-cost-per-batch/spec.md)).

## Owner

- jaketlee07

## Unresolved questions

- In what form does the business owner hand over the data?
- Is the data entered through the app's own pages or loaded by a one-time import?

## Projection

- A spec through new-spec once the data is in hand and the hardening check is done.


## Source

- Mode: repo-origin
- Locator: docs/specs/hosted-rollout/notes/verification-ledger.md
- Revision: 027d4a3
- Authority: repo-origin
