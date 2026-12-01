# Changelog

Notable changes to Azure DevOps Iteration Generator CLI are documented here. Versions below 1.0 are pre-release.

## Unreleased — post-release documentation maintenance

- Update installation instructions and release records after the v0.4.3 GitHub/npm publication.
- Document the verified registry installation and next-release workflow. No CLI code or package version changes.

## 0.4.3 — 2026-12-01

- Fix Windows Azure CLI authentication: support launching `az.cmd` when `execFile('az', ...)` cannot execute Windows command shims directly.
- Keep the command fixed and retain direct `execFile` execution on Linux/macOS.
- Add three regression tests; 76 tests passed on Windows.
- Validate with Azure DevOps Services: six Iterations `Created` / Team assignments `Assigned`; second run six `Existing` / `AlreadyAssigned`.
- Merge the fix via [PR #3](https://github.com/yutaka-art/ado-iteration-cli/pull/3); six CI matrix jobs passed on Node.js 22/24 × Windows/macOS/Ubuntu.
- Publish v0.4.3 as the first public release on [npm](https://www.npmjs.com/package/ado-iteration-cli) and [GitHub Releases](https://github.com/yutaka-art/ado-iteration-cli/releases/tag/v0.4.3) on 2026-12-01. Verify `ado-iteration --version` and a six-sprint `plan` from the installed npm tarball.
- Publish the updated OSS documentation through [PR #4](https://github.com/yutaka-art/ado-iteration-cli/pull/4); all six CI checks passed.

## 0.4.2 — 2026-12-01

- Fix help/version mismatch by reading version from `package.json` (73 tests after the regression test).
- Remove Node.js `DEP0190` warnings from packaging scripts by launching npm's JavaScript entry point without a shell.
- Add subprocess invocation safety tests. Preserve Azure DevOps creation behavior.
- Validate on Windows: 73 tests, package checks, smoke tests, and no findings in `npm audit` at the time of testing.

## 0.4.1 — 2026-12-01

- Upgrade development dependencies to ESLint 10.16.0, `@eslint/js` 10.0.1, and `typescript-eslint` 8.74.0; retain TypeScript 5.8.3.
- Retain weekly Dependabot checks; use `npm ci` in CI with the generated lockfile committed during release preparation.
- Resolve previously reported development-only audit findings (8 findings on v0.4.0). No change to runtime dependencies.

## 0.4.0 — 2026-11-17

- Add GitHub Actions CI matrix (Windows, Ubuntu, macOS × Node.js 22/24), linting, package verification, and smoke tests.
- Add OSS documentation and a guarded `prepublishOnly` step.

## 0.3.0 — 2026-11-17

- Port the validated PowerShell v0.2.2 implementation to TypeScript / Node.js.
- Implement `plan`, `create`, `--what-if`, JSON output, authentication, overlap checks, idempotent creation, and optional Team assignment.

## PowerShell precursor v0.2.2

- Provide the initial PowerShell CLI and Pester tests; user validation confirmed 32/32 tests and existing-node reuse.
