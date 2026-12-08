# Hosted project: check what the rollout's security review could not reach

- **Status:** Fulfilled
- **Slug:** hosted-hardening-check


## Outcome

Before any real business data reaches the hosted project, the developer has read each hosted setting below, and each is either set safely or recorded as an accepted risk in `docs/architecture/overview.md` "The hosted project".

## Boundary

- Must finish before any real data goes in; `hosted-real-data-load.md` waits on it. It does not wait on the business owner.
- Storage and Realtime: what the anon key and a signed-in non-operator can reach there. The rollout's access check covered REST, RPC, and GraphQL only.
- Sign-in: whether phone, anonymous, and OAuth sign-in are off; the Site URL and the redirect allow list that emailed sign-in links follow; whether the built-in email sender delivers to addresses outside the Supabase team; CAPTCHA; and the auth rate limits.
- Network: whether SSL is enforced, whether a network restriction is set, and which schemas the hosted Data API exposes. The database accepts connections from the internet, a risk the developer accepted on 2026-10-21.
- People and tokens: who else is a member of the Supabase organization, and where the Supabase CLI keeps its access token on the developer's Mac, whether it expires, and what else can read it. Each is a way in to the data.
- Supabase's own security advisor for the project, read after the settings above.
- Each check is a read. Changing a setting is a hosted write and needs the developer's approval (`AGENTS.md` hard rule 7).

## Owner

- jaketlee07

## Unresolved questions

- Should the database accept connections only from known networks once real data is in? Settled on 2026-12-07 by the developer: yes, only the network the developer pushes from, set as the first step of the real-data load ("Before real data loads" in [`docs/architecture/overview.md` "The hosted project"](../../architecture/overview.md#the-hosted-project)).

## Projection

- A direct-light check before real data loads, with its results recorded in the overview.


## Closure

- **Decided:** 2026-12-07, by the coordinating session (meat-ops-69) on the owner's delegation.
- **Evidence reviewed:** PR #90, merged as `b284b53` on 2026-12-07 (America/Chicago), which records each setting in the Boundary in `docs/architecture/overview.md` "The hosted project" as set safely or as an accepted risk, with the developer's decisions of 2026-12-07.
- **Still open after closure:** none for this intent. The open network, the never-expiring CLI token, and the MCP connection's write access are accepted only until the real-data load, which opens by closing them.
- **Follow-ons:** `hosted-real-data-load.md` opens with the three steps in "Before real data loads". Re-adding the developer's `private.operators` row still waits for the developer's approval (the overview's "Accounts").

## Source

- Mode: repo-origin
- Locator: docs/specs/hosted-rollout/spec.md
- Revision: 2656cef
- Authority: repo-origin
