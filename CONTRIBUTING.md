# Contributing to HireSmart AI

HireSmart AI started as an MCA team project. You can help by reproducing a bug, improving a setup step, adding a test or fixing a feature.

## Report a problem

Search [existing issues](https://github.com/anastai8704/HireSmart-AI/issues) first. For a new bug, include the affected workspace (candidate, recruiter or admin), the steps to reproduce it, what you expected and what happened. Include your Node.js version and browser when relevant.

Use fictional profiles and sample resumes. Remove names, contact details, tokens, cookies and payment information from logs and screenshots. Report security issues privately using the [security policy](SECURITY.md).

## Make a change

1. Fork the repository. In the [local setup instructions](README.md#6-installation--local-setup), clone your fork and follow the remaining steps from the project root.
2. Create a branch from the latest `main`, for example `git switch -c fix/saved-job-filter`.
3. Keep the change focused. For a bug fix, add a test that reproduces the problem when possible. Server tests live in [server/test](server/test/) and React tests sit alongside the components in [client/src](client/src/).
4. Run the relevant [checks](README.md#10-testing--verification). For a documentation change, check each edited link and verify commands against the package scripts.
5. Review `git status` and `git diff --cached` before committing. Keep local configuration, uploaded documents, database backups and build output out of the commit.

## Open a pull request

Push your branch to your fork and open a pull request against `anastai8704/HireSmart-AI` on `main`. Describe the problem, the change and how you tested it. Link a related issue if one exists. For a UI change, include a screenshot with fictional data.

If the change affects access permissions, describe which roles you checked. For example, when changing recruiter access to applications, check both a recruiter in the hiring organization and one outside it. Mention any checks you could not run.

The [CI workflow](.github/workflows/ci.yml) runs on pull requests. Review the results and follow up on failures related to your change.
