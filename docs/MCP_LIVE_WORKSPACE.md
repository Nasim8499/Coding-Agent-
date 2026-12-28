# Gemini MCP live workspace

The repository includes a local stdio MCP server. Gemini CLI can connect to the same working directory, inspect files, apply edits in-place, start the existing dev server and run supported checks.

## Setup

Requirements: Node.js 20+, npm and Gemini CLI.

```bash
npm install
gemini
```

Start Gemini CLI from the repository root. The repository-level `.gemini/settings.json` declares the `coarena-live-workspace` MCP server. Confirm the server is connected in Gemini CLI's MCP server list/status before asking it to edit code. If your installed Gemini CLI version does not load repository-level settings, add the same server definition to your user-level Gemini settings and set `cwd` to the absolute repository path.

## MCP tools

- `workspace_status`: root and preview process status.
- `workspace_list_files`: list files excluding dependencies, build output and secrets.
- `workspace_read_file`: read a project file.
- `workspace_write_file`: write directly into the active working tree.
- `workspace_start_preview`: run the repository's `npm run dev`.
- `workspace_run_check`: run the configured build, lint or test script.

The server does not expose arbitrary shell execution. It blocks paths outside the workspace, environment files, private keys, Git internals, dependencies and build output. Treat write operations as privileged and review changes before committing.

## Live edit/preview loop

1. Connect Gemini to this MCP server and confirm `workspace_status`.
2. Install dependencies with `npm install`.
3. Start preview by calling `workspace_start_preview`; inspect the actual ready URL in its output.
4. Open that URL in a browser.
5. Ask Gemini to make changes through `workspace_write_file`. Because it edits the same working tree, Vite HMR/React refresh can update the running page without a separate export/re-import.
6. Reinspect the page after each meaningful change and run checks.

This MCP server provides local workspace access. It does not create a public internet preview URL. Browser access to localhost depends on the browser running in the same reachable environment. Do not claim visual verification unless the page was actually opened.

## Troubleshooting

- If MCP does not connect: run `npm install`, check Node/npm, then restart Gemini CLI from this directory.
- If preview fails: inspect `workspace_status` output and fix the actual dev-server error.
- If the browser cannot reach localhost: use a supported remote development tunnel or hosting preview, with its own secure configuration.
