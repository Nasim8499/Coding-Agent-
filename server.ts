import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Shared Gemini client initialized once on the server
const geminiApiKey = process.env.GEMINI_API_KEY || '';
const ai = new GoogleGenAI({
  apiKey: geminiApiKey,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const ALLOWED_GEMINI_MODELS = new Set(['gemini-helium', 'gemini-3.5-flash-lite']);
const ALLOWED_COARENA_HOSTS = new Set(['api.coarena.ai', 'openrouter.ai']);
const SAFE_SEGMENT = /^[A-Za-z0-9._-]+$/;
const SAFE_BRANCH = /^[A-Za-z0-9._\/-]+$/;

function isSafeRepoPath(filePath: string): boolean {
  if (!filePath || typeof filePath !== 'string') return false;
  if (filePath.startsWith('/') || filePath.includes('\\') || filePath.includes('\0')) return false;
  const parts = filePath.split('/');
  return parts.every((part) => part.length > 0 && part !== '.' && part !== '..');
}

function getSafeCoarenaUrl(rawBase: string | undefined, suffix: string): string {
  const candidate = (rawBase || 'https://api.coarena.ai/v1').trim().replace(/\/+$/, '');
  const parsed = new URL(candidate);
  if (parsed.protocol !== 'https:' || !ALLOWED_COARENA_HOSTS.has(parsed.hostname.toLowerCase())) {
    throw new Error('Unsupported API host. Allowed hosts: api.coarena.ai, openrouter.ai');
  }
  return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}${suffix}`;
}

function parseJsonObject(text: string): Record<string, unknown> {
  const trimmed = text.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const raw = fenceMatch ? fenceMatch[1].trim() : trimmed;
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(raw.slice(start, end + 1)) as Record<string, unknown>;
    }
    throw new Error('Model did not return valid JSON.');
  }
}

function normalizeEdits(rawEdits: unknown): Array<{ path: string; content: string; action: 'update' | 'create' | 'delete' }> {
  if (!Array.isArray(rawEdits)) return [];
  const result: Array<{ path: string; content: string; action: 'update' | 'create' | 'delete' }> = [];
  for (const item of rawEdits) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const filePath = typeof obj.path === 'string' ? obj.path.trim() : '';
    if (!isSafeRepoPath(filePath)) continue;
    const action = obj.action === 'create' || obj.action === 'delete' ? obj.action : 'update';
    const content = typeof obj.content === 'string' ? obj.content : '';
    result.push({ path: filePath, content, action });
  }
  return result;
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '4mb' }));

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
  });
});

// Helper: call Coarena OpenAI-compatible API
async function callCoarenaChat(params: {
  apiKey: string;
  baseUrl?: string;
  model: string;
  systemPrompt: string;
  userPrompt: string;
  jsonMode?: boolean;
}): Promise<string> {
  const url = getSafeCoarenaUrl(params.baseUrl, '/chat/completions');
  const body: Record<string, unknown> = {
    model: params.model,
    messages: [
      { role: 'system', content: params.systemPrompt },
      { role: 'user', content: params.userPrompt },
    ],
    temperature: 0.3,
  };
  if (params.jsonMode) {
    body.response_format = { type: 'json_object' };
  }

  const upstream = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!upstream.ok) {
    const errText = await upstream.text().catch(() => '');
    throw new Error(`Provider returned ${upstream.status}: ${errText.slice(0, 220) || upstream.statusText}`);
  }

  const data = (await upstream.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content || '';
}

// Coarena live connection test
app.post('/api/coarena/test', async (req: Request, res: Response) => {
  const { apiKey, baseUrl } = (req.body || {}) as { apiKey?: string; baseUrl?: string };
  if (!apiKey || typeof apiKey !== 'string' || apiKey.trim().length < 6) {
    res.status(400).json({ ok: false, message: 'Enter a valid API key to test.' });
    return;
  }

  const startedAt = Date.now();
  try {
    const modelsUrl = getSafeCoarenaUrl(baseUrl, '/models');
    const upstream = await fetch(modelsUrl, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey.trim()}`,
      },
    });
    const latencyMs = Date.now() - startedAt;

    if (!upstream.ok) {
      const errBody = await upstream.text().catch(() => '');
      res.status(upstream.status >= 400 && upstream.status < 600 ? upstream.status : 502).json({
        ok: false,
        latencyMs,
        message: `Connection failed (${upstream.status}): ${errBody.slice(0, 160) || upstream.statusText}`,
      });
      return;
    }

    const payload = (await upstream.json()) as { data?: Array<{ id?: string }> };
    const models = Array.isArray(payload.data)
      ? payload.data.map((m) => m.id).filter((id): id is string => typeof id === 'string').slice(0, 12)
      : [];

    res.json({
      ok: true,
      latencyMs,
      models,
      message: models.length > 0 ? `Connected (${models.length} models ready)` : 'Connected successfully',
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to reach provider endpoint.';
    res.status(502).json({
      ok: false,
      latencyMs: Date.now() - startedAt,
      message,
    });
  }
});

// Main AI coding agent endpoint (supports server-side Gemini or user's Coarena key)
app.post('/api/agent/chat', async (req: Request, res: Response) => {
  const {
    prompt,
    provider = 'gemini',
    model = 'gemini-helium',
    coarenaApiKey,
    coarenaBaseUrl,
    files = [],
    selectedElement,
    history = [],
  } = (req.body || {}) as {
    prompt?: string;
    provider?: 'gemini' | 'coarena';
    model?: string;
    coarenaApiKey?: string;
    coarenaBaseUrl?: string;
    files?: Array<{ path: string; content: string }>;
    selectedElement?: {
      selector?: string;
      tagName?: string;
      text?: string;
      className?: string;
    } | null;
    history?: Array<{ role: string; text: string }>;
  };

  if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
    res.status(400).json({ error: 'Prompt is required.' });
    return;
  }

  const fileContext = (Array.isArray(files) ? files : [])
    .slice(0, 10)
    .map((f) => `--- FILE: ${f.path} ---\n${String(f.content || '').slice(0, 12000)}`)
    .join('\n\n');

  const recentHistory = (Array.isArray(history) ? history : [])
    .slice(-6)
    .map((h) => `${h.role === 'user' ? 'User' : 'Agent'}: ${String(h.text || '').slice(0, 600)}`)
    .join('\n');

  const elementNote = selectedElement
    ? `\nSelected preview element: <${selectedElement.tagName || 'div'}> selector="${selectedElement.selector || ''}" class="${selectedElement.className || ''}" text="${String(selectedElement.text || '').slice(0, 200)}"`
    : '';

  const systemInstruction = `You are a precision full-stack coding agent inside Build Studio.
Your job is to inspect the current project files and make clean, minimal, working updates that render immediately inside the live HTML/CSS/JS preview iframe.
Always respond with valid JSON matching this schema:
{
  "summary": "Brief 1-3 sentence explanation of the edits made.",
  "edits": [
    { "path": "index.html", "action": "update", "content": "full updated file content" }
  ],
  "followUps": ["Short next suggestion 1", "Short next suggestion 2", "Short next suggestion 3"]
}
Rules:
- Only include files you actually changed or created in "edits".
- For previewable HTML files (index.html), return complete valid HTML including clean styling (Tailwind CDN script is supported or clean inline CSS) and interactive JS so the live iframe preview updates cleanly.
- If the user asks a pure question without requesting code edits, return an empty "edits" array and answer clearly in "summary".
- Keep UI design crisp, white-themed, high-contrast, and responsive across mobile, tablet, and desktop.`;

  const userPayload = `Recent conversation:\n${recentHistory || '(none)'}\n${elementNote}\n\nCurrent workspace files:\n${fileContext || '(empty project)'}\n\nUser instruction:\n${prompt.trim()}`;

  try {
    if (provider === 'coarena') {
      if (!coarenaApiKey || typeof coarenaApiKey !== 'string' || !coarenaApiKey.trim()) {
        res.status(400).json({ error: 'Coarena API key is not configured. Open Settings to add your key or switch to Gemini.' });
        return;
      }
      const rawText = await callCoarenaChat({
        apiKey: coarenaApiKey.trim(),
        baseUrl: coarenaBaseUrl,
        model: typeof model === 'string' && model.trim() ? model.trim() : 'gpt-4o-mini',
        systemPrompt: systemInstruction,
        userPrompt: userPayload,
        jsonMode: true,
      });
      const parsed = parseJsonObject(rawText);
      res.json({
        summary: typeof parsed.summary === 'string' ? parsed.summary : 'Applied requested workspace updates.',
        edits: normalizeEdits(parsed.edits),
        followUps: Array.isArray(parsed.followUps)
          ? parsed.followUps.filter((x): x is string => typeof x === 'string').slice(0, 3)
          : [],
        providerUsed: 'coarena',
        modelUsed: model,
      });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Server Gemini API key is not set. Check Settings > Secrets or connect a Coarena API key.',
      });
      return;
    }

    const safeModel = ALLOWED_GEMINI_MODELS.has(model) ? model : 'gemini-helium';
    const interaction = await ai.interactions.create({
      model: safeModel,
      input: userPayload,
      system_instruction: systemInstruction,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            summary: { type: 'string' },
            edits: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  path: { type: 'string' },
                  action: { type: 'string' },
                  content: { type: 'string' },
                },
                required: ['path', 'action', 'content'],
              },
            },
            followUps: {
              type: 'array',
              items: { type: 'string' },
            },
          },
          required: ['summary', 'edits', 'followUps'],
        },
      },
    });

    const parsed = parseJsonObject(interaction.output_text || '{}');
    res.json({
      summary: typeof parsed.summary === 'string' ? parsed.summary : 'Updated your workspace files.',
      edits: normalizeEdits(parsed.edits),
      followUps: Array.isArray(parsed.followUps)
        ? parsed.followUps.filter((x): x is string => typeof x === 'string').slice(0, 3)
        : [],
      providerUsed: 'gemini',
      modelUsed: safeModel,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Coding agent request failed.';
    res.status(502).json({ error: message });
  }
});

// Contextual inline AI suggestions for selected DOM element in Edit Mode
app.post('/api/agent/suggest', async (req: Request, res: Response) => {
  const { element, provider = 'gemini', coarenaApiKey, coarenaBaseUrl, coarenaModel } = (req.body || {}) as {
    element?: { tagName?: string; text?: string; className?: string; id?: string; styles?: Record<string, string> };
    provider?: 'gemini' | 'coarena';
    coarenaApiKey?: string;
    coarenaBaseUrl?: string;
    coarenaModel?: string;
  };

  if (!element || typeof element !== 'object') {
    res.status(400).json({ error: 'Selected element details are required.' });
    return;
  }

  const systemInstruction = `You provide 4 crisp, practical inline UI editing suggestions for a selected DOM element inside a visual website inspector.
Return valid JSON:
{
  "suggestions": [
    {
      "id": "unique-id",
      "label": "Short 2-4 word button label",
      "description": "One short line explaining the change",
      "newText": "Optional updated text or empty string to keep current text",
      "stylePatch": { "fontSize": "...", "color": "...", "padding": "...", "borderRadius": "...", "backgroundColor": "...", "fontWeight": "...", "lineHeight": "..." }
    }
  ]
}
Keep all suggestions high-contrast, tasteful, modern, and safe for light-mode UIs. Only include CSS properties in stylePatch that actually improve the element.`;

  const promptText = `Selected element:\nTag: <${element.tagName || 'div'}>\nText: "${String(element.text || '').slice(0, 300)}"\nClasses: "${String(element.className || '').slice(0, 200)}"\nCurrent styles: ${JSON.stringify(element.styles || {})}`;

  try {
    let rawJson = '';
    if (provider === 'coarena' && coarenaApiKey?.trim()) {
      rawJson = await callCoarenaChat({
        apiKey: coarenaApiKey.trim(),
        baseUrl: coarenaBaseUrl,
        model: coarenaModel || 'gpt-4o-mini',
        systemPrompt: systemInstruction,
        userPrompt: promptText,
        jsonMode: true,
      });
    } else if (process.env.GEMINI_API_KEY) {
      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: promptText,
        system_instruction: systemInstruction,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
        },
      });
      rawJson = interaction.output_text || '{}';
    } else {
      res.status(503).json({ error: 'No AI provider key configured on server.' });
      return;
    }

    const parsed = parseJsonObject(rawJson);
    const list = Array.isArray(parsed.suggestions) ? parsed.suggestions.slice(0, 4) : [];
    res.json({ suggestions: list });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to generate suggestions.';
    res.status(502).json({ error: message });
  }
});

// Helper for GitHub REST calls
async function githubFetch(token: string, apiPath: string, options: RequestInit = {}): Promise<globalThis.Response> {
  return fetch(`https://api.github.com${apiPath}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
}

// GitHub: verify token and get user profile
app.post('/api/github/user', async (req: Request, res: Response) => {
  const { token } = (req.body || {}) as { token?: string };
  if (!token || typeof token !== 'string' || !token.trim()) {
    res.status(400).json({ error: 'GitHub Personal Access Token is required.' });
    return;
  }
  try {
    const ghRes = await githubFetch(token.trim(), '/user');
    if (!ghRes.ok) {
      res.status(ghRes.status).json({ error: `GitHub authentication failed (${ghRes.status}).` });
      return;
    }
    const user = (await ghRes.json()) as { login: string; name?: string; avatar_url?: string; public_repos?: number };
    res.json({
      login: user.login,
      name: user.name || user.login,
      avatarUrl: user.avatar_url || '',
      publicRepos: user.public_repos ?? 0,
    });
  } catch {
    res.status(502).json({ error: 'Unable to reach GitHub API.' });
  }
});

// GitHub: list repositories
app.post('/api/github/repos', async (req: Request, res: Response) => {
  const { token } = (req.body || {}) as { token?: string };
  if (!token || typeof token !== 'string' || !token.trim()) {
    res.status(400).json({ error: 'GitHub token is required.' });
    return;
  }
  try {
    const ghRes = await githubFetch(token.trim(), '/user/repos?sort=updated&per_page=30&affiliation=owner,collaborator');
    if (!ghRes.ok) {
      res.status(ghRes.status).json({ error: `Failed to list repositories (${ghRes.status}).` });
      return;
    }
    const repos = (await ghRes.json()) as Array<{
      id: number;
      name: string;
      full_name: string;
      owner: { login: string };
      private: boolean;
      default_branch: string;
      description?: string;
      updated_at: string;
      html_url: string;
    }>;
    res.json({
      repos: repos.map((r) => ({
        id: r.id,
        name: r.name,
        fullName: r.full_name,
        owner: r.owner.login,
        isPrivate: r.private,
        defaultBranch: r.default_branch,
        description: r.description || '',
        updatedAt: r.updated_at,
        htmlUrl: r.html_url,
      })),
    });
  } catch {
    res.status(502).json({ error: 'Unable to reach GitHub API.' });
  }
});

// GitHub: list branches
app.post('/api/github/branches', async (req: Request, res: Response) => {
  const { token, owner, repo } = (req.body || {}) as { token?: string; owner?: string; repo?: string };
  if (!token?.trim() || !owner || !repo || !SAFE_SEGMENT.test(owner) || !SAFE_SEGMENT.test(repo)) {
    res.status(400).json({ error: 'Valid token, owner, and repo are required.' });
    return;
  }
  try {
    const ghRes = await githubFetch(token.trim(), `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/branches?per_page=40`);
    if (!ghRes.ok) {
      res.status(ghRes.status).json({ error: `Failed to list branches (${ghRes.status}).` });
      return;
    }
    const branches = (await ghRes.json()) as Array<{ name: string; commit: { sha: string } }>;
    res.json({
      branches: branches.map((b) => ({ name: b.name, sha: b.commit.sha })),
    });
  } catch {
    res.status(502).json({ error: 'Unable to reach GitHub API.' });
  }
});

// GitHub: Pull repository tree & text file contents (up to 25 small text files)
app.post('/api/github/pull', async (req: Request, res: Response) => {
  const { token, owner, repo, branch } = (req.body || {}) as {
    token?: string;
    owner?: string;
    repo?: string;
    branch?: string;
  };
  if (
    !token?.trim() ||
    !owner ||
    !repo ||
    !branch ||
    !SAFE_SEGMENT.test(owner) ||
    !SAFE_SEGMENT.test(repo) ||
    !SAFE_BRANCH.test(branch)
  ) {
    res.status(400).json({ error: 'Valid token, owner, repo, and branch are required.' });
    return;
  }
  try {
    const refRes = await githubFetch(
      token.trim(),
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/ref/heads/${branch.split('/').map(encodeURIComponent).join('/')}`,
    );
    if (!refRes.ok) {
      res.status(refRes.status).json({ error: `Unable to load branch ref (${refRes.status}).` });
      return;
    }
    const refData = (await refRes.json()) as { object: { sha: string } };
    const headSha = refData.object.sha;

    const treeRes = await githubFetch(
      token.trim(),
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${headSha}?recursive=1`,
    );
    if (!treeRes.ok) {
      res.status(treeRes.status).json({ error: `Unable to load file tree (${treeRes.status}).` });
      return;
    }
    const treeData = (await treeRes.json()) as { tree?: Array<{ path: string; type: string; size?: number; sha: string }> };
    const blobs = (treeData.tree || [])
      .filter((entry) => entry.type === 'blob' && isSafeRepoPath(entry.path) && (entry.size ?? 0) < 120000)
      .filter((entry) => /\.(html|css|js|ts|tsx|jsx|json|md|svg|txt)$/i.test(entry.path))
      .slice(0, 20);

    const files: Array<{ path: string; content: string; sha: string }> = [];
    for (const blob of blobs) {
      const contentRes = await githubFetch(
        token.trim(),
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${blob.path.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(branch)}`,
      );
      if (contentRes.ok) {
        const c = (await contentRes.json()) as { content?: string; encoding?: string };
        if (c.content && c.encoding === 'base64') {
          files.push({
            path: blob.path,
            content: Buffer.from(c.content, 'base64').toString('utf8'),
            sha: blob.sha,
          });
        }
      }
    }

    res.json({ headSha, files, totalFiles: (treeData.tree || []).filter((e) => e.type === 'blob').length });
  } catch {
    res.status(502).json({ error: 'Unable to pull repository from GitHub.' });
  }
});

// GitHub: Commit & push multiple file updates atomically via Git Data API
app.post('/api/github/commit', async (req: Request, res: Response) => {
  const { token, owner, repo, branch, message, files } = (req.body || {}) as {
    token?: string;
    owner?: string;
    repo?: string;
    branch?: string;
    message?: string;
    files?: Array<{ path: string; content: string; action?: string }>;
  };

  if (
    !token?.trim() ||
    !owner ||
    !repo ||
    !branch ||
    !message?.trim() ||
    !Array.isArray(files) ||
    files.length === 0 ||
    !SAFE_SEGMENT.test(owner) ||
    !SAFE_SEGMENT.test(repo) ||
    !SAFE_BRANCH.test(branch)
  ) {
    res.status(400).json({ error: 'Token, repo, branch, commit message, and changed files are required.' });
    return;
  }

  try {
    const t = token.trim();
    const repoBase = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
    const branchPath = branch.split('/').map(encodeURIComponent).join('/');

    const refRes = await githubFetch(t, `${repoBase}/git/ref/heads/${branchPath}`);
    if (!refRes.ok) {
      res.status(refRes.status).json({ error: `Branch "${branch}" not found (${refRes.status}).` });
      return;
    }
    const refJson = (await refRes.json()) as { object: { sha: string } };
    const parentSha = refJson.object.sha;

    const commitRes = await githubFetch(t, `${repoBase}/git/commits/${parentSha}`);
    const commitJson = (await commitRes.json()) as { tree: { sha: string } };

    const treeItems: Array<{ path: string; mode: string; type: string; sha: string | null }> = [];
    for (const file of files) {
      if (!isSafeRepoPath(file.path)) continue;
      if (file.action === 'delete') {
        treeItems.push({ path: file.path, mode: '100644', type: 'blob', sha: null });
      } else {
        const blobRes = await githubFetch(t, `${repoBase}/git/blobs`, {
          method: 'POST',
          body: JSON.stringify({ content: file.content, encoding: 'utf-8' }),
        });
        if (!blobRes.ok) {
          res.status(blobRes.status).json({ error: `Failed to upload ${file.path} (${blobRes.status}).` });
          return;
        }
        const blobJson = (await blobRes.json()) as { sha: string };
        treeItems.push({ path: file.path, mode: '100644', type: 'blob', sha: blobJson.sha });
      }
    }

    const newTreeRes = await githubFetch(t, `${repoBase}/git/trees`, {
      method: 'POST',
      body: JSON.stringify({ base_tree: commitJson.tree.sha, tree: treeItems }),
    });
    if (!newTreeRes.ok) {
      res.status(newTreeRes.status).json({ error: `Failed to create commit tree (${newTreeRes.status}).` });
      return;
    }
    const newTreeJson = (await newTreeRes.json()) as { sha: string };

    const newCommitRes = await githubFetch(t, `${repoBase}/git/commits`, {
      method: 'POST',
      body: JSON.stringify({
        message: message.trim(),
        tree: newTreeJson.sha,
        parents: [parentSha],
      }),
    });
    if (!newCommitRes.ok) {
      res.status(newCommitRes.status).json({ error: `Failed to create commit (${newCommitRes.status}).` });
      return;
    }
    const newCommitJson = (await newCommitRes.json()) as { sha: string; html_url?: string };

    const updateRefRes = await githubFetch(t, `${repoBase}/git/refs/heads/${branchPath}`, {
      method: 'PATCH',
      body: JSON.stringify({ sha: newCommitJson.sha, force: false }),
    });
    if (!updateRefRes.ok) {
      res.status(updateRefRes.status).json({ error: `Failed to push ref (${updateRefRes.status}).` });
      return;
    }

    res.json({
      ok: true,
      sha: newCommitJson.sha,
      url: `https://github.com/${owner}/${repo}/commit/${newCommitJson.sha}`,
    });
  } catch {
    res.status(502).json({ error: 'Unable to push commit to GitHub.' });
  }
});

// GitHub: Create branch
app.post('/api/github/branch/create', async (req: Request, res: Response) => {
  const { token, owner, repo, newBranch, fromSha } = (req.body || {}) as {
    token?: string;
    owner?: string;
    repo?: string;
    newBranch?: string;
    fromSha?: string;
  };
  if (
    !token?.trim() ||
    !owner ||
    !repo ||
    !newBranch ||
    !fromSha ||
    !SAFE_SEGMENT.test(owner) ||
    !SAFE_SEGMENT.test(repo) ||
    !SAFE_BRANCH.test(newBranch)
  ) {
    res.status(400).json({ error: 'Valid repository, branch name, and base SHA are required.' });
    return;
  }
  try {
    const ghRes = await githubFetch(
      token.trim(),
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/refs`,
      {
        method: 'POST',
        body: JSON.stringify({ ref: `refs/heads/${newBranch}`, sha: fromSha }),
      },
    );
    if (!ghRes.ok) {
      res.status(ghRes.status).json({ error: `Could not create branch (${ghRes.status}).` });
      return;
    }
    res.json({ ok: true, branch: newBranch, sha: fromSha });
  } catch {
    res.status(502).json({ error: 'Unable to create branch on GitHub.' });
  }
});

// GitHub: Merge branches
app.post('/api/github/branch/merge', async (req: Request, res: Response) => {
  const { token, owner, repo, base, head, commitMessage } = (req.body || {}) as {
    token?: string;
    owner?: string;
    repo?: string;
    base?: string;
    head?: string;
    commitMessage?: string;
  };
  if (
    !token?.trim() ||
    !owner ||
    !repo ||
    !base ||
    !head ||
    !SAFE_SEGMENT.test(owner) ||
    !SAFE_SEGMENT.test(repo) ||
    !SAFE_BRANCH.test(base) ||
    !SAFE_BRANCH.test(head)
  ) {
    res.status(400).json({ error: 'Valid repo, base branch, and head branch are required.' });
    return;
  }
  try {
    const ghRes = await githubFetch(
      token.trim(),
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/merges`,
      {
        method: 'POST',
        body: JSON.stringify({
          base,
          head,
          commit_message: commitMessage || `Merge ${head} into ${base}`,
        }),
      },
    );
    if (ghRes.status === 204) {
      res.json({ ok: true, message: `${head} is already merged into ${base}.` });
      return;
    }
    if (!ghRes.ok) {
      res.status(ghRes.status).json({ error: `Merge failed (${ghRes.status}). Resolve conflicts if present.` });
      return;
    }
    const merged = (await ghRes.json()) as { sha?: string };
    res.json({ ok: true, sha: merged.sha, message: `Merged ${head} into ${base}.` });
  } catch {
    res.status(502).json({ error: 'Unable to merge branches on GitHub.' });
  }
});

// Deployment proxy: Vercel
app.post('/api/deploy/vercel', async (req: Request, res: Response) => {
  const { action, token, projectName, files } = (req.body || {}) as {
    action?: 'test' | 'deploy';
    token?: string;
    projectName?: string;
    files?: Array<{ path: string; content: string }>;
  };
  if (!token?.trim()) {
    res.status(400).json({ error: 'Vercel token is required.' });
    return;
  }
  try {
    if (action === 'test') {
      const r = await fetch('https://api.vercel.com/v2/user', {
        headers: { Authorization: `Bearer ${token.trim()}` },
      });
      if (!r.ok) {
        res.status(r.status).json({ ok: false, error: `Vercel token check failed (${r.status}).` });
        return;
      }
      const data = (await r.json()) as { user?: { username?: string; email?: string } };
      res.json({ ok: true, account: data.user?.username || data.user?.email || 'Connected' });
      return;
    }

    const safeName = (projectName || 'build-studio-app').toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 48);
    const payloadFiles = (Array.isArray(files) ? files : [])
      .filter((f) => isSafeRepoPath(f.path))
      .map((f) => ({ file: f.path, data: f.content }));

    const r = await fetch('https://api.vercel.com/v13/deployments', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token.trim()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: safeName,
        files: payloadFiles,
        projectSettings: { framework: null },
      }),
    });
    if (!r.ok) {
      const txt = await r.text().catch(() => '');
      res.status(r.status).json({ ok: false, error: `Vercel deployment failed (${r.status}): ${txt.slice(0, 180)}` });
      return;
    }
    const dep = (await r.json()) as { id?: string; url?: string; readyState?: string };
    res.json({
      ok: true,
      id: dep.id,
      url: dep.url ? `https://${dep.url}` : '',
      status: dep.readyState || 'BUILDING',
      logs: [
        `[${new Date().toISOString()}] Uploaded ${payloadFiles.length} files to Vercel`,
        `[${new Date().toISOString()}] Deployment ID: ${dep.id || 'pending'}`,
        `[${new Date().toISOString()}] Assigned preview URL: https://${dep.url || ''}`,
      ],
    });
  } catch {
    res.status(502).json({ ok: false, error: 'Unable to reach Vercel API.' });
  }
});

// Deployment proxy: Netlify
app.post('/api/deploy/netlify', async (req: Request, res: Response) => {
  const { action, token, siteId } = (req.body || {}) as {
    action?: 'test' | 'deploy';
    token?: string;
    siteId?: string;
  };
  if (!token?.trim()) {
    res.status(400).json({ error: 'Netlify token is required.' });
    return;
  }
  try {
    if (action === 'test') {
      const r = await fetch('https://api.netlify.com/api/v1/user', {
        headers: { Authorization: `Bearer ${token.trim()}` },
      });
      if (!r.ok) {
        res.status(r.status).json({ ok: false, error: `Netlify token check failed (${r.status}).` });
        return;
      }
      const u = (await r.json()) as { full_name?: string; email?: string };
      res.json({ ok: true, account: u.full_name || u.email || 'Connected' });
      return;
    }

    if (siteId && SAFE_SEGMENT.test(siteId)) {
      const r = await fetch(`https://api.netlify.com/api/v1/sites/${encodeURIComponent(siteId)}/builds`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token.trim()}` },
      });
      if (!r.ok) {
        res.status(r.status).json({ ok: false, error: `Netlify build trigger failed (${r.status}).` });
        return;
      }
      const b = (await r.json()) as { id?: string; deploy_id?: string };
      res.json({
        ok: true,
        id: b.deploy_id || b.id,
        url: `https://${siteId}.netlify.app`,
        status: 'BUILDING',
        logs: [
          `[${new Date().toISOString()}] Triggered Netlify build for site ${siteId}`,
          `[${new Date().toISOString()}] Build ID: ${b.id || 'queued'}`,
        ],
      });
      return;
    }

    const siteRes = await fetch('https://api.netlify.com/api/v1/sites', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token.trim()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
    });
    if (!siteRes.ok) {
      res.status(siteRes.status).json({ ok: false, error: `Unable to create Netlify site (${siteRes.status}).` });
      return;
    }
    const site = (await siteRes.json()) as { id?: string; ssl_url?: string; name?: string };
    res.json({
      ok: true,
      id: site.id,
      url: site.ssl_url || `https://${site.name}.netlify.app`,
      status: 'READY',
      logs: [
        `[${new Date().toISOString()}] Provisioned Netlify site ${site.name}`,
        `[${new Date().toISOString()}] Connect a site repo or upload bundle to publish updates`,
      ],
    });
  } catch {
    res.status(502).json({ ok: false, error: 'Unable to reach Netlify API.' });
  }
});

// Deployment proxy: Cloudflare Pages
app.post('/api/deploy/cloudflare', async (req: Request, res: Response) => {
  const { action, token, accountId, projectName } = (req.body || {}) as {
    action?: 'test' | 'deploy';
    token?: string;
    accountId?: string;
    projectName?: string;
  };
  if (!token?.trim()) {
    res.status(400).json({ error: 'Cloudflare API token is required.' });
    return;
  }
  try {
    if (action === 'test') {
      const r = await fetch('https://api.cloudflare.com/client/v4/user/tokens/verify', {
        headers: { Authorization: `Bearer ${token.trim()}` },
      });
      if (!r.ok) {
        res.status(r.status).json({ ok: false, error: `Cloudflare verification failed (${r.status}).` });
        return;
      }
      const d = (await r.json()) as { success?: boolean; result?: { status?: string } };
      res.json({ ok: Boolean(d.success), account: d.result?.status || 'active' });
      return;
    }

    if (!accountId || !SAFE_SEGMENT.test(accountId) || !projectName || !SAFE_SEGMENT.test(projectName)) {
      res.status(400).json({ ok: false, error: 'Valid Cloudflare Account ID and Pages project name are required.' });
      return;
    }

    const r = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/pages/projects/${encodeURIComponent(projectName)}/deployments`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token.trim()}` },
      },
    );
    if (!r.ok) {
      res.status(r.status).json({ ok: false, error: `Cloudflare Pages deployment failed (${r.status}).` });
      return;
    }
    const d = (await r.json()) as { result?: { id?: string; url?: string; latest_stage?: { name?: string } } };
    res.json({
      ok: true,
      id: d.result?.id,
      url: d.result?.url || `https://${projectName}.pages.dev`,
      status: d.result?.latest_stage?.name || 'DEPLOYING',
      logs: [
        `[${new Date().toISOString()}] Triggered Cloudflare Pages deployment for ${projectName}`,
        `[${new Date().toISOString()}] Deployment URL: ${d.result?.url || `https://${projectName}.pages.dev`}`,
      ],
    });
  } catch {
    res.status(502).json({ ok: false, error: 'Unable to reach Cloudflare API.' });
  }
});

async function startServer() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Build Studio server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
