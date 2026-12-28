import React, { useMemo, useState } from 'react';
import { Columns2, Rows3, ChevronsUpDown } from 'lucide-react';
import { computeLineDiff } from '../utils/diff';
import { DiffViewer } from './DiffViewer';
import type { FileDiffRecord } from '../types/studio';

interface MultiFileDiffListProps {
  diffs: FileDiffRecord[];
  emptyMessage: string;
  onDiscardDiff: (path: string) => void;
}

export function MultiFileDiffList({ diffs, emptyMessage, onDiscardDiff }: MultiFileDiffListProps) {
  const [globalMode, setGlobalMode] = useState<'split' | 'unified'>('split');
  const [allExpanded, setAllExpanded] = useState(true);

  const totals = useMemo(() => {
    let additions = 0;
    let deletions = 0;
    for (const d of diffs) {
      const res = computeLineDiff(d.before, d.after);
      additions += res.additions;
      deletions += res.deletions;
    }
    return { additions, deletions };
  }, [diffs]);

  if (diffs.length === 0) {
    return (
      <div className="border border-slate-200 bg-slate-50 rounded-xl p-6 text-center text-xs text-slate-500">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Multi-file diff summary toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2 border-b border-slate-200">
        <div className="flex items-center gap-2 text-xs text-slate-600 tabular-nums">
          <span className="font-medium text-slate-900">
            {diffs.length} {diffs.length === 1 ? 'file changed' : 'files changed'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono text-emerald-700">+{totals.additions}</span>
          <span className="font-mono text-red-600">-{totals.deletions}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAllExpanded((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-600 border border-slate-200 rounded-lg bg-white hover:bg-slate-50 cursor-pointer"
          >
            <ChevronsUpDown className="w-3 h-3" />
            {allExpanded ? 'Collapse all' : 'Expand all'}
          </button>
          <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setGlobalMode('split')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md cursor-pointer transition-colors ${
                globalMode === 'split' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Columns2 className="w-3 h-3" />
              Side-by-side
            </button>
            <button
              type="button"
              onClick={() => setGlobalMode('unified')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md cursor-pointer transition-colors ${
                globalMode === 'unified' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Rows3 className="w-3 h-3" />
              Unified
            </button>
          </div>
        </div>
      </div>

      {/* Quick file jump bar for multi-file diffs */}
      {diffs.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {diffs.map((d) => {
            const targetId = `diff-file-${d.path.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
            return (
              <button
                key={d.path}
                type="button"
                onClick={() => {
                  setAllExpanded(true);
                  document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-white text-[11px] font-mono text-slate-700 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                {d.path}
              </button>
            );
          })}
        </div>
      )}

      {/* Diff panels */}
      <div className="space-y-3">
        {diffs.map((d) => (
          <DiffViewer
            key={d.path}
            id={`diff-file-${d.path.replace(/[^a-zA-Z0-9_-]/g, '-')}`}
            path={d.path}
            before={d.before}
            after={d.after}
            defaultMode={globalMode}
            forceExpanded={allExpanded}
            onDiscard={() => onDiscardDiff(d.path)}
          />
        ))}
      </div>
    </div>
  );
}
