import React, { useState } from 'react';
import {
  GitBranch,
  GitCommit,
  GitMerge,
  Download,
  Upload,
  Plus,
  Menu,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';
import { MultiFileDiffList } from './MultiFileDiffList';
import type { PluginSettings, StudioProject } from '../types/studio';

interface GitActivityViewProps {
  project: StudioProject;
  settings: PluginSettings;
  onPull: () => Promise<string>;
  onCommitAndPush: (message: string) => Promise<string>;
  onCreateBranch: (name: string) => Promise<string>;
  onSwitchBranch: (name: string) => void;
  onMergeBranch: (head: string, base: string) => Promise<string>;
  onDiscardDiff: (path: string) => void;
  onOpenSettings: () => void;
  onOpenMobileNav: () => void;
}

export function GitActivityView({
  project,
  settings,
  onPull,
  onCommitAndPush,
  onCreateBranch,
  onSwitchBranch,
  onMergeBranch,
  onDiscardDiff,
  onOpenSettings,
  onOpenMobileNav,
}: GitActivityViewProps) {
  const [commitMessage, setCommitMessage] = useState('');
  const [newBranch, setNewBranch] = useState('');
  const [mergeTarget, setMergeTarget] = useState(project.branches.find((b) => b !== project.branch) || 'main');
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const isLiveGitHub = Boolean(settings.githubToken && project.repoFullName && !project.repoFullName.startsWith('studio-demo/'));

  const runAction = async (label: string, fn: () => Promise<string>) => {
    setBusy(label);
    setFeedback(null);
    try {
      const msg = await fn();
      setFeedback({ type: 'ok', text: msg });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : `${label} failed.` });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 h-full bg-white overflow-hidden">
      <header className="h-14 border-b border-slate-200 px-4 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileNav}
            aria-label="Open navigation menu"
            className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <Menu className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h1 className="font-display font-semibold text-sm text-slate-900">Git Activity</h1>
            <p className="text-[11px] text-slate-500 truncate">
              {project.repoFullName || 'local workspace'} · {isLiveGitHub ? 'GitHub connected' : 'Local demo mode'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!isLiveGitHub && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              Connect GitHub
            </button>
          )}
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void runAction('Pull', onPull)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-800 hover:bg-slate-50 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            {busy === 'Pull' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            Pull
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="max-w-5xl mx-auto space-y-6">
          {feedback && (
            <div
              className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border text-xs ${
                feedback.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {feedback.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Action Grid: Commit/Push & Branches/Merge */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Commit & Push */}
            <div className="border border-slate-200 rounded-2xl p-5 bg-slate-50/50 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-semibold text-sm text-slate-900">Commit & push</h2>
                <span className="text-xs text-slate-500 tabular-nums">{project.pendingDiffs.length} pending</span>
              </div>
              <textarea
                value={commitMessage}
                onChange={(e) => setCommitMessage(e.target.value)}
                rows={2}
                placeholder="Describe your changes (e.g., Update pricing table layout)..."
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-accent resize-none"
              />
              <button
                type="button"
                disabled={busy !== null || !commitMessage.trim() || project.pendingDiffs.length === 0}
                onClick={() =>
                  void runAction('Push', async () => {
                    const res = await onCommitAndPush(commitMessage.trim());
                    setCommitMessage('');
                    return res;
                  })
                }
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 text-xs font-medium rounded-xl bg-accent text-white disabled:opacity-45 cursor-pointer"
              >
                {busy === 'Push' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                {isLiveGitHub ? `Commit & push to ${project.branch}` : `Save local commit on ${project.branch}`}
              </button>
            </div>

            {/* Branch & Merge */}
            <div className="border border-slate-200 rounded-2xl p-5 bg-slate-50/50 space-y-4">
              <h2 className="font-display font-semibold text-sm text-slate-900">Branches & merge</h2>

              <div className="flex items-center gap-2">
                <label className="text-xs text-slate-500 shrink-0">Active:</label>
                <select
                  value={project.branch}
                  onChange={(e) => onSwitchBranch(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-accent"
                >
                  {project.branches.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={newBranch}
                  onChange={(e) => setNewBranch(e.target.value)}
                  placeholder="feature/new-branch"
                  className="flex-1 min-w-0 px-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-accent"
                />
                <button
                  type="button"
                  disabled={busy !== null || !newBranch.trim()}
                  onClick={() =>
                    void runAction('Branch', async () => {
                      const msg = await onCreateBranch(newBranch.trim());
                      setNewBranch('');
                      return msg;
                    })
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-800 hover:bg-slate-50 disabled:opacity-45 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Create
                </button>
              </div>

              {project.branches.length > 1 && (
                <div className="flex items-center gap-2 pt-2 border-t border-slate-200">
                  <select
                    value={mergeTarget}
                    onChange={(e) => setMergeTarget(e.target.value)}
                    className="flex-1 px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-accent"
                  >
                    {project.branches
                      .filter((b) => b !== project.branch)
                      .map((b) => (
                        <option key={b} value={b}>
                          Merge {b} → {project.branch}
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => void runAction('Merge', () => onMergeBranch(mergeTarget, project.branch))}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-45 cursor-pointer"
                  >
                    <GitMerge className="w-3.5 h-3.5" />
                    Merge
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Pending Diffs */}
          <div className="space-y-3">
            <h2 className="font-display font-semibold text-sm text-slate-900">Pending file diffs</h2>
            <MultiFileDiffList
              diffs={project.pendingDiffs}
              emptyMessage="No uncommitted edits. Any changes made by the coding agent or Visual Inspector will appear here."
              onDiscardDiff={onDiscardDiff}
            />
          </div>

          {/* Commit History */}
          <div className="space-y-3">
            <h2 className="font-display font-semibold text-sm text-slate-900">Recent commits</h2>
            <div className="border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100 bg-white">
              {project.commits.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">No commits recorded yet.</div>
              ) : (
                project.commits.map((c) => (
                  <div key={c.id} className="px-4 py-3 flex items-center justify-between gap-4 hover:bg-slate-50">
                    <div className="flex items-start gap-3 min-w-0">
                      <GitCommit className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-900 truncate">{c.message}</div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                          <span>{c.author}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{c.branch}</span>
                          <span aria-hidden="true">·</span>
                          <span>{c.timestamp}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-[11px] text-slate-600 tabular-nums">{c.sha.slice(0, 7)}</span>
                      {c.url && (
                        <a
                          href={c.url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-slate-400 hover:text-slate-900"
                          aria-label="Open commit on GitHub"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
