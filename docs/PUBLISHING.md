# Public release and maintenance guide — Azure DevOps Iteration Generator CLI

**State (2026-12-01):** GitHub repository [`yutaka-art/ado-iteration-cli`](https://github.com/yutaka-art/ado-iteration-cli) is **Public**. npm package [`ado-iteration-cli@0.4.3`](https://www.npmjs.com/package/ado-iteration-cli) is **published**, and the [`v0.4.3` GitHub Release](https://github.com/yutaka-art/ado-iteration-cli/releases/tag/v0.4.3) exists. The `latest` npm dist-tag points to `0.4.3`. No GitHub Actions npm publishing workflow is enabled as of this release.

This document records the completed first release and serves as a checklist for *future* versions. Do not re-run `npm publish` for the immutable `0.4.3` version.

## 1. Initial public release — completed (2026-12-01)

- [x] GitHub: repository converted from Private to Public; default branch `main`.
- [x] Tests: 76/76 passed on Windows, six CI jobs passed on Node.js 22/24 × Windows/Ubuntu/macOS.
- [x] Azure DevOps: six `Created` / `Assigned` followed by six `Existing` / `AlreadyAssigned` on an identical second run.
- [x] Local `npm audit`: 0 vulnerabilities at the time of the check; `npm pack --dry-run`: intended 11 files.
- [x] Git history: Gitleaks v8.30.1 scanned five commits with no detected leaks. Manual assessment of confidential material and rights remains the repository owner's responsibility.
- [x] npm: version `0.4.3` published by `yutaka-art` with `latest` pointing to `0.4.3`.
- [x] npm tarball: fresh Windows installation verified the `ado-iteration.cmd` launcher, version `0.4.3`, and six-entry offline `plan`; `bin` metadata was present despite a publish-time normalization warning.
- [x] GitHub: annotated `v0.4.3` tag and initial public Release created.

See [VALIDATION.md](VALIDATION.md) and [TESTING.md](../TESTING.md) for detailed evidence. The npm registry also contains the temporary historical version `0.0.0-stage`; it is **not** the `latest` dist-tag.

## 2. Ongoing security and ownership checks

- [ ] Maintain a correct copyright line in [LICENSE](../LICENSE) (`Copyright (c) 2026 Contributors` as of the initial release); verify code ownership, employer/contractual IP obligations, and eligibility for the MIT license. Automated checks cannot establish these rights.
- [ ] Review public repository content, Git history and workflow logs for confidential identifiers before new releases.
- [ ] Configure and review branch rulesets or branch protection on `main`; require PRs and successful CI checks where supported.
- [ ] Review Dependabot, private vulnerability reporting and available secret scanning under GitHub Security.
- [ ] Keep runtime dependency audits and platform regression tests current.

## 3. Repeatable quality gate for a future version

In a dedicated working branch, change the package version and documentation **before** publishing. Check the target npm version is not already published; npm versions cannot be overwritten in place.

```powershell
npm ci
npm run check
npm audit
npm run pack:check
npm run smoke
npm pack --dry-run
npm pkg get name version license repository publishConfig
```

Review the archive contents (expected `dist`, `README.md`, `LICENSE`, and package metadata), the `bin` mapping, and release notes. Test `--what-if` in a non-production Azure DevOps Project before any write-based test. PR CI covers Windows, Linux and macOS on Node 22/24; npm-installed package smoke in CI runs on Ubuntu/Node 24 only.

## 4. Recommended next improvement — npm Trusted Publishing (OIDC)

The first version was published manually with an interactive npm login. For later versions, prefer GitHub Actions **Trusted Publishing** instead of maintaining a long-lived npm token. This is a future change, not a feature of v0.4.3.

- [ ] Create a dedicated, human-reviewed workflow, e.g. `.github/workflows/publish.yml`, with minimal permissions (`contents: read`, `id-token: write`) and a GitHub-hosted runner; do not publish from regular PR CI.
- [ ] On npm, configure the **Trusted Publisher** to match the exact GitHub account `yutaka-art`, repository `ado-iteration-cli`, and workflow filename `publish.yml`. Consider an environment and a stage-only approval flow.
- [ ] Choose whether direct `npm publish` or `npm stage publish` is permitted for the trusted publisher. Stage-only publication requires the maintainer's explicit approval and 2FA before registry promotion.
- [ ] Keep the `scripts/guard-publish.mjs` safeguard: `ADO_ITERATION_PUBLISH_APPROVED=yes` should only be present in an explicitly approved release job, never in the general CI workflow.
- [ ] Ensure the installed Node.js/npm versions meet the current npm Trusted Publishing requirements; verify a successful OIDC release before restricting alternate access methods.

Sources: [npm Trusted Publishing](https://docs.npmjs.com/trusted-publishers/) · [npm Staged Publishing](https://docs.npmjs.com/staged-publishing/). No `publish.yml` workflow is currently present. Do **not** create a Trusted Publisher connection until the exact workflow and release plan have been reviewed.

## 5. Release procedure for the next version

1. Prepare the version bump and implementation on a feature branch; run the quality gate in section 3 and open a PR to `main`.
2. Review and merge only after CI succeeds. Confirm the intended package version is not present in npm and ensure the chosen publish workflow/approval method is ready.
3. Publish exactly once using the reviewed method. Validate `npm view <package>@<version> bin --json`, `dist-tags`, and a **fresh registry installation** before announcing the release.
4. Tag the released commit and create a corresponding GitHub Release with accurate feature and validation notes.
5. Update README, CHANGELOG, validation records and release documentation with observed results. Do not claim untested platforms or operations are verified.

If the existing manual fallback is needed for a **new** approved version only, the project uses a `prepublishOnly` guard that requires the `ADO_ITERATION_PUBLISH_APPROVED=yes` environment variable. That guard does not replace npm login/2FA or release authorization.

## 6. Planned articles

- [ ] Zenn part 1: Azure DevOps Iteration Path generation with PowerShell, REST API, scheduling and idempotency.
- [ ] Zenn part 2: TypeScript CLI, safety tests, GitHub Actions CI, npm packaging, public release and cross-platform caveats.

Reference the actual [GitHub repository](https://github.com/yutaka-art/ado-iteration-cli) and [npm package](https://www.npmjs.com/package/ado-iteration-cli).
