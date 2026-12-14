# Plan: phone-date-fields

- **Spec:** [`spec.md`](spec.md)
- **Status:** Executing <!-- Drafting | Approved | Executing | Done -->
- **Repository anchors:** `src/app/form-parts.ts` (`SELECT_BOX` already carries `appearance-none`, and the dropdowns fit on the phone; `DATE_BOX` is the one class list every date box uses); `test/e2e/look-polish-forms.spec.ts` (`iconReads`, `expectIcons`, and `expectNoBrowserIcon`, the existing date-box look tests, which read computed style the same way) and `test/e2e/a11y.ts` (the 320 px scroll-width and 44 px control checks); `docs/architecture/overview.md` (the `src/app` row's `DATE_BOX` text and the `test/e2e` row's file list). Deviation: the iOS proof runs outside the browser suite, in Safari on the Xcode iOS 18.6 Simulator, because no engine the suite runs draws iOS's form controls.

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
> attempt is open.

## Approach

The ledger's "Cause probe" shows, on Safari in the iOS 18.6 Simulator, that Safari sizes a date box that keeps the browser's own drawing, and that `DATE_BOX` keeps it. On the five pages it copied, the simulator shows a smaller form of what the phone showed (18 px past the column, against at least 45 to 50, and a sideways scroll on `/reports` only), so the phone's own iOS stays an assumption the developer's phone check settles. The fix adds two utility classes to `DATE_BOX`, updates the comment above it and two parts of the overview's rows, and adds one browser-suite file.

The order is evidence first. T1 captures the parent commit's pages and runs the simulator check on them, so the "before" is recorded on `47d4c44` itself. T2 writes the suite file and shows its stand-in check red. T3 makes the change. T4 reruns the simulator check and runs the desktop pixel check on the fixed build. T5 runs the gates.

The riskiest part is what no check here reaches: the phone's own iOS, and a real tap. The spec's Assumptions name both, and the developer's phone check after the deploy settles them.

## Constraints

- The spec's Agent Rules, and `AGENTS.md` hard rules 4 and 5 (no em dashes; `type(scope): description` commits).
- polish-forms-alerts AC-0007 and AC-0008 and search-filters AC-0040 still hold: the drawn calendar icon, 12 px and 40 px of padding, at least 156 px of width, no browser icon showing, and a press on the icon opening the browser's picker.
- Tailwind reads class names from `form-parts.ts` as written, so each class stays a whole literal (the file's own comment).

## Construction tests

**Integration tests:** none beyond per-task tests.
**Manual verification:** the developer's phone check after the deploy (spec Testing Strategy). It is outside this plan's tasks.

## Durable-output map

| Durable output | Tasks | Implementation evidence | Closeout evidence |
| --- | --- | --- | --- |
| Shared control styles: `src/app/form-parts.ts` | T3 | AC-0001 to AC-0007 | `DATE_BOX` and its comment on `main` |
| Regression tests: `test/e2e/phone-date-fields.spec.ts` | T2 | AC-0005 red in T2; AC-0005 and AC-0006 green in T3 and T5 | The file on `main` |
| Current architecture: `docs/architecture/overview.md` | T3 | The PR diff | Both parts read against `main` |
| Execution record: the verification ledger | T1, T2, T4, T5 | The ledger's entries | The phone check added at closeout |
| Lifecycle closeout | none | none | `docs/lifecycle/phone-date-fields.json` |

## Design (LLD)

### Design decisions

- **`appearance-none` on `DATE_BOX`.** In Safari on the iOS 18.6 Simulator, a date box that keeps the browser's own drawing computes a `min-height` of 29 px and a `min-width` of 102 px whatever the page sets (the app's base rule sets `min-height: 44px`, and an added `min-width: 0` changed nothing), and draws 18 px wider than its computed width (331 px computed, 349 px drawn), with 40 px or 12 px of right padding alike. With `appearance: none` it computes 44 px and 0 and draws exactly its column's width. Rejected, each measured with no effect: `min-width: 0`; dropping the `.date-box::-webkit-calendar-picker-indicator` rule; less right padding. `SELECT_BOX` already has `appearance-none`, and the phone screenshots show the dropdowns fitting. Rests on: the extra width and the short height come from the drawing iOS gives a box that keeps its appearance. Traces to AC-0001 to AC-0003, AC-0005. Owned by T3.
- **`content-center` on `DATE_BOX`.** Without the browser's drawing, iOS Safari puts the date at the top of the 44 px box. `align-content: center` centers it with no fixed size, so it follows the text size. Rejected: `padding-block: 9px` on the box, and `line-height: 42px` on `::-webkit-date-and-time-value`; both centered the date on the simulator, but both tie the rule to the 44 px height and the 1 px border. Rests on: Safari applies `align-content` to a block box, which it does from Safari 17.4, and iOS 18.6 did (spec Assumptions). Traces to AC-0004, AC-0005. Owned by T3.
- **Desktop unchanged.** In Chromium launched with `--disable-partial-raster` and in Playwright's WebKit, the probe found every date box byte-identical with and without both rules, and Chromium's picker still opens on a press at the drawn icon. Without that flag, Chromium's shots of a box holding a date differ between two shots in a row with nothing changed. Traces to AC-0006, AC-0007.
- **The comment above `DATE_BOX`.** It gains one sentence of why: iOS Safari sizes a date box that keeps the browser's own drawing by its own minimum height and extra width, past `w-full` and the 44 px floor, so the box drops that drawing, as a dropdown does, and centers its date. Owned by T3.

### Component / module decomposition

- `src/app/form-parts.ts`: `DATE_BOX` becomes `"date-box block w-full appearance-none content-center rounded-control border border-field-border bg-surface pl-3 pr-10 text-base text-ink"`. Every date box already uses it, so no other component changes.
- `docs/architecture/overview.md`: in the `src/app` row, "`DATE_BOX`: 12 px of left padding and 40 px of right padding" also names `appearance-none` and `content-center`, with the reason in one clause; the sentence's list of date boxes is left as it is. The `test/e2e` row's file list gains `phone-date-fields.spec.ts`.
- `test/e2e/phone-date-fields.spec.ts`: new. Its page setups reuse the suite's existing page objects and seeding (`implementation-discovered`: the helpers the look and list-search specs use to open each form, choose a product, open `/reports`, and seed and open a draft's review; required outcome, each page and state the spec names; verification, the date-box count per page below).

### Behavior & rules

The capture, the simulator check, and the desktop check, used in T1 and T4. Their scripts live in the session scratch folder and are never committed.

- **Device.** The spare iPhone 16 simulator, device `98874092-6A7A-46CF-9B85-E727D39E0BE9` (iOS 18.6), booted headless with `xcrun simctl boot`. Every `xcrun simctl` command names that identifier, never `booted`: other simulators are booted on this Mac by others.
- **Capture.** A Playwright run in this folder, on stack A, under a scratch config that takes the repository's `playwright.config.ts` and changes only where tests are found: its load-time guards, its web server and that server's environment, its global setup, and its sign-in project all still apply (`implementation-discovered`: how the scratch config points the global setup and the web server's working folder back at this folder, and finds both the repository's `auth.setup.ts` and the scratch capture test; required outcome, the suite's own app build and signed-in operator session; verification, the capture's page counts). For each page and state the spec names, the capture test seeds the state with the suite's helpers, waits for the page to settle, and saves `page.content()` with every `<script>` removed and the stylesheet link pointing to a copy of the build's CSS, named for that run and recorded with its SHA-256. The expected date boxes per copy: `/production` 1, `/production` with a product 2, `/sales` 2, `/trace` 1, `/receiving` 1, `/receiving` with a product 2, `/reports` 2, the draft's review 1 per line. A copy whose count differs stops the capture.
- **Faithfulness.** Before a copy is used, the measurement below, in Playwright's Chromium and WebKit at the "iPhone 16" profile, gives the same size for each date box and for its column, and the same scroll width, on the copy as on the live page in the same state.
- **Measurement.** A small script in each copy reads, after load, each date box's box, its column's box, its computed `appearance`, `min-width`, `min-height`, and `align-content`, the document's scroll width, and the address of each stylesheet the page loaded, and posts them to a probe server on `127.0.0.1:3901` that serves the copies with `Cache-Control: no-store` and appends each post to a results file. A result whose stylesheet address is not the run's own does not count.
- **Simulator.** `xcrun simctl openurl` opens each copy in Safari on the device; `xcrun simctl io screenshot` saves the screen for AC-0004 and the ledger. AC-0004 finds each box's top border by the field-border color and the first row of dark text pixels inside it, as the ledger's probe reading did.
- **Desktop.** For AC-0007, each copy is opened in Chromium (launched with `--disable-partial-raster`) and in Playwright's WebKit at each width, with a viewport tall enough that no box scrolls. Each date box is shot, then shot again after a style element sets every date box to `appearance:auto;align-content:normal`, both as shown and with the browser's own calendar icon made opaque.

### Quality attributes (NFRs)

- Accessibility: the 44 px minimum and the focus ring are unchanged (`npm test`'s per-state checks); the box's label and name are unchanged.

## Tasks

### T1: The parent commit fails the simulator criteria

**Depends on:** none

**Tests:** (goal-based, the actual iOS surface: the capture and the simulator check on `47d4c44`'s build; artifact, ledger entries)
- Expected: AC-0001, AC-0002, and AC-0004 fail on every box they read, and AC-0003 fails on `/reports`. The three states the probe did not copy are recorded as found.

**Approach:**
- Before any code edit, so the copies hold the parent's markup and stylesheet. The capture runs the suite's global setup, which resets stack A, so the folder check comes first.

**Done when:** the ledger records, on `47d4c44`, the capture's box counts and stylesheet SHA-256, the faithfulness check matching on every page and state, each box's simulator readings against AC-0001 to AC-0003 with the stylesheet each result loaded, and the AC-0004 reading.

### T2: The new suite file runs, and AC-0005 fails on the parent's styles

**Depends on:** T1

**Tests:** (TDD in the Playwright browser suite, red first)
- AC-0005: each page and state's date boxes, counted as the capture counts them, each with computed `appearance` `none` and `align-content` `center`.
- AC-0006: at 1280 px, a mouse press at the center of each date box's drawn calendar icon, then the box matches `:open`; Escape closes it before the next box.

**Done when:** `npm run test:e2e -- test/e2e/phone-date-fields.spec.ts` fails only on AC-0005's `appearance` and `align-content` reads, and AC-0006 passes; the ledger records the output.

### T3: `DATE_BOX` carries both classes, and the overview says so

**Depends on:** T2

**Tests:** (TDD in the Playwright browser suite, the green step for T2's file)
- AC-0005 and AC-0006.

**Done when:** `DATE_BOX`, its comment, and the overview's two parts match the Design, and `npm run test:e2e -- test/e2e/phone-date-fields.spec.ts` passes.

### T4: The fixed build passes the simulator and desktop criteria

**Depends on:** T3

**Tests:** (goal-based, the actual iOS surface and a desktop screenshot comparison, on this change's build; artifact, ledger entries)
- AC-0001 to AC-0004, by the T1 capture and simulator check.
- AC-0007.

**Done when:** the ledger records, on this change, the capture's box counts and stylesheet SHA-256, the faithfulness check matching on every page and state, every box passing AC-0001 and AC-0002 and every page passing AC-0003 with the stylesheet each result loaded, the AC-0004 reading within 3 screenshot pixels, and every AC-0007 shot identical, recorded as N of N; and the spare simulator is shut down.

### T5: The gates pass

**Depends on:** T3, T4

**Tests:** (gates by exit status)
- AC-0008: `npm test`, after the folder check.
- AC-0009: `npm run typecheck`.

**Done when:** both exit 0, and the ledger records the counts and run time.

## Rollout

- **Delivery:** with the next deploy of `main`, by "Later deploys" in the overview: the developer deploys from the dashboard and reruns the live checks, then the phone check in the spec's Testing Strategy. No migration, setting, or variable changes.
- **Rollback:** revert the commit that changes `DATE_BOX` and redeploy; nothing is stored.
- **Deployment sequencing:** none.

## Risks

- The phone's own iOS may size the box differently from iOS 18.6 (spec Assumptions). The phone check finds it.
- The capture resets stack A through the suite's global setup, so it waits for the folder check like a test run.
- A full `npm test` on stack A has needed the Realtime slot fix for catalog bloat in recent builds; that fix runs only with the coordinating session's approval for this build.

## Changelog

- 2026-12-14: spec and plan approved by the coordinating session (meat-ops-69) on the owner's delegation, after checking the hashes spec `e7dc1ecc`, plan `daee0cd8`, and ledger `befa220e`. The same session gave standing approval for this build to run the stack A Realtime slot fix before each full `npm test`, after the folder check, with each use recorded in the ledger.

