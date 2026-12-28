# Coarena AI Studio

React/Vite/Express AI coding-agent workspace foundation with a local MCP bridge for Gemini CLI.

## Run

```bash
npm install
npm run dev
```

## Gemini MCP connection

A repository-level MCP configuration is provided at `.gemini/settings.json`. Follow [docs/MCP_LIVE_WORKSPACE.md](docs/MCP_LIVE_WORKSPACE.md) to install dependencies, connect Gemini CLI, inspect the workspace, edit files in-place and launch the live development preview.

The MCP server exposes scoped tools for workspace status, file listing/reading/writing, preview startup and supported project checks. It intentionally does not expose arbitrary shell execution or secret-file access.

## Product direction

- Clean, responsive AI coding workspace.
- Coarena model-provider adapter, using official provider documentation only.
- Multi-file coding agent with diffs, checkpoints and resumable sessions.
- MCP server registry, tool discovery, approval controls and execution logs.
- GitHub repository/branch/commit/PR workflows.
- Isolated project runtime, console and live preview.
- Optional deployment adapters for supported providers.

## Security and integration status

Keep provider and deployment secrets server-side. Never commit API keys or OAuth tokens. Execute untrusted generated code only in an isolated runtime. Require confirmation for destructive Git operations.

The MCP workspace bridge is included as source/configuration; it becomes usable after `npm install` and connecting Gemini CLI. This does not by itself verify a Gemini connection, Coarena credentials, GitHub OAuth, a running preview or a deployment. Verify each against the real environment before claiming it is live.
