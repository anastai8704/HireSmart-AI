# Security policy

This repository is an academic project, not a managed production service. The current default branch is the focus of security maintenance; no response-time or long-term support commitment is implied.

## Reporting a vulnerability

Use GitHub private vulnerability reporting if enabled. Otherwise contact the maintainer privately via the contact information on the [GitHub profile](https://github.com/anastai8704). Do not open a public issue containing credentials, personal data, resume content, payment details or exploitable proof of concept. Include a concise description, affected version or commit, impact and safe reproduction details using synthetic data.

## Safe operation

- Use test credentials and isolated data for development.
- Do not commit secrets. Follow the environment templates.
- Review [security operations](docs/SECURITY-OPERATIONS.md) before exposing the application publicly.
- Dependency and CI checks are not a production security certification.

Rotate any previously exposed database, payment, AI, storage or mail credential only in its issuing service. Review the environment template and actual deployed configuration; do not assume every optional integration is enabled.
