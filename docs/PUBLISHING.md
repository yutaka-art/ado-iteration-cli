# GitHub / npm public release checklist — v0.4.3

**State (2026-12-01):** GitHub repository created but **Private**; `main` has v0.4.3, PR #3 merged, and all six CI matrix jobs passed. `package-lock.json` is committed. npm package `ado-iteration-cli` is **not yet published**. There is no automatic publishing workflow in the repository.

Do not change repository visibility or publish the package until the following reviews are complete.

## 1. Ownership, privacy and license — mandatory

- [ ] Confirm that you have the right to publicly release this code (including employer/contractual IP and prior code provenance).
- [ ] Verify MIT license eligibility and choose an accurate copyright line in `LICENSE` (currently `Copyright (c) 2026 Contributors`). Do not guess the legal owner.
- [ ] Inspect all tracked files **and Git history** for tokens, credentials, customer identifiers, private URLs and confidential material. A `.gitignore` does not remove sensitive data already committed.
- [ ] Review existing GitHub Actions logs and past activity before changing visibility: GitHub makes Actions history/logs and repository history visible after Private → Public. See [GitHub documentation](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility).
- [ ] Review repository description, topics, README, CHANGELOG, SECURITY.md, and package metadata for public-facing wording.

Useful local read-only checks (not a replacement for a full secrets review):

```powershell
git status --short
git log --oneline --all
git ls-files
npm pkg get name version repository license publishConfig
npm pack --dry-run
```

## 2. Quality gate — verified as of 2026-12-01

- [x] Windows: v0.4.3 `npm run check` passed (76 tests), packaging and smoke test passed.
- [x] Windows: v0.4.2 full `npm audit` reported no findings; v0.4.3 retained the same dependencies aside from its package version.
- [x] `main` includes a real committed `package-lock.json`; CI uses `npm ci`.
- [x] PR #3 CI checks passed for **Windows, macOS and Ubuntu / Node 22 and 24**.
- [x] Live Azure DevOps test: six `Created`/`Assigned`; rerun six `Existing`/`AlreadyAssigned`.
- [ ] On the final release commit, rerun `npm ci`, `npm run check`, `npm audit`, `npm run pack:check`, `npm run smoke` and `npm pack --dry-run`.
- [ ] Check that the packaged files only contain intended `dist`, README, LICENSE and metadata (no credentials).

The six CI jobs do not each run the npm install smoke test; the smoke step is limited to Ubuntu/Node 24. See [VALIDATION.md](VALIDATION.md).

## 3. GitHub Public conversion

After the ownership and privacy review, a repository administrator can use **GitHub → Settings → General → Danger Zone → Change repository visibility → Public**. This is a consequential, externally visible action and is **not** performed by this documentation patch.

- [ ] Enable and review branch protection / rulesets for `main` and PR requirements.
- [ ] Review Dependabot, Secret Scanning availability and private vulnerability reporting in GitHub Security settings.
- [ ] Verify the public README, license, Actions results, and `main` after conversion.

## 4. First npm publication (manual, reviewed)

The tentative unscoped package name is **`ado-iteration-cli`**. The earlier `npm view ado-iteration-cli version` returned 404, which did not reserve the name. Confirm availability and npm account ownership immediately before release. npm publication is irreversible for a name/version pair in normal use.

- [ ] Sign in to the intended npm account (`npm login`), confirm `npm whoami`, and enable the required account authentication/2FA controls.
- [ ] Review `package.json` `name`, `version`, `repository.url`, `license`, `files`, `bin`, `publishConfig` and the package tarball.
- [ ] Confirm the release version and intended npm dist-tag. Currently the version is `0.4.3`.
- [ ] Re-run the quality gate in section 2 and review the tarball; inspect potential credentials in `dist` too.
- [ ] Explicitly approve public registry publication (the `prepublishOnly` guard requires `ADO_ITERATION_PUBLISH_APPROVED=yes`).

Example **only after these checks are approved**, in a separate PowerShell session:

```powershell
$env:ADO_ITERATION_PUBLISH_APPROVED = 'yes'
npm publish --access public
Remove-Item Env:ADO_ITERATION_PUBLISH_APPROVED
```

The existing `scripts/guard-publish.mjs` blocks publication unless that variable is set and the package metadata is configured. The environment variable does **not** replace npm authentication, 2FA, ownership or release approval.

- [ ] Verify the published version using `npm view ado-iteration-cli version`.
- [ ] From a clean environment, verify `npm install -g ado-iteration-cli`, `ado-iteration --version` and offline `plan`; optionally test `npx ado-iteration-cli plan ...`.

Official guidance: [publishing unscoped public packages](https://docs.npmjs.com/creating-and-publishing-unscoped-public-packages/).

## 5. Subsequent releases: npm Trusted Publishing (OIDC)

GitHub Actions can publish via npm Trusted Publishing without a long-lived npm publish token. For the first release, use a reviewed manual publish **unless npm offers and you have configured a verified first-release Trusted Publisher path**. Do not assume the current `ci.yml` publishes anything.

- [ ] Create a separate, human-reviewed release workflow such as `.github/workflows/publish.yml` (not included yet), with `permissions: { contents: read, id-token: write }` and a supported GitHub-hosted runner.
- [ ] Configure the npm package's **Trusted Publisher** to match the exact GitHub user, repository and **workflow filename**; select allowed actions appropriately.
- [ ] Keep the existing publication guard; set the approval variable only in the explicitly reviewed release job.
- [ ] Check the npm/Node versions meet the official minimums, then confirm an actual OIDC publication before disabling traditional publishing tokens.
- [ ] Consider staged publishing or manual approval protections to reduce accidental publication risk.

New Trusted Publisher configurations need a first successful publication within the documented expiry window (currently **2 days**). A public GitHub repository is needed for npm provenance to be attached automatically. Refer to the [npm Trusted Publishing guide](https://docs.npmjs.com/trusted-publishers/).

## 6. GitHub release and Zenn articles

- [ ] Tag the exact published commit and create a GitHub Release with accurate installation instructions and changelog notes.
- [ ] Publish Zenn part 1 (PowerShell/REST API foundations) and part 2 (TypeScript CLI/npm/CI), linking the now-public repository and actual npm package URL.
- [ ] Do not describe unpublished or unverified features as already publicly available.
