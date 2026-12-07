# Next.js upgrade for seven moderate advisories

- **Status:** Draft
- **Slug:** next-advisory-upgrade


## Outcome

`npm run audit` reports no advisory in `next`, while `npm test` still passes. The upgrade merges before the app goes online.

## Boundary

- The app runs `next` 16.4.2 (`package.json` asks for `^16.4.2`). `npm run audit` on 2026-12-07 exits 0 and lists one moderate entry for `next` 16.0.0 to 16.4.4, made of seven advisories: GHSA-mfr8-8qww-v76h, GHSA-vc7v-qv4w-wrv8, GHSA-7qx7-33qx-rqx2, GHSA-f3mh-rxg3-f5g2, GHSA-pc58-hwjq-p385, GHSA-rhh4-g77r-r9qj, and GHSA-vvgp-ww4w-46vf.
- By their titles, four concern `'use cache'`, `unstable_cache`, or Cache Components, which `src/` does not use; one concerns Edge runtime routes, which the app has none of; and GHSA-pc58-hwjq-p385 concerns self-hosted apps that forward fetched responses, which no route handler or action does (the `lot-count-and-write-off` ledger, security review, round 1, Concern 1).
- GHSA-7qx7-33qx-rqx2, an SVG rejection bypass in the image optimizer, is the one that may reach this app. Its endpoint, `/_next/image`, is live under `npm run start`: Next answers it with 400 only in minimal mode, with `output: 'export'`, or with `NEXT_MINIMAL` set, and the app uses none of them. Today the app is reachable only from this Mac. Once it goes online, anyone who can reach the host reaches that endpoint.
- Under an agent, Next.js 16.4.2 stops every other `next build` with its security-upgrade notice (`SecurityFatalError`) until the upgrade lands; the next build passes (the `lot-locations` ledger, rebase onto `034ab13`, 2026-12-07).
- Ship it as its own change, resolved with a 7-day publish cutoff and installed with `npm ci --ignore-scripts`, as the earlier Next.js security upgrade (PR #39) was.
- `npm test` stays green, golden costing suite included.

## Owner

- jaketlee07

## Unresolved questions

- Can GHSA-7qx7-33qx-rqx2 reach an SVG here? The app has no `public/` folder, and its own image answers are the three drawn icon routes and the operator-only invoice photo route, whose stored type is limited to JPEG, PNG, or WebP. Whether the optimizer can fetch an SVG from any other source is not traced.
- Which `next` release past 16.4.4 clears all seven, and does it need any change in the app?

## Projection

- A small dependency change through work-loop, like next-security-upgrade (PR #39). It must merge before the online step in `app-https-hosting` runs.


## Source

- Mode: repo-origin
- Locator: docs/specs/lot-count-and-write-off/notes/verification-ledger.md
- Revision: dd050a6
- Authority: repo-origin
