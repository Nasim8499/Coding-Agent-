# Gemini Task — Build and iterate through the connected MCP workspace

Implement the real Coarena AI Studio application in this repository. Use the connected local MCP server so your edits affect the active working tree and the live preview.

## Start here — mandatory

1. Read `README.md` and `docs/MCP_LIVE_WORKSPACE.md`.
2. Confirm `coarena-live-workspace` is connected. Call `workspace_status` and `workspace_list_files`.
3. If MCP is disconnected, stop and report the exact setup issue. Do not pretend it is connected.
4. Use MCP tools to inspect and edit the repository itself. Do not create a detached duplicate project.

## Implementation

Build on the existing React/Vite/Express codebase. Preserve working UI and flows; inspect before replacing. Deliver a polished responsive AI coding agent with:
- Chat-first coding workspace, project/file navigation, editor, multi-file diffs, task checkpoints and persistent project state.
- MCP connection manager in the UI: add/edit/remove server configurations, connection state, tool discovery, per-tool approvals, execution history, timeout/error states and secure credential handling.
- Coarena provider integration only according to verified official API documentation. Never invent endpoints, models or streaming behavior. Keep keys server-side.
- GitHub OAuth and repository/branch/file/commit/PR workflows using least-privilege permissions and explicit confirmation for destructive operations.
- Isolated code execution, terminal/build output and live preview.
- Authentication, authorization, persistence, audit logs, rate limiting, validation and safe error handling.
- Deployment adapters only where official API documentation and credentials are available.

## Required real-time iteration workflow

1. Inspect the existing app and identify the smallest valuable implementation slice.
2. Apply code changes using `workspace_write_file` to the connected working tree.
3. Install dependencies if needed.
4. Call `workspace_start_preview` and use the actual URL reported by Vite/Express.
5. Open the page in the available browser and inspect the rendered result.
6. When a change is requested, edit the same files through MCP, wait for HMR/React refresh, and re-inspect the updated page. Do not make a mockup or export a second copy.
7. Run `workspace_run_check` for build, lint and test where configured. Fix failures.
8. Keep the dev server running during the session if possible.

If the browser cannot reach the local preview, explain the environment limitation and provide actual process output. Do not claim a live visual preview without opening the page.

## Security

- Never commit or expose API keys, OAuth tokens, cookies, environment files or private keys.
- Store credentials only in server-side secret storage/environment variables.
- Do not execute untrusted generated code on the application origin or shared server; use isolated runtimes.
- MCP tools are privileged: validate all arguments and require user approval for consequential actions.
- No arbitrary shell execution tool should be exposed to remote users.
- Do not bypass authentication, authorization, provider limits or safety controls.

## Report

List implemented features, changed files, MCP tools used, exact preview URL and whether it was visually inspected, actual build/lint/test results, integration states (implemented/verified/setup-required/blocked), commit SHA, PR URL and unresolved blockers. Never fabricate test results or deployment status.
