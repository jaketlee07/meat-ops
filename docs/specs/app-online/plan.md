# Plan: app-online

- **Spec:** [`spec.md`](spec.md)
- **Status:** Executing <!-- Drafting | Approved | Executing | Done -->
- **Repository anchors:** `docs/architecture/overview.md` ("App trust boundary", "The hosted project"); the proxy and Host rule in `src/proxy.ts` and `src/allowed-host.ts`; the boot guard in `next.config.ts`; `src/lib/app-today.ts` and its readers; `sessionOutcome` in `src/lib/failures.ts` and `checkCaller` in `src/app/_server/caller.ts`; the spare app (`startSpare` in `test/e2e/invoices-page.ts`) and the second-app Host runs in `test/e2e/hosting.spec.ts`; the build-refusal check `test/e2e/checks/ac0060-privileged-guard.mjs`; the zone-swapping unit tests in `test/alert-text.test.ts`. Uncertainty: Vercel's handling is read from its documentation, and only the live checks prove it.

> **Plan contract:** this is the implementation strategy. After approval, a
> change needs an **amendment** only when it touches the spec's protected
> sections (contract, scope and non-goals, durable outputs, agent rules, testing
> strategy, acceptance criteria, accepted risk) or its `Terminal Intent`. A change
> to tasks, tests, stubs, design, or approach needs none: the controller makes it
> as an in-envelope working-plan change while no execution attempt is open, and
> the run continues with every finished task still finished. Execution
> observations belong in `docs/specs/<feature>/notes/verification-ledger.md` (or
> the adopter's equivalent). A genuine error in a protected section follows the
> controlled-amendment path.
>
> **Not every field is contract.** `Touches`, `Tests` and `Done when` are what a
> completion gate reads. `Design`, `Approach`, `Grounding` and `Risks` are working
> material the controller corrects in place, before or after approval, while no
> attempt is open. After approval, grounding for a seam or design means recorded
> as `implementation-discovered`, and each later correction, is a controller edit
> of the plan's `## Design (LLD)`, never a ledger line; a settled design decision
> that execution falsified is a plan error the owner agrees to, corrected the same
> way unless it reaches a protected section. A TDD task's `stub` fence is likewise
> written by the controller at task start, not carried in the approved plan.
> Treating working material as contract is how a review spends a round on prose
> no gate consumes. The measured share is over half the plan's lines. `Grounding` stays *recorded*,
> because a per-task resolution that nobody wrote is not grounding; what it stops
> being is a claim a reviewer holds the plan to.

## Approach

The work lands in two pull requests. The first holds every code, test, and document change (T1 to T6). It is built on stack B, after this branch is rebased onto the merged `next-advisory-upgrade`. The developer then does the steps outside git in the order "The hosted app" gives, and deploys a `main` commit that holds the first pull request. The second pull request (T7) records the live checks in the ledger and ticks the live criteria. The riskiest part is the sign-in age limit in the proxy, because it ends a session on the auth server and must leave a server action's form intact.

## Constraints

- `AGENTS.md` hard rules 4, 5, 7, and 8; every install is `npm ci --ignore-scripts`; the folder check runs before each test run, chained with `&&`.
- The receiving spec's guard, Host check, and POST cookie rule, and the app-hosting spec's Host, cookie, and header criteria, hold unchanged, apart from the one Vercel exemption the spec's Constrained by records, which keeps receiving AC-0039 true.
- Stack A belongs to the `next-advisory-upgrade` build (session meat-ops-1f). This build uses stack B. The branch is first pushed after the rebase onto the merged `next-advisory-upgrade`, so the rebase needs no force-push.
- Nothing reaches the hosted project or Vercel except through the developer.
- The hosted-names search runs as the spec's Testing Strategy says, before every push and every post. The values come from one scratch file the agent writes from the developer's own messages, one value per line; a value counts once the developer, or the coordinating session for them, has named it to the agent. While no value exists yet, the run records zero values searched and runs no search. Otherwise the run takes these steps in order, and any step that fails stops it, and with it the push or post:
  1. The value file is readable, and its count of non-empty lines equals the number of values named so far.
  2. `git fetch origin main`, `git rev-parse --verify origin/main`, and `git symbolic-ref --short HEAD` each exit 0. The last fails on a detached HEAD, and its output is the branch name that is searched and that `git push origin <branch>` names.
  3. `git rev-list origin/main..HEAD` exits 0 and lists at least one commit, and `git log origin/main..HEAD --format=%B` exits 0. Each writes its output to a scratch file, with no pipe, so a failed step cannot pass for an empty input.
  4. `git grep -i -F -f <values>` over the listed commits, and `/usr/bin/grep -i -F -f <values>` over the messages file, the branch-name file, and each title, description, comment, or review file about to be posted. Exit status 1 is the only pass; 0 is a match and 2 or above an error.

  Nothing is pushed or posted until every search passes, and a push names the branch from step 2.

## Construction tests

**Integration tests:** the full suite, `E2E_PORT=3200 npm test`, after T1 to T5 (T6).
**Manual verification:** the live checks (T7).

## Durable-output map

| Durable output | Tasks | Implementation evidence | Closeout evidence |
| --- | --- | --- | --- |
| Overview, "App trust boundary" bullets, holding Design decision 10 | T5 | The PR diff of the bullets the spec's row 1 names | `close-work` reads each against the sources the spec's row 1 names |
| Overview, "The hosted app" section, holding Design decisions 1, 2, 8, and 9 | T5, T7 | The PR diff; T7's ledger deploy record | `close-work` follows the steps against the ledger |
| Overview, "The hosted project" accepted risks | T5 | The PR diff of the Sessions and Pausing bullets | `close-work` reads both |
| `AGENTS.md` sentences the spec's row 4 names | T5 | The PR diff | `close-work` finds both |
| Intent refresh | T5, T7 | The PR diff of the intent | `close-work` proposes the intent's status |
| Verification ledger | T1 to T7 | Ledger entries | `close-work` finds every routed check |

## Design (LLD)

### Design decisions

1. **The zone setting.** `APP_TIME_ZONE` holds an IANA zone name. `src/lib/app-today.ts` reads it on each call. When it is set and not empty, a date is the `year`, `month`, and `day` parts of `Intl.DateTimeFormat` with that `timeZone`; otherwise the module keeps its local getters. Rests on: Node 22 ships full ICU, so every IANA name resolves. Traces to AC-0001 to AC-0003. Owned by: T1.
2. **The zone check at boot.** `next.config.ts` checks the value after the privileged-name check. A set, non-empty value that `new Intl.DateTimeFormat("en-US", { timeZone })` refuses with a `RangeError` prints the AC-0004 line and exits 1. On Vercel `next.config.ts` runs only at build time. A changed variable reaches only a new deployment, so the build check sees every value a deployment runs with. Traces to AC-0004. Owned by: T1.
3. **The sign-in age rule.** It is one pure function in a new `src/lib/` module (name `implementation-discovered`). It takes the claims and the current Unix second, and answers ended or live.
   - **One shared read of the caller.** A function in `src/app/_server/` calls `getClaims` and returns the claims only when the rule says live; for over-age claims it returns none, with no error. Every page and `checkCaller` call it in place of their own `getClaims`, so a page redirects to `/sign-in` and an action answers its signed-out text through the existing no-claims path, on every request method. `sessionOutcome` stays as it is.
   - **The proxy on a GET or HEAD.** It applies the rule to the claims it already reads. For an over-age session it calls `signOut({ scope: "local" })` and redirects to `/sign-in`. When the sign-out reports an error or throws, it drops the auth cookies itself, as `signOut` in `src/app/sign-in/actions.ts` does, so the redirect always carries cleared cookies.
   - **The proxy on any other method.** For an over-age session it passes the request on with no cookie on the response, even when its `getClaims` just refreshed the tokens. Next.js then renders no page inside the action's answer (the comment at `src/proxy.ts` lines 58 to 61), and the action, reading the refreshed claims from the request, answers its signed-out text (AC-0032).
   - Rests on: the 2026-12-07 probe on stack A. After a password sign-in, `amr` is `[{"method":"password","timestamp":<sign-in second>}]`. A refresh keeps it byte-for-byte, and the timestamp comes from `auth.mfa_amr_claims.updated_at`. Next.js 16.4.2 renders a dynamic page for a POST that is not an action (`base-server.js`, 405 only for a static page), which is why each page's own read applies the rule.
   - Traces to AC-0005 to AC-0010, AC-0031 to AC-0033, and AC-0037. Owned by: T2.
4. **The forwarded-host check.** After the Host allowlist, the proxy compares `X-Forwarded-Host`, when present, with `Host`, ignoring letter case, and refuses a mismatch with the existing 421. Next.js fills a missing `X-Forwarded-Host` from `Host` (`base-server.js`, `??=`), so a request without the header passes. Vercel sets the header equal to `Host`, and an end user cannot send their own. Traces to AC-0011, AC-0012. Owned by: T3.
5. **The refusal log line.** A pure quoting function in `src/allowed-host.ts` takes the value and the `APP_HOST` value. It replaces each case-insensitive run of the `APP_HOST` value with `<APP_HOST>`, takes the first 255 characters, and maps each character to itself or its escape. Node decodes header bytes one character per byte, and it answers 400 before any handler for a Host holding CR, LF, NUL, any other C0 control character, or DEL. TAB and bytes 0x80 to 0xFF reach the proxy (raw-socket probe, Node 22.17.0, 2026-12-07). The proxy writes each line with `console.error`, which Vercel keeps in its runtime logs. Traces to AC-0013 to AC-0017 and AC-0034 to AC-0036. Owned by: T3.
6. **The image endpoint.** `images: { unoptimized: true }`. The Next.js server answers 404 at `/_next/image` while `unoptimized` is on (`render404` in `next-server.js`). On Vercel the request may reach the function in minimal mode, which answers 400 before that check (`next-server.js`), so AC-0023 accepts either status with no image. On Vercel, the build then configures no image optimization. Traces to AC-0018, AC-0023. Owned by: T4.
7. **The Vercel project file.** `vercel.json` holds the install command `AGENTS.md` requires, and `git.deploymentEnabled: false`, so no push or merge builds a deployment and no preview exists. The build command and output stay Vercel's Next.js defaults. Traces to AC-0019. Owned by: T4.
8. **The database stays as it is.**
   - Stack A answers `show timezone` with `UTC`, and hosted Supabase runs on UTC, so the database's own date is the same locally and hosted.
   - `current_date` appears only as a default for a column or argument the app always fills. `src/lib/rpc.ts` sends the form's date, and `refresh_alerts` refuses a null today.
   - The hosted project's SSL enforcement and its direct-connection network limit do not reach the Data API, which the app reaches over HTTPS (AC-0024).
   - Owned by: T5 (overview).
9. **No cookie prefix and no HTTPS-header change.** `vercel.app` is on the Public Suffix List, so no other `vercel.app` site can set a cookie for `<APP_HOST>`. The `.app` top-level domain is HSTS-preloaded, so browsers reach every `.app` name over HTTPS only. Owned by: T5 (overview).
10. **The one privileged-name exemption.** `privilegedVariableNames` in `src/privileged-env.ts` takes whether the app runs on Vercel as an argument and then leaves out exactly the name `AWS_SECRET_ACCESS_KEY`, compared as a whole and with its letter case. The argument is optional and defaults to not on Vercel. `next.config.ts` and `src/proxy.ts` each pass `process.env.VERCEL === "1"`. The two test callers, `playwright.config.ts` and `startSpare` in `test/e2e/invoices-page.ts`, pass nothing and stay unchanged, so they still hide every matching name from the apps they start, `AWS_SECRET_ACCESS_KEY` included. The module still reads no environment value, so receiving AC-0039's greps print nothing (AC-0043). Rests on: Vercel's reserved-variables page (last updated 2025-12-10), which allows that name in functions, says it may appear unset by the project, and says its values are not usable as AWS credentials; the page does not say whether it exists at build time. Traces to AC-0039 to AC-0044. Owned by: T4.

Owned by: T1, T2, T3, T4, T5.

### Interfaces & contracts

- `APP_TIME_ZONE`, a new optional variable: unset on this Mac, set for Production on Vercel. Its name matches no privileged pattern.
- The two refusal line forms of AC-0035 and AC-0036, written to standard error.
- `vercel.json`, read by Vercel only.

Owned by: T1, T3, T4.

### Failure, edge cases & resilience

- **Sign-out with no answer.** The auth server doesn't answer the proxy's sign-out. The redirect still clears the cookies. The session row stays on the auth server, with no browser holding its tokens.
- **Paused project.** Every page shows its existing error state until the developer resumes the project. This is an accepted risk.
- **Oversized request.** A request over 4.5 MB gets Vercel's 413 before the app runs.
- **Bad zone value.** A mistyped zone stops the Vercel build, so the live deployment keeps its previous build.

Owned by: T2, T5.

### Dependencies & integration

- **Vercel.**
  - Routing Middleware runs the proxy on the Node.js runtime, before the cache, on every path.
  - Its front end answers plain http with 308.
  - It sets `x-forwarded-host` equal to `host`.
  - It caps a function request body at 4.5 MB.
  - It reserves `TZ`.
  - It sets `VERCEL_AUTOMATION_BYPASS_SECRET` only after a Protection Bypass for Automation secret is generated. The privileged guard would refuse that name.
  - Its functions may hold `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN`, `AWS_REGION`, and `AWS_DEFAULT_REGION` though the project never set them. Only `AWS_SECRET_ACCESS_KEY` matches the privileged pattern (Design decision 10). Any other name that matches at build or runtime fails the build or answers 500, printing only the name; Vercel's instant rollback, or no promotion, keeps the previous state.
- **Supabase.** The app reaches the hosted project's Data API and Auth over HTTPS with the key in `SUPABASE_ANON_KEY` only, the publishable key on the hosted project.
- **Anthropic.** The hosted app uses a key made for it, with its own monthly spend limit.

Owned by: T5, T7.

## Tasks

### T1: The app's date follows `APP_TIME_ZONE`, and a bad value stops build and start

**Depends on:** none

**Touches:** `src/lib/app-today.ts`, `next.config.ts`, `test/app-today.test.ts`, `test/e2e/app-online.spec.ts`, `test/e2e/checks/`

**Tests:**
- AC-0002 and AC-0003: a Vitest table in a new `test/app-today.test.ts`. It sets and restores `process.env.TZ` and `APP_TIME_ZONE` as `test/alert-text.test.ts` does, and calls both `appToday` and `dateInAppZone`.
- AC-0001: in a new `test/e2e/app-online.spec.ts`, one spare app per zone, each started with `TZ: "UTC"` and that `APP_TIME_ZONE`. The expected date comes from `Intl` in the test, never from the app.
- AC-0004: a check script beside `ac0060-privileged-guard.mjs`. It runs `npm run build`, then `npm run start` over a clean build, each with only `APP_TIME_ZONE=Mars/Olympus` added, and reads the exit status and output. It runs only while the folder check lists no stack B folder and no app runs in this folder.

**Done when:** those tests pass and the check script's result is in the ledger.

### T2: A session ends 168 hours after its sign-in

**Depends on:** none

**Touches:** a new module in `src/lib/`, a shared caller read in `src/app/_server/`, `src/proxy.ts`, `src/app/_server/caller.ts`, every `src/app/**/page.tsx` that calls `getClaims`, `test/`, `test/e2e/app-online.spec.ts`

**Tests:**
- AC-0005 and AC-0006: a Vitest table over the rule, with the current second passed in.
- AC-0007 to AC-0010, AC-0031, AC-0037, and AC-0032: in `test/e2e/app-online.spec.ts`, an operator signs in through the form. The test moves that session's `auth.mfa_amr_claims.updated_at` back 169 or 167 hours through `pg`, then refreshes the session through the stack's token endpoint with the browser's refresh token. It puts the new cookies back in the browser context, then loads or saves. AC-0008 reads `auth.sessions` through `pg`, and AC-0009 and AC-0032 count `lots`. AC-0031 and AC-0037 make one active raw product with a made-up description first, then send the POST from the browser context's request API with the session's cookies. AC-0032 rewrites the session cookie's stored `expires_at` to a past second before the Save.
- AC-0033: `grep -rnE 'auth\.(getClaims|getUser|getSession)\(' src` lists only the proxy and the shared function; the output goes to the ledger.

**Approach:**
- The shared read takes the clock once per call and passes the second to the rule, so tests drive the rule with a fixed second.
- If the cookie round trip in the E2E seam can't be built from the suite's existing session helpers, record the gap and ask meat-ops-69. Do not reach for another source of the sign-in time.

**Done when:** those tests pass.

### T3: The proxy refuses a mismatched `X-Forwarded-Host` and logs every Host refusal on one escaped line

**Depends on:** none

**Touches:** `src/allowed-host.ts`, `src/proxy.ts`, `test/allowed-host.test.ts` (or the existing Host table's file), `test/e2e/app-online.spec.ts`

**Tests:**
- AC-0014, AC-0015, and AC-0034: a Vitest table over the quoting function, for every code point from U+0000 to U+009F, U+2028, U+2029, `"`, `\`, 300 TAB characters, and the `APP_HOST` rows.
- AC-0011, AC-0012, AC-0013, AC-0035, AC-0036, AC-0016, and AC-0017: in `test/e2e/app-online.spec.ts`, a spare app with `APP_HOST=meat-ops.example`, and a second spare with `APP_HOST` unset for the `unset` form. Raw-socket requests cover the TAB, 0x85, CR, LF, and NUL Hosts. Each test compares the spare's output before and after its request. A missing-Host request is sent as HTTP/1.0.

**Done when:** those tests pass.

### T4: `/_next/image` answers 404, `vercel.json` sets the install command and turns Git deployments off, and the privileged rule exempts the one Vercel name

**Depends on:** none

**Touches:** `next.config.ts`, `vercel.json`, `src/privileged-env.ts`, `src/proxy.ts`, `test/privileged-env.test.ts` (new), `test/e2e/app-online.spec.ts`, `test/e2e/checks/`

**Tests:**
- AC-0018: a signed-out GET against the suite's app in `test/e2e/app-online.spec.ts`.
- AC-0039 and AC-0040: a Vitest table in `test/privileged-env.test.ts` that sets and restores each variable and passes the Vercel argument both ways.
- AC-0041: a spare app in `test/e2e/app-online.spec.ts` started with `VERCEL: "1"` and a made-up `AWS_SECRET_ACCESS_KEY`.
- AC-0042 and AC-0044: runs in T1's check script, over the suite's clean build, under the same folder-check guard.
- AC-0043: receiving AC-0039's three `grep` commands, with their output in the ledger.
- AC-0019: `node -e` parses `vercel.json` and compares it, deep and key-order-free, with the spec's object. The output goes to the ledger.

**Done when:** those tests pass, and the ledger records AC-0019's check printing `equal` and the results of AC-0042, AC-0043, and AC-0044.

### T5: The overview, `AGENTS.md`, and the intent describe the hosted app

**Depends on:** T1, T2, T3, T4

**Touches:** `docs/architecture/overview.md`, `AGENTS.md`, `docs/product/intents/app-https-hosting.md`

**Tests:**
- Each Durable Outputs row's expected evidence, read against the diff.

**Approach:** "The hosted app" gives the developer's steps in this order:
1. Use a Vercel team on the Hobby plan (decided 2026-12-08) whose name and URL slug name neither the business nor any person, renaming them first if they do. Choose a name `<project>` that names neither the business nor any person and appears in no tracked file (`git grep -i -F <name>` on `main` prints nothing). On this Mac, create the project without deploying it, with `npx --ignore-scripts --before=<cutoff> vercel@<version> project create <project> --scope <team-slug>` as [Vercel's CLI reference](https://vercel.com/docs/cli/project) gives the command. `<cutoff>` is the date 7 days before that day, so every package the command fetches had been public at least 7 days, as the repository's other npm installs are, and `<version>` is the newest `vercel` release published before it (`npm view vercel time`). `--ignore-scripts` keeps every install script in the fetched packages off, whatever folder the command runs in. This adds nothing to the repository and puts the project in that team. Right after, the developer runs `npx --ignore-scripts --before=<cutoff> vercel@<version> logout`, which [Vercel documents](https://vercel.com/docs/cli/logout) as logging the CLI out of the account, so no Vercel CLI login is left on this Mac. Before connecting anything, the developer confirms in the dashboard that the team holds the project. Then connect the GitHub repository in the project's Settings > Git, granting Vercel's GitHub app access to this repository only ("Only select repositories"). If that app is already installed on the account, first look in GitHub's Settings > Applications at which repositories it reaches: when it reaches more than this one and something else still needs that access, stop and decide before connecting; otherwise set its access to this repository only. In the project's Settings > Git, turn off the bot comments and the `deployment_status` events. If the project is made through the dashboard's import instead, add no integration and do not press Deploy before step 7, as the overview's step 1 explains.
2. Set the Node.js version to 22.x and the function region to the Supabase project's region.
3. Keep Standard Deployment Protection.
4. Set the five Production variables, with `ANTHROPIC_API_KEY` saved so its value is never shown again, and no integration.
5. Set the hosted Auth Site URL and redirect list.
6. Add the developer's `private.operators` row by [Create the owner account](../../architecture/overview.md#create-the-owner-account), after approving it.
7. Push any migration the commit needs first, then deploy the chosen `main` commit from the dashboard.
8. Run the live checks.

**Done when:** the evidence check passes, and the ledger records it.

### T6: The full suite passes and the Never-do checks print nothing

**Depends on:** T1, T2, T3, T4, T5

**Tests:**
- The folder check, then `E2E_PORT=3200 npm test` and `npm run typecheck`, in this folder on stack B.
- `git diff <base> -- package.json package-lock.json` and `git diff --stat <base> -- supabase/`, where `<base>` is the rebased branch point. Each prints nothing.
- `git diff <base> -- src next.config.ts | grep -E '^\+.*(NEXT_PUBLIC_|createBrowserClient)'` prints nothing.
- Every hosted-names search run on this branch, as Constraints say, each listed in the completion handoff with what it searched, its match count, and the push or post it cleared or stopped. Every run that cleared a push or post found 0.

**Done when:** each passes, the ledger records pass or fail, counts, and run time, and the completion handoff lists every search run.

### T7: The live checks pass on the developer's deploy

**Depends on:** T6, and the developer's deploy of a `main` commit that holds T1 to T6

**Effects:** none (the developer performs every setting, hosted write, and deploy)

**Stop rule:** if Vercel's dashboard or CLI does anything by itself that the steps in "The hosted app" do not expect, such as a deployment when the project is created or connected, the developer stops and tells the coordinating session. Nothing goes ahead on a wider acceptance than the spec records.

**Tests:**
- AC-0020, AC-0021, AC-0022, AC-0023: `curl` reads without a session, with the full output kept in a scratch file outside git. The ledger writes the generated address as `<deployment>.vercel.app`.
- Every hosted-names search run on this branch, as Constraints say, now for every value named so far: the `APP_HOST` value, the team's URL slug, and each generated deployment address, each listed in the completion handoff with what it searched, its match count, and the push or post it cleared or stopped. Every run that cleared a push or post found 0.
- AC-0045: the developer's read of the Git settings; after the first deploy, `gh api` reads of the deployed commit's statuses, deployments, and comments, each into a scratch file outside git. The ledger records only their counts, with placeholders.
- AC-0024, AC-0025, AC-0026, AC-0027, AC-0038, AC-0028, AC-0029, AC-0030: the developer's signed-in phone check, the install from `/reports` and its icon, the evening `/reports` check, and their dashboard reads of the variables, the integrations, and the Auth URL settings.
- The developer's read of the project's Logs within the hour of a sign-in, recorded as "The hosted app" gives it. It checks no criterion and stops nothing.

**Done when:** the ledger records each check's result, with every hosted name written in the Never-do rule's placeholders, in a second pull request that ticks each of those thirteen criteria as its result arrives, adding later results as new commits.

## Rollout

- **Delivery.** The first pull request changes nothing that is live. The developer's deploy makes the app reachable. When a live check fails, the developer follows "If a live check fails" in the overview's "The hosted app". The project stays, so its `<APP_HOST>` name stays the developer's.
- **Infrastructure.** One Vercel project, created by the developer, on Hobby (decided 2026-12-08) until step 4 of "Before real data loads" in the overview moves it to Pro. Its addresses and its team's URL slug stay out of git.
- **External-system integration.**
  - `next-advisory-upgrade` merges before the deploy.
  - The hosted project holds every migration the deployed commit needs.
  - The developer's operators row is on the hosted project before AC-0024.
  - Real data waits for `hosted-hardening-check`.
- **Deployment sequencing.** Migrations are pushed first, then the app is deployed, every time.

## Risks

- **Stack B is shared with other folders.** Each run waits for the folder check to list no stack B folder.
- **The E2E session seam writes to `auth.mfa_amr_claims` on the stack that runs the suite.** It touches only the sessions the tests make. `resetTestData` empties no `auth` table, so on whichever stack ran the suite the aged sessions and moved rows stay in its `auth` schema until that stack is reset: `supabase db reset` on stack A, `npm run db:reset:stack-b` on stack B. `operatorSessionCount` in `test/e2e/raw-http.ts` counts them, so each of its callers compares a count before and after.
- **A changed Vercel default** for protection, headers, or system variables would show up only in the live checks. T7 runs them on the first deploy.

## Changelog

- 2026-12-07: spec and plan approved by the coordinating session (meat-ops-69) on the owner's delegation.
