## 0.4.2 — 2026-12-01

- Fix `--version` and help banner incorrectly reporting `0.4.1`; read the installed package version from `package.json` to prevent future drift.
- Add a regression test for help/version consistency and strengthen the npm install smoke test to verify the installed CLI version.


- Remove Windows DEP0190 warnings in `pack:check` and `smoke` by invoking npm's JavaScript entry point using `process.execPath`, without a shell.
- Add four regression tests covering safe subprocess argument handling (72 tests in total).
- No changes to the Azure DevOps API client, period calculations, or create workflow.
- Carry forward ESLint 10 / typescript-eslint dependency pins from v0.4.1.
- `package-lock.json` must be generated/updated by `npm install` on an npm registry-connected machine, and committed for CI `npm ci`.

# Changelog

## 0.4.1 (dependency security hardening) — 2026-12-01

- Update development toolchain: ESLint 10.16.0, `@eslint/js` 10.0.1, `typescript-eslint` 8.74.0.
- Keep TypeScript 5.8.3 and Node typings 22.x to avoid unrelated major upgrades.
- Switch GitHub Actions to `npm ci` and add a production-dependency `npm audit` check.
- Add weekly Dependabot checks for npm and GitHub Actions.
- Keep CLI behavior unchanged; update built preview and tests to version 0.4.1.
- **Pending:** generate/commit a genuine `package-lock.json`, run full lint/typecheck/audit on online Windows machine, and verify CI. The source ZIP does not claim audit remediation has been verified.

## 0.4.0 (OSS readiness preview) — 2026-11-17

- Retained v0.3 functionality validated on Azure DevOps by the user (six Created, six Existing).
- Added CI matrix for Node 22/24 across Linux, Windows, macOS, with read-only GitHub token permissions.
- Added TypeScript/ESLint lint configuration, package audit and installed-package smoke-test scripts.
- Added contributing, security and release preparation documentation.
- Added `prepublishOnly` fail-safe to prevent placeholder package publication or accidental publish.
- Sanitized example project and organization identifiers in test/docs.
- No public npm or GitHub publication yet; actual Team assignment is still unverified.

## 0.3.0 (preview) — 2026-11-17

- Migrated the validated PowerShell v0.2.2 date engine to TypeScript.
- CLI: offline `plan`, remote `create`/`--what-if`, JSON output, Entra/PAT/Azure CLI auth.
- Supports day/week/month/year, prefix, alignment, count and team assignment.
- Added mock API and CLI tests and local npm installation.
