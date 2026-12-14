# Host the app over HTTPS

- **Status:** Draft
- **Slug:** app-https-hosting


## Outcome

The owner logs receipts and batches from a phone on the floor over an encrypted connection, and can install the app on that phone.

## Boundary

- Host the Next.js app so a phone reaches it over HTTPS, with every auth cookie marked Secure.
- Keep the app environment free of privileged variables, as the receiving spec's guard enforces.
- Revisit the shared sign-in rate limit, which the local-only scope accepted.
- Make the app installable on a phone (a web app manifest), as `SYSTEM-SPEC.md` §8 asks; installing needs HTTPS, and the offline queue stays roadmap (§9).
- Session limits on the hosted app: the hosted auth server sets no session limits, and the 12-hour idle limit is waived: the app's 168-hour limit ends only a session that reaches the app, and the auth server keeps refreshing any other session, including one whose refresh token is used against it directly. The developer accepted this on 2026-12-07, keeping the free Supabase plan.

## Owner

- jaketlee07

## Unresolved questions

- Where is the app hosted? On Vercel, at a free `<project>.vercel.app` name, as the developer decided on 2026-12-07, and on the Hobby plan from 2026-12-08 until step 4 of "Before real data loads" in [`docs/architecture/overview.md` "The hosted project"](../../architecture/overview.md#the-hosted-project) moves it to Pro.
- Does app hosting ship with the hosted Supabase rollout or after it? After it: the hosted rollout shipped on 2026-10-21 in PR #37, and the app stayed on the local stack until it went online on Vercel on 2026-12-08.
- Does the hosted Supabase plan support the session time limits? Only the Pro plan sets them (https://supabase.com/docs/guides/auth/sessions), so the hosted project, on the free plan, cannot set them. Answered 2026-12-07: the project stays on the free plan, so the hosted auth server sets no session limits and the 12-hour idle limit is waived; the app's 168-hour limit ends only a session that reaches the app, and the auth server keeps refreshing any other session, including one whose refresh token is used against it directly. The developer accepted this risk that day.

## Projection

- The app side was built and tested on this Mac in PR #41, merged 2026-11-03: Secure auth cookies, the `APP_HOST` Host allowlist with look-alikes refused, the HTTPS header, and the install file with its icons. The owner accepted the shared sign-in limit on any host on 2026-10-27.
- The online step is the [app-online spec](../../specs/app-online/spec.md), on Vercel's Hobby plan at a `<project>.vercel.app` name, deployed with `APP_HOST` set. Vercel's front end passes the public name as `Host` and redirects plain http to HTTPS before a request reaches the app. Vercel runs neither `npm run start` nor `npm run dev`, so the hosted app opens no listening socket of its own, and the receiving loopback-only criterion holds unchanged on this Mac. The app reads the business's time zone from `APP_TIME_ZONE`, because Vercel reserves `TZ`. The session limits follow the accepted risk in the Boundary. The spec settled the step's open settings on 2026-12-07: a request whose `X-Forwarded-Host` differs from `Host` is refused; the auth cookies keep their names and the app adds no HTTPS header, because `vercel.app` is on the Public Suffix List and `.app` is HSTS-preloaded, a decision a custom domain reopens; every Host refusal writes one escaped log line; and the hosted app uses a model key made only for it. The Next.js upgrade in `next-advisory-upgrade` merged before the step, in PR #89 on 2026-12-07, so the image optimizer's endpoint runs Next.js 16.4.6, outside all seven advisories' ranges. Whether `/_next/image` answers once the app is online is decided by the [app-online spec](../../specs/app-online/spec.md), not left open: it sets `images.unoptimized` in `next.config.ts`, so the endpoint answers 404 on this Mac, and on Vercel answers as the image's own path does, never with a resized image.
- After the app-online spec, the step's remaining work is the business owner's account and phone install, at hand-over in [hosted-handover-account](hosted-handover-account.md), and the real-data load in [hosted-real-data-load](hosted-real-data-load.md).


## Source

- Mode: repo-origin
- Locator: docs/specs/receiving/spec.md
- Revision: 683782e
- Authority: repo-origin
