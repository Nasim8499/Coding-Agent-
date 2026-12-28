import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, type ChildProcess } from 'node:child_process';

const root = path.resolve(process.env.WORKSPACE_ROOT ?? process.cwd());
const excluded = new Set(['.git', 'node_modules', 'dist', 'coverage', '.next']);
const secretNames = new Set(['.env', '.env.local', '.env.production', '.npmrc', 'id_rsa', 'id_ed25519']);
let preview: ChildProcess | undefined;
let previewLog = '';

function safePath(relative: string): string {
  if (!relative || path.isAbsolute(relative) || relative.includes('\\')) throw new Error('Use a relative workspace path.');
  const target = path.resolve(root, relative);
  if (target !== root && !target.startsWith(root + path.sep)) throw new Error('Path escapes the workspace.');
  const segments = path.relative(root, target).split(path.sep);
  if (segments.some((s) => excluded.has(s) || secretNames.has(s) || s.endsWith('.pem') || s.endsWith('.key'))) {
    throw new Error('This path is protected.');
  }
  return target;
}

function filesUnder(dir: string, prefix = ''): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (excluded.has(entry.name) || secretNames.has(entry.name) || entry.name.endsWith('.pem') || entry.name.endsWith('.key')) continue;
    const rel = path.posix.join(prefix, entry.name);
    if (entry.isDirectory()) out.push(...filesUnder(path.join(dir, entry.name), rel));
    else if (entry.isFile()) out.push(rel);
  }
  return out;
}

const server = new McpServer({ name: 'coarena-live-workspace', version: '1.0.0' });

server.tool('workspace_status', 'Show workspace root and live preview process status.', {}, async () => ({
  content: [{ type: 'text', text: JSON.stringify({
    root, previewRunning: Boolean(preview && preview.exitCode === null),
    previewUrl: preview && preview.exitCode === null ? `http://localhost:${process.env.PORT ?? '3000'}` : null,
    recentOutput: previewLog.slice(-3500),
  }, null, 2) }],
}));

server.tool('workspace_list_files', 'List workspace files while excluding secrets, dependencies and build artifacts.', {
  limit: z.number().int().min(1).max(500).optional(),
}, async ({ limit }) => ({
  content: [{ type: 'text', text: filesUnder(root).slice(0, limit ?? 250).join('\n') || '(no files)' }],
}));

server.tool('workspace_read_file', 'Read a text file in the connected workspace. Protected files cannot be read.', {
  path: z.string().min(1).max(500),
}, async ({ path: relative }) => {
  const target = safePath(relative);
  if (!fs.existsSync(target) || !fs.statSync(target).isFile()) throw new Error('File not found.');
  const content = fs.readFileSync(target, 'utf8');
  if (Buffer.byteLength(content) > 100_000) throw new Error('File exceeds 100 KB read limit.');
  return { content: [{ type: 'text', text: content }] };
});

server.tool('workspace_write_file', 'Write a text file into the connected workspace. Changes are made in-place so the running Vite/React preview can hot reload.', {
  path: z.string().min(1).max(500),
  content: z.string().max(200_000),
}, async ({ path: relative, content }) => {
  const target = safePath(relative);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content, 'utf8');
  return { content: [{ type: 'text', text: `Updated ${path.relative(root, target)} in the active workspace. The dev server should hot-reload supported changes.` }] };
});

server.tool('workspace_start_preview', 'Start the existing npm dev script and return the actual server output/URL.', {}, async () => {
  if (preview && preview.exitCode === null) {
    return { content: [{ type: 'text', text: `Already running.\n${previewLog.slice(-3500)}` }] };
  }
  const packageFile = path.join(root, 'package.json');
  if (!fs.existsSync(packageFile)) throw new Error('package.json is missing.');
  const manifest = JSON.parse(fs.readFileSync(packageFile, 'utf8')) as { scripts?: Record<string, string> };
  if (!manifest.scripts?.dev) throw new Error('No npm dev script configured.');
  previewLog = '';
  preview = spawn('npm', ['run', 'dev'], {
    cwd: root,
    env: { ...process.env, PORT: process.env.PORT ?? '3000' },
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: process.platform === 'win32',
  });
  preview.stdout?.on('data', (chunk: Buffer) => { previewLog += chunk.toString(); });
  preview.stderr?.on('data', (chunk: Buffer) => { previewLog += chunk.toString(); });
  await new Promise((resolve) => setTimeout(resolve, 1800));
  return { content: [{ type: 'text', text: `Started dev process PID ${preview.pid ?? 'unknown'}. Verify readiness from this output; do not assume it is ready.\n${previewLog.slice(-3500)}` }] };
});

server.tool('workspace_run_check', 'Run one supported npm verification script; arbitrary shell commands are not exposed.', {
  check: z.enum(['build', 'lint', 'test']),
}, async ({ check }) => {
  const packageFile = path.join(root, 'package.json');
  const manifest = JSON.parse(fs.readFileSync(packageFile, 'utf8')) as { scripts?: Record<string, string> };
  if (!manifest.scripts?.[check]) throw new Error(`No '${check}' script configured.`);
  const result = await new Promise<{ code: number | null; output: string }>((resolve) => {
    let output = '';
    const child = spawn('npm', ['run', check], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'], shell: process.platform === 'win32' });
    child.stdout?.on('data', (chunk: Buffer) => { output += chunk.toString(); });
    child.stderr?.on('data', (chunk: Buffer) => { output += chunk.toString(); });
    child.on('close', (code) => resolve({ code, output }));
    child.on('error', (error) => resolve({ code: 1, output: error.message }));
  });
  return { content: [{ type: 'text', text: `${check}: ${result.code === 0 ? 'PASS' : 'FAILED'} (exit ${result.code})\n${result.output.slice(-7000)}` }], isError: result.code !== 0 };
});

await server.connect(new StdioServerTransport());
