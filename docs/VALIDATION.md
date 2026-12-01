# Verification record / 検証記録

**Updated: 2026-12-01** · **Target release: v0.4.3** · Azure DevOps Services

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

- v0.4.2: `npm audit` returned **0 vulnerabilities** in the maintainer's Windows environment, after dependency upgrades.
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

## 5. Remaining release gates

- Confirm code ownership, MIT license eligibility, and safe public disclosure of the **entire repository history and GitHub Actions logs**.
- Review README/CHANGELOG/TESTING/PUBLISHING, LICENSE copyright line, repository settings and example identifiers.
- Change GitHub visibility from Private to Public after approval (not performed yet).
- Confirm npm package name availability and npm account readiness; initial registry publication is not performed yet.
- After first publication, configure npm Trusted Publishing (OIDC) with a reviewed GitHub Actions release workflow. No automatic publishing workflow exists yet.
- Create the initial release tag and GitHub Release only after checking registry publication and install results.

## Scope and limitations

- Only Azure DevOps **Services** is validated; on-prem Azure DevOps Server is not.
- Collision preflight covers siblings under the selected parent path, not arbitrary descendants or other Teams.
- Azure DevOps changes occur through multiple API calls, not one atomic transaction; a mid-run failure may leave partial results.
- Parallel writers to the same Iteration Path are not protected by a lock.
