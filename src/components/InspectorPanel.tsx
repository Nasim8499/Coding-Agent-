import React, { useEffect, useState } from 'react';
import {
  X,
  Copy,
  Trash2,
  ArrowUp,
  ArrowDown,
  Sparkles,
  Loader2,
  Undo2,
  Redo2,
  Check,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Component,
} from 'lucide-react';
import type { AISuggestionItem, PluginSettings, SelectedElementInfo } from '../types/studio';

interface InspectorPanelProps {
  element: SelectedElementInfo;
  settings: PluginSettings;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onUpdateText: (text: string) => void;
  onUpdateClass: (className: string) => void;
  onUpdateStyles: (patch: Record<string, string>) => void;
  onDuplicate: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDelete: () => void;
  onAskAgent: (prompt: string) => void;
  onClose: () => void;
}

function rgbToHex(color: string | undefined, fallback: string): string {
  if (!color) return fallback;
  if (color.startsWith('#')) {
    return color.length === 4
      ? `#${color[1]}${color[1]}${color[2]}${color[2]}${color[3]}${color[3]}`
      : color.slice(0, 7);
  }
  const match = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/i);
  if (!match) return fallback;
  if (match[4] !== undefined && Number(match[4]) === 0) return fallback;
  const r = Math.min(255, Number(match[1])).toString(16).padStart(2, '0');
  const g = Math.min(255, Number(match[2])).toString(16).padStart(2, '0');
  const b = Math.min(255, Number(match[3])).toString(16).padStart(2, '0');
  return `#${r}${g}${b}`;
}

const LOCAL_FALLBACK_SUGGESTIONS = (tag: string, text: string): AISuggestionItem[] => [
  {
    id: 'contrast',
    label: 'Boost contrast',
    description: 'Deepen ink tone for crisp WCAG readability.',
    stylePatch: { color: '#0f172a', fontWeight: tag.startsWith('h') ? '600' : '500' },
  },
  {
    id: 'spacing',
    label: 'Balance padding',
    description: 'Add clean internal breathing room and corner radius.',
    stylePatch: { padding: '12px 16px', borderRadius: '10px' },
  },
  {
    id: 'tight-copy',
    label: 'Refine copy',
    description: 'Make this text sharper and scannable.',
    newText: text.length > 5 ? text.replace(/\s+/g, ' ').trim() : text,
    stylePatch: { letterSpacing: '-0.01em' },
  },
];

export function InspectorPanel({
  element,
  settings,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onUpdateText,
  onUpdateClass,
  onUpdateStyles,
  onDuplicate,
  onMoveUp,
  onMoveDown,
  onDelete,
  onAskAgent,
  onClose,
}: InspectorPanelProps) {
  const [textDraft, setTextDraft] = useState(element.text);
  const [classDraft, setClassDraft] = useState(element.className);
  const [fontSize, setFontSize] = useState(element.styles.fontSize);
  const [fontWeight, setFontWeight] = useState(element.styles.fontWeight);
  const [padding, setPadding] = useState(element.styles.padding);
  const [radius, setRadius] = useState(element.styles.borderRadius);
  const [suggestions, setSuggestions] = useState<AISuggestionItem[]>([]);
  const [loadingAI, setLoadingAI] = useState(false);
  const [appliedId, setAppliedId] = useState<string | null>(null);

  useEffect(() => {
    setTextDraft(element.text);
    setClassDraft(element.className);
    setFontSize(element.styles.fontSize);
    setFontWeight(element.styles.fontWeight);
    setPadding(element.styles.padding);
    setRadius(element.styles.borderRadius);
  }, [element]);

  const loadSuggestions = async () => {
    setLoadingAI(true);
    try {
      const res = await fetch('/api/agent/suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          element,
          provider: settings.provider,
          coarenaApiKey: settings.coarenaApiKey,
          coarenaBaseUrl: settings.coarenaBaseUrl,
          coarenaModel: settings.coarenaModel,
        }),
      });
      if (!res.ok) {
        setSuggestions(LOCAL_FALLBACK_SUGGESTIONS(element.tagName, element.text));
        return;
      }
      const data = (await res.json()) as { suggestions?: AISuggestionItem[] };
      if (Array.isArray(data.suggestions) && data.suggestions.length > 0) {
        setSuggestions(data.suggestions);
      } else {
        setSuggestions(LOCAL_FALLBACK_SUGGESTIONS(element.tagName, element.text));
      }
    } catch {
      setSuggestions(LOCAL_FALLBACK_SUGGESTIONS(element.tagName, element.text));
    } finally {
      setLoadingAI(false);
    }
  };

  useEffect(() => {
    void loadSuggestions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [element.selector]);

  const currentColorHex = rgbToHex(element.styles.color, '#0f172a');
  const currentBgHex = rgbToHex(element.styles.backgroundColor, '#ffffff');

  return (
    <div className="w-72 shrink-0 border-l border-slate-200 bg-white flex flex-col h-full overflow-hidden animate-fade-slide-up">
      {/* Header */}
      <div className="px-3.5 py-2.5 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50">
        <div className="min-w-0">
          <div className="font-mono text-xs font-semibold text-accent truncate">&lt;{element.tagName}&gt;</div>
          <div className="font-mono text-[10px] text-slate-500 truncate">{element.selector}</div>
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo edit (Ctrl+Z)"
            className="p-1.5 rounded-md text-slate-600 hover:bg-slate-200/70 disabled:opacity-35 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo edit (Ctrl+Shift+Z)"
            className="p-1.5 rounded-md text-slate-600 hover:bg-slate-200/70 disabled:opacity-35 cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspector"
            className="p-1.5 rounded-md text-slate-500 hover:bg-slate-200/70 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable Inspector Body */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {/* Quick Node Actions */}
        <div className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={onMoveUp}
            disabled={!element.canMoveUp}
            title="Move up"
            className="flex flex-col items-center gap-1 py-2 rounded-lg border border-slate-200 text-[10px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-35 cursor-pointer"
          >
            <ArrowUp className="w-3.5 h-3.5" />
            Up
          </button>
          <button
            type="button"
            onClick={onMoveDown}
            disabled={!element.canMoveDown}
            title="Move down"
            className="flex flex-col items-center gap-1 py-2 rounded-lg border border-slate-200 text-[10px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-35 cursor-pointer"
          >
            <ArrowDown className="w-3.5 h-3.5" />
            Down
          </button>
          <button
            type="button"
            onClick={onDuplicate}
            title="Duplicate element"
            className="flex flex-col items-center gap-1 py-2 rounded-lg border border-slate-200 text-[10px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            Clone
          </button>
          <button
            type="button"
            onClick={onDelete}
            title="Delete element"
            className="flex flex-col items-center gap-1 py-2 rounded-lg border border-red-200 text-[10px] font-medium text-red-600 hover:bg-red-50 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete
          </button>
        </div>

        {/* Text Editor */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-medium text-slate-700 block">Text content</label>
          <textarea
            value={textDraft}
            rows={2}
            onChange={(e) => setTextDraft(e.target.value)}
            onBlur={() => {
              if (textDraft !== element.text) onUpdateText(textDraft);
            }}
            className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-accent resize-none"
          />
          {textDraft !== element.text && (
            <button
              type="button"
              onClick={() => onUpdateText(textDraft)}
              className="w-full py-1.5 text-[11px] font-medium rounded-md bg-accent text-white cursor-pointer"
            >
              Apply text
            </button>
          )}
        </div>

        {/* Classes */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-medium text-slate-700 block">CSS classes</label>
          <input
            type="text"
            value={classDraft}
            onChange={(e) => setClassDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onUpdateClass(classDraft);
            }}
            onBlur={() => {
              if (classDraft !== element.className) onUpdateClass(classDraft);
            }}
            className="w-full px-2.5 py-1.5 font-mono text-[11px] border border-slate-200 rounded-lg focus:outline-none focus:border-accent"
          />
        </div>

        {/* Typography & Alignment */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="space-y-1">
            <label className="text-[11px] text-slate-600 block">Font size</label>
            <input
              type="text"
              value={fontSize}
              onChange={(e) => setFontSize(e.target.value)}
              onBlur={() => onUpdateStyles({ fontSize })}
              className="w-full px-2 py-1 font-mono text-[11px] border border-slate-200 rounded-md focus:outline-none focus:border-accent"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] text-slate-600 block">Weight</label>
            <select
              value={fontWeight}
              onChange={(e) => {
                setFontWeight(e.target.value);
                onUpdateStyles({ fontWeight: e.target.value });
              }}
              className="w-full px-2 py-1 text-[11px] bg-white border border-slate-200 rounded-md focus:outline-none focus:border-accent"
            >
              <option value="400">Regular</option>
              <option value="500">Medium</option>
              <option value="600">Semibold</option>
              <option value="700">Bold</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] text-slate-600 block">Radius</label>
            <input
              type="text"
              value={radius}
              onChange={(e) => setRadius(e.target.value)}
              onBlur={() => onUpdateStyles({ borderRadius: radius })}
              className="w-full px-2 py-1 font-mono text-[11px] border border-slate-200 rounded-md focus:outline-none focus:border-accent"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] text-slate-600 block">Align</label>
            <div className="grid grid-cols-3 border border-slate-200 rounded-md overflow-hidden">
              {[
                { id: 'left', icon: AlignLeft },
                { id: 'center', icon: AlignCenter },
                { id: 'right', icon: AlignRight },
              ].map((al) => {
                const Icon = al.icon;
                const active = element.styles.textAlign === al.id;
                return (
                  <button
                    key={al.id}
                    type="button"
                    onClick={() => onUpdateStyles({ textAlign: al.id })}
                    className={`py-1 flex items-center justify-center cursor-pointer ${
                      active ? 'bg-accent-soft text-accent' : 'bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                );
              })}
            </div>
          </div>
          <div className="col-span-2 space-y-1">
            <label className="text-[11px] text-slate-600 block">Padding</label>
            <input
              type="text"
              value={padding}
              onChange={(e) => setPadding(e.target.value)}
              onBlur={() => onUpdateStyles({ padding })}
              className="w-full px-2 py-1 font-mono text-[11px] border border-slate-200 rounded-md focus:outline-none focus:border-accent"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] text-slate-600 block">Text color</label>
            <div className="flex items-center gap-1.5">
              <input
                type="color"
                value={currentColorHex}
                onChange={(e) => onUpdateStyles({ color: e.target.value })}
                className="w-7 h-7 rounded border border-slate-200 cursor-pointer p-0.5 bg-white shrink-0"
              />
              <span className="font-mono text-[10px] text-slate-500 truncate">{currentColorHex}</span>
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] text-slate-600 block">Background</label>
            <div className="flex items-center gap-1.5">
              <input
                type="color"
                value={currentBgHex}
                onChange={(e) => onUpdateStyles({ backgroundColor: e.target.value })}
                className="w-7 h-7 rounded border border-slate-200 cursor-pointer p-0.5 bg-white shrink-0"
              />
              <span className="font-mono text-[10px] text-slate-500 truncate">{currentBgHex}</span>
            </div>
          </div>
        </div>

        {/* Inline AI Suggestions */}
        <div className="pt-3 border-t border-slate-200 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
              <Sparkles className="w-3.5 h-3.5 text-accent" />
              AI suggestions
            </span>
            <button
              type="button"
              onClick={() => void loadSuggestions()}
              className="text-[11px] text-accent hover:underline cursor-pointer"
            >
              Refresh
            </button>
          </div>

          {loadingAI ? (
            <div className="flex items-center gap-2 py-4 text-xs text-slate-500">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-accent" />
              Analyzing element...
            </div>
          ) : (
            <div className="space-y-2">
              {suggestions.map((s) => {
                const isApplied = appliedId === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      if (s.newText && s.newText.trim()) onUpdateText(s.newText);
                      if (s.stylePatch) onUpdateStyles(s.stylePatch);
                      setAppliedId(s.id);
                      setTimeout(() => setAppliedId(null), 1500);
                    }}
                    className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                      isApplied
                        ? 'border-emerald-200 bg-emerald-50'
                        : 'border-slate-200 bg-slate-50/70 hover:bg-accent-soft hover:border-accent-soft'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-900">{s.label}</span>
                      {isApplied && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700">
                          <Check className="w-3 h-3" />
                          Applied
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">{s.description}</div>
                  </button>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-1 gap-1.5 pt-1">
            <button
              type="button"
              onClick={() =>
                onAskAgent(`Make this <${element.tagName}> element responsive and visually cleaner on mobile and desktop.`)
              }
              className="w-full py-2 text-xs font-medium rounded-lg border border-slate-200 text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Make responsive with agent
            </button>
            <button
              type="button"
              onClick={() =>
                onAskAgent(`Extract this <${element.tagName}> (${element.selector}) into a clean reusable component file and keep the preview working.`)
              }
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <Component className="w-3.5 h-3.5" />
              Extract component
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
