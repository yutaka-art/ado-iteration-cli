# Verification record / 検証記録

**Updated: 2026-12-01** · **Public release: v0.4.3** · Azure DevOps Services

This document summarizes observed outcomes supplied by the maintainer and GitHub Actions results. It is not a claim that every supported combination or every Azure DevOps configuration has been exhaustively tested.

## 1. PowerShell reference implementation

- v0.2.2: **32/32** Pester tests passed on the maintainer's Windows environment.
- Six biweekly Iterations were created; identical subsequent commands returned `Existing` rather than writing duplicates.

## 2. TypeScript CLI live validation

| Version | Validation | Observed result |
|---|---|---|
| v0.3.0 | Local global npm installation, `plan` and `create --what-if` | Success |
| v0.3.0 | First `create` of six Iterations | Six `Created` |
| v0.3.0 | Repeated `create` with same schedule | Six `Existing` |
| v0.4.3 | Windows Azure CLI token acquisition (without manually passing token) | `create --what-if` completed |
| v0.4.3 | Six Iterations with `--team` | Six `Created` and six `Assigned` |
| v0.4.3 | Repeat with same Project/Team/schedule | Six `Existing` and six `AlreadyAssigned` |

The v0.4.3 live run used a private test Project. The CLI output was verified by the maintainer; credentials and private Project identifiers have not been copied into this document. Actual Azure Boards UI verification of assignment was not separately recorded, although the API operation completed successfully and the repeat run recognized the assignments.

## 3. Local quality gates

- v0.4.3: `npm audit` returned **0 vulnerabilities** in the maintainer's Windows environment on 2026-12-01 (point-in-time result).
- v0.4.3: `npm run check` (build, type check, ESLint, 76 tests), `npm run pack:check`, and `npm run smoke` all passed on Windows.
- v0.4.3: `npm install -g .` succeeded after uninstalling the old global package published under the temporary local alias; `ado-iteration --version` reported `0.4.3`.
- `package-lock.json` is committed; the CI uses `npm ci`.

Audit results are point-in-time reports, not a permanent guarantee that new advisories will never be issued.

## 4. GitHub Actions CI

- Repository: `yutaka-art/ado-iteration-cli`; `main` contains v0.4.3 after merged [PR #3](https://github.com/yutaka-art/ado-iteration-cli/pull/3).
- Pull request workflow: [CI run 46610814649](https://github.com/yutaka-art/ado-iteration-cli/actions/runs/46610814649).
- Six matrix jobs passed: **Windows, Ubuntu, macOS × Node.js 22 and 24**.
- Workflow checks: `npm ci`, build, typecheck, ESLint, unit tests, runtime dependency audit, and npm package inspection.
- The installed-package smoke test runs only on **Ubuntu / Node.js 24** in CI. Other matrix jobs skip that step by design; local Windows smoke test succeeded.

## 5. Public release evidence — 2026-12-01

- The GitHub repository [`yutaka-art/ado-iteration-cli`](https://github.com/yutaka-art/ado-iteration-cli) was changed to **Public**; the maintainer verified `PUBLIC` via GitHub CLI.
- The maintainer ran Gitleaks v8.30.1 over all local Git refs (`--log-opts="--all"`): **5 commits scanned, no leaks found**. This scan does not establish the absence of all sensitive information or independently verify IP/license eligibility.
- The npm package [`ado-iteration-cli@0.4.3`](https://www.npmjs.com/package/ado-iteration-cli) was published under the `yutaka-art` account. The npm registry's `latest` dist-tag resolves to `0.4.3`.
- The published metadata contained `bin: { "ado-iteration": "dist/cli.js" }`. A fresh Windows npm installation exposed `ado-iteration.cmd`, printed version `0.4.3`, and generated six Iterations in offline `plan` mode.
- The initial npm publishing flow briefly exposed a `0.0.0-stage` placeholder, which remains in the package version history. `0.4.3` is the public `latest` release.
- The maintainer created the [`v0.4.3` GitHub Release](https://github.com/yutaka-art/ado-iteration-cli/releases/tag/v0.4.3) from the tagged `main` commit. Documentation PR [#4](https://github.com/yutaka-art/ado-iteration-cli/pull/4) was merged after six passing CI jobs.

## 6. Follow-up maintenance

- Review branch rulesets, security reporting, GitHub Actions permissions, and applicable code/ownership policies.
- Configure npm Trusted Publishing (OIDC) for subsequent versions with a separately reviewed publishing workflow; this is not enabled in v0.4.3.
- Update public documentation and prepare the two planned technical articles. See [PUBLISHING.md](PUBLISHING.md).

## Scope and limitations

- Only Azure DevOps **Services** is validated; on-prem Azure DevOps Server is not.
- Collision preflight covers siblings under the selected parent path, not arbitrary descendants or other Teams.
- Azure DevOps changes occur through multiple API calls, not one atomic transaction; a mid-run failure may leave partial results.
- Parallel writers to the same Iteration Path are not protected by a lock.
