# Stack choice review gaps

- **Status:** Draft
- **Slug:** parallel-builds-review-nits


## Outcome

A folder's stack choice, and the check before a test run, reset, or stop, hold for every input the Supabase CLI and other projects can present, not only for the files the `AGENTS.md` steps create.

## Boundary

- The own-stack check in test/env.ts misses three forms that the Supabase CLI 2.95.4 reads as setting the project (probed on 2026-10-13): a carriage return inside the setting name, a setting after a quoted value that closes on a line starting with `#`, and settings in `supabase/.env.local`. A folder written that way runs on its own stack without the `E2E_PORT` requirement or the wrong-stack refusal. Settled in PR #85: review-nits-2026-12 AC-0025 to AC-0029, which also refuse wider forms: any character other than printable ASCII or a tab, a quote on any line that is not a comment, and any `supabase/.env.local`.
- The `AGENTS.md` check before a test run, reset, or stop treats a listed folder from another project as using neither stack. The `mobilize` worktrees' `supabase/config.toml` names stack A's ports, 54321 and 54322, so a run there could share stack A.
- No `AGENTS.md` step creates any of these, and on 2026-10-13 neither applied: no such file existed, and no other process held a connection to stack A's ports.
- Other env files: AC-0042 of review-nits-2026-12 reads only the folder-root `.env`, but Next.js also reads a `SUPABASE_URL` from the root `.env.local` and, for `npm run start`, `.env.production` and `.env.production.local`, or, for `npm run dev`, `.env.development` and `.env.development.local`; any of them wins over `.env`. No worktree held one on 2026-12-07 (the review-nits-2026-12 spec's Follow-ons).
- The network check's port (the review-nits-2026-12 security review, round 1): `localStackRefusal` gets the `DB_URL`'s own port (`test/global-setup.ts:33`, `playwright.config.ts:55`), while `pg` connects to the last `port` query parameter, which the own-stack check now reads.
- CLI echo, not checked (the same review): whether the Supabase CLI prints text from another env file it reads (`supabase/.env.development*`, or the folder-root `.env`, which may hold `ANTHROPIC_API_KEY`) when it cannot parse it. The own-stack check refuses only the three `supabase/` file forms before the CLI runs.
- The review-nits-2026-12 close-out added the three bullets above on 2026-12-07, on the coordinating session's (meat-ops-69) choice on the owner's delegation.

## Owner

- jaketlee07

## Unresolved questions

- Whether to close the env-form gap in code, by counting any mention of `SUPABASE_PROJECT_ID` and refusing stack settings in other env files, or to keep it as a written rule. Settled in PR #85: in code, by the refusals above.

## Projection

- A direct-light change for the code route, or one `AGENTS.md` sentence for the written route. A second sentence would count a listed folder from another project as stack A when its Supabase config uses port 54321 or 54322.


## Source

- Mode: repo-origin
- Locator: docs/specs/parallel-builds/notes/verification-ledger.md
- Revision: 376db3a
- Authority: repo-origin
