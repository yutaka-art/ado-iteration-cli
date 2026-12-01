# Security policy

## Supported versions

This package is currently a pre-release. Security fixes will target the latest preview.

## Reporting a vulnerability

**Do not disclose vulnerabilities or credentials in a public GitHub issue.**
Once the repository exists, use its **Security → Advisories → Report a vulnerability** feature (maintainers must enable private reporting).
If that feature is unavailable, contact the maintainer privately by a method they publish in the repository.

Never attach Azure DevOps PATs, Entra tokens, real customer URLs, private identifiers or unredacted logs.

## Operational safety

- `plan` is entirely offline; `create --what-if` reads the API but does not write.
- Azure DevOps modifications are not transactional. Partial creation can occur on HTTP failure.
- Prefer Entra ID. Do not pass secrets as CLI flags; use appropriate environment or managed identity mechanisms.
- The CLI validates only sibling Iteration ranges for conflicts. Parallel jobs can race; serialize runs for the same parent.
