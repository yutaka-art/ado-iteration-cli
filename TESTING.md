# Local and CI verification — v0.4.3

This file describes how to recheck the current release candidate. Historical evidence and outstanding publication tasks are recorded in [docs/VALIDATION.md](docs/VALIDATION.md) and [docs/PUBLISHING.md](docs/PUBLISHING.md).

## 1. Local checks (PowerShell 7)

Run from the project root with Node.js 22 or 24 and access to the npm registry:

```powershell
npm ci
npm run check
npm audit
npm run pack:check
npm run smoke
npm pack --dry-run
node .\dist\cli.js --version   # 0.4.3
```

Expected: TypeScript build, type checking, ESLint and **76** Node test cases pass; the npm package inspection and smoke test succeed. `npm audit` is a point-in-time check: an advisory can appear later even when the result was previously zero.

## 2. Safe Azure DevOps checks

First, perform an offline plan:

```powershell
node .\dist\cli.js plan --start-date 2027-01-04 --unit week --every 2 --count 6
```

For remote verification, login to a tenant that can access the test Project, and run `--what-if` before any real writes. Replace all examples below with your own non-production Project/Team:

```powershell
az login --allow-no-subscriptions
node .\dist\cli.js create --org example-org --project example-project --team 'example Team' --start-date 2027-01-04 --unit week --every 2 --count 6 --what-if
```

If that preview is correct and the test Project may be modified, repeat **without** `--what-if` and expect `Created / Assigned` for new entries. Repeating the exact same command should give `Existing / AlreadyAssigned`.

`--what-if` contacts the API but must not write. A `Planned` status means a node or assignment is missing; an `Existing` status means the node is already present with matching dates.

## 3. Windows Azure CLI authentication regression

v0.4.3 fixes Windows Azure CLI token acquisition when `az` resolves to `az.cmd`. Check both a successful `az account get-access-token` command and the CLI's `create --what-if` with no `AZDO_BEARER_TOKEN` override. Avoid printing the token in logs or sharing it publicly.

To diagnose the CLI version being used:

```powershell
node .\dist\cli.js --version
Get-Command ado-iteration -All | Select-Object Name, Source
npm ls -g --depth=0
```

If an older global package uses the same `ado-iteration` executable, uninstall only that older package before reinstalling the current local package. Avoid `npm install -g . --force` as an initial fix.

## 4. GitHub CI matrix

`.github/workflows/ci.yml` runs on `main` pushes and Pull Requests across Windows, Ubuntu and macOS with Node.js 22 and 24. It runs `npm ci`, the checks, a runtime dependency audit, and package validation. The install smoke test runs only in the **Ubuntu / Node.js 24** matrix entry; other jobs skip this step by design.

The v0.4.3 authentication fix merged in PR #3 with six passing CI jobs. See [docs/VALIDATION.md](docs/VALIDATION.md) for the run link and recorded evidence.
