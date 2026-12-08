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
- AC-0002: the field-by-field comparison with `eda5188`'s lockfile (the plan's script, one-sided keys and fields shown as absent) printed 40 lines and no top-level or one-sided difference. A second script checked every line: the root `dependencies.next` to `^16.4.6`; `version` 16.4.2 to 16.4.6, `resolved` to the registry.npmjs.org 16.4.6 tarball, and a new `integrity` for `node_modules/next` and the nine `node_modules/@next/*` entries; and in `node_modules/next`, `dependencies.@next/env` and the eight `optionalDependencies.@next/swc-*` from `16.4.2` to `16.4.6`. It found no other line.
- AC-0003: for each of the ten packages, the lockfile's `resolved` and `integrity` equal the `dist.tarball` and `dist.integrity` that `https://registry.npmjs.org/<name>/16.4.6` serves (`curl -q --noproxy '*' -fsS`), 10 of 10.
- AC-0004: the `time` entry for 16.4.6 that `https://registry.npmjs.org/<name>` serves, all on 2026-11-09 and before 2026-11-30T00:00:00Z: `next` 20:33:38Z; `@next/env` 20:22:29Z; `@next/swc-darwin-arm64` 20:21:39Z; `@next/swc-darwin-x64` 20:22:08Z; `@next/swc-linux-arm64-gnu` 20:22:22Z; `@next/swc-linux-arm64-musl` 20:22:07Z; `@next/swc-linux-x64-gnu` 20:24:13Z; `@next/swc-linux-x64-musl` 20:21:57Z; `@next/swc-win32-arm64-msvc` 20:23:48Z; `@next/swc-win32-x64-msvc` 20:27:29Z.
- AC-0005: `npm run audit` exited 0 ("found 0 vulnerabilities").
- AC-0006: `npm audit --omit=dev --json --registry=https://registry.npmjs.org/` printed a report whose `vulnerabilities` object is empty, so it holds no `next` or `@next/` key; its metadata counts 0 at every severity.
