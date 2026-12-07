# Verification ledger: review-nits-2026-12

Observations from shaping and the build. The spec and plan hold the contract; this file holds what was run and seen.

## Spec stage

- 2026-12-07, number rule probe (Node, this Mac, no repository change): the base `NUMBER_TEXT` took 617 ms for 40,000 digits and a letter and 2,516 ms for 80,000; `/^(\d+(\.\d*)?|\.\d+)$/` took 0.5 ms for 200,000 and 4.6 ms for 2,000,000. The two rules gave the same answer for all 55,987 strings of 0 to 6 characters over `0`, `1`, `.`, `-`, `a`, and a space.
- 2026-12-07, Next.js 16.4.2's action handler (`node_modules/next/dist/server/app-render/action-handler.js`, read only): a fetch action whose `Origin` host does not match the `Host` gets status 500 without running; a redirect from an action sets `x-action-redirect`. `src/app/sign-in/actions.ts` returns a message on a refused sign-in and calls `redirect("/")` on success.
- 2026-12-07, the coordinating session checked every meat-ops folder: none holds `supabase/.env.local`, and no `supabase/.env` holds a bare carriage return or a quote on a non-comment line.
- 2026-12-07, read-only CLI probe after spec review round 1 (security Concerns 1 and 2): four scratch folders, each with a copy of `supabase/config.toml` (project `meat-ops`) and no other file but the one named, ran `supabase status -o env` with Supabase CLI 2.95.4 and no `SUPABASE_API_PORT` in the shell. `API_URL` read: no extra file, `http://127.0.0.1:54321`; `supabase/.env.development` holding `SUPABASE_API_PORT=55999`, port 55999; the folder-root `.env` holding `SUPABASE_API_PORT=55998`, port 55998; `supabase/.env` holding `SUPABASE_API_PORT`, then a NEL character (bytes C2 85), then `=55997`, port 55997. So the CLI takes the stack's ports from files and characters the base check never reads. The scratch folders were deleted after.
- 2026-12-07, every worktree `git worktree list` shows, checked for the env files the CLI reads, setting names only: none holds `.env.local`, `.env.development`, `.env.development.local`, or any of those under `supabase/`; each of seven folders has a root `.env` whose only `SUPABASE_` names are `SUPABASE_URL` and `SUPABASE_ANON_KEY`, which set no port or project; the checking shell set no `SUPABASE_API_PORT`, `SUPABASE_DB_PORT`, or `SUPABASE_PROJECT_ID`.

## Spec review, round 1 (2026-12-07)

- Reports, verbatim and ignored by git: `.context/reviews/rn-spec/1-shaping-reviewer-raw.md`, `1-adversarial-reviewer-raw.md`, and `1-security-reviewer-raw.md` in the main folder; fingerprints of the reviewed files in `r1-fingerprints.txt` there.
- Shaping: 3 Blockers, 9 Concerns, 10 Nits. Adversarial: 2 Blockers, 8 Concerns, 3 Nits. Security: 4 Concerns, 1 Nit. Every finding was checked against the code and accepted; none was disputed, so none went to adjudication. The two read-only probes above (the CLI's env files and NEL, and the worktree check) settled the security reviewer's unprobed claims.
- Repairs, by theme:
  - The test guard: AC-0026 became a character allow-list over the whole file; AC-0026 and AC-0027 hold whether or not the file names a stack; AC-0039 is new (a folder that names no stack must use stack A's ports); every refusal holds no file text; AC-0032 names the three own-stack assertions that move; `ownStackRefusal` keeps its call shape; both callers are in T8; AC-0029's scratch file holds one comment line.
  - Titles: AC-0017 adds the not-allowed view; AC-0040 is new (`apple-mobile-web-app-title` stays "Meat Ops"); the invoice page's title is recorded as a hand-off to `customer-invoices`.
  - Criteria: AC-0002 to AC-0004 split into AC-0002 to AC-0004 and AC-0033 to AC-0038; AC-0007 covers the six look sizes and requires the figure to end inside its cell or card; AC-0008 bounds its words and drops the page-state check at 32 px; AC-0010 names its size; AC-0006 names its clock; AC-0013 adds the Alerts clause; AC-0016 is reworded per Primary navigation.
  - Verification: Testing Strategy routes each criterion once; AC-0021, AC-0022, and AC-0023 gain red checks with named faults; T1's done check covers all six places; red-on-base claims corrected for AC-0014, AC-0015, and AC-0028; T3 runs `npm test`; T10 depends on `T1-T9`.
  - Docs and rules: Durable Outputs add the suites row, the hand-off row, and the shell row's price weight and install name; the Decision record drops the cut, which the Intent closeout row now holds; Agent Rules deduplicated, the slot fix scoped, and the label rule added; risk triggers add `multi-feature`; the Stock and prices container query's inline form is justified, with a Follow-on.
- 2026-12-07, after round 1: the coordinating session (meat-ops-69), on the owner's delegation, confirmed the landing check (AC-0039), the character allow-list (AC-0026), `apple-mobile-web-app-title` "Meat Ops" (AC-0040), and the invoice title hand-off. It asked that AC-0039 refuse a folder with no `supabase/.env` whose root `.env` sets `SUPABASE_URL` on 55321, a slip it found in `../meat-ops-stock-reports` that day. `supabase status` ignores `SUPABASE_URL`, and `playwright.config.ts` passes the app its own `SUPABASE_URL`, so AC-0039 now also reads the root `.env`. It fixed the cut at the 16 items: later rounds sharpen criteria or fix shown defects, and a finding that needs a new item becomes a follow-on.
- 2026-12-07, every worktree's root `.env`, port numbers only: of the 14 folders `git worktree list` shows, 10 are on stack A and 4 on stack B. Seven stack A folders set no `SUPABASE_URL`; the other three set it once on 54321 (`meat-ops-stock-reports` among them); all four stack B folders set it once on 55321. So the root `.env` check refuses no current folder.

## Spec review, round 2 (2026-12-07)

- Reports, verbatim and ignored by git: `.context/reviews/rn-spec/2-shaping-reviewer-raw.md`, `2-adversarial-reviewer-raw.md`, and `2-security-reviewer-raw.md` in the main folder; fingerprints of the reviewed files in `r2-fingerprints.txt` there, and copies in `r2-snapshot/`. The security reviewer read the files after the AC-0039 root `.env` edit; the other two read them before it.
- Every round 1 finding is fixed except three the shaping reviewer found only partly fixed (its 3, 10, and 11 below).
- Shaping: 0 Blockers, 4 Concerns, 10 Nits. Adversarial: 0 Blockers, 3 Concerns, 4 Nits. Security: 0 Blockers, 1 Concern, 2 Nits. Every finding was checked against the code and accepted; none was disputed, so none went to adjudication. None adds an item to the cut.
- Repairs, by theme:
  - The test guard: AC-0039 reads the Postgres port as `pg` does and refuses a `DB_URL` that `pg` re-reads for every folder, with a message that no longer says the folder names a stack and still matches base line 95; the root `.env` count covers every form the Next.js env loader reads, and its value must be a plain local address; AC-0029 requires the file checks before `supabase status`, shown by a scratch line the CLI cannot read; "holds no file text" is defined by setting values and whole lines; the Durable Outputs guard row names AC-0026's allowed set and the new refusals; the plan splits out `ownStackFileRefusal` and adds the `export`, `${X}`, and two `DB_URL` cases to T8.
  - Criteria: AC-0004 presses "Save batch" when the check step shows; AC-0008 caps each tile value at 12 characters; AC-0021's red check uses a non-urgent alert and records that the base's test passes under it.
  - Labels: a label that carries two specs' criteria names each spec; AC-0032 and T5 give the two `reports.spec.ts` titles.
  - Plan: the title kill condition stops for an amendment; T9 depends on `T2-T8`; five tasks list the ledger in Touches; T6 covers every suite with a non-operator page-state check, `trace.spec.ts` among them; the Approach names the shared files; the Constraints point to the Agent Rules; the unmeasured 16 s line is gone.
  - Spec housekeeping: `Depends on` adds `spec:lot-count-and-write-off`; duplicate rules and the unused page-state term removed; AC-0029 has its own Testing Strategy reason; the Follow-ons name an owner; the Assumption drops `/move` and names who settles it.
- `Depends on` cannot carry the wait for PR #78 itself: #78 brings `lot-count-and-write-off-review-nits`, an intent this spec closes, so naming it would block the spec on its own closeout. The coordinating session holds that wait by committing this spec only after #74 and #78 merge.
- 2026-12-07, every worktree's root, for the Next.js env files that win over `.env`: none of the 14 folders holds a root `.env.local`, `.env.production`, or `.env.production.local` (the `.env.development` files are in the first worktree entry above).

## Spec review, round 3 (2026-12-07)

- Reports, verbatim and ignored by git: `.context/reviews/rn-spec/3-shaping-reviewer-raw.md`, `3-adversarial-reviewer-raw.md`, and `3-security-reviewer-raw.md` in the main folder; fingerprints in `r3-fingerprints.txt`, copies in `r3-snapshot/`, and the diff they reviewed in `r3-delta.diff`.
- Shaping: 0 Blockers, 4 Concerns, 5 Nits. Adversarial: 0 Blockers, 1 Concern, 3 Nits. Security: 0 Blockers, 0 Concerns, 2 Nits. Every round 2 finding is fixed except the root `.env` line forms, "holds no file text", and T3's Touches, which round 3 carries. Every finding was checked against the code and accepted; none was disputed, so none went to adjudication. None adds an item to the cut.
- Correction: round 2's repair line above says the root `.env` count "covers every form the Next.js env loader reads". It did not. Two reviewers ran the installed `@next/env` 16.4.2 loader on scratch files and found it reads `SUPABASE_URL` after a byte-order mark, a no-break space, a form feed, or a line break the count did not cover.
- Repairs:
  - AC-0039 split in three: AC-0039 (stack A's ports, read as `pg` does), AC-0041 (the `DB_URL` refusal for every folder, whose message must not hold "names its own Supabase stack"), and AC-0042 (the root `.env`).
  - AC-0042 no longer lists the loader's line forms. The text `SUPABASE_URL` may appear once, on one exact line, on the run's API port; anything else that names it refuses. The loader can set the name only where its text appears, so this fails closed. On 2026-12-07 each of the 7 worktrees with a root `.env` held the name once, on a line of that form (a count and a pattern match, no values printed); the other 7 hold no root `.env`.
  - AC-0029 records a control run of `supabase status -o env` alone, and adds a scratch `supabase/.env` with a quoted line the CLI cannot read; new AC-0043 shows both runners hand the check the root `.env`, with that file restored and checked by checksum.
  - "Holds no file text" is defined by what a message is made of; AC-0028 gives the root `.env` lines it passes with; the Durable Outputs guard row says only the three `supabase/` file checks run before the CLI; the second Follow-on names the development files too; T3 lists the ledger; T8 adds the colon, byte-order-mark, no-break-space, and comment cases.

## Spec review, round 4 (2026-12-07)

- Reports, verbatim and ignored by git: `.context/reviews/rn-spec/4-shaping-reviewer-raw.md`, `4-adversarial-reviewer-raw.md`, and `4-security-reviewer-raw.md` in the main folder; fingerprints in `r4-fingerprints.txt`, copies in `r4-snapshot/`, and the diff they reviewed in `r4-delta.diff`.
- No Blockers and no Concerns in any report; every round 3 finding is fixed except shaping 3 (no AC-0026 run in AC-0029), which the shaping report carried as its Nit 1. Shaping: 3 Nits. Adversarial: 3 Nits, ending with its clean sentinel. Security: 2 Nits. Every Nit was checked against the code and accepted; none was disputed. None adds an item to the cut.
- Two reviewers replayed the installed `@next/env` 16.4.2 loader on generated files (150,000 and 300,000), each built around one line in AC-0042's exact form; the loader read that line's port or no value every time, never another port.
- Repairs: AC-0029 adds a third scratch file for AC-0026, searches output for the made-up words rather than the escaped line, and keeps the CLI control's output out of the ledger; AC-0043's added line is a comment that the app and the CLI ignore, and its copy lives outside the repository and is deleted; AC-0041 refuses a `port` query value that is not all digits, and every port a message gives is digits or `none`; the Durable Outputs guard row words the root `.env` refusal as AC-0042 does; T8 lists its temporary files.

## Spec review, round 5 (2026-12-07)

- Reports, verbatim and ignored by git: `.context/reviews/rn-spec/5-shaping-reviewer-raw.md`, `5-adversarial-reviewer-raw.md`, and `5-security-reviewer-raw.md` in the main folder; fingerprints in `r5-fingerprints.txt`, copies in `r5-snapshot/`, and the diff they reviewed in `r5-delta.diff`.
- No Blockers and no Concerns in any report; every round 4 finding is fixed except the place of AC-0043's comment line, which the security report carried. Shaping: 4 Nits. Adversarial: 2 Nits. Security: 1 Nit. Every Nit was checked against the code and accepted; none was disputed. None adds an item to the cut.
- The security reviewer replayed 30,000 generated root `.env` files through the installed `@next/env` 16.4.2 loader and a JavaScript port of godotenv v1.5.1's parser, the version in Supabase CLI 2.95.4's build info: a comment on a line of its own changed no value in either loader for any generated file whose last line was well formed; the files were ASCII only. Two broken last lines did change: a bare name with no `=`, which makes godotenv reject the whole file, and a bare `NAME:`, which Next.js then reads as empty; both fail closed.
- Repairs: AC-0029 defines a word of a line and records whether any word appears in the control's output; AC-0043 puts its comment on a line of its own; the non-digit `port` refusal has its own sample message, and T8's case checks the message does not hold `abc`; the Durable Outputs guard row names that refusal; the round 4 entry above names the finding it carried.

## Spec review, round 6 (2026-12-07)

- Reports, verbatim and ignored by git: `.context/reviews/rn-spec/6-shaping-reviewer-raw.md`, `6-adversarial-reviewer-raw.md`, and `6-security-reviewer-raw.md` in the main folder; fingerprints in `r6-fingerprints.txt`, copies in `r6-snapshot/`, and the diff they reviewed in `r6-delta.diff`.
- Every round 5 finding is fixed. No Blockers and no Concerns. Security: no findings, ending with its clean sentinel; its replay of 8,000 before-and-after pairs through the installed `@next/env` 16.4.2 loader, over last lines ending in none, CR, CRLF, NEL, no-break space, U+2028, U+2029, tab, form feed, or backslash, found AC-0043's comment in no value; its one change, a bare last `NAME:` with no line feed going from unset to empty, came from the added line feed, not the comment, and fails closed. Shaping and adversarial: the same 2 Nits each, both accepted: "a longest run" could mean only the single longest run, and the round 5 replay line above dropped the probe's limits.
- Repairs: AC-0029's word definition no longer says "longest" (spec.md, AC-0029); the round 5 replay line states its sample and the two broken last lines.

## Spec review, round 7 (2026-12-07)

- Reports, verbatim and ignored by git: `.context/reviews/rn-spec/7-shaping-reviewer-raw.md` and `7-adversarial-reviewer-raw.md` in the main folder; fingerprints in `r7-fingerprints.txt`, copies in `r7-snapshot/`, and the diff they reviewed in `r7-delta.diff`. Security was clean in round 6 and the round 7 diff changed no guard rule, so it did not run.
- Every round 6 finding is fixed. No Blockers and no Concerns; no finding against the spec. Shaping: 2 Nits; adversarial: 1 Nit, the same as shaping's first. Both were in this ledger: the round 6 repair line restated AC-0029's word loosely, and the round 6 replay line left out the one change the replay found. Shaping also noted that a plan edge-case line said a missed restore "changes no setting". All three accepted and fixed.

## Spec review, round 8 (2026-12-07)

- Reports, verbatim and ignored by git: `.context/reviews/rn-spec/8-shaping-reviewer-raw.md` and `8-adversarial-reviewer-raw.md` in the main folder; fingerprints in `r8-fingerprints.txt`, copies in `r8-snapshot/`, and the diff they reviewed in `r8-delta.diff`. Security did not run: the round 8 diff changed no guard rule, and the repair below replaced its one restatement of the security replays with a pointer to the round 5 and 6 entries.
- Every round 7 finding is fixed. No Blockers and no Concerns; no finding against the spec. Both reports raised the same Nit: the plan's AC-0043 edge-case line restated the replay results and named one change where round 5 found two. Accepted. The plan line now points to the round 5 and 6 entries above instead of restating them, and uses AC-0043's own words for what the app and the CLI do with the comment.

## Spec review, round 9 (2026-12-07)

- Report, verbatim and ignored by git: `.context/reviews/rn-spec/9-adversarial-reviewer-raw.md` in the main folder; fingerprints in `r9-fingerprints.txt`, copies in `r9-snapshot/`, and the diff it reviewed in `r9-delta.diff`. Only the adversarial reviewer ran: the diff was one plan line and this ledger, and the spec was unchanged since round 7.
- The round 8 Nit is fixed: the plan line agrees with AC-0043, with the round 5 and 6 entries, and with both security reports. No Blockers and no Concerns. One Nit, accepted: the round 8 entry did not say whether security ran; it now does. The report ends "Clean apart from Nit 1"; with that clause added, the spec-stage review is closed.

## Approval (2026-12-07)

- The coordinating session (meat-ops-69) approved the spec and plan on 2026-12-07 on the owner's delegation, after checking these sha256 hashes: spec `528b03b5dc047af284716cd012bbc005836c19414604b936a77b97fb4c9ab9de`, plan `67bbe6c5bbcbee94d31d2b2eeab389e888c40413cabbfd8a4c9c36c5da69948e`, ledger `de2297595841dbd8460de6817195c739de87894fabdd29d41e93e6f86bc26ab5`.
- Its build-time limit for AC-0029's control runs: `supabase status -o env` never prints to the session's output. Its output goes to a file under the session's scratchpad folder, outside the repository; only the exit status and `hit` or `miss` are shown, and the file is deleted. The plan's AC-0029 edge-case line now gives that command. The coordinating session ruled it working material that needs no review round.
- Stamped with the approval: spec Status Approved, plan Status Approved, and the two approval lines in the plan's Changelog.

## Build (stack A, from 2026-12-07)

- Folder: `/Users/jakelee/Developer/meat-ops-review-nits`, a fresh worktree of `fix/review-nits-2026-12` at 227d933 (origin/main 034ab13 plus this spec). Setup followed `AGENTS.md`'s stack A steps: `npm ci --ignore-scripts`, the folder check (no stack A folder running tests or the app), `supabase db reset`, and the `.env` command. The root `.env` holds the two lines in the form AC-0028 names.
- Slot fix, use 1 (2026-12-07, before the base's full run): folder check clean; before, 0 dead `pg_class` rows and the slot 26 transactions behind; one backend ended; after, 0 dead rows and the slot 2 behind.
- Next.js 16.4.2's agent upgrade check stops every other `next build` for the seven advisories `next-advisory-upgrade` lists, with a "SecurityFatalError" upgrade reminder; a repeat build within 5 minutes goes through. Workaround, approved by the coordinating session on 2026-12-07: before each browser run, a prep build runs until it meets the stop, so the suite's own build goes through. The upgrade itself stays deferred. The first base run hit the stop: Vitest passed, and the browser suite's web server exited 1 at the build.
- Slot fix, use 2 (2026-12-07, before the base's second full run): folder check clean; before, 57,310 dead `pg_class` rows and the slot 5,575 transactions behind; one backend ended; after, 0 and 0.
- The base's full run (`npm test`, 1,251 s): Vitest 67 files, 1,270 tests, all passed; browser suite 1,364 passed, 2 failed: `alerts.spec.ts:182` (AC-0003, AC-0118, AC-0120, AC-0122; `duplicate key value violates unique constraint "alerts_one_live"` at `test/db.ts:124`) and `receiving.spec.ts:252` (AC-0010, "RAW-OLD"; `#product-code-error` not found within 5,000 ms). After the run, 189,899 dead `pg_class` rows and the slot 18,261 transactions behind. Both tests passed on a targeted rerun (4 passed with the two sign-in setups, 7.8 s).

### T1: the Escape notes (AC-0001)

- Read of the six places `lot-count-and-write-off-review-nits` lists, after the edit: `src/app/receiving/correct-dialog.tsx` lines 146 to 149 and 195 to 197 say the browser can close the dialog "on a second Escape in a row" while the save is pending; `src/app/production/reverse-control.tsx` lines 143 to 145 say the same for a pending reversal; `test/e2e/reverse.spec.ts` line 378's AC-0131 title says "after the second Escape" and line 389's loop presses Escape twice; `test/e2e/correct.spec.ts` line 478's title says "on a second Escape", line 491's comment says Chromium lets the first Escape be cancelled so the second closes the dialog, line 508's title says "after the second Escape", and the loops at lines 492 and 521 press twice. Each test keeps its criterion labels and assertions.
- `git grep -n -i third` over the four files finds nothing. Over `src/` and `test/`, no line says "third Escape", "three Escape", or "Escape three", no Escape loop runs three or more times, and no three `press("Escape")` lines stand in a row.
- The three changed tests: `npm run test:e2e -- test/e2e/reverse.spec.ts test/e2e/correct.spec.ts -g "second Escape"`, 5 passed with the two sign-in setups, 8.9 s.

### T3: the number rule (AC-0005, AC-0006)

- Red on the base rule: `npx vitest run test/number-text.test.ts` with `NUMBER_TEXT` still `/^(\d+\.?\d*|\.\d+)$/`: AC-0005 passed; AC-0006 failed at its time check, "expected 15086.832916 to be less than 100" (the call returned false after about 15.1 s).
- Fix: `NUMBER_TEXT` is `/^(\d+(\.\d*)?|\.\d+)$/`, and its note says the two SQL copies must give the same answers and `test/invoice-data.test.ts` checks they do. The SQL copies are unchanged.
- Green: `npx vitest run test/number-text.test.ts test/invoice-data.test.ts`, 2 files, 25 tests passed, 10.3 s. AC-0005 compared 55,987 strings (96 ms); AC-0006's call took 1 ms in the test (0.41 ms in a separate `node -e` timing). `npm run typecheck` passed. Hard rule 6's full `npm test` is T10's run.

### T8: the test guard (AC-0025 to AC-0029, AC-0039, AC-0041 to AC-0043)

- Red on the base: `npx vitest run test/own-stack.test.ts` with the eight new tests and the base's `test/env.ts`: 8 failed, 11 passed. AC-0025 (both tests), AC-0026, and AC-0027 failed with `TypeError: ownStackFileRefusal is not a function` (or `ownStackLocalExists`); the config-ports test failed with "expected '54321' to be undefined"; AC-0039, AC-0041, and AC-0042 failed at "expected null not to be null" on a file that names no stack of its own (no `supabase/.env`, the run on 55321/55322; the `%zz` `DB_URL`; a root `.env` on 55321). A separate read of the base check with `node --experimental-strip-types` returned null for the three probed forms on stack A: `SUPABASE_PROJECT_ID`, a carriage return, `=meat-ops-b`; the same with NEL; and a quoted value closing on a `#` line followed by the setting.
- The base assertions AC-0032 names moved: the quoted `SUPABASE_API_PORT` file (base line 51) and the after-quote file (base line 87) are AC-0027 cases expecting the quote refusal; the bare-CR copy on stack B (base line 89) is an AC-0026 case expecting the character refusal. The bare-CR copy on stack A (base line 90) stays where it was and still refuses.
- Fix: `test/env.ts` gains `ownStackFileRefusal`, `ownStackLocalExists`, `readRootEnv`, and the stack A port constants, and `ownStackRefusal` takes the root `.env` as a fourth input. `test/global-setup.ts` and `playwright.config.ts` call the file checks before `resolveStackEnv()` and pass the root `.env`. The `DB_URL` check now also refuses a `%` at the end of the URL or followed by only one hex digit, which the base pattern let through.
- Green: `npx vitest run test/own-stack.test.ts test/env.test.ts test/e2e-port.test.ts test/network.test.ts`, 4 files, 68 tests passed, 1.4 s. `npm run typecheck` passed. `PLAYWRIGHT_FORCE_ASYNC_LOADER=1 npx playwright test --list` loads the config with the real files and lists 1,366 tests in 29 files. (Plain `npx playwright test --list` stops loading spec files with "Unexpected module status 3", as `playwright.config.ts` notes; the config's own checks run before that.)
- AC-0029, 2026-12-07, in this folder, one scratch file at a time, by a script in the session scratchpad that keeps every run's output in a scratchpad file and prints only what follows:
  - `supabase/.env.local` holding `NOT-A-NAME=review-nits-scratch`: control `supabase status -o env` exit 1, words miss. Vitest exit 1 and `npx playwright test --list` exit 1, each with the AC-0025 message ("This folder has a supabase/.env.local, which the Supabase CLI reads beside supabase/.env, so the run cannot confirm which stack it reaches. Refusing to run."), no test run or listed, neither scratch word in either output.
  - `supabase/.env` holding that line with U+00E9 at its end: control exit 1, words miss. Both runners exit 1 with the AC-0026 message naming line 1, no test run or listed, no scratch word.
  - `supabase/.env` holding `NOT-A-NAME="review-nits-scratch"`: control exit 1, words miss. Both runners exit 1 with the AC-0027 message naming line 1, no test run or listed, no scratch word.
  - Each file was deleted after its runs; afterwards `ls supabase/.env.local supabase/.env` reports no such files. With no scratch file, the same control exits 0.
- AC-0043, 2026-12-07, in this folder, by a second scratchpad script: the root `.env`'s sha256 was `d7dc5919700a0007cd38ec6712f4276a17d8dc858d48adbaac943d7b44fe6721`; the file was copied to a new folder under the system's temporary folder; the line `# SUPABASE_URL review-nits check` was added (the file already ended with a line feed, so none was added first). Vitest exit 1 and `npx playwright test --list` exit 1, each with AC-0042's message ("This folder's root .env holds the text SUPABASE_URL more than once, or other than as one plain SUPABASE_URL= line with a local address, ..."), no test run or listed. The file was restored from the copy; its sha256 after the restore was `d7dc5919700a0007cd38ec6712f4276a17d8dc858d48adbaac943d7b44fe6721`, a match, and the copy's folder was deleted.

### T2: mid-save dialogs (AC-0002 to AC-0004, AC-0033 to AC-0038)

- Tests are in `test/e2e/review-nits.spec.ts`, group "mid-save dialogs". Each holds the page's own server action POST with `page.route` (sales uses `holdActionRequests` from `sales-page.ts`; receiving and production use a local `holdActions` with a glob) and lets it go on to the server with `route.continue()`. A refusal is real: while the request waits, the row is voided through the engine from another session (sale, receipt), or RAW-TOM is set inactive (batch), so the engine refuses it. The server log showed each refusal text ("is already void", "raw input ... is inactive").
- First run on the base, 2026-12-07 (`npm run test:e2e -- test/e2e/review-nits.spec.ts`, 9 tests plus 2 setup): all 9 green on the base. No component was red, so none changed.
  - AC-0002: two Escapes close the sale void dialog while the void waits, and pressing Void sale again sends no second request: green on the base.
  - AC-0033: after two Escapes, a void that answers done shows the sale voided and focuses Recent sales: green on the base.
  - AC-0034: after two Escapes, a void the engine refuses shows the refusal under the sale and focuses it: green on the base.
  - AC-0003: two Escapes close the receipt void dialog while the void waits, and pressing Void receipt again sends no second request: green on the base.
  - AC-0035: after two Escapes, a void that answers done shows the receipt voided and focuses Recent receipts: green on the base.
  - AC-0036: after two Escapes, a void the engine refuses shows the refusal under the receipt and focuses it: green on the base.
  - AC-0004: two Escapes close the check step while the save waits, and pressing Save and Save batch again sends no second request: green on the base.
  - AC-0037: after two Escapes, a save that answers saved shows the batch and focuses its heading: green on the base.
  - AC-0038: after two Escapes, a save the engine refuses shows the message above Save and focuses it: green on the base.
- After the first run, AC-0002 and AC-0003 gained a last assertion that the sale or receipt shows as voided once the held request is released, so no request outlives its test. Nothing else changed.
- Green: `npm run test:e2e -- test/e2e/review-nits.spec.ts`, run twice after that edit: 11 passed (9 tests, 2 setup), 14.6 s and 14.5 s. The first run before the edit was also 11 passed, 14.6 s. `npm run typecheck` passed.
- Components changed: none (`src/app/sales/void-dialog.tsx`, `src/app/receiving/void-dialog.tsx`, `src/app/production/check-step.tsx`, `src/app/production/production-form.tsx` untouched).

### T4: layout (AC-0007 to AC-0011)

- Tests are in `test/e2e/review-nits.spec.ts`, group "layout". AC-0007 stores a batch of 502 through the engine, then sets its `cost_per_finished_lb` to 648688.3247 through pg (test data), so the cell reads `$648,688.3247/lb`. AC-0008 and AC-0009 use RAW-TOM with an 800 lb receipt at 1.68 and a second finished product, 503 "Boneless Breast". AC-0011 adds two vendors, "Lo" and "Alpha Bravo Charlie Delta Echo", and one receipt each. `checkPageState` runs once at the end of AC-0007 and AC-0008, at 16 px text.
- On the base, 2026-12-07 (`npm run test:e2e -- test/e2e/review-nits.spec.ts -g "AC-0007|AC-0008|AC-0009|AC-0010|AC-0011"`, 4 passed incl. 2 setup, 3 failed):
  - AC-0007: red. `Error: "/lb" on one line, 1024 px wide, 20 px text` (Expected 1, Received 2). The first figure to fail in the width and size order; 390 px at 16 and 20 px and 1024 px at 16 px passed.
  - AC-0008: red. `words broken across lines`: Average, 502, Smoked, Turkey, Drums, Tom, $2.68/lb, 503, Boneless, Breast, $1.87/lb. The 12-character checks passed before it.
  - AC-0009: green on the base.
  - AC-0010: red. `"weight": "700"` where `"500"` was expected, size 20px.
  - AC-0011: green on the base. Measured gap between the date's box bottom and the lot number's box top at 1280 px with 16 px text: 0 px for the one-line vendor, 0 px for the three-line vendor (the vendor cell measured 1 line and at least 3 lines). The lot number's left edge was within 1 px of the date's in both. So `src/app/receiving/recent-receipts.tsx` is unchanged.
- What changed:
  - `src/app/facts.tsx`: the value type of a row widens from `string` to `ReactNode`; every string call is unchanged.
  - `src/app/production/recent-batches.tsx`: the Cost per finished lb value is the text before "/lb" followed by `<span className="inline-block">/lb</span>`, so "/lb" is one piece a line may start with. The text content is unchanged.
  - `src/app/menu/menu-list.tsx`: the list price's `font-bold menu-table:font-medium` is `font-medium`; sizes unchanged.
  - `src/app/receiving/product-region.tsx`: the card's two columns switch on a `@container` wrapper inside the card, `@min-[39rem]`, in place of the `wide` variant (the spec's follow-on moves the threshold into `globals.css`).
- Threshold measurement (a temporary probe spec, deleted; widths of the wrapper inside the card): 1280 px at 16 px text 654 px = 40.875 rem, two columns of 315 px; at 17 px 632.5 px = 37.206 rem; 18 px 33.944 rem; 20 px 28.400 rem; 24 px 20.083 rem; 32 px 9.688 rem, single column; 1024 px at 16 px 21.125 rem, single column; 1440 px at 16 px 50.875 rem, two columns of 395 px. The narrowest width that gives two columns at 1280 px with 16 px text is 40.875 rem; the code uses 39 rem, 1.875 rem under it, so a 17 px scrollbar (about 1.06 rem) keeps two columns.
- Green, after the changes (`--repeat-each=2` on the five tests): 12 passed (10 tests, 2 setup), 14.9 s; `npm run typecheck` passed.
- Final targeted run, after my last change: `npm run test:e2e -- test/e2e/review-nits.spec.ts test/e2e/look-floor-pages.spec.ts test/e2e/look-polish-tables.spec.ts test/e2e/menu.spec.ts test/e2e/production.spec.ts test/e2e/receiving.spec.ts`: 319 passed, 4.0 m.

### Rebase onto main 13fc454 (2026-12-07)

- PRs #79 (`lot-locations`) and #80 (the `stock-reports` close-out) merged while the build ran; the coordinating session asked for a rebase before the final full run. The branch's commits were rebased from 034ab13 onto `origin/main` 13fc454 after T4, before T5 to T7, with no conflict. Of the files this branch changes, main had changed none; `docs/architecture/overview.md` changed on main, and T9 edits it after the rebase. AC-0031's list is read against the new base.
- Guarded stack A reset from the rebased folder (folder check clean, `supabase db reset` finished, the two new `lot-locations` migrations applied), then `npm run gen:types`: `src/lib/database.types.ts` unchanged. `npm run typecheck` passed.

### T5: the parent mark (AC-0012 to AC-0016)

- Tests are in `test/e2e/review-nits.spec.ts`, group "the parent mark" (the invoice page is seeded with one sale of 100 lb; /reports uses 2026-12-01 to 2026-12-06 and, for AC-0013, the reversed period). AC-0016 runs once per side menu page (10 tests).
- On the base, 2026-12-07 (`npm run test:e2e -- test/e2e/review-nits.spec.ts -g "AC-0012|AC-0013|AC-0014|AC-0015|AC-0016"`), 3 failed, 13 passed:
  - AC-0012: red (listed as failed; the value was not `true`).
  - AC-0013: red. `Expected: "true"`, `Received: "page"` on the Today link's `aria-current`.
  - AC-0014 and AC-0015: green on the base.
  - AC-0016: green on the base for the nine pages other than /alerts. On /alerts the first draft failed at `#alerts-link` carrying `aria-current="page"`: that is the top bar's own link on its own page and AC-0016 names only the Primary navigations, so the helper skips the top bar check for AC-0016. After that edit all ten were green on the base.
- With the pages passing the new prop and the classes and selector unchanged: AC-0014 red (`Sales on the invoice page, side menu, 1280 px`, expected and received style objects differed) and AC-0015 red (`expect(locator).toBeFocused() failed`, `Received: inactive`, on the invoice page). AC-0013 also failed at that run on a test-side count of two `alert` roles in the refusal state; the test now checks the refusal text instead.
- What changed:
  - `src/app/page-header.tsx`: `PageShell` takes optional `currentIsSection` (default false); `PrimaryNav` sets `aria-current="true"` on the `current` link when it is set and `"page"` otherwise; the link classes use `aria-[current]:` in place of `aria-[current=page]:`.
  - `src/app/sales/[saleId]/invoice/page.tsx` and `src/app/reports/page.tsx` pass `currentIsSection`.
  - `src/app/phone-menu.tsx`: the widening handler focuses `aside nav[aria-label="Primary"] a[aria-current]`.
  - `test/e2e/reports.spec.ts`: the two AC-0021 tests are relabelled `review-nits-2026-12 AC-0013; stock-reports AC-0022, AC-0040, AC-0041, AC-0024` and `review-nits-2026-12 AC-0013; stock-reports AC-0018, AC-0030, AC-0043, AC-0022, AC-0040`; the one assertion line that read `[aria-current="page"]` reads `[aria-current="true"]`. Nothing else in them changed.
- Green, after the changes: `npm run test:e2e -- test/e2e/review-nits.spec.ts test/e2e/reports.spec.ts test/e2e/shell.spec.ts test/e2e/alerts.spec.ts test/e2e/ask.spec.ts test/e2e/home.spec.ts test/e2e/invoices.spec.ts test/e2e/menu.spec.ts test/e2e/pricing.spec.ts test/e2e/production.spec.ts test/e2e/sales.spec.ts`: 624 passed, 9.1 m.

### T6: page titles and the installed name (AC-0017, AC-0018, AC-0040)

- Tests are in `test/e2e/review-nits.spec.ts`, group "titles and the installed name". AC-0017 and AC-0040 visit the ten side menu pages, `/reports`, the invoice page (one seeded sale), `/sign-in` in a signed-out context, and `/receiving` in a non-operator context (the not-allowed view); AC-0017 then follows the side menu's Production link from `/receiving` at 1280 px. AC-0018 revokes the Today read with `revokeDailySalesRead` and restores it in a `finally`. A title counts as one when `document.querySelectorAll("title")` has length 1.
- On the base, 2026-12-07 (`npm run test:e2e -- test/e2e/review-nits.spec.ts -g "AC-0017|AC-0018|AC-0040"`), 3 failed:
  - AC-0017: red at `/`: `Expected: "Today - Meat Ops"`, `Received: "Meat Ops"`.
  - AC-0018: red: `Expected: "Today - Meat Ops"`, `Received: "Meat Ops"`.
  - AC-0040: red at `/`: `expect(locator).toHaveCount(expected) failed`, Expected 1, Received 0.
- What changed:
  - `src/app/page-header.tsx`: `PageShell` renders `<title>{title} - Meat Ops</title>`.
  - `src/app/page-error.tsx`: renders `<title>{heading} - Meat Ops</title>`.
  - `src/app/not-allowed.tsx`: renders `<title>Not allowed - Meat Ops</title>`.
  - `src/app/sign-in/page.tsx`: renders `<title>Sign in - Meat Ops</title>`.
  - `src/app/layout.tsx`: `metadata` loses `title`, keeps `icons`, gains `appleWebApp: { title: "Meat Ops" }`. Read in `node_modules/next/dist/lib/metadata/metadata-elements.js`: with `title` alone that option renders only the `apple-mobile-web-app-title` meta (the `mobile-web-app-capable` meta needs `capable`). (Corrected in review round 1: Next.js 16.4.2's resolver, `resolve-basics.js`, defaults `capable` to true and `statusBarStyle` to "default", so this option also rendered `mobile-web-app-capable` and `apple-mobile-web-app-status-bar-style`; the layout now uses `other`, see "Review round 1 fixes".)
  - `src/app/page.tsx` is unchanged (AC-0031); Today gets its title through the shell.
- The kill condition did not fire: every page showed exactly one `title` element.
- Green, after the changes: the three tests passed (`-g "AC-0017|AC-0018|AC-0040"`: 5 passed incl. 2 setup, 13.4 s).
- Final targeted run, after my last change: `npm run test:e2e -- test/e2e/review-nits.spec.ts test/e2e/auth.spec.ts test/e2e/shell.spec.ts test/e2e/hosting.spec.ts test/e2e/adjust.spec.ts test/e2e/alerts.spec.ts test/e2e/ask.spec.ts test/e2e/home.spec.ts test/e2e/correct.spec.ts test/e2e/invoices.spec.ts test/e2e/menu.spec.ts test/e2e/pricing.spec.ts test/e2e/production.spec.ts test/e2e/trace.spec.ts test/e2e/sale-invoice.spec.ts test/e2e/reports.spec.ts test/e2e/sales.spec.ts test/e2e/reverse.spec.ts` (every spec that imports `NON_OPERATOR_STATE`, plus `hosting.spec.ts`): 806 passed, 13.0 m. `npm run typecheck` passed.

### T7: test strength (AC-0019 to AC-0024)

All runs 2026-12-07. Each fault was alone in the working tree and undone before the next run (`git diff` then showed no change to `src/app/menu/menu-list.tsx` beyond T4, `next.config.ts`, `src/app/ask/ask-question.ts`, or `test/network.ts`).

- AC-0019 (`test/e2e/look-polish-tables.spec.ts`, `switchParts`): the knob's top is now `top` + `margin-top` + the vertical translate + the transform's vertical part (`m42`), and a computed `translate` percentage resolves against the knob's own width (horizontal) or height (vertical).
  - Base knob: `npm run test:e2e -- test/e2e/look-polish-tables.spec.ts -g "switch"`: 6 passed (2 setup), 14.4 s.
  - Red fault (`before:translate-y-[20px]` added to the knob classes): "Menu's switch keeps its knob inside its track..." failed with `Error: off: knob not past the bottom edge`, `Expected: <= 40.5`, `Received: 56`; 5 passed, 1 failed.
  - Green fault (`before:inset-y-0 ... before:my-auto` replaced by `before:top-1/2 ... before:-translate-y-1/2`): 6 passed, 13.4 s.
  - Classes restored to T4's state.
- AC-0020 (`test/e2e/review-nits.spec.ts`, group "Today after a refused read"): with `revokeDailySalesRead`, `/` shows the heading Today and Try again with no "Sales and stock value" section; after `restoreDailySalesRead` (in a `finally`), pressing Try again shows the section and no Try again button. `-g "AC-0020"`: 3 passed (2 setup), 8.4 s. No code change, so no red run (the plan asks for none here).
- AC-0021 (`test/e2e/home.spec.ts`): the test now builds the expected title from the yield batch's number and checks the list's titles equal `["Unusual yield: batch <number>"]`, in place of the second count.
  - Base fixture, changed test: passed (3 passed incl. 2 setup), 7.8 s.
  - Red fixture (RAW-BEEF and a 1,800 lb draw leave a low-stock alert open, the margin and yield alerts dismissed): `Error: expect(received).toEqual(expected)`, `- "Unusual yield: batch B-20261207-e43f3e"`, `+ "Low stock: RAW-BEEF Beef Trim (raw)"`; 1 failed.
  - The base's version of the test (`git show HEAD:test/e2e/home.spec.ts`) with that same fixture: 3 passed, 10.3 s.
  - Fixture edit undone; the file holds only the title check change.
- AC-0022 (`test/e2e/hosting.spec.ts`, the AC-0014 test): the control replay's reply must carry an `x-action-redirect` header; each foreign-Origin reply must have status 500 and no `x-action-redirect` header, all before the session counts.
  - Base: `-g "AC-0014"`: 3 passed, 8.3 s.
  - Red fault (`allowedOrigins: ["rebind.example", "sub.meat-ops.example"]` in `next.config.ts`, rebuilt by the run): `Error: status for a sign-in with Origin https://rebind.example`, `Expected: 500`, `Received: 200`.
  - `next.config.ts` restored, rerun: 3 passed, 9.3 s.
- AC-0023 (`test/ask-actions.test.ts`): the AC-0080 test counts the throwing read and expects exactly one, and `calls` stays `none`. Passes on the base: 21 passed.
  - Red fault (`decideLookup` retries the read once in a catch): `AssertionError: reads that threw: expected 2 to be 1`; 1 failed, 20 passed.
  - Restored: 21 passed.
- AC-0024 (`test/network.test.ts`): two new tests, `review-nits-2026-12 AC-0024: refuses a program lookup with a later pair labelled other than ftxt` and `... with a later pair whose path is not absolute`. On the base: 41 passed.
  - Red fault (`executableOf` loops over the first pair only): both new tests failed, 39 passed.
  - Restored: 41 passed.
- Final green runs, after the last change: `npm run typecheck` passed; `npx vitest run test/ask-actions.test.ts test/network.test.ts`: 62 passed, 1.5 s; `npm run test:e2e -- test/e2e/look-polish-tables.spec.ts test/e2e/review-nits.spec.ts test/e2e/home.spec.ts test/e2e/hosting.spec.ts`: 145 passed, 2.0 m.

### T9: docs (2026-12-07)

- `docs/architecture/overview.md`, the `src/app/` row: the section mark (`aria-current="true"` on Sales on the invoice page and on Today on `/reports`, in both menus, drawn as the current page's link is, and the widening focus move), each page's title (its heading and " - Meat Ops", from the shell's one `<title>`), the root layout's installed name (`appleWebApp`, the `apple-mobile-web-app-title` meta), the error view's, the not-allowed view's, and `/sign-in`'s titles, and Menu's card list price at weight 500, as in the table.
- The same file, the `test/` row: `number-text.test.ts`, and the own-stack check's refusals, split into the three `supabase/` file checks that run before the Supabase CLI and the checks that run after it. The `test/e2e/` row: `review-nits.spec.ts` and what it covers.
- `AGENTS.md`, "Run two folders' tests at once": the test-refusal sentence now lists the same refusals, in the same before-and-after order.
- `docs/specs/stock-reports/spec.md`: the `Status` line is the Durable Outputs text, word for word.
- `docs/product/intents/customer-invoices.md`: the invoice title line says the page's title is now "Invoice - Meat Ops", from this spec, and that a title naming the invoice stays open.
- Checks: no em dash in any added line; `lint-spec-status.py --all` clean (34 specs); `lint-graph-pointers.py --root . --base-ref origin/main` 0 violations.

### T10, first full run, stopped (2026-12-07)

- On the branch at 58fb546 (base 13fc454): AC-0031's list read against `git diff --name-only origin/main...HEAD`: no listed file changed. AC-0032's read of each changed existing test (`correct.spec.ts`, `reverse.spec.ts`, `home.spec.ts`, `hosting.spec.ts`, `look-polish-tables.spec.ts`, `reports.spec.ts`, `ask-actions.test.ts`, `network.test.ts`, `own-stack.test.ts`): each change is one AC-0001, AC-0013, AC-0019, AC-0021, AC-0022, or AC-0023 names, the `own-stack.test.ts` moves AC-0032 names, or an added test or helper.
- Slot fix use 3 before the run: 0 dead `pg_class` rows after, slot lag 3. Nudge prep: the reminder showed on attempt 1, so the browser suite's own build ran.
- Vitest: 71 files, 1,329 tests passed. Browser suite: 1,366 passed before the run was stopped by PID (SIGINT to the Playwright runner, which stopped its app and fake model), because main moved to 23d45f0 and two of this branch's code files changed there; the one failure, `trace.spec.ts:70` (176 ms), came after the stop. This run is not AC-0030's evidence.

### Rebase onto main 23d45f0 (2026-12-07)

- PRs #81 (docs) and #82 (`trace-lot-location`) merged. Main and this branch both changed `src/app/facts.tsx`, `test/global-setup.ts`, and `docs/architecture/overview.md`. The two code files merged with no conflict: main adds `CARD_COLS_SEVEN` and a location-read restore; this branch widens the value type. `overview.md` conflicted on the T9 commit: main's rows were kept and the six T9 edits applied again, each matching once.
- #82 adds no migration, so stack A was not reset. Guarded `npm run gen:types`: `src/lib/database.types.ts` unchanged. `npm run typecheck` passed.

### Follow-ons outside the cut (2026-12-07)

The coordinating session (meat-ops-69) agreed on the owner's delegation that these wait for a later clean-up; at close-out they go in a Draft review-nits intent.

- `test/e2e/reports.spec.ts:60`: the comment over `expectTodayMarked` still cites stock-reports AC-0021, though the helper now checks `aria-current="true"` (review-nits-2026-12 AC-0013). AC-0032's last sentence bars a comment-only edit to an existing test file in this branch (adversarial review round 1, nit 1; refuted by the adjudicator).
- `docs/architecture/overview.md`, the `src/app/` row: "All eleven pages, the ten in the menu and the invoice page, share the shell" leaves out `/reports`, which uses `PageShell` too. The count was already there on main before this branch (adversarial review round 1, Not checked).

### Review round 1 fixes (2026-12-07)

- **AC-0011 measured stretched boxes.** The test now measures each `dd`'s text with a Range over its contents, so the gap is the lot text's top minus the date text's bottom, and "directly under" compares the text's left edges. The title, fixtures, and vendor line counts are unchanged, and the two gaps are recorded as a test annotation. Fault check: with `row-span-2` removed from FIGURE_CELLS, the test failed with "the gap under the date ... Expected: <= 1, Received: 80"; the fault was undone. Base code (before any `recent-receipts.tsx` change): the test failed with the gaps 3.00 px (one-line vendor) and 33.00 px (three-line vendor), "Received: 30". So the facts list's rows became `auto 1fr` (`receipt-table:[&>dl]:grid-rows-[auto_1fr]` in FIGURE_CELLS, comment updated); `globals.css` is untouched. Green: gaps 3.00 and 3.00. After the change `receiving`, `look-floor-pages`, `look-polish-tables`, `correct`, and `adjust` passed (in the final run below).
- **Today read restored only in a `finally`.** `test.afterEach(restoreDailySalesRead)` added to the "titles and the installed name" group (AC-0018) and the "Today after a refused read" group (AC-0020); the `finally` blocks stay.
- **One hold helper, shared refusal text.** All three dialogs use the file's `holdActions(page, glob)` (sales with `"**/sales**"`); the `holdActionRequests` import is gone. AC-0036 checks `NOT_VOIDED` from `receiving-page.ts` ("The receipt wasn't voided.") as AC-0034 does with the sales constant.
- **AC-0004's branch.** After the second Save press the test waits `SETTLE_MS`, then reads whether the check step is open; if so it presses Save batch and waits `SETTLE_MS` again. Then `hold.held` must be 1. The path is recorded with a `path` annotation.
- **One side-menu list.** The file keeps one `SIDE_PAGES` list (module level), used by AC-0016 and AC-0017. The new test "AC-0016, AC-0017: the side menu links exactly the pages these checks visit" reads every link in the side menu's Primary navigation at 1280 px and expects names and hrefs equal to the list, in order.
- **AC-0040 extra head tags.** Red first: the test (now also expecting no `mobile-web-app-capable`, `apple-mobile-web-app-capable`, or `apple-mobile-web-app-status-bar-style` meta) failed with "/: no mobile-web-app-capable meta ... Expected: 0 Received: 1". Then `src/app/layout.tsx` uses `other: { "apple-mobile-web-app-title": "Meat Ops" }` in place of `appleWebApp`, with the comment updated. Green in the final run.
- **"/lb" split.** `perLb` in `src/app/production/recent-batches.tsx` returns the text unchanged when it does not end in "/lb". AC-0007 passes (production suite in the final run).
- **AC-0039 scheme.** Red first: the new Vitest case "review-nits-2026-12 AC-0039: refuses a DB_URL that is not a postgresql or postgres URL" failed with "socket://127.0.0.1:54322/tmp: expected null not to be null". Then `ownStackRefusal` refuses a `DB_URL` whose protocol (lower-cased) is not `postgresql:` or `postgres:`, after the space-or-stray-% check and before the port reads, with the message the fix specifies. Green: `postgres://` and `POSTGRES://` URLs on stack A's ports are not refused.
- **Runs.** `npx vitest run test/own-stack.test.ts test/number-text.test.ts test/invoice-data.test.ts`: 3 files, 45 tests passed. `npm run typecheck`: passed. One browser run after the last change (`review-nits`, `reports`, `home`, `production`, `shell`, `auth`, `hosting`, `receiving`, `look-floor-pages`, `look-polish-tables`, `correct`, `adjust`): 510 passed in 12.5 min.

## Build review, round 1 (2026-12-07)

- Target: the branch at 58fb546 (T1 to T9) against 13fc454. Reviewers, in parallel and read-only: adversarial-reviewer, security-reviewer (path-and-file, exceptional-conditions, and config-misconfig modules), frontend-reviewer, quality-engineer; then finding-adjudicator on the two proposed declines.
- Reports, verbatim and ignored by git, in the main folder's `.context/reviews/rn-build/`: `round1-adversarial.md` (f324242f), `round1-security.md` (4cb93601), `round1-frontend.md` (7aad2d15), `round1-quality.md` (cb2ce882), `round1-adjudication.md` (bbb03e04); short sha256 prefixes.
- Adversarial: no blocker or concern. Nit 1 (the `reports.spec.ts:60` comment cites AC-0021): declined, AC-0032's last sentence bars a comment-only edit; adjudicator refuted it (existing handling: the stock-reports Status line and both relabelled titles point to AC-0013); a follow-on above.
- Security: concern 1 (a `socket:` `DB_URL` passes the port check, since `pg` reads it as a Unix socket): accepted under AC-0039's "as `pg` does"; fixed (fix 8).
- Frontend: concern 1 (`appleWebApp` also renders `mobile-web-app-capable` and `apple-mobile-web-app-status-bar-style`): accepted, checked in `resolve-basics.js` and `metadata-elements.js`; fixed (fix 6); the T6 entry is corrected. Nit 2 (`perLb` assumes the suffix): accepted; fixed (fix 7).
- Quality: blocker 1 (AC-0011 measured stretched boxes): accepted; the text-box measure was red on the base (gaps 3 px and 33 px), and `recent-receipts.tsx` changed as plan.md's "Three-line vendor" bullet allows (fix 1). Concern 2 (the Today read restored only in a `finally`): accepted (fix 2). Nit 3 (two hold helpers, a copied refusal text): accepted within the file, `sales-page.ts` unchanged (fix 3). Nit 4 (AC-0004's instant branch): accepted (fix 4). Nit 5 (the side-menu pages listed twice by hand): accepted (fix 5). Nit 6 (the root `.env` argument is optional): declined; adjudicator refuted it (both runners pass `readRootEnv()`, plan.md chose the optional signature, AC-0043's manual QA proves the wiring, no criterion asks for a guard on a later edit).
- Docs after the fixes: the overview's `src/app/` row (the installed name through `other`; the lot number directly under its date however many lines the vendor takes), its `test/` row and `AGENTS.md` (the `postgresql://` or `postgres://` scheme refusal).

## Build review, delta round 2 (2026-12-07)

- Target: the round 1 fixes (7b83fae, a472944) and the rebase onto 23d45f0 (the merges of `src/app/facts.tsx`, `test/global-setup.ts`, and `docs/architecture/overview.md`). Reviewers, read-only and in parallel: security-reviewer, frontend-reviewer, quality-engineer. The adversarial-reviewer's round 1 held only a nit the adjudicator refuted, so it did not run again.
- Reports, verbatim and ignored by git, in the main folder's `.context/reviews/rn-build/`: `round2-security.md` (770ac224), `round2-frontend.md` (48215599), `round2-quality.md` (50e1ff0a).
- Security: clean. Its read-only replay through pg-connection-string 2.14.0 and pg 8.22.0 sent 2,851 `DB_URL` values that pass the check on stack A, half with `PGHOST` and `PGPORT` set, and every one reached 127.0.0.1 or localhost on port 54322. It also confirmed the `global-setup.ts` merge keeps the file checks first, main's location-read restore once, and the root `.env` argument.
- Frontend: clean.
- Quality: two nits, both accepted and fixed in `test/env.ts` and `test/own-stack.test.ts`. Nit 1: the scheme refusal was shown only for a folder that names no stack; a case for a stack B folder (`socket://127.0.0.1:55322/tmp`) is added. Red check: with the scheme check limited to folders that name no stack, that case failed ("socket://127.0.0.1:55322/tmp: expected null not to be null", 1 failed, 19 passed); the fault was undone. Nit 2: `URL` already gives the scheme in lower case, so the dead `.toLowerCase()` is gone and the comment says so; the allowed-scheme loop now lists `postgresql://` as well, and its comment names what it lists.

### T10: the full suite on the final tree (2026-12-07)

- AC-0030, on the branch at a472944 (rebased onto 23d45f0, with the round 1 fixes): `full-run.sh` ran the folder check (stack A free), slot fix use 4 (318,849 dead `pg_class` rows and slot lag 25,869 before; 0 and 3 after), the nudge prep (the reminder showed on attempt 1, so the suite's own build ran), then `npm test`: exit 0 after 1,760 s. Vitest: 72 files, 1,336 tests passed. Browser suite: 1,445 passed in 27.9 min, none failed or flaky.
- The round 2 nits then changed only `test/env.ts` (the dead call and a comment) and `test/own-stack.test.ts` (added cases). On that final tree: `npm run typecheck` passed. A first `npx vitest run` straight after the full run had 2 tests time out at 5,000 ms (`alerts-data.test.ts` AC-0061, `receipt-corrections.test.ts` AC-0001; 598 s in all), the Realtime slot's dead rows again. After slot fix use 5 (300,297 dead rows and lag 26,771 before; 0 and 1 after), `npx vitest run` passed: 72 files, 1,336 tests, 101 s. `npm run test:e2e -- test/e2e/shell.spec.ts`, after the folder check and the nudge prep, passed 67 tests in 1.0 min, so the browser runner's guard and its build both ran on the final `test/env.ts`.
- AC-0031 on the final branch, `git diff --name-only origin/main...HEAD` against the list: no listed file changed. AC-0032: the round 1 and round 2 fixes changed only this branch's own new tests and added cases to `test/own-stack.test.ts`; no existing test's title, steps, or assertions changed beyond the earlier read.

### Rebase onto main 8c3c631 and the full suite (2026-12-07)

- PR #84 (`lot-location-at-entry`) merged as 8c3c631 and #85 showed as conflicting, so the coordinating session asked for this rebase. Only `docs/architecture/overview.md` conflicted (on the T9 commit and the round 1 docs commit); it is main's version plus this branch's nine row edits, checked byte for byte by a script. Guarded stack A reset (the first try stopped at "Initialising schema" with "error running container: exit 1"; the retry finished and applied `20261207190448_lot_location_at_entry.sql`), then `npm run gen:types`: `src/lib/database.types.ts` unchanged; `npm run typecheck` passed. Delta round 3, adversarial-reviewer on the rebase and on #84's form changes against this branch's tests: clean (main folder `.context/reviews/rn-build/round3-adversarial.md`, 7a4249de). Full run on eada953, after the folder check, slot fix use 6, and the nudge prep: `npm test` exit 0 after 1,810 s; Vitest 73 files, 1,378 tests; browser 1,467 passed in 28.3 min, none failed or flaky.

## Close-out (2026-12-07)

PR #85 merged at 2026-12-07T20:53:28Z (14:53 in America/Chicago) as `7f9a7f0`. Each Durable Outputs row was read against `main` at `ea837c5`:

- The shell and its pages: the overview's `src/app/` row says each page's and error view's title is its heading and " - Meat Ops", the not-allowed view's is "Not allowed - Meat Ops", and `/sign-in`'s is "Sign in - Meat Ops"; every head names the installed app "Meat Ops" through the `apple-mobile-web-app-title` meta alone; a page below a menu entry marks that entry with `aria-current="true"`, drawn as the current page's link is; Menu's cards show the list price at weight 500, as the table does; and Recent receipts keeps the lot number directly under its date however many lines the vendor takes.
- The suites: the `test/` row names `number-text.test.ts`, and the `test/e2e/` row names `review-nits.spec.ts` and what it covers.
- The test guard: the `test/` row and `AGENTS.md`'s "Run two folders' tests at once" both name the new refusals, the three `supabase/` file checks before the Supabase CLI runs and the rest after it, including the `postgresql://` or `postgres://` scheme.
- The superseded criterion: `docs/specs/stock-reports/spec.md`'s `Status` line is the Durable Outputs text word for word.
- The invoice title hand-off: `docs/product/intents/customer-invoices.md` says the invoice page's title is now "Invoice - Meat Ops", from this spec, and that a title naming the invoice stays open.
- The decision record: the title form, the `aria-current="true"` mark and its look, and the card price weight are current behavior in the `src/app/` row; the guard failing closed is in the `test/` row and `AGENTS.md`; Ask's status space staying is recorded in `ask-your-data-review-nits` and `polish-tables-status-review-nits`.
- Intent closeout, as the row lists: `lot-count-and-write-off-review-nits`, `labor-cost-per-batch-review-nits`, `app-hosting-review-nits`, `ask-your-data-review-nits`, and `local-ports-review-nits` are Fulfilled, each with a Closure section and each item marked with the criteria that settled it. `sale-invoice-review-nits` (the menu marking and page titles settled, the Invoice link names dropped, the row height open), `polish-tables-status-review-nits` (the Menu card price, three-line vendor, switch test, Try again, and repeated check settled, Ask's status space decided to stay, six items open, plus the container-threshold Follow-on), and `parallel-builds-review-nits` (the three CLI forms settled, with the wider forms the guard refuses; the `AGENTS.md` other-project check open; plus the other-env-files Follow-on) stay Draft.
- Reusable learning: not captured. The project-knowledge store refused captures in earlier sessions (`staged_dual_writer`); this build's lessons went to the session memory.

The one Assumption (the order of this branch and `lot-locations`) settled when both merged; the overview rows were re-applied over `lot-locations`, `trace-lot-location`, and `lot-location-at-entry` in three rebases.

A fact from the last rebase: the first guarded `supabase db reset` on stack A after rebasing onto `8c3c631` stopped at "Initialising schema" with "error running container: exit 1"; the retry finished and applied `20261207190448_lot_location_at_entry.sql`, and a `gen:types` taken between the two was thrown away.

What the reviews set aside, and the coordinating session's (meat-ops-69) choices on the owner's delegation, 2026-12-07:

- To `stock-reports-review-nits` (Draft): the `test/e2e/reports.spec.ts:60` comment that still cites stock-reports AC-0021 (adversarial, round 1, Nit 1, refuted by the adjudicator under AC-0032); the overview's "All eleven pages" count that leaves out `/reports` (adversarial, round 1, Not checked).
- To `parallel-builds-review-nits` (Draft): the network check's port, which is the `DB_URL`'s own and not `pg`'s last `port` parameter, and whether the Supabase CLI echoes another env file's text when it cannot parse it (security, round 1, Not checked).
- To `polish-tables-status-review-nits` (Draft): AC-0020's Try again press racing PostgREST's schema cache reload, possible and not observed (quality, round 1, Not checked).
- To `sale-invoice-review-nits` (Draft): how a screen reader announces the new page titles on a client navigation, and how it reads the "/lb" piece, both reported and not measured (frontend, round 1, Not checked).
- To `local-stack-catalog-bloat` (Draft), as a dated sighting: the two Vitest timeouts with 300,297 dead `pg_class` rows after a full run, and the base run's two failures with 189,899.
- Already at home: the Next.js 16.4.2 agent check that stops every other `next build` is line 16 of `docs/product/intents/next-advisory-upgrade.md` (from PR #81), so it gets no new entry.
- Left with no follow-on: the list reporter does not print AC-0004's path annotation, and with today's `submit` guard the check step does not reopen; at 1280 px with 20 px text the Stock and prices card is one column, as the container threshold intends; `measureCells` in `test/e2e/look-checks.ts` still reads the first text node's first word, which holds with the "/lb" piece.

`docs/lifecycle/review-nits-2026-12.json` enrols the spec as `cool-30-days`, review on 2027-01-06.

The build folder `../meat-ops-review-nits` holds nothing this ledger cites: the review reports are in the main folder's ignored `.context/reviews/rn-build/` (with the spec-stage ones in `.context/reviews/rn-spec/`), which stay until the day-30 review. The coordinating session chose to remove the build folder once this close-out merges.
