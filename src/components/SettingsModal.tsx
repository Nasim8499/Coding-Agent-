import React, { useEffect, useState } from 'react';
import {
  X,
  KeyRound,
  Github,
  Cloud,
  Palette,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Download,
  Unplug,
  GitBranch,
} from 'lucide-react';
import type { AccentTheme, DensityMode, GitHubRepoSummary, PluginSettings, StudioPreferences } from '../types/studio';

export type SettingsTabId = 'ai' | 'github' | 'deploy' | 'theme';

interface SettingsModalProps {
  open: boolean;
  initialTab?: SettingsTabId;
  onClose: () => void;
  settings: PluginSettings;
  onUpdateSettings: (patch: Partial<PluginSettings>) => void;
  preferences: StudioPreferences;
  onUpdatePreferences: (patch: Partial<StudioPreferences>) => void;
  onImportGitHubRepo: (repo: GitHubRepoSummary, branch: string) => Promise<void>;
}

const ACCENTS: Array<{ id: AccentTheme; label: string; swatch: string }> = [
  { id: 'blue', label: 'Studio Blue', swatch: '#1a73e8' },
  { id: 'slate', label: 'Crisp Slate', swatch: '#0f172a' },
  { id: 'indigo', label: 'Indigo', swatch: '#4f46e5' },
  { id: 'teal', label: 'Teal', swatch: '#0d9488' },
];

export function SettingsModal({
  open,
  initialTab = 'ai',
  onClose,
  settings,
  onUpdateSettings,
  preferences,
  onUpdatePreferences,
  onImportGitHubRepo,
}: SettingsModalProps) {
  const [tab, setTab] = useState<SettingsTabId>(initialTab);
  const [coarenaModels, setCoarenaModels] = useState<string[]>([]);
  const [ghBusy, setGhBusy] = useState(false);
  const [ghError, setGhError] = useState('');
  const [repos, setRepos] = useState<GitHubRepoSummary[]>([]);
  const [repoBranches, setRepoBranches] = useState<Record<number, string[]>>({});
  const [selectedBranch, setSelectedBranch] = useState<Record<number, string>>({});
  const [loadingBranchesFor, setLoadingBranchesFor] = useState<number | null>(null);
  const [importingId, setImportingId] = useState<number | null>(null);
  const [deployTestMsg, setDeployTestMsg] = useState<Record<string, { ok: boolean; text: string }>>({});
  const [testingDeploy, setTestingDeploy] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const testCoarena = async () => {
    onUpdateSettings({ coarenaStatus: 'testing', coarenaStatusMessage: 'Testing connection...' });
    try {
      const res = await fetch('/api/coarena/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: settings.coarenaApiKey,
          baseUrl: settings.coarenaBaseUrl,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string; models?: string[]; latencyMs?: number };
      if (!res.ok || !data.ok) {
        setCoarenaModels([]);
        onUpdateSettings({
          coarenaStatus: 'error',
          coarenaStatusMessage: data.message || 'Connection failed.',
        });
        return;
      }
      const list = Array.isArray(data.models) ? data.models : [];
      setCoarenaModels(list);
      onUpdateSettings({
        coarenaStatus: 'connected',
        coarenaStatusMessage: `${data.message || 'Connected'}${data.latencyMs ? ` · ${data.latencyMs}ms` : ''}`,
        coarenaModel: settings.coarenaModel || list[0] || 'gpt-4o-mini',
      });
    } catch {
      onUpdateSettings({
        coarenaStatus: 'error',
        coarenaStatusMessage: 'Unable to reach proxy server.',
      });
    }
  };

  const connectGitHub = async () => {
    setGhBusy(true);
    setGhError('');
    try {
      const userRes = await fetch('/api/github/user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: settings.githubToken }),
      });
      const userData = (await userRes.json()) as { login?: string; name?: string; avatarUrl?: string; error?: string };
      if (!userRes.ok || !userData.login) {
        throw new Error(userData.error || 'GitHub authentication failed.');
      }
      onUpdateSettings({
        githubUser: { login: userData.login, name: userData.name || userData.login, avatarUrl: userData.avatarUrl || '' },
      });

      const reposRes = await fetch('/api/github/repos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: settings.githubToken }),
      });
      const reposData = (await reposRes.json()) as { repos?: GitHubRepoSummary[] };
      const list = reposData.repos || [];
      setRepos(list);
      const defaults: Record<number, string> = {};
      list.forEach((r) => {
        defaults[r.id] = r.defaultBranch;
      });
      setSelectedBranch(defaults);
    } catch (err) {
      setGhError(err instanceof Error ? err.message : 'Unable to connect GitHub.');
    } finally {
      setGhBusy(false);
    }
  };

  const loadRepoBranches = async (repo: GitHubRepoSummary) => {
    if (repoBranches[repo.id]) return;
    setLoadingBranchesFor(repo.id);
    try {
      const res = await fetch('/api/github/branches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: settings.githubToken,
          owner: repo.owner,
          repo: repo.name,
        }),
      });
      const data = (await res.json()) as { branches?: Array<{ name: string }> };
      if (res.ok && Array.isArray(data.branches) && data.branches.length > 0) {
        setRepoBranches((prev) => ({ ...prev, [repo.id]: data.branches!.map((b) => b.name) }));
      }
    } catch {
      // Keep defaultBranch fallback gracefully
    } finally {
      setLoadingBranchesFor(null);
    }
  };

  const testDeployProvider = async (provider: 'vercel' | 'netlify' | 'cloudflare') => {
    setTestingDeploy(provider);
    try {
      const body =
        provider === 'vercel'
          ? { action: 'test', token: settings.vercelToken }
          : provider === 'netlify'
            ? { action: 'test', token: settings.netlifyToken }
            : { action: 'test', token: settings.cloudflareToken };
      const res = await fetch(`/api/deploy/${provider}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as { ok?: boolean; account?: string; error?: string };
      if (!res.ok || !data.ok) {
        setDeployTestMsg((m) => ({ ...m, [provider]: { ok: false, text: data.error || 'Verification failed' } }));
        return;
      }
      const acct = data.account || 'Connected';
      if (provider === 'vercel') onUpdateSettings({ vercelAccount: acct });
      if (provider === 'netlify') onUpdateSettings({ netlifyAccount: acct });
      if (provider === 'cloudflare') onUpdateSettings({ cloudflareAccount: acct });
      setDeployTestMsg((m) => ({ ...m, [provider]: { ok: true, text: `Connected (${acct})` } }));
    } catch {
      setDeployTestMsg((m) => ({ ...m, [provider]: { ok: false, text: 'Network error' } }));
    } finally {
      setTestingDeploy(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/30 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[88vh] bg-white border border-slate-200 rounded-2xl shadow-xl flex flex-col overflow-hidden animate-fade-slide-up">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="font-display font-semibold text-base text-slate-900">Settings & connections</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Keys stay locally in your browser session and proxy through server endpoints. Demo fallback works with empty keys.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="px-5 pt-3 border-b border-slate-200 flex items-center gap-1 overflow-x-auto no-scrollbar">
          {[
            { id: 'ai', label: 'AI Models', icon: KeyRound },
            { id: 'github', label: 'GitHub', icon: Github },
            { id: 'deploy', label: 'Deployments', icon: Cloud },
            { id: 'theme', label: 'Appearance', icon: Palette },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as SettingsTabId)}
                className={`inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                  active ? 'border-accent text-accent' : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {tab === 'ai' && (
            <div className="space-y-5">
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-900 block">Default coding agent route</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ provider: 'gemini' })}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      settings.provider === 'gemini' ? 'border-accent bg-accent-soft' : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs font-semibold text-slate-900">Built-in Gemini</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">Server-side · Zero setup needed</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ provider: 'coarena' })}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      settings.provider === 'coarena' ? 'border-accent bg-accent-soft' : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs font-semibold text-slate-900">Coarena API Key</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">Route calls to free-tier models</div>
                  </button>
                </div>
              </div>

              <div className="p-4 border border-slate-200 rounded-xl bg-slate-50/70 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">Coarena API configuration</span>
                  <span
                    className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${
                      settings.coarenaStatus === 'connected'
                        ? 'text-emerald-700'
                        : settings.coarenaStatus === 'error'
                          ? 'text-red-600'
                          : 'text-slate-500'
                    }`}
                  >
                    {settings.coarenaStatus === 'connected' && <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />}
                    {settings.coarenaStatus === 'error' && <span className="w-1.5 h-1.5 rounded-full bg-red-600" />}
                    {settings.coarenaStatus === 'connected'
                      ? 'Live connected'
                      : settings.coarenaStatus === 'error'
                        ? 'Connection failed'
                        : settings.coarenaStatus === 'testing'
                          ? 'Testing...'
                          : 'Not tested'}
                  </span>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] text-slate-600 block">Coarena API key</label>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      value={settings.coarenaApiKey}
                      onChange={(e) => onUpdateSettings({ coarenaApiKey: e.target.value, coarenaStatus: 'idle' })}
                      placeholder="Enter Coarena API key"
                      className="flex-1 min-w-0 px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-accent font-mono"
                    />
                    {settings.coarenaApiKey && (
                      <button
                        type="button"
                        onClick={() => {
                          setCoarenaModels([]);
                          onUpdateSettings({
                            coarenaApiKey: '',
                            coarenaStatus: 'idle',
                            coarenaStatusMessage: 'Key cleared. Using built-in Gemini fallback.',
                            provider: 'gemini',
                          });
                        }}
                        title="Clear API key"
                        className="px-2.5 py-2 text-xs text-slate-600 border border-slate-200 bg-white rounded-lg hover:bg-slate-100 cursor-pointer"
                      >
                        <Unplug className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-600 block">Endpoint host</label>
                    <select
                      value={settings.coarenaBaseUrl}
                      onChange={(e) => onUpdateSettings({ coarenaBaseUrl: e.target.value })}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-accent"
                    >
                      <option value="https://api.coarena.ai/v1">api.coarena.ai</option>
                      <option value="https://openrouter.ai/api/v1">openrouter.ai</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-600 block">Model ID</label>
                    {coarenaModels.length > 0 ? (
                      <select
                        value={settings.coarenaModel}
                        onChange={(e) => onUpdateSettings({ coarenaModel: e.target.value })}
                        className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-accent"
                      >
                        {coarenaModels.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        value={settings.coarenaModel}
                        onChange={(e) => onUpdateSettings({ coarenaModel: e.target.value })}
                        placeholder="gpt-4o-mini"
                        className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-accent"
                      />
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-slate-500">{settings.coarenaStatusMessage}</span>
                  <button
                    type="button"
                    disabled={settings.coarenaStatus === 'testing' || !settings.coarenaApiKey.trim()}
                    onClick={() => void testCoarena()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-45 cursor-pointer"
                  >
                    {settings.coarenaStatus === 'testing' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Test connection
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'github' && (
            <div className="space-y-4">
              <div className="p-4 border border-slate-200 rounded-xl bg-slate-50/70 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">GitHub Personal Access Token (PAT)</span>
                  {settings.githubUser ? (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />@{settings.githubUser.login}
                    </span>
                  ) : (
                    <span className="text-[11px] text-slate-500">Demo mode until connected</span>
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    type="password"
                    value={settings.githubToken}
                    onChange={(e) => onUpdateSettings({ githubToken: e.target.value })}
                    placeholder="ghp_... (repo scope)"
                    className="flex-1 min-w-0 px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-accent"
                  />
                  {settings.githubUser && (
                    <button
                      type="button"
                      onClick={() => {
                        setRepos([]);
                        setRepoBranches({});
                        onUpdateSettings({ githubToken: '', githubUser: null });
                      }}
                      title="Disconnect GitHub"
                      className="px-2.5 py-2 text-xs text-slate-600 border border-slate-200 bg-white rounded-lg hover:bg-slate-100 cursor-pointer"
                    >
                      <Unplug className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={ghBusy || !settings.githubToken.trim()}
                    onClick={() => void connectGitHub()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-45 cursor-pointer whitespace-nowrap"
                  >
                    {ghBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Connect & list
                  </button>
                </div>
                {ghError && (
                  <div className="flex items-center gap-1.5 text-xs text-red-600">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{ghError}</span>
                  </div>
                )}
              </div>

              {repos.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-900">Select a repository & branch to pull</h3>
                  <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-64 overflow-y-auto">
                    {repos.map((r) => {
                      const branchOptions = repoBranches[r.id] || [r.defaultBranch];
                      const chosenBranch = selectedBranch[r.id] || r.defaultBranch;
                      return (
                        <div key={r.id} className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 hover:bg-slate-50">
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-medium text-slate-900 truncate">{r.fullName}</div>
                            <div className="text-[11px] text-slate-500">
                              {r.isPrivate ? 'Private' : 'Public'}
                              {r.description ? ` · ${r.description}` : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <div className="relative flex items-center">
                              <GitBranch className="w-3 h-3 text-slate-400 mr-1" />
                              <select
                                value={chosenBranch}
                                onFocus={() => void loadRepoBranches(r)}
                                onChange={(e) => setSelectedBranch((prev) => ({ ...prev, [r.id]: e.target.value }))}
                                className="text-[11px] font-mono bg-white border border-slate-200 rounded-md px-1.5 py-1 max-w-[115px] focus:outline-none focus:border-accent"
                              >
                                {branchOptions.map((b) => (
                                  <option key={b} value={b}>
                                    {b}
                                  </option>
                                ))}
                              </select>
                              {loadingBranchesFor === r.id && (
                                <Loader2 className="w-3 h-3 animate-spin text-slate-400 ml-1" />
                              )}
                            </div>
                            <button
                              type="button"
                              disabled={importingId !== null}
                              onClick={async () => {
                                setImportingId(r.id);
                                try {
                                  await onImportGitHubRepo(r, chosenBranch);
                                  onClose();
                                } catch (err) {
                                  setGhError(err instanceof Error ? err.message : 'Failed to pull repo.');
                                } finally {
                                  setImportingId(null);
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-800 cursor-pointer shrink-0"
                            >
                              {importingId === r.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
                              Pull
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'deploy' && (
            <div className="space-y-4">
              {/* Vercel */}
              <div className="p-4 border border-slate-200 rounded-xl bg-slate-50/60 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">Vercel</span>
                  {deployTestMsg.vercel ? (
                    <span className={`inline-flex items-center gap-1 text-[11px] ${deployTestMsg.vercel.ok ? 'text-emerald-700' : 'text-red-600'}`}>
                      {deployTestMsg.vercel.ok ? <CheckCircle2 className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}
                      {deployTestMsg.vercel.text}
                    </span>
                  ) : settings.vercelAccount ? (
                    <span className="text-[11px] text-emerald-700">Connected ({settings.vercelAccount})</span>
                  ) : (
                    <span className="text-[11px] text-slate-500">Demo fallback active</span>
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    type="password"
                    value={settings.vercelToken}
                    onChange={(e) => onUpdateSettings({ vercelToken: e.target.value })}
                    placeholder="Vercel Access Token"
                    className="flex-1 min-w-0 px-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-accent"
                  />
                  {settings.vercelToken && (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateSettings({ vercelToken: '', vercelAccount: '' });
                        setDeployTestMsg((m) => {
                          const next = { ...m };
                          delete next.vercel;
                          return next;
                        });
                      }}
                      title="Disconnect Vercel"
                      className="px-2 py-1.5 text-slate-600 border border-slate-200 bg-white rounded-lg hover:bg-slate-100 cursor-pointer"
                    >
                      <Unplug className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={testingDeploy !== null || !settings.vercelToken.trim()}
                    onClick={() => void testDeployProvider('vercel')}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-900 text-white disabled:opacity-45 cursor-pointer"
                  >
                    {testingDeploy === 'vercel' ? 'Testing...' : 'Verify'}
                  </button>
                </div>
              </div>

              {/* Netlify */}
              <div className="p-4 border border-slate-200 rounded-xl bg-slate-50/60 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">Netlify</span>
                  {deployTestMsg.netlify ? (
                    <span className={`inline-flex items-center gap-1 text-[11px] ${deployTestMsg.netlify.ok ? 'text-emerald-700' : 'text-red-600'}`}>
                      {deployTestMsg.netlify.ok ? <CheckCircle2 className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}
                      {deployTestMsg.netlify.text}
                    </span>
                  ) : settings.netlifyAccount ? (
                    <span className="text-[11px] text-emerald-700">Connected ({settings.netlifyAccount})</span>
                  ) : (
                    <span className="text-[11px] text-slate-500">Demo fallback active</span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="password"
                    value={settings.netlifyToken}
                    onChange={(e) => onUpdateSettings({ netlifyToken: e.target.value })}
                    placeholder="Netlify Personal Token"
                    className="px-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-accent"
                  />
                  <input
                    type="text"
                    value={settings.netlifySiteId}
                    onChange={(e) => onUpdateSettings({ netlifySiteId: e.target.value })}
                    placeholder="Site ID (optional)"
                    className="px-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-accent"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={testingDeploy !== null || !settings.netlifyToken.trim()}
                    onClick={() => void testDeployProvider('netlify')}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-900 text-white disabled:opacity-45 cursor-pointer"
                  >
                    {testingDeploy === 'netlify' ? 'Testing...' : 'Verify token'}
                  </button>
                  {settings.netlifyToken && (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateSettings({ netlifyToken: '', netlifySiteId: '', netlifyAccount: '' });
                        setDeployTestMsg((m) => {
                          const next = { ...m };
                          delete next.netlify;
                          return next;
                        });
                      }}
                      className="px-2.5 py-1.5 text-xs text-slate-600 border border-slate-200 bg-white rounded-lg hover:bg-slate-100 cursor-pointer"
                    >
                      Disconnect
                    </button>
                  )}
                </div>
              </div>

              {/* Cloudflare Pages */}
              <div className="p-4 border border-slate-200 rounded-xl bg-slate-50/60 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">Cloudflare Pages</span>
                  {deployTestMsg.cloudflare ? (
                    <span className={`inline-flex items-center gap-1 text-[11px] ${deployTestMsg.cloudflare.ok ? 'text-emerald-700' : 'text-red-600'}`}>
                      {deployTestMsg.cloudflare.ok ? <CheckCircle2 className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}
                      {deployTestMsg.cloudflare.text}
                    </span>
                  ) : settings.cloudflareAccount ? (
                    <span className="text-[11px] text-emerald-700">Connected ({settings.cloudflareAccount})</span>
                  ) : (
                    <span className="text-[11px] text-slate-500">Demo fallback active</span>
                  )}
                </div>
                <input
                  type="password"
                  value={settings.cloudflareToken}
                  onChange={(e) => onUpdateSettings({ cloudflareToken: e.target.value })}
                  placeholder="Cloudflare API Token"
                  className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-accent"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={settings.cloudflareAccountId}
                    onChange={(e) => onUpdateSettings({ cloudflareAccountId: e.target.value })}
                    placeholder="Account ID"
                    className="px-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-accent"
                  />
                  <input
                    type="text"
                    value={settings.cloudflareProjectName}
                    onChange={(e) => onUpdateSettings({ cloudflareProjectName: e.target.value })}
                    placeholder="Pages Project Name"
                    className="px-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-accent"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={testingDeploy !== null || !settings.cloudflareToken.trim()}
                    onClick={() => void testDeployProvider('cloudflare')}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-900 text-white disabled:opacity-45 cursor-pointer"
                  >
                    {testingDeploy === 'cloudflare' ? 'Testing...' : 'Verify token'}
                  </button>
                  {settings.cloudflareToken && (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateSettings({
                          cloudflareToken: '',
                          cloudflareAccountId: '',
                          cloudflareProjectName: '',
                          cloudflareAccount: '',
                        });
                        setDeployTestMsg((m) => {
                          const next = { ...m };
                          delete next.cloudflare;
                          return next;
                        });
                      }}
                      className="px-2.5 py-1.5 text-xs text-slate-600 border border-slate-200 bg-white rounded-lg hover:bg-slate-100 cursor-pointer"
                    >
                      Disconnect
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'theme' && (
            <div className="space-y-5">
              <div className="space-y-2.5">
                <label className="text-xs font-semibold text-slate-900 block">Accent color</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {ACCENTS.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => onUpdatePreferences({ accent: a.id })}
                      className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                        preferences.accent === a.id ? 'border-accent bg-accent-soft text-slate-900' : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="w-4 h-4 rounded-full shrink-0" style={{ backgroundColor: a.swatch }} />
                      <span className="truncate">{a.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <label className="text-xs font-semibold text-slate-900 block">Interface density</label>
                <div className="flex gap-2">
                  {(['comfortable', 'compact'] as DensityMode[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => onUpdatePreferences({ density: d })}
                      className={`px-4 py-2 rounded-xl border text-xs font-medium capitalize transition-colors cursor-pointer ${
                        preferences.density === d ? 'border-accent bg-accent-soft text-slate-900' : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
