# Spec: app-online

- **Status:** Implementing <!-- Draft | Approved | Implementing | Shipped | Archived -->
- **Owner:** jaketlee07
- **Plan:** [`plan.md`](plan.md)
- **Constrained by:** the Outcome, Boundary, and online step (Projection) of the intent [`docs/product/intents/app-https-hosting.md`](../../product/intents/app-https-hosting.md), with three departures the developer's decisions make: the hosted auth server sets no 12-hour idle or 7-day limit, and the app's own 168-hour limit takes their place only as far as the accepted risk in Agent Rules says; the app takes the business's zone from `APP_TIME_ZONE`, because Vercel reserves `TZ`; and the business owner's account and phone install wait for hand-over, after `hosted-hardening-check`, as meat-ops-69 decided on the developer's delegation on 2026-12-07; the Host, cookie, and HTTPS-header criteria of [`docs/specs/app-hosting/spec.md`](../app-hosting/spec.md); the privileged-variable guard, the Host check, and the loopback-only listening criterion of [`docs/specs/receiving/spec.md`](../receiving/spec.md). This spec scopes that listening criterion to this Mac: it covers `npm run start` and `npm run dev`, and holds unchanged there. Vercel runs neither, so the hosted app opens no listening socket of its own, and Vercel's front end is its only way in. This spec also narrows the receiving privileged-variable definition on Vercel only: while `VERCEL` is `1`, the one name `AWS_SECRET_ACCESS_KEY` is not privileged, as meat-ops-69 decided on the developer's delegation on 2026-12-07, and `src/privileged-env.ts` still reads no environment value, so receiving AC-0039 holds. The receiving spec is not annotated. Also constrained by the developer's decisions of 2026-12-07 (Vercel as the host, on Pro until the developer chose Hobby on 2026-12-08; Supabase stays on the free plan, with the first two risks Agent Rules record; Vercel's bot comments and `deployment_status` events turned off, with the third; a free `<project>.vercel.app` name; a model key made only for the hosted app) and by the choices the coordinating session (meat-ops-69) made that day on the developer's delegation, among them that the auth cookies keep their names and the app adds no HTTPS header for the `<project>.vercel.app` name, and the amendment decisions meat-ops-69 made on 2026-12-14 from the live checks, which the ledger records; `AGENTS.md` hard rule 7 (nothing writes to the hosted project without the developer's approval) and hard rule 8 (no real business data in git)
- **Brief:** none
- **Discovery:** intent:app-https-hosting
- **Depends on:** intent:next-advisory-upgrade
- **Contract:** none (no published interface; `APP_TIME_ZONE` and `vercel.json` are the app's own settings)
- **Shape:** mixed
- **Risk triggers:** security-boundary, persistent-representation, multi-person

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

The developer, and later the business owner, opens Meat Ops at `https://<APP_HOST>` from a phone on the floor, signs in, and installs it, and every date the app works out for itself is the business's date, although Vercel runs the app on UTC. Success is a live deploy where plain http turns into HTTPS before reaching the app, no other Vercel name serves the app, a signed-in page reads the hosted project, and the app treats every session that reaches it 168 hours after its sign-in as signed out.

## What Changes

- The app's today and the date of a stored timestamp come from `APP_TIME_ZONE` when it is set, and from the process's zone when it is not: `src/lib/app-today.ts`. `next.config.ts` refuses to build or start when `APP_TIME_ZONE` is set to something that is not a time zone name.
- A session counts as signed out 168 hours after its sign-in, on every request method, by one rule in a new `src/lib/` module. Every page, the photo route, and every server action read the caller's claims through one shared function in `src/app/_server/` that applies the rule; `src/proxy.ts` applies it too, and on a GET or HEAD it also ends the session on the auth server and sends the browser to `/sign-in`.
- The proxy refuses a request whose `X-Forwarded-Host` differs from its `Host`, and writes one escaped log line for every request it refuses for its Host: `src/proxy.ts` and `src/allowed-host.ts`.
- The privileged-variable rule exempts exactly the name `AWS_SECRET_ACCESS_KEY`, and only while `VERCEL` is `1`, so the build and the proxy accept it on Vercel and refuse it everywhere else. The rule in `src/privileged-env.ts` is told whether the app runs on Vercel by its two app callers, `next.config.ts` and `src/proxy.ts`, which read `VERCEL`; the module itself still reads no environment value. Vercel's [reserved-variables page](https://vercel.com/docs/environment-variables/reserved-environment-variables) says that name may appear in a function the project never set it for, and that its values "do not grant any AWS permissions and are not usable as AWS credentials."
- `/_next/image` answers 404 on this Mac, and on Vercel answers as the image's own path does, never with a resized image: `images.unoptimized` in `next.config.ts`.
- The Vercel project's install command and its Git deployment setting: a new `vercel.json` at the repository root.
- The hosted app's host, settings, deploy steps, accepted risks, and live checks: `docs/architecture/overview.md`. `AGENTS.md` names `APP_TIME_ZONE`. The intent's Boundary bullet on session limits and its open questions record the developer's decisions.
- Outside git, done by the developer: the Vercel project, on Hobby (decided 2026-12-08) until step 4 of "Before real data loads" in the overview moves it to Pro, and its five Production variables, the hosted Supabase Site URL and redirect list, the developer's `private.operators` row on the hosted project, the deploy, and the phone install.

## Durable Outputs

This spec, its plan, and its verification ledger are kept under `docs/specs/app-online/`. At closeout the documents below, the code, and the tests hold every lasting fact, and the folder cools through `close-work`.

| Semantic role | Applicability | Destination | Owner | Expected evidence | Closeout condition |
| --- | --- | --- | --- | --- | --- |
| Current architecture: the app trust boundary | The app gains a zone setting, a sign-in age limit, an `X-Forwarded-Host` check, a Host-refusal log line, and an image endpoint that answers 404 on this Mac and resizes no image on Vercel, and it runs there. | `docs/architecture/overview.md`, "App trust boundary": the Variables, Sessions, Network, Host check, and "Apart from the Host check" bullets | `work-loop` implementer | Variables names `APP_TIME_ZONE`, links to "The hosted app" for the Vercel variables, and names the privileged rule's one exemption with its source. Sessions says which auth-server limits hold where: the local stack's 12-hour idle and 168-hour limits on this Mac, and none on the hosted project, linking to "The hosted project". It also says the app treats a session that reaches it 168 hours after its sign-in as signed out, on every request method. Network says `npm run dev` and `npm run start` keep to `127.0.0.1` on this Mac, and that on Vercel phones reach the app, sign-in included, through Vercel's front end, its only way in. Its sentences that hold only for this Mac today are rewritten for both: the body limit links to "The hosted app" for Vercel's request cap, and the sign-in limit says how it is counted on Vercel. Network also says `/_next/image` answers 404 on this Mac, and on Vercel answers as the image's own path does, never with a resized image. Host check names the `X-Forwarded-Host` refusal and the log line. "Apart from the Host check" says the proxy ends an over-age session on the auth server on a GET or HEAD, and on any other method passes it on for the page or action to treat as signed out. | `close-work` reads each bullet whole against `src/`, `next.config.ts`, `vercel.json`, `supabase/config.toml` for this Mac's limits, "The hosted project" for the hosted ones, and the ledger's live checks. |
| Current architecture and operations: the hosted app | The app runs on a host for the first time; the developer needs the deploy steps, the settings that live outside git, and the live checks in one place. | `docs/architecture/overview.md`, a new "The hosted app" section after "The hosted project" | `work-loop` implementer | The section names Vercel's Hobby plan, chosen on 2026-12-08, points to step 4 of "Before real data loads" for the move to Pro, and names the `<project>.vercel.app` name as `<APP_HOST>`. It lists the five Production variables by name only, and no integration, and says the model key is made only for the hosted app, with its own monthly spend limit. It records why the auth cookies keep their names and the app sends no new HTTPS header, as decided on 2026-12-07 by meat-ops-69 on the developer's delegation: the developer chose a `<project>.vercel.app` name, `vercel.app` is on the Public Suffix List, so no other `vercel.app` site can set a cookie for `<APP_HOST>`, and the `.app` domain is HSTS-preloaded. It says that a later move to a custom domain reopens this decision. It states the third accepted risk as Agent Rules words it, accepted by the developer on 2026-12-07. It gives the Auth Site URL and redirect list, the deploy steps in order (create the project without deploying, connect the repository and turn off Vercel's bot comments and `deployment_status` events, push any needed migration, then deploy a chosen `main` commit from the dashboard), the phone install steps, and the live checks. It cites Vercel's documented request-body cap by its source page, and says what a photo request over that cap gets. | `close-work` follows the steps against the ledger's deploy record. |
| Decision record: accepted risks | The developer accepted two risks of the free Supabase plan on 2026-12-07. | `docs/architecture/overview.md`, "The hosted project": the Sessions and Pausing bullets | `work-loop` implementer | Sessions states the first accepted risk as Agent Rules words it, accepted by the developer on 2026-12-07. Pausing says a project quiet for 7 days can pause, accepted on 2026-12-07. | `close-work` reads both bullets. |
| Maintainer procedure | A maintainer must know `APP_TIME_ZONE` exists and stays unset on this Mac, and that the privileged rule has one exemption on Vercel. | `AGENTS.md`, "Build and test commands", the paragraphs that name the variables the app reads and the privileged names it refuses | `work-loop` implementer | One sentence naming `APP_TIME_ZONE`, and one naming the `AWS_SECRET_ACCESS_KEY` exemption on Vercel | `close-work` finds it in the merged tree. |
| Intent refresh | This spec delivers the intent's online step and answers two of its open questions. | `docs/product/intents/app-https-hosting.md` | `work-loop` implementer | "Where is the app hosted?" answered with Vercel (2026-12-07), on Hobby from 2026-12-08. The session-limit question and the Boundary bullet on session limits record the first accepted risk as Agent Rules words it, accepted by the developer on 2026-12-07. The Projection names this spec, lists the business owner's account, phone install, and real-data load as the step's remaining work, and its sentence that the app runs with `TZ` set to the business's zone says the app reads `APP_TIME_ZONE` instead. | `close-work` proposes the intent's status from the delivered criteria. |
| Execution record | The probes, the developer's manual steps, the live checks, and the gate results need a home outside the contract. | `docs/specs/app-online/notes/verification-ledger.md` | `work-loop` implementer | Ledger entries | The ledger holds every check the Testing Strategy routes to it. |
| Lifecycle closeout | Delivered work is recorded when it ships. | `docs/lifecycle/app-online.json` | `close-work` | none | `close-work` records the spec as delivered. |
| Master brief | Not applicable: `SYSTEM-SPEC.md` §8 already describes an installable web app, and no host is named there. | none | n/a | n/a | n/a |
| Costing truth and schema | Not applicable: no migration, function, view, or golden number changes. | none | n/a | n/a | n/a |
| User documentation and release history | Not applicable: Meat Ops has no user guide and no version. | none | n/a | n/a | n/a |

## Agent Rules

### Always do

- Follow the `AGENTS.md` hard rules. Build on stack B (`supabase/stack-b.env`, `E2E_PORT=3200`) after rebasing onto the merged `next-advisory-upgrade`, and run the folder check before every test run.
- Tests use made-up host names under `.example`.
- Stop every app, server, or helper a check starts by its own PID.
- Check the live app only by reading it: requests without a session, plus the developer's own signed-in page loads.
- Keep the three accepted risks as the developer decided them on 2026-12-07. First, the hosted auth server sets no session limits, and the 12-hour idle limit is waived: the app's 168-hour limit ends only a session that reaches the app, and the auth server keeps refreshing any other session, including one whose refresh token is used against it directly. Second, the free project can pause after 7 quiet days. Third, Vercel's bot comments and `deployment_status` events are off, but a GitHub commit status may still appear on the deployed commit, naming the project and linking to it under the team's address; the project's and the team's names name neither the business nor any person.

### Ask first

- Each deploy, purchase, Vercel setting, or Supabase setting, and every hosted write, including the developer's `private.operators` row. The developer does each one after approving it.
- Adding a Vercel variable beyond the five this spec names, or any Vercel integration.
- Changing the privileged-variable rule beyond its one exemption here, the framing headers, the HTTPS header, the server-action body limit, or the Host allowlist rule.
- Changing the browser suite's existing `TZ` setting or the zone in `test/e2e/app-time.ts`.

### Never do

- No change to `package.json` or `package-lock.json`, so no dependency is added.
- No change under `supabase/`.
- No `NEXT_PUBLIC_` variable, no browser-side Supabase client, no Vercel Supabase integration, no Protection Bypass for Automation secret, and no `TZ` variable on Vercel.
- The `APP_HOST` value, the Vercel team's URL slug, and every key stay out of every tracked file, commit, and pull request. This covers each deployment's generated address too, which holds the slug. Write them as `<APP_HOST>` or `<project>.vercel.app`, `<team-slug>`, and `<deployment>.vercel.app`. This is hygiene: the project has the repository's own name, which may appear in tracked text, and the slug shows in Vercel's public commit statuses, so both can be worked out from public facts. A commit status Vercel sets on a deployed commit falls under the third accepted risk instead.
- No real business data goes into the hosted project as part of this work.

## Testing Strategy

- **TDD, no database (AC-0002, AC-0003, AC-0005, AC-0006, AC-0014, AC-0015, AC-0034, AC-0039, AC-0040).** The app's date of an instant, the sign-in age rule, the quoting of a refused Host, and the privileged-name rule are pure rules over their inputs and an instant the test passes, so Vitest tables settle each boundary.
- **Manual QA exercised by the end-to-end (E2E) browser suite on stack B (AC-0001, AC-0007, AC-0008, AC-0009, AC-0010, AC-0031, AC-0037, AC-0032, AC-0011, AC-0012, AC-0013, AC-0035, AC-0036, AC-0016, AC-0017, AC-0018, AC-0041).** Each is a request and an observable reply, log line, or row that only the real built app shows. AC-0001, AC-0041, and the log criteria start a second app from the suite's build, so the test sets its zone settings and reads its output. The session criteria make a session look older by moving its `auth.mfa_amr_claims` time back on the local stack, then refreshing it; AC-0032 also marks the browser's stored access token as expired, so the proxy refreshes it. The log criteria read the app process's output.
- **Goal-based checks, recorded in the verification ledger (AC-0004, AC-0042, AC-0044, AC-0043, AC-0019, AC-0033), and the Never-do rules.** A check script runs `npm run build` and `npm run start` with the bad zone, and `npm run start` with the exempted name in each `VERCEL` setting and beside a refused one, as the receiving spec's privileged-guard check does, because a build inside the browser suite would replace the build it serves. `vercel.json` is parsed and compared. A search of `src/` lists every auth read of the caller. The hosted-names search runs before anything the agent writes reaches GitHub, because the repository is public and its merge commits keep every branch commit. Before each `git push` of a branch this spec produces, with no commit made between the search and the push, it finds none of the `APP_HOST` value, the Vercel team's URL slug, and the generated deployment addresses, each one named by then, in the branch name or in the file content or message of any commit on the branch that `origin/main` does not hold, matched as fixed strings ignoring letter case. Before the agent posts or edits a pull request title, description, comment, or review, it finds none of them in that text. The branch is never force-pushed. Each run reads the values from a scratch file outside git. It fails, and nothing is pushed or posted, when that file is missing or unreadable, when it holds fewer values than have been named by then, or when the search, or any step that gathers what it searches, ends in an error rather than a clean no-match. The completion handoff lists each run's commit or text, the number of values and the placeholders it searched, its match count, and the push or post it cleared or stopped, never a value. Each Never-do diff check prints nothing on a passing branch.
- **Manual QA on the live app, recorded in the verification ledger (AC-0020, AC-0021, AC-0022, AC-0023, AC-0024, AC-0025, AC-0026, AC-0027, AC-0038, AC-0028, AC-0029, AC-0030, AC-0045).** After the developer deploys a `main` commit that holds this work, the requests without a session run as `curl` reads, and the deployed commit's GitHub records are read with read-only `gh api` calls. The developer does the signed-in read, the evening date check, the phone install, and the settings reads.
- **The existing suites, run by `E2E_PORT=3200 npm test` and `npm run typecheck`.** They show the receiving and app-hosting Host, cookie, and header criteria still hold, and that every page still passes its page-state checks.

## Acceptance Criteria

In these criteria, a session's sign-in time is the smallest `timestamp` in the `amr` claim of the session's access token, in Unix seconds. "Over-age" means at least 604,800 seconds (168 hours) have passed since the sign-in time, by the app server's clock when the app reads the claims. The quoted form of a header value is made in three steps. First, every run of characters equal to the `APP_HOST` value, ignoring letter case, becomes `<APP_HOST>`, left to right; nothing is replaced while `APP_HOST` is unset or empty. Second, the first 255 characters are kept, as the server decodes them (one character per byte). Third, the result is wrapped in `"`, with `"` written as `\"`, `\` as `\\`, and every other character outside U+0020 to U+007E as `\u` and four lowercase hex digits. Wherever this spec says to write `<APP_HOST>` into a quoted form, a log line, a tracked file, a commit, a pull request, or the ledger, it is those ten literal characters. In the live criteria's requests, settings, and dashboard reads, it stands for the Production `APP_HOST` value. The live criteria run against the deployment of a `main` commit that holds this work, with the Production variables set.

### The business's zone

- [x] **AC-0001.** With the app process's `TZ` set to `UTC` and `APP_TIME_ZONE` set to `Pacific/Kiritimati`, and again set to `Pacific/Pago_Pago`, a signed-in operator's GET of `/reports` with no period in its address shows, as its To date, today's date in that zone.
- [x] **AC-0002.** With the process's `TZ` set to `UTC` and `APP_TIME_ZONE` set to `Pacific/Auckland`, the app's today at an instant, and the app-zone date of a stored timestamp at that instant, each equal that instant's calendar date in `Pacific/Auckland`. This holds at 2026-04-05T11:59:59Z and 2026-04-05T12:00:01Z, either side of the midnight that starts 2026-04-06 at UTC+12, after daylight saving ends, and at 2026-12-07T10:59:59Z and 2026-12-07T11:00:01Z, either side of the midnight that starts 2026-12-08 at UTC+13.
- [x] **AC-0003.** With the process's `TZ` set to `America/Los_Angeles` and `APP_TIME_ZONE` unset, and again set to the empty value, the app's today at 2026-12-08T05:00:00Z, and the app-zone date of that stored timestamp, are each 2026-12-07.
- [x] **AC-0004.** With `APP_TIME_ZONE` set to `Mars/Olympus`, `npm run build` and `npm run start` each exit with status 1 before serving any request, and print the line `Refusing to run: APP_TIME_ZONE is not a time zone name.` and no text holding the value.

### Sessions end 168 hours after sign-in

- [x] **AC-0005.** The sign-in age rule counts a session as ended when 604,800 seconds have passed since its sign-in time, and as live when 604,799 seconds have passed.
- [x] **AC-0006.** The sign-in age rule counts a session as ended unless its claims' `amr` is a non-empty array whose every entry is an object with a finite numeric `timestamp`: for no `amr`, an `amr` that is not an array, an empty `amr`, an entry that is not an object, and an entry whose `timestamp` is not a finite number.
- [x] **AC-0007.** An operator signed in through the form, whose session's sign-in time is then set 169 hours back and refreshed, is answered with status 307 and `Location: /sign-in` on a GET of `/receiving`.
- [x] **AC-0008.** After AC-0007's GET, `auth.sessions` holds no row with that session's id.
- [x] **AC-0009.** An operator's over-age session, sent with a Save on `/receiving` for a receipt with valid fields, gets the answer `You're signed out. Sign in again to save this receipt.`, and `lots` gains no row.
- [x] **AC-0010.** An operator signed in through the form, whose session's sign-in time is then set 167 hours back and refreshed, gets status 200 and the Receiving page on a GET of `/receiving`.
- [x] **AC-0031.** After the test makes an active raw product with a made-up description, an operator's over-age session, sent with a POST of `/receiving` that has a `text/plain` body and no `Next-Action` header, gets a response that does not hold that description.
- [x] **AC-0037.** The same POST as AC-0031, sent with a session whose sign-in time is set 167 hours back, gets status 200 and a response that holds that description.
- [x] **AC-0032.** An operator's over-age session whose stored access token is marked expired, so the proxy refreshes it, sent with a Save on `/receiving` for a receipt with valid fields, gets the answer `You're signed out. Sign in again to save this receipt.`, and `lots` gains no row.
- [x] **AC-0033.** Under `src/`, the only calls of `auth.getClaims`, `auth.getUser`, or `auth.getSession` are in `src/proxy.ts` and in one shared function that applies the sign-in age rule.

### Host refusals

- [x] **AC-0011.** While `APP_HOST` is `meat-ops.example`, a GET of `/sign-in` and a sign-in posted to `/sign-in` that each carry `Host: meat-ops.example` and `X-Forwarded-Host: rebind.example` are each refused with status 421 and the body `Misdirected request.`, and the post creates no auth session.
- [x] **AC-0012.** While `APP_HOST` is `meat-ops.example`, a GET of `/sign-in` with `Host: meat-ops.example` and `X-Forwarded-Host: MEAT-OPS.example` returns status 200 and the sign-in form.
- [x] **AC-0013.** Each request the app refuses with 421 adds exactly one line starting `Misdirected request refused:` to the app process's output, and no other request adds a line starting that way.
- [x] **AC-0035.** For a Host the allowlist refuses, the line is `Misdirected request refused: Host <quoted Host> is not 127.0.0.1, localhost, or APP_HOST (APP_HOST set).`, with `set` replaced by `unset` while `APP_HOST` is unset or empty, and `<quoted Host>` replaced by `none` when the request has no Host. So while `APP_HOST` is `meat-ops.example`, a GET of `/sign-in` with `Host: MEAT-OPS.example:8443` adds `Misdirected request refused: Host "<APP_HOST>:8443" is not 127.0.0.1, localhost, or APP_HOST (APP_HOST set).`
- [x] **AC-0036.** For an `X-Forwarded-Host` that differs from the Host, the line is `Misdirected request refused: X-Forwarded-Host <quoted X-Forwarded-Host> does not match Host <quoted Host>.` So AC-0011's GET adds `Misdirected request refused: X-Forwarded-Host "rebind.example" does not match Host "<APP_HOST>".`
- [x] **AC-0014.** The quoted form of a one-character value is the escaped form the definition above gives, for every code point from U+0000 to U+009F and for U+2028 and U+2029.
- [x] **AC-0015.** The quoted form of 300 TAB characters is `"`, then 255 copies of `\u0009`, then `"`.
- [x] **AC-0034.** While `APP_HOST` is `meat-ops.example`, the quoted form of `MEAT-OPS.example:8443` is `"<APP_HOST>:8443"`, that of `meat-ops.example.rebind.example` is `"<APP_HOST>.rebind.example"`, that of `meat-ops.example.MEAT-OPS.example` is `"<APP_HOST>.<APP_HOST>"`, and that of 240 `x` characters followed by `meat-ops.example` is `"`, then 240 `x`, then `<APP_HOST>`, then `"`. While `APP_HOST` is unset, and again empty, the quoted form of `MEAT-OPS.example:8443` is `"MEAT-OPS.example:8443"`.
- [x] **AC-0016.** While `APP_HOST` is `meat-ops.example`, a raw GET of `/sign-in` whose Host is `a`, a TAB byte, then `b`, and one whose Host is `a`, the byte 0x85, then `b`, are each refused with status 421, and each adds one line whose quoted Host is `"a\u0009b"` and `"a\u0085b"` respectively.
- [x] **AC-0017.** A raw GET of `/sign-in` whose Host holds a bare CR byte, a bare LF byte, or a NUL byte gets status 400 and adds no line to the app process's output.

### The image endpoint and the Vercel settings

- [x] **AC-0018.** A signed-out GET of `/_next/image?url=%2Ficon-192.png&w=64&q=75` with `Host: 127.0.0.1` returns status 404.
- [x] **AC-0039.** Told that the app runs on Vercel, the privileged rule finds no name when `AWS_SECRET_ACCESS_KEY` is the only name that matches its pattern, and still finds `aws_secret_access_key`, `AWS_SECRET_ACCESS_KEY_PROD`, and `X_AWS_SECRET_ACCESS_KEY`. Told that it does not, the rule finds `AWS_SECRET_ACCESS_KEY`.
- [x] **AC-0040.** Told that the app runs on Vercel, with `AWS_SECRET_ACCESS_KEY`, `VERCEL_AUTOMATION_BYPASS_SECRET`, and `SUPABASE_SERVICE_ROLE_KEY` all set, the privileged rule finds exactly `VERCEL_AUTOMATION_BYPASS_SECRET` and `SUPABASE_SERVICE_ROLE_KEY`.
- [x] **AC-0041.** A second app started from the suite's build with `VERCEL` set to `1` and a made-up `AWS_SECRET_ACCESS_KEY` answers a GET of `/sign-in` with `Host: 127.0.0.1` with status 200.
- [x] **AC-0043.** Receiving AC-0039's three `grep` commands each print nothing.
- [x] **AC-0044.** `npm run start` with a made-up `AWS_SECRET_ACCESS_KEY` and `VERCEL` unset, then set to the empty value, then set to `true`, exits with status 1 each time and prints `AWS_SECRET_ACCESS_KEY` and not its value.
- [x] **AC-0042.** `npm run start` with `VERCEL` set to `1`, a made-up `AWS_SECRET_ACCESS_KEY`, and a made-up `SUPABASE_SERVICE_ROLE_KEY` exits with status 1, prints `SUPABASE_SERVICE_ROLE_KEY`, and prints neither `AWS_SECRET_ACCESS_KEY` nor either value.
- [x] **AC-0019.** `vercel.json` at the repository root parses as JSON equal to `{"installCommand": "npm ci --ignore-scripts", "git": {"deploymentEnabled": false}}`, key order aside.

### Live on Vercel

- [x] **AC-0020.** A GET of `http://<APP_HOST>/sign-in` returns status 308 with `Location: https://<APP_HOST>/sign-in`.
- [x] **AC-0021.** A signed-out GET of `https://<APP_HOST>/sign-in` returns status 200 and the sign-in form.
- [x] **AC-0022.** A signed-out GET of `/sign-in` at the deployment's own generated `*.vercel.app` address returns status 401 or 421, or status 302 to Vercel's login at `vercel.com/sso-api`.
- [x] **AC-0023.** A GET of `https://<APP_HOST>/_next/image?url=%2Ficon-192.png&w=64&q=75` returns what a GET of `https://<APP_HOST>/icon-192.png` returns, never an image resized to the requested width.
- [x] **AC-0024.** After the developer's `private.operators` row is on the hosted project, the developer signs in on a phone at `https://<APP_HOST>` and opens `/receiving`, and it shows the page headed Receiving, not the error page and not the not-allowed page.
- [x] **AC-0025.** The app installs on that phone from `https://<APP_HOST>/reports`, and launching it from the home screen opens it in its own window on `/`, the install file's start page.
- [ ] **AC-0026.** At a time when the UTC date differs from the business's date, the developer's signed-in GET of `https://<APP_HOST>/reports` with no period in its address shows the business's date as its To date.
- [x] **AC-0027.** The Vercel project's environment variables are exactly `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `APP_HOST`, `APP_TIME_ZONE`, and `ANTHROPIC_API_KEY`, each set for Production only.
- [x] **AC-0038.** After the developer saves `ANTHROPIC_API_KEY`, the Vercel dashboard never shows its value again, as [Vercel's page on sensitive variables](https://vercel.com/docs/environment-variables/sensitive-environment-variables) describes.
- [ ] **AC-0028.** The hosted project's Auth Site URL is `https://<APP_HOST>`, and its redirect list holds only `https://<APP_HOST>`.
- [x] **AC-0029.** The installed app's home-screen icon is the white "MO" on blue.
- [ ] **AC-0030.** The Vercel project has no integration installed, and Vercel's Supabase integration is not installed on the team.
- [ ] **AC-0045.** A read of the project's Git settings shows Vercel's bot comments and `deployment_status` events turned off. After the first deploy, the deployed commit has no comment and no GitHub deployment from Vercel.

## Follow-ons

- jaketlee07: a new intent at close-out for a `supabase/` change that deletes hosted auth sessions older than 7 days, so a copied refresh token also stops working (decided 2026-12-07 by meat-ops-69 on the developer's delegation).
- jaketlee07: the business owner's phone install belongs to [`hosted-handover-account`](../../product/intents/hosted-handover-account.md), which already owns their account. At close-out, that intent's Boundary gains the line "install the app on the business owner's phone over HTTPS at hand-over", following the phone steps in "The hosted app". Loading real data waits for [`docs/product/intents/hosted-hardening-check.md`](../../product/intents/hosted-hardening-check.md).

## Assumptions

- Defaulted: Product: the receipt, batch, sale, and invoice forms keep the phone's own date, as their specs set, because the phone is in the business. Default: no form change; if wrong: the forms take the zone from the server (settled by: jaketlee07, through meat-ops-69, 2026-12-07).
- Defaulted: Technical: every limit here is on the whole request body, multipart overhead included. The browser refuses a photo over 4,194,304 bytes, and the server-action limit is 5,242,880 bytes. Vercel's [function limits page](https://vercel.com/docs/functions/limitations) caps a request body at 4.5 MB and answers 413 `FUNCTION_PAYLOAD_TOO_LARGE` above it. So a largest-allowed photo, sent as one multipart file, still fits, and only a replayed request between Vercel's cap and 5,242,880 bytes gets the 413 in place of the app's photo-too-large message. Default: recorded in the overview, no change; if wrong: the photo limit moves below 4.5 MB (settled by: jaketlee07, through meat-ops-69, 2026-12-07).
- Defaulted: Technical: the sign-in limit the developer accepted on 2026-10-27 holds on Vercel. Supabase counts token requests per address for each project, and the app's address is Vercel's changing outbound address, so each outbound address Vercel uses gets its own 30 sign-ins per 5 minutes, and the total grows with the number of addresses. Real data waits for `hosted-hardening-check`, which owns the auth limits. Default: no new acceptance; if wrong: the limit is raised in the hosted project's settings (settled by: jaketlee07, through meat-ops-69, 2026-12-07).
