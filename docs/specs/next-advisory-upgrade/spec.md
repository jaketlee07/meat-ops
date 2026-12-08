# Spec: next-advisory-upgrade

- **Status:** Implementing <!-- Draft | Approved | Implementing | Shipped | Archived -->
- **Owner:** jaketlee07
- **Plan:** [`plan.md`](plan.md)
- **Constrained by:** the intent [`docs/product/intents/next-advisory-upgrade.md`](../../product/intents/next-advisory-upgrade.md); the owner's request of 2026-12-07 to upgrade Next.js, and the version the coordinating session (meat-ops-69) chose on the owner's delegation that day; `AGENTS.md` hard rules and "Build and test commands" (`npm run audit` before merge; every install is `npm ci --ignore-scripts`; stop the app before a build or a test run; the folder check before a test run); the repository `.npmrc`, which keeps `ignore-scripts=true`; the privileged-variable guard, loopback-only listening, and env-reload criteria of [`docs/specs/receiving/spec.md`](../receiving/spec.md), whose check scripts under `test/e2e/checks/` this spec runs again; the precedent of [`docs/specs/next-security-upgrade/`](../next-security-upgrade/spec.md) (PR #39) for the method: resolve under a publish cutoff, check the lockfile before anything installs it, pin with a caret, then rerun the gates and the receiving check scripts
- **Brief:** none
- **Discovery:** intent:next-advisory-upgrade
- **Contract:** none (no published interface changes)
- **Shape:** integration
- **Risk triggers:** security-boundary, multi-feature

> **Spec contract:** this document defines what "done" means. The implementing
> PR must match this spec, or update it. Verification must be derivable from it.
>
> **Not every section is contract.** `Agent Rules`, `Testing Strategy` and
> `Acceptance Criteria` define completion. `Durable Outputs` is also protected
> after approval: changing it needs an amendment. See
> new-spec's `references/spec-and-plan-contract.md`, "What needs an amendment
> after approval," for the full protected-section rule. `Outcome`, `What Changes`, `Follow-ons`
> and `Assumptions` are working material: they orient a reader and an author
> corrects them in place as the work teaches, without an amendment and without a review round.
> A review finding against working material is advisory: it cannot block, because nothing
> gates the text it cites. Marking the tiers is
> the spec's job; honouring them when a finding is adjudicated is the reviewing
> surface's.

## Outcome

The owner gets Meat Ops on Next.js 16.4.6, where the shipped-package audit names no advisory in `next`, before the app goes online. Only `next` and its nine `@next/*` packages move, each published at least 7 days before 2026-12-07, and the app, its build, its suites, and the receiving spec's framework-dependent guards behave as before.

## What Changes

- `next` moves from 16.4.2 to 16.4.6, and `package.json` asks for `^16.4.6`: `package.json`, `package-lock.json`.
- `@next/env` and the eight `@next/swc-*` packages move from 16.4.2 to 16.4.6: `package-lock.json`.
- The seven moderate advisories the intent lists (GHSA-mfr8-8qww-v76h, GHSA-vc7v-qv4w-wrv8, GHSA-7qx7-33qx-rqx2, GHSA-f3mh-rxg3-f5g2, GHSA-pc58-hwjq-p385, GHSA-rhh4-g77r-r9qj, GHSA-vvgp-ww4w-46vf) no longer apply: each covers `next` up to 16.4.4.
- A `next build` an agent runs no longer stops every other run with `SecurityFatalError`.

## Durable Outputs

This spec, its plan, and its verification ledger are kept under `docs/specs/next-advisory-upgrade/`. At closeout, the documents below and the lockfile hold every lasting fact, and the folder cools through `close-work`.

| Semantic role | Applicability | Destination | Owner | Expected evidence | Closeout condition |
| --- | --- | --- | --- | --- | --- |
| Dependency manifest and lockfile | The upgrade is the change. | `package.json`, `package-lock.json` | `work-loop` | The AC-0001 to AC-0006 checks | `close-work` finds `next` at 16.4.6 in the merged lockfile. |
| Execution record | The checks, the gate results, and the two parts of the intent's second Unresolved question need a home outside the contract. | `docs/specs/next-advisory-upgrade/notes/verification-ledger.md` | `work-loop` | Ledger entries for every check the Testing Strategy routes there; one entry naming the release that clears all seven advisories and one saying whether the app needed any change | The ledger holds every check and both answers. |
| Current product truth: the intent | The intent's two Unresolved questions are settled by this delivery. | `docs/product/intents/next-advisory-upgrade.md` | `close-work` | For the second question, the ledger's two answers. For the first, the SVG question (GHSA-7qx7-33qx-rqx2), the ledger's advisory probe, whose range ends at 16.4.4, and AC-0002's 16.4.6. | `close-work` points each Unresolved question to where it was settled, records the SVG question as moot because 16.4.6 is outside its range, and closes the intent. |
| Downstream gate | `app-https-hosting` says its online step waits for this upgrade to merge. | `docs/product/intents/app-https-hosting.md`: the sentence that starts "Before the step runs, the Next.js upgrade in `next-advisory-upgrade` must merge" | `close-work` | The merge commit | `close-work` rewrites that sentence to say the upgrade merged, with the pull request number, and keeps in that intent, as a decision for the online step, that `/_next/image` stays reachable without sign-in once the app is online although the app uses no `next/image`. |
| Delivery coordination | The intent's Projection names one change. | This spec's `Discovery` line | Lifecycle: `new-spec`, then `work-loop` | `navigate-intents` shows `spec:next-advisory-upgrade` under `intent:next-advisory-upgrade` with no delivery diagnostic. | `close-work` runs the navigator's record query for the intent. |
| Lifecycle closeout | Delivered work is recorded when it ships. | `docs/lifecycle/next-advisory-upgrade.json` | `close-work` | None | `close-work` records the spec as delivered. |
| Current architecture and agent guidance | None. Neither `docs/architecture/overview.md` nor `AGENTS.md` names a Next.js version, and no rule or command changes. | None | None | None | None |
| User documentation and release history | None. No page, label, message, or command changes, and the app has no version. | None | None | None | None |

## Agent Rules

The three-tier guard that keeps an implementing agent inside the lines.
*Always do* applies without asking; *Ask first* requires human sign-off
before proceeding; *Never do* is a hard rule, even under time pressure.
A syscall, flag, helper name, or exact write order is mechanism that belongs in
the plan's `## Design (LLD)`, not here.

### Always do

- Follow the `AGENTS.md` hard rules, and run its folder check before every build, every test run, and every check script.
- Resolve the new tree with npm's `--before=2026-11-30` cutoff.
- Run this folder on stack A only: no `supabase/.env`.

### Ask first

- Any change to a file that git does not ignore, a new file included, outside this spec's folder, `package.json`, and `package-lock.json`, including a code change a failing test seems to call for.
- Any `next` version other than 16.4.6, including when the audit still names a `next` advisory on 16.4.6.
- Any other package moving, `react` and `react-dom` included.
- Any command that runs a package's install script.

### Never do

- No change to `.npmrc`.
- No `next upgrade`, and no `experimental.agentUpgrade` setting in `next.config.ts`.
- No `npm install`, in any folder, without both `--package-lock-only` and `--ignore-scripts`.
- No `npm ci`, in any folder, other than `npm ci --ignore-scripts` exactly, with nothing else added to it; a `cd` to the folder before it is allowed.

## Testing Strategy

- **Goal-based checks of the resolved tree, recorded in the verification ledger (AC-0001 to AC-0006).** Each is settled from the working `package.json` and `package-lock.json` and from the registry, before anything installs them.
- **Goal-based checks of the installed tree by exit status, recorded in the verification ledger (AC-0007 to AC-0012).** No app code changes, so the existing build, suites, typecheck, and the receiving spec's three check scripts are the regression proof that the app and its framework-dependent guards behave as before on 16.4.6. `npm test` includes the golden costing suite.

## Acceptance Criteria

### The resolved tree

- [ ] **AC-0001.** `git diff eda5188 -- package.json` shows exactly one changed line: `next` moves from `"^16.4.2"` to `"^16.4.6"`.
- [ ] **AC-0002.** Compared field by field with commit `eda5188`'s lockfile, `package-lock.json` has the same top-level fields and the same `packages` keys, and the only fields that differ are these: the root entry's `dependencies.next`, now `"^16.4.6"`; the `version`, `resolved`, and `integrity` of `node_modules/next` and of the nine `node_modules/@next/*` entries, each `version` now `16.4.6`; and, in `node_modules/next`, `dependencies.@next/env` and the eight `optionalDependencies.@next/swc-*` values, now `"16.4.6"`.
- [ ] **AC-0003.** For `next` and each of the nine `@next/*` packages, the lockfile entry's `resolved` and `integrity` equal the `dist.tarball` and `dist.integrity` in the document that `https://registry.npmjs.org/<name>/16.4.6` serves.
- [ ] **AC-0004.** For `next` and each of the nine `@next/*` packages, the `time` entry for 16.4.6 in the document that `https://registry.npmjs.org/<name>` serves is before `2026-11-30T00:00:00Z`.
- [ ] **AC-0005.** `npm run audit` exits 0.
- [ ] **AC-0006.** `npm audit --omit=dev --json` prints a report whose `vulnerabilities` object has no key that is `next` or starts with `@next/`.

### The installed tree

- [ ] **AC-0007.** With `.next` deleted, `npm run build`, run by the implementing agent, exits 0 on its first run and again on the run straight after it.
- [ ] **AC-0008.** `npm test` passes.
- [ ] **AC-0009.** `npm run typecheck` exits 0.
- [ ] **AC-0010.** `node test/e2e/checks/ac0060-privileged-guard.mjs "$PWD"`, the receiving spec's privileged-guard check, exits 0.
- [ ] **AC-0011.** `node test/e2e/checks/ac0063-loopback-only.mjs "$PWD"`, the receiving spec's loopback-only check, exits 0.
- [ ] **AC-0012.** `sh test/e2e/checks/ac0068-env-reload.sh`, the receiving spec's env-reload check, exits 0.

## Follow-ons

- jaketlee07: `intent:vite-advisory-upgrade`, the dev-only `vite` advisory that the full `npm audit` names.

## Assumptions

none
