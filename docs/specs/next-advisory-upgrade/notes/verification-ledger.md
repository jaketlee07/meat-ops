# Verification ledger: next-advisory-upgrade

Execution observations for [`../spec.md`](../spec.md) and [`../plan.md`](../plan.md).
Review reports are kept in this folder's ignored `.context/reviews/nau-spec/` and `.context/reviews/nau-build/`.

## Start (2026-12-07)

- The owner asked to upgrade Next.js on 2026-12-07. The coordinating session (meat-ops-69) started this build on the owner's delegation and chose `next` 16.4.6 with a 7-day cutoff of 2026-11-30.
- Base: `eda5188` (origin/main) on branch `chore/next-advisory-upgrade`, in the worktree `../meat-ops-next-advisory-upgrade`, on stack A (no `supabase/.env`). The `AGENTS.md` folder check listed no folder before the worktree was made. `check-base-freshness.py --target origin/main` returned `ok`, and `dispatch.py` listed nothing active, ready, or blocked.
- Route: the session loop at full depth, as PR #39 was. Risk triggers: `security-boundary` (the framework implements the app's guards) and `multi-feature` (T2 depends on T1 and both write the ledger, so the two tasks cannot be shown independent).

## Spec-stage probes (2026-12-07)

All read-only or in a scratch folder outside the repository, which was deleted afterwards. npm 11.4.2 and Node v22.17.0.

- `npm view next time --json`: 16.4.4 on 2026-11-02, 16.4.5 on 2026-11-03, 16.4.6 on 2026-11-09T20:33:38Z, 16.5.0 on 2026-12-02, and 16.5.1 on 2026-12-07.
- `gh api /advisories/<id>` for the seven advisories: each is medium, and each gives `next` 16.4.5 as the first patched 16.x version. Their `next` 16.x ranges start at 16.0.0 (GHSA-7qx7-33qx-rqx2, GHSA-f3mh-rxg3-f5g2, GHSA-pc58-hwjq-p385, GHSA-rhh4-g77r-r9qj), 16.2.0 (GHSA-vc7v-qv4w-wrv8), 16.3.0 (GHSA-mfr8-8qww-v76h), or 16.4.0 (GHSA-vvgp-ww4w-46vf), and all end at 16.4.4.
- `npm view next@16.4.6 peerDependencies`: `react` and `react-dom` `^18.2.0 || 19.0.0-rc-de68d2f4-20241204 || ^19.0.0`. The app asks for `^19.3.0`, so neither moves.
- `npm view next@16.4.2` and `next@16.4.6`, `dependencies`, `optionalDependencies`, and `peerDependencies`: they differ only in the `@next/*` versions.
- Release notes (`gh release view v16.4.3` to `v16.4.6` in `vercel/next.js`), each item with what it reaches in the app, are in the plan's Interfaces & contracts. In short: 16.4.3 stops loading the app-page runtime in `proxy.ts` and changes the server bootstrap; 16.4.4 swaps `jsonwebtoken` for `fast-jwt` in preview-mode data and changes a chunk optimization; 16.4.5 lists only the seven advisories; 16.4.6 adds route-handler compression (#101280).
- `gh pr diff 101280 -R vercel/next.js`: the one source file changed is `packages/next/src/server/base-http/node.ts`, where `appendHeader` now stores a single header value as a string, with the comment that the compression middleware skips headers stored as single-element arrays.
- The app has five route handlers. Four answer only with PNG, JPEG, or WebP bytes or an empty 404 (`src/app/*.png/route.tsx`, `src/app/invoices/photo/[draftId]/route.ts`). `src/app/manifest.ts` answers with an `application/manifest+json` body.
- `grep` in `src/` and `next.config.ts`: no `next/font`, `next/image`, `images` setting, `draftMode`, script nonce, instrumentation, `cacheComponents`, or partial prerendering, and no `pages/` folder. `src/proxy.ts` lets `/_next/image` through with no session work.
- `npm view <name>@16.4.6 dist.tarball dist.integrity --registry=https://registry.npmjs.org/` for `next`, `@next/env`, and `@next/swc-darwin-arm64`: each tarball is on registry.npmjs.org with a sha512 integrity.
- npm 11.4.2 flag precedence: with `npm_config_registry=https://example.invalid/` set, `npm config get registry` prints that value, and prints `https://registry.npmjs.org/` when `--registry=https://registry.npmjs.org/` is added. With `NPM_CONFIG_IGNORE_SCRIPTS=false` set, `npm config get ignore-scripts --ignore-scripts` prints `true`.
- npm 11.4.2 scoped registry: with `npm_config_@next:registry=https://example.invalid/` set, `npm config get @next:registry --registry=https://registry.npmjs.org/` still prints `https://example.invalid/`, and adding `--@next:registry=https://registry.npmjs.org/` makes it print `https://registry.npmjs.org/`; `npm view @next/env@16.4.6 dist.tarball` with both flags and that variable set printed the registry.npmjs.org tarball.
- `curl -q --noproxy '*' -fsS https://registry.npmjs.org/next/16.4.6` and `.../@next%2fenv/16.4.6` each served a document with `dist.tarball` on registry.npmjs.org and a sha512 `dist.integrity`; `.../@next%2fenv` served `time["16.4.6"]` as 2026-11-09T20:22:29.994Z.
- Scratch resolve: a copy of `package.json`, `package-lock.json`, and `.npmrc` at `eda5188`, then `npm install --package-lock-only "next@^16.4.6" --before=2026-11-30`, exited 0. `package.json` changed one line, `next` to `^16.4.6`. The field-by-field lockfile comparison printed exactly the fields AC-0002 lists. In that copy, `npm run audit` exited 0 with "found 0 vulnerabilities", and `npm audit --omit=dev --json` gave an empty `vulnerabilities` object. The full `npm audit` named one entry, `vite` 8.3.0 to 8.3.2, high, a dev-only package.
- On `eda5188` itself, `npm audit --omit=dev --json` names one entry, `next` moderate, 16.0.0 to 16.4.4.
- `git grep` for `16.4.2`, `agentUpgrade`, and `SecurityFatal` outside spec ledgers: only past specs, `package.json`, and the intent name them. `AGENTS.md` and `docs/architecture/overview.md` name no Next.js version.

Sorted, these leave nothing for the owner: the version, the cutoff, and the caret pin (PR #39's form) are the coordinating session's choices of 2026-12-07. The spec's Assumptions is `none`.

## Spec-stage review

Reports: `.context/reviews/nau-spec/<round>-<reviewer>-raw.md` in this folder.

| Round | Adversarial | Security | Shaping |
| ---: | --- | --- | --- |
| 1 | 5 Concerns, 3 Nits | 1 Concern, 3 Nits | 2 Medium, 7 Low (1 advisory) |
| 2 | 1 Concern, 2 Nits | 1 Concern | 3 Low; all 9 round 1 findings closed |
| 3 | Clean | Clean (footer notes below) | Clean; all 3 round 2 findings closed |

Round 1 dispositions, all repaired in the spec and plan; several findings were raised by more than one reviewer:

- The release read covered only 16.4.5 and 16.4.6 (adversarial 1, security 2): the plan's Interfaces & contracts now reads 16.4.3 to 16.4.6 and names the criterion that covers each change the app can reach, the proxy change included.
- Ask first named an agent session while the tier requires human sign-off (adversarial 2, shaping 2): the routing line is gone, so Ask first means the owner's sign-off, as in sibling specs.
- The manifest is a fifth route handler that 16.4.6 can now compress (adversarial 3): the plan and these probes count it, describe #101280's header change, and name the manifest tests in `test/e2e/hosting.spec.ts` as its proof.
- T2 skipped the stack A reset (adversarial 4): T2 runs `supabase db reset` when the folder check lists no other stack A folder.
- The port risk could stop another folder's server (adversarial 5): only a process this folder started is stopped; any other holder means wait or ask.
- The install rules contradicted the resolve (adversarial 6, security 3, shaping 1): Never do now allows `npm install` only with both `--package-lock-only` and `--ignore-scripts`, and keeps the precedent's exact `npm ci --ignore-scripts` line. The resolve's no-script and registry guarantees rest on command-line flags, which outrank environment variables (probe above).
- The ledger's answers covered only the intent's second question (adversarial 7, shaping 5): the Durable Outputs rows now name the evidence for each question.
- The Risk triggers line lacked `multi-feature` (adversarial 8): added, with the reason in Start.
- The lockfile criteria did not tie the new artifacts to the public registry (security 1): new AC-0003 compares each changed entry's `resolved` and `integrity` with what registry.npmjs.org publishes, and every T1 registry read passes `--registry=https://registry.npmjs.org/`. The later criteria moved up by one.
- Closing the hosting gate would drop the note that `/_next/image` stays reachable without sign-in (security 4): the Downstream gate row now keeps that as a decision for the online step.
- `.env` creation fell under Ask first (shaping 3): Ask first now covers tracked files only.
- AC-0007 caught the build stop only when an agent runs it (shaping 4): it now says the implementing agent runs both builds.
- The base could move (shaping 6): a plan Risk stops the work and re-runs T1 through an amendment.
- `Constrained by` did not say what the precedent establishes (shaping 7): it now names the method.
- The plan Changelog held a drafting entry (shaping 8): removed.
- Follow-ons (shaping 9, advisory): the hosting entry is dropped, and the `vite` entry names its owner and intent.

Round 2 dispositions, all repaired; every finding came from a round 1 repair:

- AC-0003 passed when the nine `@next/*` packages came from a scoped `@next:registry` mirror, because that setting outranks `--registry` (adversarial 1, security 1, shaping 2; probe above): AC-0003 and AC-0004 now compare with the documents registry.npmjs.org serves, fetched with `curl`, and the resolve also passes `--@next:registry=https://registry.npmjs.org/`. The plan claims only what the flags override.
- The plan promised `--registry` on every T1 registry read, but `npm run audit` runs plain (adversarial 2, shaping 3): the plan now says AC-0006's audit passes the flag and AC-0005 is `npm run audit` as `AGENTS.md` names it.
- AC-0010 was named as proof for the proxy change, but the privileged-guard check refuses before any request reaches `src/proxy.ts` (adversarial 3): the proof names only the AC-0008 suites and AC-0012.
- Ask first's "tracked file" let a new, uncommitted file through (shaping 1): it now covers any file git does not ignore, a new file included.

Round 3: all three reviewers are Clean on the final text. The security reviewer's footer asked whether `npm test` writes files git does not ignore, which Ask first would then cover: `.gitignore` lists `playwright-report/`, `test-results/`, `test/e2e/.auth/`, `*.tsbuildinfo`, and `next-env.d.ts`, and `git status` in `../meat-ops-lot-location-at-entry` was clean after that build's full runs. Its other footer notes are outside this spec (TLS and name-lookup trust need local admin control) or wait for T2 (runtime behavior).

## Approval (2026-12-07)

- The coordinating session (meat-ops-69) approved the spec and plan on the owner's delegation, after checking the hashes spec `00745d81`, plan `c6715cd6`, ledger `291082c3`, and intent `e6b10786` (sha256, first 8). Origin/main was still `eda5188`. Spec status is Approved and plan status is Approved.
- Note for close-out, with no spec change: meat-ops-20's app-online spec, not yet merged, sets `images.unoptimized: true`, so `/_next/image` answers 404 once the app is online; the coordinating session approved that decision on 2026-12-07. When `close-work` handles the Downstream gate row's `/_next/image` note, it records that app-online took that decision rather than leaving it open in `app-https-hosting`.

## T1: the resolved tree (2026-12-07)

- Spec status Implementing, plan status Executing, before `package.json` changed.
- Resolve: `npm install --package-lock-only --ignore-scripts "next@^16.4.6" --before=2026-11-30 --registry=https://registry.npmjs.org/ --@next:registry=https://registry.npmjs.org/` exited 0 and changed only `package.json` and `package-lock.json`; no `node_modules` folder was made.
- AC-0001: `git diff eda5188 -- package.json` shows one changed line, `"next": "^16.4.2"` to `"next": "^16.4.6"`.
- AC-0002: the field-by-field comparison with `eda5188`'s lockfile (the plan's script, one-sided keys and fields shown as absent) printed the 40 lines below, with no top-level difference and no `packages` key on one side only. Each line is one of the fields AC-0002 lists: the root entry's `dependencies.next` (1 line); the `version`, `resolved`, and `integrity` of `node_modules/next` and the nine `node_modules/@next/*` entries (30 lines); and, in `node_modules/next`, `dependencies.@next/env` and the eight `optionalDependencies.@next/swc-*` (9 lines). After the post-build review, the script was changed to report a field whose value is an empty object or `null` on one side only too; run again on `eda5188` and `HEAD`, it printed the same 40 lines.

```text
'' dependencies.next: "^16.4.2" -> "^16.4.6"
'node_modules/@next/env' integrity: "sha512-nTUTFH7G5/J/fmpkjVLegOkqyKOP0CEsJcMsyO4UCYeN1su+YMW/MfaSErnJskL7XM+UDK6aTvslxsRCyya/sA==" -> "sha512-SunBjJ6t+oBtecS3dTjdVuMhUogP5wD/vrGL5EVuQYM1iS4O5ilL51HkiJ3sPjMzRHiCChvr4dbaSJbR7F3lxA=="
'node_modules/@next/env' resolved: "https://registry.npmjs.org/@next/env/-/env-16.4.2.tgz" -> "https://registry.npmjs.org/@next/env/-/env-16.4.6.tgz"
'node_modules/@next/env' version: "16.4.2" -> "16.4.6"
'node_modules/@next/swc-darwin-arm64' integrity: "sha512-ONkhFvZNFWlsEHOM/81AtxdyuJP2KRYKYR0JxPwvcu1AuPMMMgcL+wW2luldJvMtZwKtUxoSkCychW5wIeoYSw==" -> "sha512-kJ4VVZkley17xKaJx72QN2IBqjrj7zenCQZaUF0l9ShS/1Mt2kW4+Z5KGG6vgr3L/J562xTOizVyM1iA/u5nlg=="
'node_modules/@next/swc-darwin-arm64' resolved: "https://registry.npmjs.org/@next/swc-darwin-arm64/-/swc-darwin-arm64-16.4.2.tgz" -> "https://registry.npmjs.org/@next/swc-darwin-arm64/-/swc-darwin-arm64-16.4.6.tgz"
'node_modules/@next/swc-darwin-arm64' version: "16.4.2" -> "16.4.6"
'node_modules/@next/swc-darwin-x64' integrity: "sha512-luPCMbOsCoaF+kXJEUjmjmOZg1lC3BflhmUu+ZmW4tBu2vW/4AXak8JBFvePizGkxVmNiAw/r9ra+6UviCWtWQ==" -> "sha512-eIPGZIqC+8JKaeZmvnCANJQF4xWkkHqSnAAajtFxgwDMAOnCgxNvP52SeWZ41PyVwoe+Le/NQuZSaQ8j7YshSA=="
'node_modules/@next/swc-darwin-x64' resolved: "https://registry.npmjs.org/@next/swc-darwin-x64/-/swc-darwin-x64-16.4.2.tgz" -> "https://registry.npmjs.org/@next/swc-darwin-x64/-/swc-darwin-x64-16.4.6.tgz"
'node_modules/@next/swc-darwin-x64' version: "16.4.2" -> "16.4.6"
'node_modules/@next/swc-linux-arm64-gnu' integrity: "sha512-xhwFTAncJyaCNy5KqKKuKaIIdCy1/1ZV1s5S1G0hhT7wGMkDTlfJ6aQbfRFnIG/s3/kDrxQ8aycVe+c5QnP8ow==" -> "sha512-9nI6O8vvczH2D9ZNdMGqb/3NuT15T9ksOZnAmx9/gjF2cOi74+xxyf1Hk96uIMfm14c9y6wHeBq6SH8g6udvcA=="
'node_modules/@next/swc-linux-arm64-gnu' resolved: "https://registry.npmjs.org/@next/swc-linux-arm64-gnu/-/swc-linux-arm64-gnu-16.4.2.tgz" -> "https://registry.npmjs.org/@next/swc-linux-arm64-gnu/-/swc-linux-arm64-gnu-16.4.6.tgz"
'node_modules/@next/swc-linux-arm64-gnu' version: "16.4.2" -> "16.4.6"
'node_modules/@next/swc-linux-arm64-musl' integrity: "sha512-T1PNmfbPcxr5ndtWUL/3wQtLXsz808lq6sc2GrNT5k2oquF7UyqZddHSuAewHVsWsGXe6nsl9HoN1YNriVjuSg==" -> "sha512-7/qPhTxDp2ScluOJOhLuhWmlA17o1yZ0SIgpISBCpBxXgtnK4+KGywBpFkfLPiU1rnSM1faFGzYkH6i7JdTrqA=="
'node_modules/@next/swc-linux-arm64-musl' resolved: "https://registry.npmjs.org/@next/swc-linux-arm64-musl/-/swc-linux-arm64-musl-16.4.2.tgz" -> "https://registry.npmjs.org/@next/swc-linux-arm64-musl/-/swc-linux-arm64-musl-16.4.6.tgz"
'node_modules/@next/swc-linux-arm64-musl' version: "16.4.2" -> "16.4.6"
'node_modules/@next/swc-linux-x64-gnu' integrity: "sha512-N9cDUOCGtkJG5PNKDFZUF3xXndrJJcpLp121uAGjIGvO/U2p9tfdNOM9htj7+5f72l0m8rMw/cvYacUJBQoudg==" -> "sha512-oOpbNa8XOW1qCGd9VvzC4fbkkRxEls7/WI6tz+YHC0xRA7KpV1U7DrAnCPjzVyOk/karzWEepCOcTIDmwK8FwQ=="
'node_modules/@next/swc-linux-x64-gnu' resolved: "https://registry.npmjs.org/@next/swc-linux-x64-gnu/-/swc-linux-x64-gnu-16.4.2.tgz" -> "https://registry.npmjs.org/@next/swc-linux-x64-gnu/-/swc-linux-x64-gnu-16.4.6.tgz"
'node_modules/@next/swc-linux-x64-gnu' version: "16.4.2" -> "16.4.6"
'node_modules/@next/swc-linux-x64-musl' integrity: "sha512-yY2uh1YhX6ufuYy2FCbw1dqblbhI57GLYAJfCkqD9auTv6pLrH67Uccjc3QMKBeCYAG6lkgu08ExmX1bbjejjQ==" -> "sha512-aM8CZ+OR2EwXaAYw7KGkW2GDmNDsLBIRe1MMRZCJPTdw/xhTD0IMUVO4sf3KqrzuRouGzwwLZn34+gFeVXiUQA=="
'node_modules/@next/swc-linux-x64-musl' resolved: "https://registry.npmjs.org/@next/swc-linux-x64-musl/-/swc-linux-x64-musl-16.4.2.tgz" -> "https://registry.npmjs.org/@next/swc-linux-x64-musl/-/swc-linux-x64-musl-16.4.6.tgz"
'node_modules/@next/swc-linux-x64-musl' version: "16.4.2" -> "16.4.6"
'node_modules/@next/swc-win32-arm64-msvc' integrity: "sha512-j/ArWRIHpMMB6wYLMhr2puTguBt70lNU/Cmjl9p6dTDE8DGknYJMP9PdwPk2dqpCNL/KIX9yfngDvIesxJPmsg==" -> "sha512-U0p7/tEtqvHX2crhd841CDwKtp5CFkKXVjOhmfccR3Pvp64sj8KBwRqsvltqLOwVBbj0NtkxwXSDpEHYGbxeXQ=="
'node_modules/@next/swc-win32-arm64-msvc' resolved: "https://registry.npmjs.org/@next/swc-win32-arm64-msvc/-/swc-win32-arm64-msvc-16.4.2.tgz" -> "https://registry.npmjs.org/@next/swc-win32-arm64-msvc/-/swc-win32-arm64-msvc-16.4.6.tgz"
'node_modules/@next/swc-win32-arm64-msvc' version: "16.4.2" -> "16.4.6"
'node_modules/@next/swc-win32-x64-msvc' integrity: "sha512-AA4edyWHDko3NCSo0x6GomsdgFb0oR1J3MXU1b5xt6FRFg4AucrMPW3S0hCe/9onU0O1BbpGQBsqo1r0Gneu1g==" -> "sha512-3ZG15/5WIdlTQsIEvc9sPTTSL5XFrlLklIKmfF4fwsDnoAhu6NcBDXsk3mbGxNyo6aVLEGex+fHCv2MahY7a9g=="
'node_modules/@next/swc-win32-x64-msvc' resolved: "https://registry.npmjs.org/@next/swc-win32-x64-msvc/-/swc-win32-x64-msvc-16.4.2.tgz" -> "https://registry.npmjs.org/@next/swc-win32-x64-msvc/-/swc-win32-x64-msvc-16.4.6.tgz"
'node_modules/@next/swc-win32-x64-msvc' version: "16.4.2" -> "16.4.6"
'node_modules/next' dependencies.@next/env: "16.4.2" -> "16.4.6"
'node_modules/next' integrity: "sha512-r+oBJojfefUjOiWkBhXgLS+igxX/7BWyK59uHnyOyplMSLtBZ+QLP3okrdYTbrfrbrmNTVWLBPaHDX9KRaIt3w==" -> "sha512-QZJiYhaZLJMo2KpkQGQIwvmd79WVsAWeYIU554a8d7zArS3si/IRy3lBNV/rtYhE70oLwdLYhPAXLPx8HwcwtA=="
'node_modules/next' optionalDependencies.@next/swc-darwin-arm64: "16.4.2" -> "16.4.6"
'node_modules/next' optionalDependencies.@next/swc-darwin-x64: "16.4.2" -> "16.4.6"
'node_modules/next' optionalDependencies.@next/swc-linux-arm64-gnu: "16.4.2" -> "16.4.6"
'node_modules/next' optionalDependencies.@next/swc-linux-arm64-musl: "16.4.2" -> "16.4.6"
'node_modules/next' optionalDependencies.@next/swc-linux-x64-gnu: "16.4.2" -> "16.4.6"
'node_modules/next' optionalDependencies.@next/swc-linux-x64-musl: "16.4.2" -> "16.4.6"
'node_modules/next' optionalDependencies.@next/swc-win32-arm64-msvc: "16.4.2" -> "16.4.6"
'node_modules/next' optionalDependencies.@next/swc-win32-x64-msvc: "16.4.2" -> "16.4.6"
'node_modules/next' resolved: "https://registry.npmjs.org/next/-/next-16.4.2.tgz" -> "https://registry.npmjs.org/next/-/next-16.4.6.tgz"
'node_modules/next' version: "16.4.2" -> "16.4.6"
```

- AC-0003: for each of the ten packages, the lockfile's `resolved` and `integrity` equal the `dist.tarball` and `dist.integrity` that `https://registry.npmjs.org/<name>/16.4.6` serves (`curl -q --noproxy '*' -fsS`), 10 of 10.
- AC-0004: the `time` entry for 16.4.6 that `https://registry.npmjs.org/<name>` serves, all on 2026-11-09 and before 2026-11-30T00:00:00Z: `next` 20:33:38Z; `@next/env` 20:22:29Z; `@next/swc-darwin-arm64` 20:21:39Z; `@next/swc-darwin-x64` 20:22:08Z; `@next/swc-linux-arm64-gnu` 20:22:22Z; `@next/swc-linux-arm64-musl` 20:22:07Z; `@next/swc-linux-x64-gnu` 20:24:13Z; `@next/swc-linux-x64-musl` 20:21:57Z; `@next/swc-win32-arm64-msvc` 20:23:48Z; `@next/swc-win32-x64-msvc` 20:27:29Z.
- AC-0005: `npm run audit` exited 0 ("found 0 vulnerabilities").
- AC-0006: `npm audit --omit=dev --json --registry=https://registry.npmjs.org/` printed a report whose `vulnerabilities` object is empty, so it holds no `next` or `@next/` key; its metadata counts 0 at every severity.

## T2: the installed tree (evening of 2026-12-07 America/Chicago, which is 2026-12-08 UTC; times below are UTC on 2026-12-08)

- Before the install: the `AGENTS.md` folder check listed no folder, so stack A was reset with `supabase db reset` from this folder, as its stack A step 3 says. `supabase_migrations.schema_migrations` then held exactly the 24 versions in `supabase/migrations/`, the last `20261207190448`. The `.env` was made with the `AGENTS.md` command (`SUPABASE_URL` and `SUPABASE_ANON_KEY`; gitignored).
- Install: `npm ci --ignore-scripts` exited 0 ("added 190 packages, and audited 197 packages in 8s"; 7.6 s), and `node_modules/next/package.json` then read version 16.4.6. Its closing summary, which counts dev packages, read "1 high severity vulnerability" and named no package; the spec-stage full audit (Spec-stage probes) named that advisory: the dev-only `vite` one that `vite-advisory-upgrade` holds.
- AC-0007: after the folder check (no folder listed), `rm -rf .next && npm run build` exited 0 in 9.9 s and `npm run build` straight after it exited 0 in 3.0 s ("Next.js 16.4.6 (Turbopack)", "Compiled successfully in 421ms", 18 of 18 static pages generated). Both were run by this agent, both name Next.js 16.4.6, neither printed `SecurityFatalError`, and no `.next/cache/next-agentic-upgrade-retries/` folder exists.
- Before `npm test`: the folder check listed no folder; ports 3100 to 3103 had no listener; the Mac was on AC power; `pg_class` had 0 dead rows.
- `npm test`, run 1 (02:30:20Z to 02:52:58Z, 22.6 min, under `caffeinate -dimsu`): exit 1. Its Vitest part passed (73 files, 1,378 tests). Its browser part had 1,466 passed and 1 failed: `test/e2e/production.spec.ts:767`, "AC-0075, AC-0036, AC-0037, AC-0055: any other engine refusal shows its own reason", which expected "The batch wasn't saved. invalid yield, finished lbs out would be 0" and read "The batch may not have been saved. Reload this page and check Recent batches before saving again." The app log for that save reads `saveBatch failed at write: produceBatch failed: An invalid response was received from the upstream server`. The API gateway's log (`docker logs supabase_kong_meat-ops`) shows `recv() failed (104: Connection reset by peer)` on `POST /rest/v1/rpc/produce_batch` at 02:47:44Z. The gateway logged 15 resets or early closes in the run: that one, and 14 on reads (12 `GET`, 2 `HEAD`). No other test failed.
- That test alone, `npm run test:e2e -- test/e2e/production.spec.ts:767`, after the folder check (it listed only `mobilizenow/mobilize-wt/feed`, another project's folder, which uses neither stack): passed, with the app log reading `produce_batch: invalid yield, finished lbs out would be 0 (code P0001)`.
- `npm test`, run 2 (02:54:09Z to 03:38:37Z, 44.5 min; the Mac's load average was about 9 at the start): no folder check ran just before it; the last one, at 02:53:54Z, came before that single-test rerun and listed only `mobilizenow/mobilize-wt/feed`. Exit 1. Its Vitest part passed (73 files, 1,378 tests). Its browser part had 1,466 passed in 37.5 min and 1 failed: `test/e2e/production-crew.spec.ts:205`, "AC-0020, AC-0021: a crew of 1 for 1 hour saved with no rate, and a batch with no crew, ...". At its second save the "Batch saved" heading was not focused and then was gone. The app log just before that test's result reads `saveBatch failed at write: produceBatch failed: An invalid response was received from the upstream server`, and the gateway log shows `recv() failed (104: Connection reset by peer)` on `POST /rest/v1/rpc/produce_batch` at 03:27:23Z. The gateway logged 8 resets or early closes in the run: that one, and 7 on `GET` reads. Run 1's failed test passed in run 2, and run 2's failed test passed in run 1.
- That test alone, `npm run test:e2e -- test/e2e/production-crew.spec.ts:205`, after the folder check (only `mobilizenow/mobilize-wt/feed` listed): passed.
- `npm test`, run 3 (03:39:35Z to 03:55:47Z, 16.2 min): no folder check ran just before it; the last one, at 03:39:20Z, came before the crew test's single-test rerun and listed only `mobilizenow/mobilize-wt/feed`. Exit 1 in its Vitest part, so the browser part did not run. Two tests failed, each with "Test timed out in 5000ms": `test/access.test.ts` "AC-0006, AC-0007, AC-0009: master-data writes are refused to anon and non-operators, and deletes to every role" (the file took 33.0 s) and `test/invoice-data.test.ts` "AC-0031: every listed bad input is refused and changes no table" (36.3 s); 1,376 tests passed. Right after the run, `pg_stat_sys_tables` showed 532,020 dead `pg_class` rows, and the Realtime replication slot `cainophile_vkn6etmf` had a `catalog_xmin` age of 48,320 transactions; at the reset before run 1, `pg_class` had 0 dead rows. The gateway logged no reset or early close during the run.
- The coordinating session (meat-ops-69) gave a standing approval, on the owner's delegation, for the stack A Realtime slot fix before every full `npm test` run of this build: the folder check, then, only when no other stack A folder is listed, terminating the slot's backend as `supabase_admin` and `vacuum pg_class`, with the counts logged here. It also ruled that runs 1 and 2's `produce_batch` failures, each with a gateway "Connection reset by peer" on that call and each passing alone and in the other run, are the known gateway keepalive flake, not a 16.4.6 change.
- Slot fix 1, before run 4: the folder check listed no folder. Before: 532,020 dead `pg_class` rows, slot `cainophile_vkn6etmf` at age 48,364. After: 0 dead rows, and Realtime had made a new slot, `cainophile_f1hlzjt3`, at age 3.
- The same gateway resets came before this upgrade: `docs/specs/corrections/notes/verification-ledger.md`, its first `npm test` (2026-10-18, on Next.js 16.4.0), failed two `test/e2e/production.spec.ts` saves with the gateway logging "upstream prematurely closed connection" and "Connection reset by peer" on `POST /rest/v1/rpc/produce_batch`, and the same closed-connection error on reads without a test failure; `docs/specs/lot-location-at-entry/notes/verification-ledger.md`, full run 1 (2026-12-07, on 16.4.2, stack B), failed two browser tests with "Connection reset by peer" on `POST /rest/v1/rpc/check_operator` at both failure times, and both passed in its runs 2 and 3. Runs 1 and 2 here also logged resets or early closes on reads (14 in run 1, 7 in run 2) that failed no test. The rule from here on: a reset that fails a test other than a `produce_batch` save, or the same test failing twice in a row, goes to the coordinating session before it is called this flake.
- `npm test`, run 4 (03:56:55Z to 04:26:21Z, 29.4 min; load average 38.6 at the start): exit 1. Its Vitest part passed (73 files, 1,378 tests). Its browser part had 1,466 passed in 27.3 min and 1 failed: `test/e2e/lot-locations.spec.ts:401`, "AC-0034: it shows no Saving… and no disabled button, ...", in its `beforeEach` with `deadlock detected` at `test/db.ts:95`, the retry `resetTestData` makes after a first `40P01`. The database log at 04:16:47Z to 04:16:49Z shows the reset's `truncate` waiting for an `AccessExclusiveLock` while PostgREST reads of `v_location_stock` held an `AccessShareLock`, and each waited on the other, three times. The gateway logged 6 resets or early closes on reads and none on an `rpc/` call. Right after the run, `pg_class` had 230,163 dead rows and the slot `cainophile_f1hlzjt3` was at age 20,204. The same truncate-against-a-leftover-read deadlock under catalog bloat is in `docs/specs/corrections/notes/verification-ledger.md` (2026-10-18), where the one retry was added.
- That test alone, after the folder check (no folder listed): passed. The load average was then 45 to 51; the busiest processes were an Android emulator (`qemu-system-aarch64`, 69% CPU) and a virtual machine service, neither started by this build.
- AC-0009: after the folder check (no folder listed), `npm run typecheck` exited 0 in 6.7 s.
- Before the check scripts, ports 3000, 3101, 3105, and 3106 had no listener, and the folder check listed no folder before each script.
- AC-0010: `node test/e2e/checks/ac0060-privileged-guard.mjs "$PWD"` exited 0 (`total=27 failed=0`) in 18.9 s.
- AC-0011: `node test/e2e/checks/ac0063-loopback-only.mjs "$PWD"` exited 0 in 6.4 s; both cases PASS, each with one listener, on 127.0.0.1.
- AC-0012: `sh test/e2e/checks/ac0068-env-reload.sh` exited 0 in 5.0 s; after the reload, GET `/sign-in`, GET `/receiving`, and POST `/receiving` each answered 500 "Server misconfigured." with the marker in no body and not in the dev log, and `.env.local` was removed.
- The coordinating session (meat-ops-69) said to hold run 5 while it asked the owner about the Android emulator, and that AC-0008 stays one green `npm test` run. The owner needs the emulator, so run 5 goes ahead under the current load, with its load average recorded here.
- Slot fix 2, before run 5: the folder check listed no folder. Before: 230,267 dead `pg_class` rows, slot `cainophile_f1hlzjt3` at age 20,320. After: 0 dead rows, and a new slot, `cainophile_pmx6jtiy`, at age 3.
- AC-0008: `npm test`, run 5 (04:28:56Z to 04:56:40Z, 27.7 min; load average 62.3 at the start), after slot fix 2: exit 0. Vitest 73 files and 1,378 tests passed in 124.6 s, then the browser suite 1,467 passed in 25.6 min. The gateway logged 2 resets or early closes, both on `GET` reads. No line in it reads `SecurityFatalError`. The 73 Vitest files include the three golden costing files (`vitest.config.ts` includes `test/**/*.test.ts`), and `npm run test:costing` alone right after, following the folder check (only `mobilizenow/mobilize-wt/feed` listed), passed 3 files and 46 tests.

## The intent's second question (2026-12-07)

- The release that clears all seven advisories: `next` 16.4.6. Each advisory's first patched 16.x version is 16.4.5 (Spec-stage probes), and on 16.4.6 `npm audit --omit=dev --json` names no advisory at all (AC-0006).
- Whether the app needed any change: no. AC-0007 to AC-0012 pass with no change to source, tests, or config: against `eda5188`, the branch changes only `package.json`, `package-lock.json`, and this spec's folder.

## Post-build review (2026-12-07)

- Round 1, security (supply-chain module): clean. Its "Not checked" footer named the registry signatures and attestations, which it could not verify without running `npm audit signatures`. That command, run after the review against registry.npmjs.org on the installed tree, exited 0: 114 packages with verified registry signatures and 61 with verified attestations.
- Round 1, adversarial: 2 concerns and 2 nits. Quality: 2 concerns and 6 nits. Reports kept in the ignored `.context/reviews/nau-build/`. Every finding was fixed:
  - AC-0002's output was not in the ledger, as the plan's T1 Tests promise, and the "second script" was kept nowhere (adversarial 1, quality 2): the 40 lines are now under AC-0002 with the count of each listed field, and the second-script claim is gone.
  - The comparison script could not see an empty object or a `null` field on one side only (quality 3): it reports both now, and its rerun printed the same 40 lines.
  - The first version of the T2 commit's message said runs 1 to 4 each lost one test to a reset or a deadlock, but run 3 lost two Vitest tests to 5000 ms timeouts, with no cause recorded (adversarial 2): the unpushed commit was reworded to give each run's count and kind with no cause.
  - Run 1's reset counts disagreed (adversarial 3, quality 4): recounted from the gateway log by call for every run and stated on one basis, as resets or early closes (run 1: 15, of them 14 on reads; run 2: 8, of them 7 on reads; run 3: none; run 4: 6, all on reads; run 5: 2, both on reads).
  - The install summary was said to name `vite`, and the second build to compile from Turbopack's cache (adversarial 4, quality 5): each now says only what its log shows, and the `vite` name is credited to the spec-stage audit.
  - The T2 heading paired a Chicago date with UTC times (quality 6): it now gives the UTC date.
  - No folder check was recorded for runs 2 and 3 (quality 7): none ran just before either. Each began 15 s after the folder check that came before its single-test rerun, and that check listed only another project's folder. The ledger says so at both runs.
  - The plan's Rollback did not say a rebuild on 16.4.2 stops under an agent (quality 1), nor name 16.4.5 as the fallback that keeps the fixes (quality 8): the Rollback now says both.
- Round 2, on the round 1 fixes only. Adversarial: 5 nits. Quality: 1 concern and 1 nit. Reports kept in the ignored `.context/reviews/nau-build/`. Every finding was fixed:
  - The Rollback's way past the 16.4.2 stop did not say to keep `.next`, so repeating its own rebuild would delete the receipt and stop again (adversarial 1, quality 1): it now says the retry is `npm run build` alone within the receipt's 5 minutes, that `rm -rf .next` first stops again, and that a later agent build can stop the same way. The installed 16.4.6 nudge code sets the receipt's time limit to 5 minutes and uses the receipt up on the passing build.
  - The disposition above named the first T2 commit by a hash that no branch will hold (adversarial 2): it now names it by what it was.
  - The recount gave no count for run 3 (adversarial 3, quality 2): run 3's window had no reset or early close, recorded at its entry and above.
  - The earlier-evidence line counted "resets" where the run entries count "resets or early closes" (adversarial 4): it now uses the same words.
  - The folder-check disposition put the 15 s gap after the rerun instead of after its folder check (adversarial 5): reworded.
- Round 3, on the round 2 fixes only. Quality: clean. Adversarial: 1 nit, fixed: the Rollback credited the receipt's 5-minute limit and use-up to the stock-by-batch ledger, which records only that the build after the stop passes. It now credits those to Next.js's `dist/lib/upgrade/nudge.js`, whose receipt code (lines 95 to 170) is the same in the 16.4.2 copy in the main folder and the 16.4.6 copy here. A one-sentence citation fix in working material, so no fourth round.

## Close-out (2026-12-08)

PR #89 merged at 2026-12-08T05:57:12Z (23:57 on 2026-12-07 in America/Chicago) as `854f5ef`. PR #90 merged after it, and the close-out branch starts at `b284b53`. Each Durable Outputs row was read against `main`:

- Dependency manifest and lockfile: at `854f5ef`, `package.json` asks for `^16.4.6`, and `package-lock.json` holds `next` and all nine `@next/*` packages at 16.4.6.
- Execution record: this ledger holds every check the Testing Strategy routes here (T1 and T2 above) and both answers to the intent's second question ("The intent's second question").
- The intent: `docs/product/intents/next-advisory-upgrade.md` is Fulfilled with its closure record. Its SVG question is settled as moot, since GHSA-7qx7-33qx-rqx2 covers `next` up to 16.4.4 (Spec-stage probes) and the app runs 16.4.6 (AC-0002, AC-0006). Its second question points to the answers above.
- Downstream gate: in `docs/product/intents/app-https-hosting.md`'s Projection, the sentence that began "Before the step runs, the Next.js upgrade in `next-advisory-upgrade` must merge" now says the upgrade merged in PR #89. This row asked to keep `/_next/image` there as a decision for the online step. The coordinating session (meat-ops-69) ruled on 2026-12-07, on the owner's delegation, that the app-online spec took that decision: it sets `images.unoptimized` in `next.config.ts`, so the endpoint answers 404 on this Mac and serves no image on Vercel. The sentence says so, naming that spec as in progress with no link, because it is not on `main` yet. Its build edits the same paragraph later and adds the link.
- Delivery coordination: the navigator's record query shows `spec:next-advisory-upgrade` under `intent:next-advisory-upgrade`, with no delivery diagnostic.
- Lifecycle closeout: `docs/lifecycle/next-advisory-upgrade.json` enrols the spec as `cool-30-days`, review on 2027-01-06.
- Current architecture and user documentation: none, as the spec said. `docs/architecture/overview.md` names only "Next.js 16", which still holds.
- Agent guidance: the spec said none, but one lasting rule lived only in its Never-do and the plan's Rollback. Next.js 16.4.6 still ships the build stop (`agentUpgrade` defaults to `security` in its `dist/server/config-shared.js`), so the next advisory will stop agent builds again. By the coordinating session's (meat-ops-69) choice on the owner's delegation, 2026-12-08, `AGENTS.md`'s "Build and test commands" now holds it in one paragraph after the install rule: the retry is `npm run build` within 5 minutes without clearing `.next`; never `next upgrade` and never an `agentUpgrade` setting; an upgrade is its own change with the owner's approval.

The spec has no open Assumptions.

What the reviews set aside stays here, by the coordinating session's (meat-ops-69) choice on the owner's delegation, 2026-12-08. The reviewers' "Not checked" limits are recorded in this ledger only, with no intent:
- code that `next` ships bundled in its own package was not reviewed, and `npm audit` cannot see it (post-build security, round 1);
- the 16.4.2 to 16.4.6 source was read only through its release notes, so runtime behavior rests on the green builds, suites, and check scripts (the same footer);
- the gateway and database log lines and the slot-fix counts were not in the reviewers' evidence folder (post-build adversarial and quality, rounds 1 to 3).

The test-run flakes went to intents, by the same choice:
- the catalog bloat behind run 3's two Vitest timeouts and run 4's test-reset deadlock is a dated sighting in `docs/product/intents/local-stack-catalog-bloat.md` (Draft);
- the gateway resets behind runs 1 and 2's failed saves go to a new Draft intent, `docs/product/intents/local-gateway-resets.md`, with this build's two sightings, the two earlier ones, and the per-run counting command.

The build folder `../meat-ops-next-advisory-upgrade` stays until 2027-01-06. Its ignored `.context/reviews/nau-spec/` and `.context/reviews/nau-build/` hold the review reports and evidence this ledger cites. Both go at the day-30 review.
