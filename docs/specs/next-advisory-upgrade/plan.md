# Plan: next-advisory-upgrade

- **Spec:** [`spec.md`](spec.md)
- **Status:** Done <!-- Drafting | Approved | Executing | Done -->
- **Repository anchors:** none, non-structural. As in `docs/specs/next-security-upgrade/plan.md` (PR #39), the tree is resolved with a cutoff and checked from the lockfile before anything installs it; the gates are the `AGENTS.md` commands and the receiving spec's check scripts. Uncertainty: none after the scratch resolve and the release-note reads for 16.4.3 to 16.4.6 recorded in the ledger's Spec-stage probes.

> **Plan contract:** this is the implementation strategy. After approval, a
> change needs an **amendment** only when it touches the spec's protected
> sections (contract, scope and non-goals, durable outputs, agent rules, testing
> strategy, acceptance criteria, accepted risk) or its `Terminal Intent`. A change
> to tasks, tests, stubs, design, or approach needs none: the controller makes it
> as an in-envelope working-plan change while no execution attempt is open, and
> the run continues with every finished task still finished. Execution
> observations belong in `docs/specs/next-advisory-upgrade/notes/verification-ledger.md`.
> A genuine error in a protected section follows the controlled-amendment path.
>
> **Not every field is contract.** `Touches`, `Tests` and `Done when` are what a
> completion gate reads. `Design`, `Approach`, `Grounding` and `Risks` are working
> material the controller corrects in place, before or after approval, while no
> attempt is open.

## Approach

Two tasks. T1 resolves the new tree with npm's 7-day cutoff, writing only
`package.json` and `package-lock.json`, and checks it from those files and the
public registry before anything installs it. T2 installs with
`npm ci --ignore-scripts`, builds twice from an empty `.next`, and runs the full
gates and the receiving spec's three check scripts. No source, test, or config
file changes. The riskiest part is a behavior change inside a patch release that
only the suites or the check scripts would catch; the scratch resolve showed no
other package moves.

## Constraints

- `AGENTS.md` hard rules 4 (no em dashes), 5 (commit format), and 6 (`npm test` after the change), and "Build and test commands" (`npm run audit` before merge; every install is `npm ci --ignore-scripts`; stop the app before a build or a test run; the folder check before a test run; the stack A setup steps).
- The spec's Agent Rules.

## Construction tests

**Integration tests:** none beyond per-task tests.
**Regression gates:** T2's two builds, `npm test`, `npm run typecheck`, and the three check scripts, each after the folder check.
**Manual verification:** none beyond the ledger's command records.

## Durable-output map

| Durable output | Tasks | Implementation evidence | Closeout evidence |
| --- | --- | --- | --- |
| Dependency manifest and lockfile | T1 | The AC-0001 to AC-0006 checks | `next` at 16.4.6 in the merged lockfile |
| Execution record: `notes/verification-ledger.md` | T1, T2 | Command and gate entries; the two answers to the intent's second question (T2) | The ledger holds each |
| The intent, the downstream gate, delivery coordination, and the lifecycle record | none | none | `close-work` at close-out |

## Design (LLD)

### Dependencies & integration

- Next.js 16.4.6 was published 2026-11-09. Each of the seven advisories gives `next` 16.4.5 as its first patched 16.x version, so 16.4.6 is outside every range. 16.5.0 (2026-12-02) and 16.5.1 (2026-12-07) are inside the 7-day cutoff and out (AC-0004).
- 16.4.6's peer range for `react` and `react-dom` is `^18.2.0 || 19.0.0-rc-de68d2f4-20241204 || ^19.0.0`, which the app's `^19.3.0` meets, so neither moves (AC-0002).
- 16.4.6 pins the same `postcss`, `styled-jsx`, `@swc/helpers`, and `sharp` ranges as 16.4.2: the scratch resolve changed no entry outside `next` and `@next/*` (AC-0002).
- The resolve is `npm install --package-lock-only --ignore-scripts "next@^16.4.6" --before=2026-11-30 --registry=https://registry.npmjs.org/ --@next:registry=https://registry.npmjs.org/`. It writes only `package.json` and `package-lock.json`. On npm 11.4.2 each flag outranks the matching environment variable (`npm_config_ignore_scripts`, `npm_config_registry`, `npm_config_@next:registry`), as the ledger's probes show. A `@next:registry` setting outranks `--registry` for the nine `@next/*` packages, which is why the resolve passes the scoped flag too.
- AC-0003 and AC-0004 do not rest on npm's settings at all: T1 reads registry.npmjs.org over HTTPS with `curl -q --noproxy '*' -fsS`, which reads no `.curlrc` and no proxy variable, so a lockfile entry taken from any other source fails AC-0003.
- AC-0006's audit passes `--registry=https://registry.npmjs.org/`. AC-0005 is `npm run audit` exactly as `AGENTS.md` names it.

### Interfaces & contracts

No app interface changes. Each release the move brings in, and what of it reaches the app:

- **16.4.3:** extensionless Google font URLs (the app uses no `next/font`); `proxy.ts` no longer loads the app-page runtime; a reverted Turbopack loader change; release-bot credentials (Next's own CI); OpenTelemetry trace grouping (the app has no instrumentation); and the server bootstrap no longer loads standalone React. The proxy change reaches `src/proxy.ts`, which holds the `APP_HOST` 421 check, the privileged-variable 500 guard, and the session work. Its proof is what sends requests through `src/proxy.ts`: the browser suites under AC-0008 (the 421 tests in `test/e2e/hosting.spec.ts` and the sign-in suites) and AC-0012's env-reload check. The bootstrap change reaches every request, and the whole of AC-0008 covers it.
- **16.4.4:** a Turbopack startup CSS reload (dev only); a reverted chunk optimization (build output, covered by AC-0007 and AC-0008); the CSP nonce in a partial-prerender resume (the app sets no nonce and uses no partial prerendering); an analyzer index fix (unused); and `fast-jwt` in place of `jsonwebtoken` for preview-mode data (the app uses no draft or preview mode and has no `pages/` folder).
- **16.4.5:** the seven advisory fixes only.
- **16.4.6:** a Tailwind pin in `create-next-app` and Next's own tests; Turbopack garbage-collection fixes in dev; and #101280, where `NodeNextResponse.appendHeader` keeps a single header value as a plain string, so the compression step now sees a route handler's content type and compresses a compressible body when the client asks for it.
- The app has five route handlers. Four answer only with PNG, JPEG, or WebP bytes or an empty 404, which compression leaves alone: `src/app/apple-touch-icon.png/route.tsx`, `src/app/icon-192.png/route.tsx`, `src/app/icon-512.png/route.tsx`, and `src/app/invoices/photo/[draftId]/route.ts`. The fifth, `src/app/manifest.ts`, answers `/manifest.webmanifest` with an `application/manifest+json` body that can now be compressed. The proof is under AC-0008: `test/e2e/hosting.spec.ts` checks the manifest's content type and pinned body, and the HTTP security header on the manifest and the icons; `test/e2e/auth.spec.ts` fetches the icons; and `test/e2e/invoices.spec.ts` fetches the photo.

### Failure, edge cases & resilience

- Under an agent, 16.4.2's `experimental.agentUpgrade` check stops a `next build` with `SecurityFatalError` when an advisory applies, and writes a 5-minute receipt in `.next/cache/next-agentic-upgrade-retries/` that lets the next build through. On 16.4.6 no advisory applies, so both of AC-0007's builds exit 0 with no receipt to lean on. A stop on either build fails AC-0007 and is an Ask-first item (another version).

## Tasks

### T1: The tree resolves to Next.js 16.4.6 under the cutoff, checked before install

**Depends on:** none
**Touches:** `package.json`, `package-lock.json`, `docs/specs/next-advisory-upgrade/notes/verification-ledger.md`

**Tests:**
- no stub (goal-based), all on the working files the resolve writes, before anything installs them: AC-0001 by `git diff eda5188 -- package.json`.
- AC-0002 by a Python script that loads `git show eda5188:package-lock.json` and the working lockfile, flattens each `packages` entry to dotted field paths, and prints every top-level field that differs, every `packages` key on one side only, every field path present in only one of two matching entries (the missing side shown as absent), and every field path whose value differs with its old and new value; the ledger holds that output beside AC-0002's list.
- AC-0003 by a script that fetches `https://registry.npmjs.org/<name>/16.4.6` with `curl -q --noproxy '*' -fsS` for each of the ten packages (a scoped name with its `/` written `%2f`) and compares its `dist.tarball` and `dist.integrity` with the lockfile entry's `resolved` and `integrity`.
- AC-0004 by the same script fetching `https://registry.npmjs.org/<name>` the same way for each of the ten packages and reading `time["16.4.6"]`.
- AC-0005 by `npm run audit` (exit status) and AC-0006 by `npm audit --omit=dev --json --registry=https://registry.npmjs.org/` (a report with a `vulnerabilities` object, a missing one counting as a failure, and no key in it equal to `next` or starting with `@next/`), both reading the lockfile.

**Done when:** each T1 check gives the result its criterion names, recorded in the ledger.

### T2: The installed tree builds and passes every gate and check script

**Depends on:** T1
**Touches:** `docs/specs/next-advisory-upgrade/notes/verification-ledger.md`

**Tests:**
- no stub (goal-based): `npm ci --ignore-scripts` exits 0 and `node_modules/next/package.json` then reads version 16.4.6, both recorded in the ledger before any later T2 command runs.
- AC-0007 by `rm -rf .next && npm run build`, then `npm run build` again at once, both run by the implementing agent, each exit status and any `SecurityFatalError` line recorded; AC-0008 by `npm test`; AC-0009 by `npm run typecheck`; AC-0010, AC-0011, and AC-0012 by the three commands those criteria name, each run with no other app in this folder.
- The ledger records the two answers the intent's second question asks for: the release that clears all seven advisories (from AC-0006), and whether the app needed any change (from AC-0007 to AC-0012 passing with no source, test, or config change).

**Approach:**
- Run the folder check and start stack A with `supabase start` if it is down. When the folder check lists no other stack A folder, run `supabase db reset`, as `AGENTS.md`'s stack A step 3 says, so stack A holds exactly this folder's migrations, and record that in the ledger; when another stack A folder is listed, wait for it. Make the `.env` with the `AGENTS.md` command. Then `npm ci --ignore-scripts` and the gates in the order listed, so the build `npm test` makes is the last one before the check scripts rebuild. Run `npm test` under `caffeinate -dimsu` with the lid open.

**Done when:** each T2 command gives the result its criterion names, and the ledger records each with its count where it has one and its run time.

## Rollout

- **Delivery:** a merge to `main`. Each folder that runs the app stops it, brings in the merge, runs `npm ci --ignore-scripts`, rebuilds with `rm -rf .next && npm run build`, and starts it again, the stop-and-rebuild order `AGENTS.md` gives, so no running server or old `.next` keeps 16.4.2. The app is not online yet, so no host changes.
- **Infrastructure and external systems:** none. The hosted Supabase project is untouched.
- **Rollback:** revert the PR, then the same stop, `npm ci --ignore-scripts`, rebuild, and start. A rollback below 16.4.5 brings the seven advisories back, so it needs the owner's approval. On 16.4.2, a `next build` an agent runs stops with `SecurityFatalError`, suggests `next upgrade`, and writes the 5-minute receipt the Failure note describes into `.next/cache/`. The way past it is `npm run build` alone, without clearing `.next`, within those 5 minutes: that build passes, as `docs/specs/stock-by-batch/notes/verification-ledger.md` records, and uses up the receipt. The 5-minute limit and the use-up are in Next.js's `dist/lib/upgrade/nudge.js`, whose receipt code is the same in 16.4.2 and 16.4.6. Running `rm -rf .next && npm run build` again deletes the receipt, so it stops again, and a later agent build can stop the same way. The suggested upgrade is not run. For a regression that only 16.4.6's own change causes (#101280, compression of a route handler's body), 16.4.5 keeps the seven fixes without it; moving to it is an Ask-first item, like any other `next` version.

## Risks

- A patch release can still change behavior a browser test or a check script depends on. A red result stops the work, and any code change it seems to call for is an Ask-first item.
- The check scripts use ports 3000 (`ac0060`), 3101 (`ac0068`), and 3105 and 3106 (`ac0063`). Check those ports first. Stop a leftover only when this folder started it, by its PID; when another folder or project holds a port, wait for it or ask.
- A Mac that sleeps during `npm test` fails the browser suite through expired saved sessions; the run stays awake under `caffeinate`.
- If `main` moves before the merge and changes `package.json` or `package-lock.json`, stop: T1 runs again on the new base, through an amendment that moves the commit AC-0001 and AC-0002 compare against.

## Changelog

- 2026-12-07: spec and plan approved by the coordinating session (meat-ops-69) on the owner's delegation.
- 2026-12-07: T1 and T2 done; all 12 criteria pass, recorded in the ledger. The post-build review (adversarial, security, quality) settled in three rounds, and the Rollback gained the 16.4.2 build-stop route and the 16.4.5 fallback.
