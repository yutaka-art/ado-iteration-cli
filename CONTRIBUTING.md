# Contributing

Thanks for contributing to Azure DevOps Iteration Generator.

1. Create an issue before large behavioral changes.
2. Do not include organization/project/customer names, tokens or confidential logs in issues, tests or PRs.
3. Use Node.js 22 or 24; run `npm install`, `npm run check`, `npm run pack:check`.
4. Add tests for interval boundaries, API errors, conflicts, and idempotent re-runs.
5. Keep `plan` offline, preserve `create --what-if` as read-only, and do not silently alter existing Iteration dates.
6. Open a focused pull request describing behavior and verification.

> Note: CI currently runs `npm install` until a dependency lockfile is generated and committed from an online environment. The maintainer should switch CI to `npm ci` at that time.
