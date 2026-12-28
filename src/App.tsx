import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Menu, Settings } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sidebar } from './components/Sidebar';
import { BuildHome } from './components/BuildHome';
import { PreviewWorkspace } from './components/PreviewWorkspace';
import { FileTreeView } from './components/FileTreeView';
import { GitActivityView } from './components/GitActivityView';
import { DeploymentsView } from './components/DeploymentsView';
import { SettingsModal } from './components/SettingsModal';
import type { SettingsTabId } from './components/SettingsModal';
import { INITIAL_PROJECTS, createBlankProject } from './data/templates';
import { loadStored, saveStored } from './utils/storage';
import type {
  AIProvider,
  DeploymentRecord,
  FileDiffRecord,
  GitHubRepoSummary,
  PluginSettings,
  ProjectFile,
  PromptAttachment,
  SelectedElementInfo,
  SidebarSection,
  StudioPreferences,
  StudioProject,
} from './types/studio';

const DEFAULT_SETTINGS: PluginSettings = {
  provider: 'gemini',
  geminiModel: 'gemini-helium',
  coarenaApiKey: '',
  coarenaBaseUrl: 'https://api.coarena.ai/v1',
  coarenaModel: 'gpt-4o-mini',
  coarenaStatus: 'idle',
  coarenaStatusMessage: 'Optional: route main coding agent calls through Coarena.',
  githubToken: '',
  githubUser: null,
  vercelToken: '',
  vercelAccount: '',
  netlifyToken: '',
  netlifySiteId: '',
  netlifyAccount: '',
  cloudflareToken: '',
  cloudflareAccountId: '',
  cloudflareProjectName: '',
  cloudflareAccount: '',
};

const DEFAULT_PREFERENCES: StudioPreferences = {
  accent: 'blue',
  density: 'comfortable',
  sidebarCollapsed: false,
};

function inferLanguage(path: string): string {
  const lower = path.toLowerCase();
  if (lower.endsWith('.html')) return 'html';
  if (lower.endsWith('.css')) return 'css';
  if (lower.endsWith('.ts') || lower.endsWith('.tsx')) return 'typescript';
  if (lower.endsWith('.js') || lower.endsWith('.jsx')) return 'javascript';
  if (lower.endsWith('.json')) return 'json';
  if (lower.endsWith('.md')) return 'markdown';
  return 'text';
}

function StudioApp() {
  const [projects, setProjects] = useState<StudioProject[]>(() =>
    loadStored<StudioProject[]>('buildstudio.projects.v1', INITIAL_PROJECTS),
  );
  const [activeProjectId, setActiveProjectId] = useState<string>(() =>
    loadStored<string>('buildstudio.activeProject.v1', INITIAL_PROJECTS[0].id),
  );
  const [activeSection, setActiveSection] = useState<SidebarSection>('home');
  const [settings, setSettings] = useState<PluginSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...loadStored<Partial<PluginSettings>>('buildstudio.settings.v1', {}),
  }));
  const [preferences, setPreferences] = useState<StudioPreferences>(() => ({
    ...DEFAULT_PREFERENCES,
    ...loadStored<Partial<StudioPreferences>>('buildstudio.prefs.v1', {}),
  }));

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTabId>('ai');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [promptValue, setPromptValue] = useState('');
  const [attachments, setAttachments] = useState<PromptAttachment[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedElement, setSelectedElement] = useState<SelectedElementInfo | null>(null);

  // Undo / Redo snapshots of the active project's files
  const [undoStack, setUndoStack] = useState<ProjectFile[][]>([]);
  const [redoStack, setRedoStack] = useState<ProjectFile[][]>([]);
  const [historyVersion, setHistoryVersion] = useState(0);

  const abortRef = useRef<AbortController | null>(null);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || projects[0],
    [projects, activeProjectId],
  );

  // Persist state safely
  useEffect(() => saveStored('buildstudio.projects.v1', projects), [projects]);
  useEffect(() => saveStored('buildstudio.activeProject.v1', activeProjectId), [activeProjectId]);
  useEffect(() => saveStored('buildstudio.settings.v1', settings), [settings]);
  useEffect(() => saveStored('buildstudio.prefs.v1', preferences), [preferences]);

  // Apply instant accent & density theme attributes
  useEffect(() => {
    document.documentElement.setAttribute('data-accent', preferences.accent);
    document.documentElement.setAttribute('data-density', preferences.density);
  }, [preferences.accent, preferences.density]);

  const mutateProject = useCallback((projectId: string, updater: (p: StudioProject) => StudioProject) => {
    setProjects((prev) => prev.map((p) => (p.id === projectId ? updater(p) : p)));
  }, []);

  const recordFileChange = useCallback(
    (projectId: string, path: string, nextContent: string, action: 'create' | 'update' | 'delete' = 'update', pushHistory = true) => {
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== projectId) return p;
          if (pushHistory) {
            setUndoStack((u) => [...u.slice(-24), p.files]);
            setRedoStack([]);
          }
          const existing = p.files.find((f) => f.path === path);
          const before = existing?.content ?? '';
          const now = 'Just now';

          let nextFiles: ProjectFile[];
          if (action === 'delete') {
            nextFiles = p.files.filter((f) => f.path !== path);
          } else if (existing) {
            nextFiles = p.files.map((f) => (f.path === path ? { ...f, content: nextContent, updatedAt: now } : f));
          } else {
            nextFiles = [...p.files, { path, content: nextContent, language: inferLanguage(path), updatedAt: now }];
          }

          const diffIdx = p.pendingDiffs.findIndex((d) => d.path === path);
          const nextDiffs = [...p.pendingDiffs];
          if (diffIdx >= 0) {
            nextDiffs[diffIdx] = {
              path,
              action: nextDiffs[diffIdx].action === 'create' && action === 'update' ? 'create' : action,
              before: nextDiffs[diffIdx].before,
              after: nextContent,
            };
          } else {
            nextDiffs.push({ path, action, before, after: nextContent });
          }

          return {
            ...p,
            files: nextFiles,
            pendingDiffs: nextDiffs,
            hasUncommittedChanges: true,
            updatedAt: now,
          };
        }),
      );
    },
    [],
  );

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0 || !activeProject) return prev;
      const last = prev[prev.length - 1];
      setRedoStack((r) => [...r, activeProject.files]);
      mutateProject(activeProject.id, (p) => ({ ...p, files: last }));
      setHistoryVersion((v) => v + 1);
      return prev.slice(0, -1);
    });
  }, [activeProject, mutateProject]);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0 || !activeProject) return prev;
      const next = prev[prev.length - 1];
      setUndoStack((u) => [...u, activeProject.files]);
      mutateProject(activeProject.id, (p) => ({ ...p, files: next }));
      setHistoryVersion((v) => v + 1);
      return prev.slice(0, -1);
    });
  }, [activeProject, mutateProject]);

  const handleDiscardDiff = useCallback(
    (path: string) => {
      if (!activeProject) return;
      const diff = activeProject.pendingDiffs.find((d) => d.path === path);
      if (!diff) return;
      setUndoStack((u) => [...u.slice(-24), activeProject.files]);
      setRedoStack([]);
      mutateProject(activeProject.id, (p) => {
        let nextFiles = [...p.files];
        if (diff.action === 'create') {
          nextFiles = nextFiles.filter((f) => f.path !== path);
        } else {
          const exists = nextFiles.some((f) => f.path === path);
          if (exists) {
            nextFiles = nextFiles.map((f) => (f.path === path ? { ...f, content: diff.before, updatedAt: 'Reverted' } : f));
          } else {
            nextFiles.push({ path, content: diff.before, language: inferLanguage(path), updatedAt: 'Reverted' });
          }
        }
        const nextDiffs = p.pendingDiffs.filter((d) => d.path !== path);
        return {
          ...p,
          files: nextFiles,
          pendingDiffs: nextDiffs,
          hasUncommittedChanges: nextDiffs.length > 0,
        };
      });
      setHistoryVersion((v) => v + 1);
    },
    [activeProject, mutateProject],
  );

  // Global Undo/Redo keyboard shortcuts (outside text fields)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingText =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (isEditingText || activeSection !== 'workspace') return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeSection, handleRedo, handleUndo]);

  const openSettingsTab = useCallback((tab: SettingsTabId) => {
    setSettingsTab(tab);
    setSettingsOpen(true);
  }, []);

  const handleChangeModel = useCallback((provider: AIProvider, model: string) => {
    setSettings((prev) =>
      provider === 'coarena'
        ? { ...prev, provider: 'coarena', coarenaModel: model }
        : { ...prev, provider: 'gemini', geminiModel: model },
    );
  }, []);

  const handleStopGeneration = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsGenerating(false);
  }, []);

  const handleSubmitPrompt = useCallback(
    async (overridePrompt?: string) => {
      const rawPrompt = (overridePrompt ?? promptValue).trim();
      if (!rawPrompt || isGenerating) return;

      let targetProject = activeProject;
      // If on Build Home, create a fresh app workspace and navigate straight into Live Preview
      if (activeSection === 'home') {
        const title = rawPrompt.split(/[.,\n]/)[0].slice(0, 38).trim() || 'New Studio App';
        const created = createBlankProject(title, rawPrompt);
        setProjects((prev) => [created, ...prev]);
        setActiveProjectId(created.id);
        targetProject = created;
        setActiveSection('workspace');
        setUndoStack([]);
        setRedoStack([]);
      }

      if (!overridePrompt) setPromptValue('');

      const attachmentText = attachments
        .filter((a) => a.previewText)
        .map((a) => `\n[Attached file: ${a.name}]\n${a.previewText}`)
        .join('\n');
      const fullPrompt = `${rawPrompt}${attachmentText}`;
      setAttachments([]);

      const userMsgId = `msg-u-${Date.now()}`;
      mutateProject(targetProject.id, (p) => ({
        ...p,
        messages: [
          ...p.messages,
          { id: userMsgId, role: 'user', text: rawPrompt, timestamp: 'Just now' },
        ],
      }));

      setIsGenerating(true);
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await fetch('/api/agent/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            prompt: fullPrompt,
            provider: settings.provider,
            model: settings.provider === 'coarena' ? settings.coarenaModel : settings.geminiModel,
            coarenaApiKey: settings.coarenaApiKey,
            coarenaBaseUrl: settings.coarenaBaseUrl,
            files: targetProject.files.map((f) => ({ path: f.path, content: f.content })),
            selectedElement,
            history: targetProject.messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
          }),
        });

        const data = (await res.json()) as {
          summary?: string;
          edits?: Array<{ path: string; content: string; action: 'create' | 'update' | 'delete' }>;
          followUps?: string[];
          providerUsed?: string;
          modelUsed?: string;
          error?: string;
        };

        if (!res.ok) {
          throw new Error(data.error || `Request failed (${res.status})`);
        }

        const edits = Array.isArray(data.edits) ? data.edits : [];
        const diffRecords: FileDiffRecord[] = [];

        setProjects((prev) =>
          prev.map((p) => {
            if (p.id !== targetProject.id) return p;
            if (edits.length > 0) {
              setUndoStack((u) => [...u.slice(-24), p.files]);
              setRedoStack([]);
            }

            let nextFiles = [...p.files];
            const nextPending = [...p.pendingDiffs];

            for (const edit of edits) {
              const existingIdx = nextFiles.findIndex((f) => f.path === edit.path);
              const before = existingIdx >= 0 ? nextFiles[existingIdx].content : '';
              diffRecords.push({ path: edit.path, action: edit.action, before, after: edit.content });

              if (edit.action === 'delete') {
                nextFiles = nextFiles.filter((f) => f.path !== edit.path);
              } else if (existingIdx >= 0) {
                nextFiles[existingIdx] = {
                  ...nextFiles[existingIdx],
                  content: edit.content,
                  updatedAt: 'Just now',
                };
              } else {
                nextFiles.push({
                  path: edit.path,
                  content: edit.content,
                  language: inferLanguage(edit.path),
                  updatedAt: 'Just now',
                });
              }

              const pdIdx = nextPending.findIndex((d) => d.path === edit.path);
              if (pdIdx >= 0) {
                nextPending[pdIdx] = {
                  path: edit.path,
                  action: nextPending[pdIdx].action === 'create' && edit.action === 'update' ? 'create' : edit.action,
                  before: nextPending[pdIdx].before,
                  after: edit.content,
                };
              } else {
                nextPending.push({ path: edit.path, action: edit.action, before, after: edit.content });
              }
            }

            return {
              ...p,
              files: nextFiles,
              pendingDiffs: nextPending,
              hasUncommittedChanges: edits.length > 0 ? true : p.hasUncommittedChanges,
              updatedAt: 'Just now',
              messages: [
                ...p.messages,
                {
                  id: `msg-a-${Date.now()}`,
                  role: 'assistant',
                  text: data.summary || 'Updated your project files.',
                  timestamp: 'Just now',
                  providerUsed: data.providerUsed,
                  modelUsed: data.modelUsed,
                  edits: diffRecords,
                  followUps: data.followUps || [],
                },
              ],
            };
          }),
        );
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          mutateProject(targetProject.id, (p) => ({
            ...p,
            messages: [
              ...p.messages,
              { id: `msg-stop-${Date.now()}`, role: 'assistant', text: 'Generation stopped.', timestamp: 'Just now' },
            ],
          }));
        } else {
          mutateProject(targetProject.id, (p) => ({
            ...p,
            messages: [
              ...p.messages,
              {
                id: `msg-err-${Date.now()}`,
                role: 'error',
                text: err instanceof Error ? err.message : 'Unable to reach coding agent.',
                timestamp: 'Just now',
              },
            ],
          }));
        }
      } finally {
        abortRef.current = null;
        setIsGenerating(false);
      }
    },
    [activeProject, activeSection, attachments, isGenerating, mutateProject, promptValue, selectedElement, settings],
  );

  // GitHub Live Import
  const handleImportGitHubRepo = useCallback(async (repo: GitHubRepoSummary, branch: string) => {
    const res = await fetch('/api/github/pull', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: settings.githubToken,
        owner: repo.owner,
        repo: repo.name,
        branch,
      }),
    });
    const data = (await res.json()) as {
      files?: Array<{ path: string; content: string }>;
      error?: string;
    };
    if (!res.ok || !data.files) {
      throw new Error(data.error || 'Failed to pull repository files.');
    }

    const brRes = await fetch('/api/github/branches', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: settings.githubToken, owner: repo.owner, repo: repo.name }),
    });
    const brData = (await brRes.json()) as { branches?: Array<{ name: string }> };

    const imported: StudioProject = {
      id: `gh-${repo.id}`,
      name: repo.name,
      description: repo.description || `Imported from ${repo.fullName}`,
      category: 'GitHub',
      stack: 'GitHub Repo',
      updatedAt: 'Just now',
      repoFullName: repo.fullName,
      branch,
      branches: brData.branches?.map((b) => b.name) || [branch],
      files: data.files.map((f) => ({
        path: f.path,
        content: f.content,
        language: inferLanguage(f.path),
        updatedAt: 'Pulled',
      })),
      commits: [],
      deployments: [],
      messages: [],
      pendingDiffs: [],
      hasUncommittedChanges: false,
    };

    setProjects((prev) => [imported, ...prev.filter((p) => p.id !== imported.id)]);
    setActiveProjectId(imported.id);
    setActiveSection('workspace');
  }, [settings.githubToken]);

  // Git actions
  const handlePull = useCallback(async (): Promise<string> => {
    const isLive = Boolean(settings.githubToken && activeProject.repoFullName && !activeProject.repoFullName.startsWith('studio-demo/'));
    if (!isLive || !activeProject.repoFullName) {
      return `Synced ${activeProject.files.length} files from local snapshot on "${activeProject.branch}".`;
    }
    const [owner, repo] = activeProject.repoFullName.split('/');
    const res = await fetch('/api/github/pull', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: settings.githubToken, owner, repo, branch: activeProject.branch }),
    });
    const data = (await res.json()) as { files?: Array<{ path: string; content: string }>; error?: string };
    if (!res.ok || !data.files) throw new Error(data.error || 'Pull failed.');
    mutateProject(activeProject.id, (p) => ({
      ...p,
      files: data.files!.map((f) => ({ path: f.path, content: f.content, language: inferLanguage(f.path), updatedAt: 'Pulled' })),
      pendingDiffs: [],
      hasUncommittedChanges: false,
    }));
    return `Pulled ${data.files.length} files from ${activeProject.repoFullName}@${activeProject.branch}.`;
  }, [activeProject, mutateProject, settings.githubToken]);

  const handleCommitAndPush = useCallback(async (message: string): Promise<string> => {
    const isLive = Boolean(settings.githubToken && activeProject.repoFullName && !activeProject.repoFullName.startsWith('studio-demo/'));
    if (isLive && activeProject.repoFullName) {
      const [owner, repo] = activeProject.repoFullName.split('/');
      const res = await fetch('/api/github/commit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: settings.githubToken,
          owner,
          repo,
          branch: activeProject.branch,
          message,
          files: activeProject.pendingDiffs.map((d) => ({
            path: d.path,
            content: d.after,
            action: d.action,
          })),
        }),
      });
      const data = (await res.json()) as { sha?: string; url?: string; error?: string };
      if (!res.ok || !data.sha) throw new Error(data.error || 'Commit & push failed.');
      mutateProject(activeProject.id, (p) => ({
        ...p,
        commits: [
          {
            id: `cm-${Date.now()}`,
            sha: data.sha!,
            message,
            author: settings.githubUser?.login || 'You',
            branch: p.branch,
            timestamp: 'Just now',
            filesChanged: p.pendingDiffs.length,
            url: data.url,
          },
          ...p.commits,
        ],
        pendingDiffs: [],
        hasUncommittedChanges: false,
      }));
      return `Pushed commit ${data.sha.slice(0, 7)} to ${activeProject.branch}.`;
    }

    const fakeSha = Math.random().toString(16).slice(2, 9);
    mutateProject(activeProject.id, (p) => ({
      ...p,
      commits: [
        {
          id: `cm-${Date.now()}`,
          sha: fakeSha,
          message,
          author: 'You',
          branch: p.branch,
          timestamp: 'Just now',
          filesChanged: p.pendingDiffs.length,
        },
        ...p.commits,
      ],
      pendingDiffs: [],
      hasUncommittedChanges: false,
    }));
    return `Saved local commit ${fakeSha} on ${activeProject.branch}. Connect GitHub PAT to push remotely.`;
  }, [activeProject, mutateProject, settings.githubToken, settings.githubUser]);

  const handleCreateBranch = useCallback(async (branchName: string): Promise<string> => {
    const clean = branchName.replace(/\s+/g, '-');
    if (activeProject.branches.includes(clean)) {
      throw new Error(`Branch "${clean}" already exists.`);
    }
    const isLive = Boolean(settings.githubToken && activeProject.repoFullName && !activeProject.repoFullName.startsWith('studio-demo/'));
    if (isLive && activeProject.repoFullName) {
      const [owner, repo] = activeProject.repoFullName.split('/');
      const brRes = await fetch('/api/github/branches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: settings.githubToken, owner, repo }),
      });
      const brData = (await brRes.json()) as { branches?: Array<{ name: string; sha: string }> };
      const baseSha = brData.branches?.find((b) => b.name === activeProject.branch)?.sha;
      if (baseSha) {
        const res = await fetch('/api/github/branch/create', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: settings.githubToken, owner, repo, newBranch: clean, fromSha: baseSha }),
        });
        const data = (await res.json()) as { error?: string };
        if (!res.ok) throw new Error(data.error || 'Could not create branch.');
      }
    }
    mutateProject(activeProject.id, (p) => ({
      ...p,
      branch: clean,
      branches: [...p.branches, clean],
    }));
    return `Created and switched to branch "${clean}".`;
  }, [activeProject, mutateProject, settings.githubToken]);

  const handleMergeBranch = useCallback(async (head: string, base: string): Promise<string> => {
    const isLive = Boolean(settings.githubToken && activeProject.repoFullName && !activeProject.repoFullName.startsWith('studio-demo/'));
    if (isLive && activeProject.repoFullName) {
      const [owner, repo] = activeProject.repoFullName.split('/');
      const res = await fetch('/api/github/branch/merge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: settings.githubToken, owner, repo, base, head }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) throw new Error(data.error || 'Merge failed.');
      return data.message || `Merged ${head} into ${base}.`;
    }
    mutateProject(activeProject.id, (p) => ({
      ...p,
      commits: [
        {
          id: `mg-${Date.now()}`,
          sha: Math.random().toString(16).slice(2, 9),
          message: `Merge ${head} into ${base}`,
          author: 'You',
          branch: base,
          timestamp: 'Just now',
          filesChanged: 0,
        },
        ...p.commits,
      ],
    }));
    return `Merged ${head} into ${base} (local demo history).`;
  }, [activeProject, mutateProject, settings.githubToken]);

  // Deployment handler
  const handleDeploy = useCallback(async (provider: 'vercel' | 'netlify' | 'cloudflare') => {
    const hasToken =
      (provider === 'vercel' && settings.vercelToken) ||
      (provider === 'netlify' && settings.netlifyToken) ||
      (provider === 'cloudflare' && settings.cloudflareToken);

    if (hasToken) {
      const body =
        provider === 'vercel'
          ? {
              action: 'deploy',
              token: settings.vercelToken,
              projectName: activeProject.name,
              files: activeProject.files.map((f) => ({ path: f.path, content: f.content })),
            }
          : provider === 'netlify'
            ? { action: 'deploy', token: settings.netlifyToken, siteId: settings.netlifySiteId }
            : {
                action: 'deploy',
                token: settings.cloudflareToken,
                accountId: settings.cloudflareAccountId,
                projectName: settings.cloudflareProjectName,
              };

      const res = await fetch(`/api/deploy/${provider}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as { url?: string; status?: string; logs?: string[]; error?: string };
      if (!res.ok) throw new Error(data.error || `${provider} deployment failed.`);

      const record: DeploymentRecord = {
        id: `dep-${Date.now()}`,
        provider,
        status: data.status === 'READY' ? 'READY' : 'BUILDING',
        url: data.url || '',
        branch: activeProject.branch,
        createdAt: 'Just now',
        logs: data.logs || ['Deployment triggered successfully'],
        mode: 'live',
      };
      mutateProject(activeProject.id, (p) => ({ ...p, deployments: [record, ...p.deployments] }));
      return;
    }

    // Demo fallback deployment record
    const slug = activeProject.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 28);
    const domain = provider === 'vercel' ? 'vercel.app' : provider === 'netlify' ? 'netlify.app' : 'pages.dev';
    const demoUrl = `https://${slug}.${domain}`;
    const demoRecord: DeploymentRecord = {
      id: `dep-${Date.now()}`,
      provider,
      status: 'READY',
      url: demoUrl,
      branch: activeProject.branch,
      createdAt: 'Just now',
      mode: 'demo',
      logs: [
        `[${new Date().toLocaleTimeString()}] Bundled ${activeProject.files.length} workspace files`,
        `[${new Date().toLocaleTimeString()}] Simulated ${provider} edge upload (add API token in Settings for live deploys)`,
        `[${new Date().toLocaleTimeString()}] Preview target: ${demoUrl}`,
      ],
    };
    mutateProject(activeProject.id, (p) => ({ ...p, deployments: [demoRecord, ...p.deployments] }));
  }, [activeProject, mutateProject, settings]);

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-white text-slate-900">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        projects={projects}
        activeProjectId={activeProject.id}
        onSelectProject={(id) => {
          setActiveProjectId(id);
          setActiveSection('workspace');
          setUndoStack([]);
          setRedoStack([]);
          setSelectedElement(null);
        }}
        onNewProject={() => {
          setActiveSection('home');
          setPromptValue('');
        }}
        onOpenSettings={() => setSettingsOpen(true)}
        collapsed={preferences.sidebarCollapsed}
        onToggleCollapse={() =>
          setPreferences((p) => ({ ...p, sidebarCollapsed: !p.sidebarCollapsed }))
        }
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        uncommittedCount={activeProject.pendingDiffs.length}
      />

      {/* Main Content Region */}
      <main className="flex-1 flex flex-col min-w-0 h-full overflow-hidden relative">
        {activeSection === 'home' && (
          <>
            <header className="h-14 px-4 sm:px-6 flex items-center justify-between shrink-0 bg-white">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(true)}
                  aria-label="Open navigation menu"
                  className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  <Menu className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openSettingsTab('ai')}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 hover:bg-slate-50 text-xs text-slate-600 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      settings.provider === 'coarena'
                        ? settings.coarenaStatus === 'connected'
                          ? 'bg-emerald-600'
                          : settings.coarenaApiKey
                            ? 'bg-amber-500'
                            : 'bg-slate-400'
                        : 'bg-emerald-600'
                    }`}
                  />
                  <span>
                    {settings.provider === 'coarena'
                      ? settings.coarenaStatus === 'connected'
                        ? 'Coarena live'
                        : 'Coarena route'
                      : 'Gemini ready'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => openSettingsTab('ai')}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Settings className="w-3.5 h-3.5 text-slate-500" />
                  Settings
                </button>
              </div>
            </header>
            <BuildHome
              promptValue={promptValue}
              onPromptChange={setPromptValue}
              onSubmitPrompt={handleSubmitPrompt}
              isGenerating={isGenerating}
              onStop={handleStopGeneration}
              settings={settings}
              onChangeModel={handleChangeModel}
              attachments={attachments}
              onAddAttachment={(att) => setAttachments((a) => [...a, att])}
              onRemoveAttachment={(id) => setAttachments((a) => a.filter((x) => x.id !== id))}
              projects={projects}
              onOpenProject={(id) => {
                setActiveProjectId(id);
                setActiveSection('workspace');
                setUndoStack([]);
                setRedoStack([]);
                setSelectedElement(null);
              }}
            />
          </>
        )}

        {activeSection === 'workspace' && (
          <PreviewWorkspace
            project={activeProject}
            promptValue={promptValue}
            onPromptChange={setPromptValue}
            onSubmitPrompt={handleSubmitPrompt}
            onStop={handleStopGeneration}
            isGenerating={isGenerating}
            settings={settings}
            onChangeModel={handleChangeModel}
            attachments={attachments}
            onAddAttachment={(att) => setAttachments((a) => [...a, att])}
            onRemoveAttachment={(id) => setAttachments((a) => a.filter((x) => x.id !== id))}
            onUpdateHtmlFromInspector={(html) => recordFileChange(activeProject.id, 'index.html', html, 'update', true)}
            canUndo={undoStack.length > 0}
            canRedo={redoStack.length > 0}
            historyVersion={historyVersion}
            onUndo={handleUndo}
            onRedo={handleRedo}
            selectedElement={selectedElement}
            onSelectElement={setSelectedElement}
            onOpenGit={() => setActiveSection('git')}
            onOpenDeploy={() => setActiveSection('deployments')}
            onOpenMobileNav={() => setMobileNavOpen(true)}
            onSaveFileContent={(path, content) => recordFileChange(activeProject.id, path, content, 'update', false)}
            onDiscardDiff={handleDiscardDiff}
          />
        )}

        {activeSection === 'files' && (
          <FileTreeView
            project={activeProject}
            onUpdateFile={(path, content) => recordFileChange(activeProject.id, path, content, 'update', false)}
            onCreateFile={(path) => recordFileChange(activeProject.id, path, `// ${path}\n`, 'create', true)}
            onDeleteFile={(path) => recordFileChange(activeProject.id, path, '', 'delete', true)}
            onOpenPreview={() => setActiveSection('workspace')}
            onOpenMobileNav={() => setMobileNavOpen(true)}
          />
        )}

        {activeSection === 'git' && (
          <GitActivityView
            project={activeProject}
            settings={settings}
            onPull={handlePull}
            onCommitAndPush={handleCommitAndPush}
            onCreateBranch={handleCreateBranch}
            onSwitchBranch={(branch) => mutateProject(activeProject.id, (p) => ({ ...p, branch }))}
            onMergeBranch={handleMergeBranch}
            onDiscardDiff={handleDiscardDiff}
            onOpenSettings={() => openSettingsTab('github')}
            onOpenMobileNav={() => setMobileNavOpen(true)}
          />
        )}

        {activeSection === 'deployments' && (
          <DeploymentsView
            project={activeProject}
            settings={settings}
            onDeploy={handleDeploy}
            onOpenSettings={() => openSettingsTab('deploy')}
            onOpenMobileNav={() => setMobileNavOpen(true)}
          />
        )}
      </main>

      <SettingsModal
        open={settingsOpen}
        initialTab={settingsTab}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onUpdateSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
        preferences={preferences}
        onUpdatePreferences={(patch) => setPreferences((prev) => ({ ...prev, ...patch }))}
        onImportGitHubRepo={handleImportGitHubRepo}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StudioApp />
    </ErrorBoundary>
  );
}
