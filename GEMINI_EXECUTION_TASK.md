# Gemini Autonomous Implementation Handoff

This repository currently contains the product specification only. The application and live integrations have **not** been implemented yet.

## Required execution sequence

1. Inspect the repository and preserve existing work.
2. Select and document the supported application stack.
3. Build the responsive AI coding workspace and project/file management.
4. Integrate Coarena only from its official API documentation; keep secrets server-side.
5. Implement MCP client/server configuration, tool discovery, approvals, execution logs, and secure credential handling.
6. Implement GitHub repository/branch/file/commit/PR workflows with least-privilege OAuth.
7. Add isolated execution and live preview; never execute untrusted code on the app server or origin.
8. Add deployment adapters only for providers whose official APIs and credentials are available.
9. Add authentication, persistence, authorization, audit logs, validation, rate limiting, and error handling.
10. Add automated tests, CI, .env.example, setup docs, architecture docs, and security notes.
11. Run build, lint, type checks, and tests. Record actual output and unresolved blockers.
12. Open/update a PR and merge only after GitHub reports mergeable and required checks pass.

## Acceptance status

- [ ] Runnable application scaffold and development command
- [ ] Responsive chat-first coding workspace
- [ ] Persistent project and file management
- [ ] Coarena integration verified with valid credentials
- [ ] MCP server registry, discovery, approvals, execution and logs
- [ ] GitHub OAuth and repository operations verified
- [ ] Isolated runtime and live preview verified
- [ ] Deployment provider integration verified
- [ ] Authentication, database and security controls
- [ ] CI, tests, build and documentation verified

## Reporting rules

For every milestone, report the commit SHA, changed files, tests actually run, and whether each integration is implemented, verified, setup-required, or blocked. Do not fabricate credentials, API responses, test results, deployments, or merge status.

## Current baseline

PR #1 added the initial product specification and has been merged. This handoff file is an execution checklist, not evidence that the application is complete.