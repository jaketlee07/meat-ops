# Verification ledger: phone-date-fields

Execution observations for [`../spec.md`](../spec.md) and [`../plan.md`](../plan.md).
Review reports are kept in this folder's ignored `.context/reviews/`.

## Start (2026-12-14)

- The developer reported the date boxes on 2026-12-14, signed in at the hosted app in Safari on an iPhone, with three screenshots of `/production`, `/sales`, and `/trace`. The coordinating session (meat-ops-69) started this build on the owner's delegation that day.
- Base: `47d4c44` (origin/main) on branch `fix/phone-date-fields`, in the worktree `../meat-ops-phone-date-fields`, on stack A (no `supabase/.env`). The `AGENTS.md` folder check listed no folder. `check-base-freshness.py` returned `ok`. `dispatch.py` listed `docs/specs/app-online/spec.md` as active, which does not touch the date boxes, and nothing ready or blocked.
- Route: `bug-fix`, then the session loop at light depth. No risk trigger fires: one shared class list, one new test file, and two overview rows change, and the cause probe below grounds the design.

## The developer's screenshots

Read from the three screenshots (1206 x 2622 pixels, 3 pixels per CSS px, so 402 CSS px wide):

- `/production`: the Production date box starts at the form's left edge and runs past the card's right edge to the screen's edge, at least 45 CSS px past the text boxes' right edge. It is about 29 CSS px tall; the text boxes are about 41.
- `/sales`: the Sale date box runs at least 50 CSS px past its column. The Recent sales "Sold on" box runs under the Search button, which shows only "arch". The blue top bar stops short of the screen's right edge.
- `/trace`: the page is scrolled sideways: the menu button and the cards' left edges are cut off, and the Received date box runs to the screen's edge.
- Safari's toolbar floats at the bottom with separate back and menu buttons, a layout iOS 18.6 does not have. The phone's iOS version is not recorded.

## Cause probe (2026-12-14)

Scripts and copies are in the session scratch folder, outside the repository. The app was built from `47d4c44` in this folder (`npm run build`, exit 0) and served by `npm run start` on `127.0.0.1:3000`, signed in as the suite's test operator on stack A.

### Playwright's WebKit does not show the defect

- `npx playwright install webkit` installed WebKit 27.2 (`webkit-2370`) beside the suite's Chromium. Playwright's WebKit kept no cookie from signing in over `http://127.0.0.1`, so the probe signed in through Chromium and gave WebKit those cookies without the Secure flag.
- With Playwright's "iPhone 16 Pro" profile (402 px, mobile, touch), on `/production`, `/sales`, `/trace`, `/receiving`, and `/reports`: every date box drew 44 px tall and exactly its column's width (340 px for a full-width box, 262 px for "Sold on", 179 px for From and To), with computed `appearance` `auto`, `min-width` `0px`, and `min-height` `44px`, and every scroll width was 402. Chromium 156.0.8078.4 at the same profile gave the same numbers.

### Safari on the iOS Simulator shows it

- Xcode 16.4 offers one iOS runtime, iOS 18.6 (22G86). An iPhone 16 Pro simulator was already booted, not by this work, and was left alone. This work booted the spare iPhone 16 (393 px wide, device `98874092-6A7A-46CF-9B85-E727D39E0BE9`) headless, and every `xcrun simctl` command named that device. By the end of the probe an iPhone SE (3rd generation) simulator was booted too, not by this work. Its Safari's user agent ends `Version/18.6 Mobile/15E148 Safari/604.1`.
- The copies: each page's signed-in DOM, saved from Chromium with every `<script>` removed and a link to the build's stylesheet, plus a measuring script that posts each date box's box, its column's box (the `IconBox` parent's parent), its computed style, and the page's scroll width. In Playwright's Chromium and WebKit at "iPhone 16 Pro", the copies gave the same numbers as the live pages above.
- On `47d4c44`'s stylesheet, in the simulator:

| Page | Date box | Drawn (w x h) | Column | Past the column |
| --- | --- | ---: | ---: | ---: |
| `/production` | Production date | 349 x 31 | 331 | 18 |
| `/sales` | Sale date | 349 x 31 | 331 | 18 |
| `/sales` | Sold on | 271 x 31 | 253 | 18 |
| `/trace` | Received date | 349 x 31 | 331 | 18 |
| `/receiving` | Received date | 349 x 31 | 331 | 18 |
| `/reports` | From | 379 x 31 | 361 | 18 |
| `/reports` | To | 237.9 x 31 | 219.9 | 18 |

- Every box computed `appearance` `auto`, `min-width` `102px`, `min-height` `29px`, and a `width` equal to its column (331 px on `/production`), against the app's base rule of `min-height: 44px`. The text boxes drew 44 px tall. `/reports` scrolled to 395 px; the other pages stayed at 393. The `/sales` screenshot shows the "Sold on" box running under the Search button, as on the phone.

### One rule changes it

Each candidate added to the same copies, in the simulator:

| Candidate | Every box | Computed min-width, min-height |
| --- | --- | --- |
| The stylesheet without the `.date-box::-webkit-calendar-picker-indicator` rule | 18 px past, 31 px tall | 102px, 29px |
| `.date-box{min-width:0}` | 18 px past, 31 px tall | 102px, 29px |
| `.date-box{padding-right:12px}` | 18 px past, 31 px tall | 102px, 29px |
| `.date-box{-webkit-appearance:none;appearance:none}` | exactly its column, 44 px tall | 0px, 44px |
| `.date-box{appearance:none}` (Tailwind's `appearance-none`) | exactly its column, 44 px tall | 0px, 44px |

- With `appearance: none` every scroll width was 393, `/reports` included, and the "Sold on" box sat beside the Search button with the row's gap.
- With `appearance: none` alone, the date sat at the top of its 44 px box. Each of these centered it level with the Customer dropdown's text on `/sales`, judged from the screenshots: `align-content: center` on the box; `padding-block: 9px` on the box; `line-height: 42px` on `.date-box::-webkit-date-and-time-value`. With `appearance:none;align-content:center`, all seven boxes above drew exactly their column's width and 44 px tall.
- A pixel reading of the `/sales` copy's simulator screenshot (3 screenshot pixels per CSS px), finding each box's top and bottom borders by the field-border color and the first row of dark text pixels inside it: on `47d4c44`'s stylesheet, the Customer dropdown's text starts 50 screenshot pixels below its box's top edge and the Sale date's 23 (the boxes 44.0 and 31.0 CSS px tall); with `appearance:none;align-content:center` added, both start 50 below, both boxes 44.0 CSS px tall.
- `SELECT_BOX` already carries `appearance-none`; the Customer dropdown fits its column on the phone and on the simulator.

### Desktop browsers

- On the five copies, in Chromium and Playwright's WebKit at 320, 390, and 1280 px (viewport 3000 px tall, so no box scrolls), the rule `.date-box{appearance:none;align-content:center}` was added and removed in the same page, and each date box was shot as shown and with the browser's own calendar icon made opaque. 69 of 84 shots were byte-identical with and without the rule. The other 15 are Chromium shots of boxes holding a date. In the same run, 14 of them differed between two shots in a row with nothing changed, and the 15th differed from its shot with the rule by the same amount: 11 pixels, by at most 1 of 255 (on `/reports` at 1280 px, by at most 26), the same between repeated shots and with the rule. A no-op rule gave the same 69, and all 15 others differed between two shots in a row.
- With Chromium launched with `--disable-partial-raster`, the same check gave 84 of 84 byte-identical shots for a no-op rule and 84 of 84 for `.date-box{appearance:none;align-content:center}`. Launched with `--disable-gpu` alone (70 identical) or `--disable-lcd-text` alone (69), the differences between two shots in a row stayed.
- At 1280 px in Chromium, headless and headed, a mouse press at the center of the drawn calendar icon made the Production date match `:open` with and without the rule, and a press on its date text did not.
- Git: `DATE_BOX` and the `.date-box` rule came in together in `ee6bedd` (2026-11-09, polish-forms-alerts).

## T1: the parent commit fails the simulator criteria (2026-12-14)

The simulator runs iOS 18.6 and shows a smaller form of the defect than the developer's phone. The developer's phone check after the deploy is the proof on the phone's own iOS.

- **Capture.** A scratch config in the gitignored `.context/capture/` folder takes `playwright.config.ts` whole and changes only where tests are found. The run passed 10 of 10 in 28.5 s: the two sign-ins and the eight page states, on a build of `47d4c44`'s `src/` made with the approved spec and plan (`034b747`) in the folder. Date boxes per copy, as expected: `/production` 1, `/production` with a product 2, `/sales` 2, `/trace` 1, `/receiving` 1, `/receiving` with a product 2, `/reports` 2, the draft's review 1 (one line). That is 12 readings of the 10 date boxes, because the Production date and the Received date each show in two states.
- **Stylesheet.** That build's one stylesheet, `0my29_zwh3jig.css`, SHA-256 `aa8ac45e3fa75dc76c526119c00339d0ea21cb480cf72329ff5511b2ff15c671`, served to every copy as `/before/app-before-aa8ac45e.css`. It is not the parent's own stylesheet byte for byte. It is the probe's copy of the parent's own build (SHA-256 `ca2ba1fa21ae68a7a1cbdea55df4e70b9c9a09368c7851296dfc77e0df4fc4c1`, 81,092 bytes) plus one 37-byte rule, `.content-center{align-content:center}`, and nothing else. At this build only the spec and plan named `content-center` (`git grep` on `034b747`), and Tailwind's automatic source detection reads class names from files outside `src/` too (`globals.css` names no `@source`). No T1 copy's markup uses that class, so the rule draws nothing and the T1 readings are the parent's.
- **Faithfulness.** 16 of 16 match: each of the 8 copies in Chromium and in Playwright's WebKit at the "iPhone 16" profile gives the same size for each date box and its column, and the same scroll width (393), as the live page in the same state. Every copy loaded only its run's stylesheet.
- **Simulator.** Safari 18.6 on the spare iPhone 16 (`98874092-6A7A-46CF-9B85-E727D39E0BE9`) opened each copy, and every result loaded only `/before/app-before-aa8ac45e.css`. Every one of the 12 readings computed `appearance: auto`, `min-width: 102px`, `min-height: 29px`, and `align-content: normal`.

| Page and state | Date boxes | Right edge past the column | Height | Scroll width |
| --- | --- | ---: | ---: | ---: |
| `/production` | Production date | 18 px | 31 px | 393 |
| `/production` with a product | Production date, "Produced on" | 18 px each | 31 px each | 393 |
| `/sales` | Sale date, "Sold on" | 18 px each | 31 px each | 393 |
| `/trace` | Received date | 18 px | 31 px | 393 |
| `/receiving` | Received date | 18 px | 31 px | 393 |
| `/receiving` with a product | Received date, "Received on" | 18 px each | 31 px each | 393 |
| `/reports` | From, To | 18 px each | 31 px each | 395 |
| A draft's review | the line's Received date | 18 px | 31 px | 393 |

- **AC-0001** fails on all 12 readings. **AC-0002** fails on all 12. **AC-0003** fails on `/reports` and passes on the other seven.
- **AC-0004** fails. In the `/sales` screenshot, the Customer dropdown's text starts 50 screenshot pixels below its box's top edge (a 44.0 CSS px box), and the Sale date's text 23 below its own (a 31.0 CSS px box): 27 apart, against a bar of 3.

## T2: the new suite file fails only on AC-0005 (2026-12-14)

- `npm run test:e2e -- test/e2e/phone-date-fields.spec.ts` on the parent's `src/`: 10 passed and 8 failed in 18.0 s. The 10 are the two sign-ins and the eight AC-0006 tests. A press at the center of each drawn calendar icon at 1280 px made its date box match `:open`, and Escape closed it.
- The 8 failures are the eight AC-0005 tests. Each differs from the expected list only in `appearance` (`auto`, not `none`) and `align-content` (`normal`, not `center`), on all 12 readings. Every date box's id and order matched.
- `npm run typecheck` exits 0.

## T3: `DATE_BOX` carries both classes (2026-12-14)

- `DATE_BOX` gains `appearance-none` and `content-center`, and its comment says why. The overview's `DATE_BOX` text and its `test/e2e` file list are updated.
- `npm run test:e2e -- test/e2e/phone-date-fields.spec.ts`: 18 passed in 12.1 s, the two sign-ins and all eight AC-0005 and eight AC-0006 tests.

## T4: the fixed build passes the simulator and desktop criteria (2026-12-14)

The simulator runs iOS 18.6 and shows a smaller form of the defect than the developer's phone. The developer's phone check after the deploy is the proof on the phone's own iOS.

- **Capture.** The same scratch config passed 10 of 10 in 26.1 s on this change's build, with the same box counts per copy as T1: 12 readings of the 10 date boxes. Every copy's markup carries `appearance-none content-center` in each date box's class list.
- **Stylesheet.** `0my29_zwh3jig.css`, SHA-256 `aa8ac45e3fa75dc76c526119c00339d0ea21cb480cf72329ff5511b2ff15c671`, served as `/after/app-after-aa8ac45e.css`. It is byte-identical to T1's: T1's build already held `.content-center` (T1, Stylesheet), and `.appearance-none` comes from `SELECT_BOX`. The fix changes each date box's class list in the markup, not the stylesheet.
- **Faithfulness.** 16 of 16 match, as in T1. Every copy loaded only its run's stylesheet.
- **Simulator.** Safari 18.6 on the spare iPhone 16 opened each copy, and every result loaded only `/after/app-after-aa8ac45e.css`. Every one of the 12 readings computed `appearance: none`, `min-width: 0px`, `min-height: 44px`, and `align-content: center`, and sat exactly at its column's right edge (0 px past) at 44 px tall.

| Page and state | Date boxes | Right edge past the column | Height | Scroll width |
| --- | --- | ---: | ---: | ---: |
| `/production` | Production date | 0 px | 44 px | 393 |
| `/production` with a product | Production date, "Produced on" | 0 px each | 44 px each | 393 |
| `/sales` | Sale date, "Sold on" | 0 px each | 44 px each | 393 |
| `/trace` | Received date | 0 px | 44 px | 393 |
| `/receiving` | Received date | 0 px | 44 px | 393 |
| `/receiving` with a product | Received date, "Received on" | 0 px each | 44 px each | 393 |
| `/reports` | From, To | 0 px each | 44 px each | 393 |
| A draft's review | the line's Received date | 0 px | 44 px | 393 |

- **AC-0001**, **AC-0002**, and **AC-0003** pass on every reading and page.
- **AC-0004** passes. In the `/sales` screenshot, the Customer dropdown's text and the Sale date's text each start 50 screenshot pixels below their own box's top edge, both boxes 44.0 CSS px: 0 apart, against a bar of 3.
- **AC-0007** passes: 144 of 144 date-box shots identical. That is the 12 readings in Chromium launched with `--disable-partial-raster` and in Playwright's WebKit, at 320, 390, and 1280 px, as shown and with the browser's own calendar icon made opaque. In every shot pair the boxes computed `none`/`center` as served and `auto`/`normal` once set back, and two shots in a row as served were identical.
- The spare simulator is shut down (`xcrun simctl shutdown 98874092-6A7A-46CF-9B85-E727D39E0BE9`). The iPhone 16 Pro simulator others booted is still running, untouched.

## T5: the gates pass (2026-12-14)

- **Realtime slot fix, use 1**, under the coordinating session's standing approval for this build, after the folder check listed no stack A folder: `pg_class` dead rows 5,616 to 0, and the Realtime slot 41,553 transactions behind to a new slot at 0.
- **AC-0008.** `npm test` on `39d9e99` passed: Vitest 1,387 of 1,387 tests in 76 files (103.9 s), then the browser suite 1,492 of 1,492 (23.0 min), 24 min 45 s in all. The run left 238,067 dead `pg_class` rows.
- **AC-0009.** `npm run typecheck` exits 0.

## Post-build review (2026-12-14)

- Adversarial review, round 1, on `47d4c44..39d9e99`: two nits, both fixed in the ledger and the overview. The T1 entry named its stylesheet as the parent's own; it now says what was built and how it differs. The overview said the new test covers every state with a date box; it now names the eight page states the spec names.
- Round 2, on the changed lines only: clean.

## Spec-stage reviews (2026-12-14)

Both reviews ran in four rounds: round 1 in full, rounds 2 to 4 on the changed text only. Every finding was fixed in the spec or plan; none was refuted or deferred.

| Round | Shaping review | Adversarial review |
| --- | --- | --- |
| 1 | 10 (1 high, 2 medium, 7 low) | 11 (1 blocker, 4 concerns, 6 nits) |
| 2 | 4 (1 medium, 3 low) | 4 nits |
| 3 | clean | 3 nits |
| 4 | clean | clean |

- The round-1 blocker, shared by both reviews: the desktop pixel rule depended on Chromium's screenshot noise. Launching Chromium with `--disable-partial-raster` removed the noise (above), so AC-0007 now allows no changed pixel.
- The phone check's closeout rule took three rounds to settle. Closeout waits until every item passes on the phone. An item may be left out only for the reasons the Testing Strategy names, each product-chosen state keyed to the product kind its page lists. A failed item waits for a later fix.
