# Coarena AI Studio

A responsive AI coding-agent and live repository studio foundation.

## Product direction

- Clean, white, responsive workspace for phone, tablet, and desktop.
- Collapsible project/repository navigation and persistent agent prompt.
- Coarena as the sole model provider, with multiple server-managed API keys, health checks, streaming, quota-aware rotation, and failover.
- Multi-file coding agent with task checkpoints, diffs, file-tree synchronization, and resumable sessions.
- Isolated project runtime with preview, console, build output, and visual inspection.
- GitHub repository, branch, commit, pull-request, and merge workflows.
- Optional Vercel, Netlify, and Cloudflare Pages deployment adapters.

## Important integration requirements

This repository was empty when inspected. No existing application, framework, tests, or connected-project configuration was available to preserve or extend.

Do not claim that provider, GitHub OAuth, project runtime, or deployment integrations are live until they have been implemented with valid credentials and verified against their real APIs. Coarena's API base URL, authentication scheme, streaming protocol, supported model identifiers, and rate limits must be taken from its official documentation; do not invent endpoints or model names.

## Security requirements

- Store provider and deployment secrets only in encrypted server-side secret storage.
- Never persist raw API keys in browser storage, source files, logs, or Git history.
- Use short-lived scoped credentials and explicit repository permissions.
- Execute generated or imported code only in an isolated sandbox, never in the application origin.
- Require confirmation for destructive Git operations and protected-branch merges.

## Delivery status

This commit establishes the product specification and implementation guardrails only. It is not a completed coding agent, and no live integrations or deployments are claimed. Next implementation stage: establish the application framework and backend, then implement and test each integration against real credentials and documented APIs.
