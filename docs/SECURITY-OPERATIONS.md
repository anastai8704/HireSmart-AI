# Security operations — maintainer checklist

Status: configuration and documentation prepared; actual provider-side rotation and repository settings require authorized access. Do not mark them completed without verification.

## Credential response

Rotate any previously exposed database, payment, AI, storage or mail credential only in its issuing service. Review the environment template and actual deployed configuration; do not assume every optional integration is enabled.

1. Inventory affected credentials in the provider dashboards without copying values into issues, chats or commits.
2. Revoke exposed credentials as promptly as possible; if a running service needs continuity, create replacements and switch safely before revoking old values. Review provider logs for unexpected use.
3. Store replacement values in the local ignored environment file or deployment secret manager. Generate a fresh random JWT secret and invalidate old sessions where appropriate.
4. Verify only the new credentials work using an isolated test environment. Confirm previous keys are disabled in each issuing service.
5. Do not rewrite Git history without explicit approval and a coordinated plan; revocation is necessary even if history is later cleaned.

## GitHub repository settings

The main branch protection flag was false at the time of this audit. Configure a rule for main requiring pull requests and the applicable passing CI checks; prevent force pushes and deletion. Enable available secret scanning, push protection, Dependabot alerts and security updates. Configuration files alone do not establish that these settings are enabled.

## Deployment gates

- Confirm local tests and current CI results.
- Verify real integrations with test accounts, never live payments or personal resume data.
- Review database access, backups, logs and recovery, TLS, rate limits and application authorization before production exposure.

See [SECURITY.md](../SECURITY.md) for private reporting.
