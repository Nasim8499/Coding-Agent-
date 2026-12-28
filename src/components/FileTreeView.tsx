import React, { useState } from 'react';
import { FileCode, Plus, Trash2, Menu, Eye } from 'lucide-react';
import type { StudioProject } from '../types/studio';

interface FileTreeViewProps {
  project: StudioProject;
  onUpdateFile: (path: string, content: string) => void;
  onCreateFile: (path: string) => void;
  onDeleteFile: (path: string) => void;
  onOpenPreview: () => void;
  onOpenMobileNav: () => void;
}

export function FileTreeView({
  project,
  onUpdateFile,
  onCreateFile,
  onDeleteFile,
  onOpenPreview,
  onOpenMobileNav,
}: FileTreeViewProps) {
  const [selectedPath, setSelectedPath] = useState(project.files[0]?.path || 'index.html');
  const [newPath, setNewPath] = useState('');
  const [adding, setAdding] = useState(false);

  const activeFile = project.files.find((f) => f.path === selectedPath) || project.files[0];

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newPath.trim().replace(/^\/+/, '');
    if (!cleaned || cleaned.includes('..')) return;
    onCreateFile(cleaned);
    setSelectedPath(cleaned);
    setNewPath('');
    setAdding(false);
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 h-full bg-white">
      <header className="h-14 border-b border-slate-200 px-4 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMobileNav}
            aria-label="Open navigation menu"
            className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <Menu className="w-4 h-4" />
          </button>
          <div>
            <h1 className="font-display font-semibold text-sm text-slate-900">File Tree</h1>
            <p className="text-[11px] text-slate-500">
              {project.name} · {project.files.length} files
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAdding((a) => !a)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            New file
          </button>
          <button
            type="button"
            onClick={onOpenPreview}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent text-xs font-medium text-white cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            Live preview
          </button>
        </div>
      </header>

      <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
        {/* Tree sidebar */}
        <div className="md:w-64 border-b md:border-b-0 md:border-r border-slate-200 bg-slate-50/60 p-3 flex flex-col gap-2 overflow-y-auto shrink-0">
          {adding && (
            <form onSubmit={handleAdd} className="flex gap-1.5 mb-1">
              <input
                type="text"
                autoFocus
                value={newPath}
                onChange={(e) => setNewPath(e.target.value)}
                placeholder="src/helper.js"
                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-accent"
              />
              <button type="submit" className="px-2.5 py-1.5 text-xs font-medium bg-accent text-white rounded-lg cursor-pointer">
                Add
              </button>
            </form>
          )}

          {project.files.map((file) => {
            const active = activeFile?.path === file.path;
            return (
              <div
                key={file.path}
                className={`group flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs cursor-pointer transition-colors ${
                  active ? 'bg-white border border-slate-200 text-slate-900' : 'text-slate-600 hover:bg-slate-200/50 border border-transparent'
                }`}
                onClick={() => setSelectedPath(file.path)}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <FileCode className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-accent' : 'text-slate-400'}`} />
                  <span className="font-mono truncate">{file.path}</span>
                </div>
                {project.files.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteFile(file.path);
                    }}
                    aria-label={`Delete ${file.path}`}
                    className="opacity-0 group-hover:opacity-100 p-1 rounded text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Code editor */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          <div className="h-10 px-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-600">
            <span className="font-mono text-slate-800">{activeFile?.path}</span>
            <span>Updated {activeFile?.updatedAt}</span>
          </div>
          <textarea
            value={activeFile?.content || ''}
            onChange={(e) => {
              if (activeFile) onUpdateFile(activeFile.path, e.target.value);
            }}
            spellCheck={false}
            className="flex-1 w-full p-5 font-mono text-xs leading-6 text-slate-800 bg-white focus:outline-none resize-none"
          />
        </div>
      </div>
    </div>
  );
}
