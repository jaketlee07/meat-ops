# Spec: phone-date-fields

- **Status:** Implementing <!-- Draft | Approved | Implementing | Shipped | Archived -->
- **Owner:** jaketlee07
- **Plan:** [`plan.md`](plan.md)
- **Constrained by:** the developer's report of 2026-12-14, relayed by the coordinating session (meat-ops-69) on the owner's delegation, with its scope: the date boxes and the sideways scroll they cause, on every page that has one, and nothing else; the date-box criteria of [`docs/specs/polish-forms-alerts/spec.md`](../polish-forms-alerts/spec.md) (AC-0007 and AC-0008: the drawn calendar icon, no browser icon showing, and a press on the icon opening the browser's picker) and [`docs/specs/search-filters/spec.md`](../search-filters/spec.md) (AC-0040), which still hold; the phone-width checks every page state runs in `test/e2e/a11y.ts` (no scroll width over 320 px, every control at least 44 px); `AGENTS.md` hard rules and "Build and test commands" (the folder check before a build, a test run, or a reset; stack A for a folder with no `supabase/.env`)
- **Brief:** none
- **Discovery:** none
- **Contract:** none (no published interface changes)
- **Shape:** ui
- **Risk triggers:** none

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

The developer gets date boxes that fit on an iPhone: in Safari on iOS, each date box stays inside its card, stands as tall as the text boxes beside it with its date centered, and no page scrolls sideways because of one. In Chrome and in desktop WebKit the date boxes look the same as before, and a press on the calendar icon still opens Chrome's date picker.

## What Changes

- Every date box drops the browser's own control drawing and centers its date: `DATE_BOX` in `src/app/form-parts.ts` gains `appearance-none` and `content-center`, so iOS Safari sizes it by the page's width and 44 px height instead of its own. The ten date boxes are Receiving's Received date, Production's Production date, Sales' Sale date, the Recent lists' "Received on", "Produced on", and "Sold on", Trace's raw lot finder Received date, `/reports`' From and To, and each line's Received date in an invoice draft's review.
- `test/e2e/phone-date-fields.spec.ts` checks every date box in the browser suite.
- `docs/architecture/overview.md` says what `DATE_BOX` holds and why, and lists the new test file.

## Durable Outputs

This spec, its plan, and its verification ledger are kept under `docs/specs/phone-date-fields/`. At closeout, the documents below hold every lasting fact, and the folder cools through `close-work`.

| Semantic role | Applicability | Destination | Owner | Expected evidence | Closeout condition |
| --- | --- | --- | --- | --- | --- |
| Shared control styles | The fix is one class list that every date box uses. | `src/app/form-parts.ts`: `DATE_BOX` and the comment above it | `work-loop` | AC-0001 to AC-0007 | `close-work` finds `appearance-none` and `content-center` in `DATE_BOX` on `main`, and the comment saying iOS Safari sizes a date box that keeps its own drawing. |
| Regression tests | The browser suite runs Chromium only, so it pins the style that keeps iOS from sizing the box and centers its date, and the press that opens the desktop picker. | `test/e2e/phone-date-fields.spec.ts` | `work-loop` | AC-0005 and AC-0006 in a green `npm test` | `close-work` finds the file on `main`. |
| Current architecture | The `src/app` row describes `DATE_BOX`, and the `test/e2e` row lists every spec file. | `docs/architecture/overview.md`: the `src/app` row's `DATE_BOX` parenthetical and the `test/e2e` row's file list | `work-loop` | The PR diff | `close-work` reads both against `form-parts.ts` and the test folder on `main`. |
| Execution record | The iPhone proof is outside the browser suite: the simulator runs, the desktop pixel check, and the developer's phone check after the deploy. | `docs/specs/phone-date-fields/notes/verification-ledger.md` | `work-loop`, then `close-work` for the phone check | AC-0001 to AC-0004 on the parent commit (before) and on this change (after); AC-0007 on this change | `close-work` adds the developer's phone check after the deploy, listing each item the Testing Strategy names with its result, and for each item left out the Testing Strategy's reason. Closeout waits until every item not left out passes on the phone. A failed item keeps closeout waiting until a later fix passes it on the phone. |
| Lifecycle closeout | Delivered work is recorded when it ships. | `docs/lifecycle/phone-date-fields.json` | `close-work` | None | `close-work` records the spec as delivered. |
| User documentation, release history, and agent guidance | None. No page text, label, message, command, or agent rule changes, and the app has no version. | None | None | None | None |

## Agent Rules

The three-tier guard that keeps an implementing agent inside the lines.
*Always do* applies without asking; *Ask first* requires human sign-off
before proceeding; *Never do* is a hard rule, even under time pressure.
A syscall, flag, helper name, or exact write order is mechanism that belongs in
the plan's `## Design (LLD)`, not here.

### Always do

- Follow the `AGENTS.md` hard rules, and run its folder check before every build, test run, and reset.
- Run this folder on stack A only: no `supabase/.env`.
- Drive only the spare iPhone 16 simulator this work booted, named by its device identifier in every command, and shut it down when the work ends.
- In the ledger's entries for AC-0001 to AC-0004 and in the PR description, say that the simulator runs iOS 18.6 and shows a smaller form of the defect, and that the developer's phone check after the deploy is the proof on the phone's own iOS.

### Ask first

- Any change to a file that git does not ignore, outside `src/app/form-parts.ts`, `test/e2e/phone-date-fields.spec.ts`, `docs/architecture/overview.md`, and this spec's folder.
- Any change to `src/app/globals.css`, or to the classes of any control that is not a date box.
- Any change to a date box's classes beyond adding `appearance-none` and `content-center`.

### Never do

- No change to the hosted project, the Vercel project, or a deployment.
- No `xcrun simctl` command that erases, deletes, or creates a simulator device.

## Testing Strategy

- **Goal-based checks in Safari on the iOS 18.6 Simulator, recorded in the verification ledger (AC-0001 to AC-0004).** The browser suite runs Desktop Chrome, and Playwright's WebKit at an iPhone profile does not draw iOS's form controls: on the unfixed app it shows every date box 44 px tall and inside its column. On the five pages the cause probe copied (`/production`, `/sales`, `/trace`, `/receiving`, and `/reports`), Safari on the Xcode iOS 18.6 Simulator shows a smaller form of the defect than the phone did: each of their seven date boxes 18 px past its column and 31 px tall, and a sideways scroll on `/reports` only (395 px). The check opens a script-free copy of each page's signed-in markup in Safari on the simulator, with the run's own built stylesheet, and reads each box's size and the page's width from the page itself. It runs on the parent commit's markup and stylesheet and on this change's. On the parent, AC-0001, AC-0002, and AC-0004 are expected to fail and AC-0003 to fail on `/reports`; the runs record what each page and state shows, the three states the probe did not copy included. Only the developer's phone check can show that the sideways scroll they saw on `/production`, `/sales`, and `/trace` is gone.
- **Goal-based checks in the browser suite (AC-0005, AC-0006), run by `npm test`.** AC-0005 is a stand-in: Chromium draws a date box the same with or without these two rules, so it reads the computed style that takes the box out of iOS's sizing and the centering the plan's design chose. AC-0006 keeps the desktop picker working.
- **Goal-based check of the desktop look, recorded in the verification ledger (AC-0007).** A screenshot comparison in Chromium and Playwright's WebKit.
- **Gates by exit status (AC-0008, AC-0009).** `npm test` includes every existing date-box look test and the phone-width checks.
- **The phone check after the deploy, outside this spec's criteria.** After the merge, the developer deploys `main` and reruns the live checks by "Later deploys" in `docs/architecture/overview.md`. Then, signed in on the iPhone, they open `/production`, `/sales`, `/trace`, `/receiving`, and `/reports`; `/production` with a product chosen, which is left out when the hosted project holds no active finished product; and `/receiving` with a product chosen, which is left out when it holds no active raw product. For each date box they confirm that it stays inside its card, is as tall as the boxes beside it, shows its date centered, and opens the date picker when tapped, and that no page scrolls sideways. An invoice draft's review is left out: reaching one on the hosted app means reading an invoice with the model into the hosted database, and its box uses the same `DATE_BOX` that AC-0001 to AC-0004 check on the simulator. `close-work` records the result as the Durable Outputs execution-record row says.

## Acceptance Criteria

The pages and states the simulator criteria read: `/production`; `/production` with a product chosen (Production date and "Produced on"); `/sales` (Sale date and "Sold on"); `/trace` (Received date); `/receiving`; `/receiving` with a product chosen (Received date and "Received on"); `/reports` (From and To); and an invoice draft's review (each line's Received date). A date box's column is the parent of the `IconBox` that holds it.

### In Safari on the iOS 18.6 Simulator

Each on the iPhone 16 simulator (393 px wide), for a script-free copy of each page and state above that loads the run's own built stylesheet.

- [ ] **AC-0001.** Every date box's right edge is at or left of its column's right edge.
- [ ] **AC-0002.** Every date box is between 43.5 and 44.5 px tall.
- [ ] **AC-0003.** The page's scroll width is 393 px.
- [ ] **AC-0004.** On `/sales`, the top of the Sale date's text is within 1 CSS px (3 screenshot pixels) of the top of the Customer dropdown's text, each measured from the top edge of its own box in the simulator's screenshot.

### In the browser suite

- [ ] **AC-0005.** On each page and state above, every date box's computed `appearance` is `none` and its computed `align-content` is `center`.
- [ ] **AC-0006.** At 1280 px, on each page and state above, a mouse press at the center of each date box's drawn calendar icon opens the browser's date picker: the date box then matches `:open`.

### On desktop

- [ ] **AC-0007.** In Chromium launched with `--disable-partial-raster`, and in Playwright's WebKit, at 320, 390, and 1280 px, on a copy of each page and state above from this change, setting every date box back to `appearance:auto;align-content:normal` in the page changes no pixel of any date box, as shown and with the browser's own calendar icon made opaque.

### Gates

- [ ] **AC-0008.** `npm test` passes.
- [ ] **AC-0009.** `npm run typecheck` exits 0.

## Follow-ons

none

## Assumptions

- The phone's own iOS: the developer's Safari shows a floating toolbar that iOS 18.6 does not, and its date boxes stuck out at least 45 to 50 px, against 18 px on the simulator. This Mac's Xcode 16.4 has only the iOS 18.6 simulator. Default: the fix works the same there, because it removes the browser's own drawing, which is what iOS sizes. If wrong: the phone check fails, and the next step is a probe on that iOS version. Settled by: the developer's phone check.
- A tap still opens the iOS date picker on a date box without the browser's own drawing. No tap can be scripted on the simulator here. Default: yes, because the picker belongs to the date input, not to its drawing. If wrong: the phone check fails, and the fix needs another way to size the box. Settled by: the developer's phone check.
- The business owner's phone runs iOS 17.4 or later, whose Safari centers a block box's content with `align-content`. The developer's phone runs a newer iOS, the one with the floating toolbar. Default: yes. If wrong: on that phone the box fits and is 44 px tall, but its date sits at the top, and the fallback is the `padding-block` centering the plan rejected. Settled by: a check of that phone at hand-over, as the coordinating session decided on the owner's delegation on 2026-12-14.
