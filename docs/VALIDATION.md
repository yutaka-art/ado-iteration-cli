# Live verification status (2026-11-17)

## Confirmed by user on Azure DevOps Services

- PowerShell v0.2.2: 32/32 Pester tests passed; six Iterations created and later recognized as Existing.
- TypeScript CLI v0.3.0: global npm install from local directory, `plan`, `create --what-if`, and six live Iterations created.
- TypeScript CLI v0.3.0 repeat: six `Existing` and no new creations.
- TypeScript CLI v0.3.0 Team `--what-if`: all six TeamStatus `Planned`; no Team assignment was written.

## Not yet confirmed

- Actual TypeScript CLI Team assignment and repeat assignment.
- v0.4 CLI rerun on Windows (new scripts and CI added; core behavior retained).
- ESLint execution in an online dependency-install environment.
- CI execution on GitHub-hosted runners.
- npm registry publication (deliberately not performed).

## 2026-12-01 — v0.4.2 dependency refresh

Release candidate only. Source pack prepared offline. The new development dependencies could not be fetched in the authoring runtime. Full `npm run check`, `npm audit`, and matrix GitHub Actions runs remain open verification tasks. Refer to `TESTING.md`.
