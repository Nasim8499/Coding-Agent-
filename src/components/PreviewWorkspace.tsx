import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Monitor,
  Tablet,
  Smartphone,
  MousePointerClick,
  RefreshCw,
  Terminal,
  Code2,
  Eye,
  FileDiff,
  ZoomIn,
  ZoomOut,
  Loader2,
  Undo2,
  Redo2,
  Trash2,
  CheckCircle2,
  AlertCircle,
  GitBranch,
  Rocket,
  Menu,
} from 'lucide-react';
import { buildPreviewDocument } from '../utils/inspectorBridge';
import { PromptComposer } from './PromptComposer';
import { InspectorPanel } from './InspectorPanel';
import { DiffViewer } from './DiffViewer';
import { MultiFileDiffList } from './MultiFileDiffList';
import type {
  AIProvider,
  ConsoleLogEntry,
  DeviceViewport,
  PluginSettings,
  PromptAttachment,
  SelectedElementInfo,
  StudioProject,
} from '../types/studio';

interface PreviewWorkspaceProps {
  project: StudioProject;
  promptValue: string;
  onPromptChange: (v: string) => void;
  onSubmitPrompt: (override?: string) => void;
  onStop: () => void;
  isGenerating: boolean;
  settings: PluginSettings;
  onChangeModel: (provider: AIProvider, model: string) => void;
  attachments: PromptAttachment[];
  onAddAttachment: (att: PromptAttachment) => void;
  onRemoveAttachment: (id: string) => void;
  onUpdateHtmlFromInspector: (html: string) => void;
  canUndo: boolean;
  canRedo: boolean;
  historyVersion: number;
  onUndo: () => void;
  onRedo: () => void;
  selectedElement: SelectedElementInfo | null;
  onSelectElement: (el: SelectedElementInfo | null) => void;
  onOpenGit: () => void;
  onOpenDeploy: () => void;
  onOpenMobileNav: () => void;
  onSaveFileContent: (path: string, content: string) => void;
  onDiscardDiff: (path: string) => void;
}

export function PreviewWorkspace({
  project,
  promptValue,
  onPromptChange,
  onSubmitPrompt,
  onStop,
  isGenerating,
  settings,
  onChangeModel,
  attachments,
  onAddAttachment,
  onRemoveAttachment,
  onUpdateHtmlFromInspector,
  canUndo,
  canRedo,
  historyVersion,
  onUndo,
  onRedo,
  selectedElement,
  onSelectElement,
  onOpenGit,
  onOpenDeploy,
  onOpenMobileNav,
  onSaveFileContent,
  onDiscardDiff,
}: PreviewWorkspaceProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [rightTab, setRightTab] = useState<'preview' | 'code' | 'diff'>('preview');
  const [device, setDevice] = useState<DeviceViewport>('desktop');
  const [zoom, setZoom] = useState(100);
  const [inspectMode, setInspectMode] = useState(false);
  const [consoleOpen, setConsoleOpen] = useState(false);
  const [logs, setLogs] = useState<ConsoleLogEntry[]>([]);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [activeCodeFile, setActiveCodeFile] = useState(project.files[0]?.path || 'index.html');
  const [mobilePane, setMobilePane] = useState<'chat' | 'preview'>('preview');

  // Keep selected code file valid when project switches
  useEffect(() => {
    if (!project.files.some((f) => f.path === activeCodeFile)) {
      setActiveCodeFile(project.files[0]?.path || 'index.html');
    }
  }, [project.id, project.files, activeCodeFile]);

  // Only rebuild srcDoc on explicit file/project/refresh changes (not during live DOM inspector edits)
  const previewSrcDoc = useMemo(
    () => buildPreviewDocument(project.files),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [project.id, reloadNonce, historyVersion, project.messages.length, project.files.length],
  );

  // Scroll agent chat down on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [project.messages.length, isGenerating]);

  // Sync inspect mode with iframe
  useEffect(() => {
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'STUDIO_SET_INSPECT', enabled: inspectMode },
      '*',
    );
    if (!inspectMode) {
      iframeRef.current?.contentWindow?.postMessage({ type: 'STUDIO_CLEAR_SELECTION' }, '*');
      onSelectElement(null);
    }
  }, [inspectMode, onSelectElement]);

  // Listen to bridge messages from iframe
  useEffect(() => {
    const handler = (event: MessageEvent) => {
      const data = event.data;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'STUDIO_CONSOLE') {
        setLogs((prev) => [
          ...prev.slice(-79),
          {
            id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            level: data.level || 'log',
            message: String(data.message || ''),
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          },
        ]);
      } else if (data.type === 'STUDIO_ELEMENT_SELECTED') {
        onSelectElement(data.element as SelectedElementInfo);
      } else if (data.type === 'STUDIO_HTML_CHANGED') {
        if (typeof data.html === 'string') {
          onUpdateHtmlFromInspector(data.html);
        }
        if (data.element === null) {
          onSelectElement(null);
        } else if (data.element) {
          onSelectElement(data.element as SelectedElementInfo);
        }
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [onSelectElement, onUpdateHtmlFromInspector]);

  // Escape exits inspect mode / clears selected element
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && (inspectMode || selectedElement)) {
        setInspectMode(false);
        iframeRef.current?.contentWindow?.postMessage({ type: 'STUDIO_CLEAR_SELECTION' }, '*');
        onSelectElement(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inspectMode, selectedElement, onSelectElement]);

  const sendToIframe = (payload: Record<string, unknown>) => {
    iframeRef.current?.contentWindow?.postMessage(payload, '*');
  };

  const errorCount = logs.filter((l) => l.level === 'error').length;
  const activeFileObj = project.files.find((f) => f.path === activeCodeFile);
  const frameWidth = device === 'mobile' ? '390px' : device === 'tablet' ? '768px' : '100%';

  return (
    <div className="flex-1 flex flex-col min-w-0 h-full bg-white overflow-hidden">
      {/* Compact Workspace Top Bar */}
      <header className="h-14 border-b border-slate-200 px-3 sm:px-4 flex items-center justify-between gap-3 shrink-0 bg-white">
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
            <h1 className="font-display font-semibold text-sm text-slate-900 truncate">{project.name}</h1>
            <div className="text-[11px] text-slate-500 flex items-center gap-1.5 truncate">
              <span className="truncate">{project.repoFullName || 'local workspace'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{project.branch}</span>
            </div>
          </div>
        </div>

        {/* Mobile pane switcher */}
        <div className="flex lg:hidden items-center gap-0.5 p-0.5 bg-slate-100 rounded-lg shrink-0">
          <button
            type="button"
            onClick={() => setMobilePane('chat')}
            className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
              mobilePane === 'chat' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Agent
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('preview')}
            className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
              mobilePane === 'preview' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Preview
          </button>
        </div>

        <div className="hidden sm:flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenGit}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <GitBranch className="w-3.5 h-3.5" />
            Git{project.pendingDiffs.length > 0 ? ` (${project.pendingDiffs.length})` : ''}
          </button>
          <button
            type="button"
            onClick={onOpenDeploy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-accent text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <Rocket className="w-3.5 h-3.5" />
            Deploy
          </button>
        </div>
      </header>

      {/* Split-View Body */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* LEFT PANE: Coding Agent Conversation + FIXED FOOTER PROMPT */}
        <section
          className={`${
            mobilePane === 'chat' ? 'flex' : 'hidden'
          } lg:flex flex-col w-full lg:w-[390px] xl:w-[420px] shrink-0 border-r border-slate-200 bg-white min-h-0`}
        >
          {/* Scrollable Message Stream */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
            {project.messages.length === 0 ? (
              <div className="py-8 space-y-4">
                <div className="space-y-1.5">
                  <h2 className="font-display font-semibold text-sm text-slate-900">Coding agent ready</h2>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Ask for layout updates, new components, responsive fixes, or toggle Inspect on the preview to click any element directly.
                  </p>
                </div>
                <div className="space-y-1.5">
                  {[
                    'Add a clean dark-slate pricing comparison section below the main dashboard.',
                    'Tighten mobile spacing and improve heading contrast.',
                    'Add an interactive search filter bar for the visible items.',
                  ].map((idea) => (
                    <button
                      key={idea}
                      type="button"
                      onClick={() => onPromptChange(idea)}
                      className="w-full text-left px-3 py-2.5 text-xs text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors cursor-pointer"
                    >
                      {idea}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              project.messages.map((msg) => (
                <div key={msg.id} className="space-y-2 animate-fade-slide-up">
                  {msg.role === 'user' ? (
                    <div className="ml-8 bg-slate-100 text-slate-900 rounded-2xl rounded-tr-sm px-3.5 py-2.5 text-xs leading-relaxed">
                      {msg.text}
                    </div>
                  ) : msg.role === 'error' ? (
                    <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-800 rounded-xl px-3.5 py-2.5 text-xs">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                      <span>{msg.text}</span>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="flex items-center gap-2 text-[11px] text-slate-500">
                        <CheckCircle2 className="w-3.5 h-3.5 text-accent" />
                        <span className="font-medium text-slate-700">Agent</span>
                        {msg.modelUsed && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">{msg.modelUsed}</span>
                          </>
                        )}
                      </div>
                      <p className="text-xs text-slate-800 leading-relaxed">{msg.text}</p>

                      {msg.edits && msg.edits.length > 0 && (
                        <div className="space-y-2">
                          {msg.edits.map((edit) => (
                            <DiffViewer
                              key={`${msg.id}-${edit.path}`}
                              path={edit.path}
                              before={edit.before}
                              after={edit.after}
                              compact
                            />
                          ))}
                        </div>
                      )}

                      {msg.followUps && msg.followUps.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {msg.followUps.map((f) => (
                            <button
                              key={f}
                              type="button"
                              onClick={() => onSubmitPrompt(f)}
                              className="px-2.5 py-1 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-[11px] text-slate-700 transition-colors cursor-pointer"
                            >
                              {f}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}

            {isGenerating && (
              <div className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                <Loader2 className="w-4 h-4 animate-spin text-accent shrink-0" />
                <span>Editing workspace files and refreshing preview...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* FIXED FOOTER PROMPT INPUT */}
          <div className="shrink-0 p-3 border-t border-slate-200 bg-white/95 backdrop-blur-sm">
            <PromptComposer
              value={promptValue}
              onChange={onPromptChange}
              onSubmit={() => onSubmitPrompt()}
              onStop={onStop}
              isGenerating={isGenerating}
              compact
              placeholder="Send a follow-up edit or ask the agent..."
              settings={settings}
              onChangeModel={onChangeModel}
              attachments={attachments}
              onAddAttachment={onAddAttachment}
              onRemoveAttachment={onRemoveAttachment}
              contextLabel={selectedElement ? `<${selectedElement.tagName}> ${selectedElement.selector}` : undefined}
              onClearContext={
                selectedElement
                  ? () => {
                      sendToIframe({ type: 'STUDIO_CLEAR_SELECTION' });
                      onSelectElement(null);
                    }
                  : undefined
              }
            />
          </div>
        </section>

        {/* RIGHT PANE: Live Preview Dashboard + Visual Inspector + Console */}
        <section
          className={`${
            mobilePane === 'preview' ? 'flex' : 'hidden'
          } lg:flex flex-col flex-1 min-w-0 min-h-0 bg-slate-50`}
        >
          {/* Preview Controls Bar */}
          <div className="h-11 px-3 border-b border-slate-200 bg-white flex items-center justify-between gap-2 overflow-x-auto no-scrollbar shrink-0">
            <div className="flex items-center gap-1 shrink-0">
              <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setRightTab('preview')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
                    rightTab === 'preview' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  Preview
                </button>
                <button
                  type="button"
                  onClick={() => setRightTab('code')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
                    rightTab === 'code' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Code2 className="w-3.5 h-3.5" />
                  Code
                </button>
                <button
                  type="button"
                  onClick={() => setRightTab('diff')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
                    rightTab === 'diff' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileDiff className="w-3.5 h-3.5" />
                  Diffs
                </button>
              </div>
            </div>

            {rightTab === 'preview' && (
              <div className="flex items-center gap-1.5 shrink-0">
                {/* Inspect / Edit Mode toggle */}
                <button
                  type="button"
                  onClick={() => setInspectMode((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                    inspectMode
                      ? 'bg-accent text-white border-accent'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <MousePointerClick className="w-3.5 h-3.5" />
                  {inspectMode ? 'Inspecting' : 'Inspect'}
                </button>

                <div className="h-4 w-px bg-slate-200 mx-0.5 hidden sm:block" />

                {/* Device toggles */}
                <div className="hidden sm:flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setDevice('desktop')}
                    title="Windows Desktop view"
                    className={`p-1.5 rounded-md cursor-pointer ${device === 'desktop' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'}`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDevice('tablet')}
                    title="iPad view"
                    className={`p-1.5 rounded-md cursor-pointer ${device === 'tablet' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'}`}
                  >
                    <Tablet className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDevice('mobile')}
                    title="Mobile view"
                    className={`p-1.5 rounded-md cursor-pointer ${device === 'mobile' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'}`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Zoom controls */}
                <div className="hidden xl:flex items-center gap-1 text-xs text-slate-600 ml-1">
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.max(60, z - 10))}
                    aria-label="Zoom out"
                    className="p-1 rounded hover:bg-slate-100 cursor-pointer"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono text-[11px] tabular-nums w-9 text-center">{zoom}%</span>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(125, z + 10))}
                    aria-label="Zoom in"
                    className="p-1 rounded hover:bg-slate-100 cursor-pointer"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onUndo}
                  disabled={!canUndo}
                  title="Undo"
                  className="p-1.5 rounded-md text-slate-600 hover:bg-slate-100 disabled:opacity-35 cursor-pointer"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onRedo}
                  disabled={!canRedo}
                  title="Redo"
                  className="p-1.5 rounded-md text-slate-600 hover:bg-slate-100 disabled:opacity-35 cursor-pointer"
                >
                  <Redo2 className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => setReloadNonce((n) => n + 1)}
                  title="Refresh preview"
                  className="p-1.5 rounded-md text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setConsoleOpen((o) => !o)}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium cursor-pointer ${
                    consoleOpen ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Terminal className="w-3.5 h-3.5" />
                  <span className="font-mono text-[11px] tabular-nums">{errorCount > 0 ? errorCount : logs.length}</span>
                </button>
              </div>
            )}
          </div>

          {/* Main Right Content Area */}
          <div className="flex-1 flex min-h-0 overflow-hidden relative">
            {rightTab === 'preview' && (
              <>
                <div className="flex-1 flex flex-col min-w-0 min-h-0">
                  <div className="flex-1 preview-canvas-grid overflow-auto p-3 sm:p-5 flex justify-center items-start">
                    <div
                      className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden transition-[width] duration-200 h-full min-h-[480px] origin-top"
                      style={{
                        width: frameWidth,
                        maxWidth: '100%',
                        transform: zoom !== 100 ? `scale(${zoom / 100})` : undefined,
                      }}
                    >
                      <iframe
                        ref={iframeRef}
                        title={`${project.name} live preview`}
                        sandbox="allow-scripts allow-same-origin"
                        srcDoc={previewSrcDoc}
                        className="w-full h-full border-0 bg-white"
                      />
                    </div>
                  </div>

                  {/* Console / Error Monitor */}
                  {consoleOpen && (
                    <div className="h-44 border-t border-slate-200 bg-white flex flex-col shrink-0">
                      <div className="px-3 py-1.5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                        <span className="text-xs font-medium text-slate-700">Console monitor</span>
                        <button
                          type="button"
                          onClick={() => setLogs([])}
                          className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-900 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          Clear
                        </button>
                      </div>
                      <div className="flex-1 overflow-y-auto p-2.5 font-mono text-[11px] space-y-1">
                        {logs.length === 0 ? (
                          <div className="text-slate-400 px-1 py-2">No console output yet.</div>
                        ) : (
                          logs.map((entry) => (
                            <div
                              key={entry.id}
                              className={`flex items-start gap-2.5 px-2 py-1 rounded ${
                                entry.level === 'error'
                                  ? 'bg-red-50 text-red-800'
                                  : entry.level === 'warn'
                                    ? 'bg-amber-50 text-amber-800'
                                    : 'text-slate-700'
                              }`}
                            >
                              <span className="text-slate-400 shrink-0 tabular-nums">{entry.timestamp}</span>
                              <span className="break-all">{entry.message}</span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Live Visual Inspector Panel */}
                {selectedElement && (
                  <InspectorPanel
                    element={selectedElement}
                    settings={settings}
                    canUndo={canUndo}
                    canRedo={canRedo}
                    onUndo={onUndo}
                    onRedo={onRedo}
                    onUpdateText={(text) => sendToIframe({ type: 'STUDIO_UPDATE_TEXT', text })}
                    onUpdateClass={(className) => sendToIframe({ type: 'STUDIO_UPDATE_CLASS', className })}
                    onUpdateStyles={(styles) => sendToIframe({ type: 'STUDIO_UPDATE_STYLES', styles })}
                    onDuplicate={() => sendToIframe({ type: 'STUDIO_DUPLICATE' })}
                    onMoveUp={() => sendToIframe({ type: 'STUDIO_MOVE_UP' })}
                    onMoveDown={() => sendToIframe({ type: 'STUDIO_MOVE_DOWN' })}
                    onDelete={() => sendToIframe({ type: 'STUDIO_DELETE' })}
                    onAskAgent={(p) => {
                      onSubmitPrompt(p);
                      setMobilePane('chat');
                    }}
                    onClose={() => {
                      sendToIframe({ type: 'STUDIO_CLEAR_SELECTION' });
                      onSelectElement(null);
                    }}
                  />
                )}
              </>
            )}

            {rightTab === 'code' && (
              <div className="flex-1 flex flex-col sm:flex-row min-h-0 bg-white">
                <div className="sm:w-52 border-b sm:border-b-0 sm:border-r border-slate-200 bg-slate-50/70 p-2 flex sm:flex-col gap-1 overflow-x-auto sm:overflow-y-auto shrink-0">
                  {project.files.map((f) => (
                    <button
                      key={f.path}
                      type="button"
                      onClick={() => setActiveCodeFile(f.path)}
                      className={`text-left px-2.5 py-1.5 rounded-lg font-mono text-xs truncate cursor-pointer whitespace-nowrap ${
                        f.path === activeCodeFile ? 'bg-white text-accent border border-slate-200 font-medium' : 'text-slate-600 hover:bg-slate-200/50'
                      }`}
                    >
                      {f.path}
                    </button>
                  ))}
                </div>
                <div className="flex-1 flex flex-col min-w-0">
                  <div className="px-4 py-2 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                    <span className="font-mono text-xs text-slate-700">{activeCodeFile}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setReloadNonce((n) => n + 1);
                        setRightTab('preview');
                      }}
                      className="text-xs font-medium text-accent hover:underline cursor-pointer"
                    >
                      Preview changes
                    </button>
                  </div>
                  <textarea
                    value={activeFileObj?.content || ''}
                    onChange={(e) => {
                      if (activeFileObj) onSaveFileContent(activeFileObj.path, e.target.value);
                    }}
                    spellCheck={false}
                    className="flex-1 w-full p-4 font-mono text-xs leading-relaxed text-slate-800 bg-white focus:outline-none resize-none"
                  />
                </div>
              </div>
            )}

            {rightTab === 'diff' && (
              <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-white">
                <h3 className="font-display font-semibold text-sm text-slate-900">Uncommitted changes</h3>
                <MultiFileDiffList
                  diffs={project.pendingDiffs}
                  emptyMessage="Working tree is clean. Ask the coding agent or edit an element in Inspect mode to generate diffs."
                  onDiscardDiff={onDiscardDiff}
                />
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
