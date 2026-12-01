# OSS / npm Publishing checklist (v0.4 preview)

**v0.4.2 dependency updates require online validation.** First run `npm install`, `npm audit fix` (without `--force`), `npm run check`, and `npm audit`. Commit the generated lockfile. CI now uses `npm ci` and will fail without that lockfile. Do not publish if unresolved Critical vulnerabilities remain.

**Publishing is deliberately disabled.** There is no GitHub repository or npm package created automatically by this archive.

## 1. Verify ownership and content

- Confirm employer IP policies, license eligibility, and whether the original code can be released under MIT.
- Replace the placeholder `Copyright (c) 2026 Contributors` if necessary.
- Sanitize any private names in the code, tests, logs and documentation.
- Decide a real npm package name / scope and a GitHub repository address; confirm scope ownership and name availability.
- Change `package.json` `name` and add an exact `repository` URL matching the public GitHub repository, e.g. `{"type":"git","url":"git+https://github.com/OWNER/REPO.git"}`.
- Generate and **commit** a real `package-lock.json` using `npm install` in an environment with access to the npm registry. The GitHub Actions workflow already uses `npm ci`; do not push it until a verified lockfile is committed. Do not handwrite the lockfile.
- In `README.md`, replace placeholder install examples with the actual package name.

## 2. Local release gate

```powershell
npm install
npm run check
npm run pack:check
npm run smoke
npm pack --dry-run
```

- Review package contents; only `dist`, README, LICENSE and package metadata should ship.
- Confirm `--what-if` and `Existing` with a dedicated Azure DevOps test project.
- Confirm **real** Team assignment (`Assigned`) and repeat assignment (`AlreadyAssigned`). The current live evidence only proves `Planned` on `--what-if`.

## 3. GitHub release preparation

- Initialize a repository, commit source, and push to a public repo only after review.
- Check that the CI matrix passes on Windows, macOS, Linux for Node 22 and 24.
- Configure branch protection, Dependabot, and private vulnerability reporting.
- Resolve third-party notices if adding dependencies.

## 4. Publish on npm with OIDC

Trusted Publishing requires **Node >=22.14.0 and npm >=11.5.1** and a GitHub-hosted runner. npm needs the *actual* package name, GitHub repository metadata, and a trusted publisher referring to the same GitHub workflow filename. On npm, select whether direct `npm publish` is permitted. See https://docs.npmjs.com/trusted-publishers/ .

- Publish the initial package through your approved npm-account process if package settings are not yet available for configuring a trusted publisher.
- Configure the publisher on npm and the GitHub publishing workflow, setting `permissions: {id-token: write, contents: read}`.
- Trusted publisher configurations must complete their first successful publish within two days of setup.
- Before release, explicitly set `ADO_ITERATION_PUBLISH_APPROVED=yes` in the trusted workflow *after* reviewing the checklist; this project ships a `prepublishOnly` safety guard.
- Use a separate human-reviewed tag/release process. **No auto-publish workflow is included in v0.4**; review and enable one only after the above items are complete.

## Why no lockfile or publish workflow?

The authoring environment has TypeScript compiler & Node types available but no access to the npm registry, so it cannot generate and independently verify a genuine `package-lock.json` or run the new ESLint dependency. This preview leaves that part for your own online test environment rather than creating an unverified lockfile.
