import React, { useRef, useState } from 'react';
import {
  Plus,
  Sparkles,
  Mic,
  MicOff,
  ArrowUp,
  Square,
  ChevronDown,
  Paperclip,
  X,
} from 'lucide-react';
import type { AIProvider, PluginSettings, PromptAttachment } from '../types/studio';

interface PromptComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onStop?: () => void;
  isGenerating?: boolean;
  placeholder?: string;
  compact?: boolean;
  settings: PluginSettings;
  onChangeModel: (provider: AIProvider, model: string) => void;
  attachments: PromptAttachment[];
  onAddAttachment: (att: PromptAttachment) => void;
  onRemoveAttachment: (id: string) => void;
  contextLabel?: string;
  onClearContext?: () => void;
}

const ENHANCE_SUFFIX = ' Make it ultra-clean, responsive across mobile, tablet, and desktop, with crisp typography and high contrast.';

export function PromptComposer({
  value,
  onChange,
  onSubmit,
  onStop,
  isGenerating = false,
  placeholder = 'Describe an app to build, or ask the coding agent to edit files...',
  compact = false,
  settings,
  onChangeModel,
  attachments,
  onAddAttachment,
  onRemoveAttachment,
  contextLabel,
  onClearContext,
}: PromptComposerProps) {
  const [modelOpen, setModelOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  const currentModelLabel =
    settings.provider === 'coarena'
      ? `Coarena · ${settings.coarenaModel || 'free-tier'}`
      : settings.geminiModel === 'gemini-3.5-flash-lite'
        ? 'Gemini 3.5 Flash Lite'
        : 'Gemini Helium';

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    let previewText: string | undefined;
    if (file.type.startsWith('text/') || /\.(html|css|js|ts|tsx|jsx|json|md|csv)$/i.test(file.name)) {
      previewText = (await file.text()).slice(0, 6000);
    }
    onAddAttachment({
      id: `att-${Date.now()}`,
      name: file.name,
      size: file.size,
      type: file.type || 'file',
      previewText,
    });
    e.target.value = '';
  };

  const handleSparkEnhance = () => {
    const base = value.trim();
    if (!base) {
      onChange('Build a sleek white-themed SaaS analytics dashboard with KPI summary cards, revenue trend chart, and filterable activity table.');
      return;
    }
    if (!base.includes('responsive across mobile')) {
      onChange(`${base}${ENHANCE_SUFFIX}`);
    }
  };

  const handleToggleMic = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const SpeechRec =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    if (typeof SpeechRec !== 'function') {
      return;
    }
    const rec = new (SpeechRec as new () => {
      lang: string;
      interimResults: boolean;
      onresult: (ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
      onend: () => void;
      onerror: () => void;
      start: () => void;
      stop: () => void;
    })();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.onresult = (ev) => {
      const transcript = ev.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        onChange(value ? `${value.trim()} ${transcript}` : transcript);
      }
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isGenerating && value.trim()) {
        onSubmit();
      }
    }
  };

  return (
    <div className="relative w-full">
      <div
        className={`bg-white border border-slate-200 studio-prompt-shadow transition-[border-color,box-shadow] duration-150 ${
          compact ? 'rounded-2xl px-3 py-2.5' : 'rounded-3xl px-4 pt-3.5 pb-3'
        }`}
      >
        {/* Active element or attachment chips */}
        {(contextLabel || attachments.length > 0) && (
          <div className="flex flex-wrap items-center gap-2 mb-2 px-1">
            {contextLabel && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-accent bg-accent-soft px-2.5 py-1 rounded-md">
                <span className="font-mono truncate max-w-[180px]">{contextLabel}</span>
                {onClearContext && (
                  <button type="button" onClick={onClearContext} className="hover:opacity-70 cursor-pointer" aria-label="Clear selected element context">
                    <X className="w-3 h-3" />
                  </button>
                )}
              </span>
            )}
            {attachments.map((att) => (
              <span
                key={att.id}
                className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 bg-slate-100 px-2.5 py-1 rounded-md"
              >
                <Paperclip className="w-3 h-3 text-slate-500" />
                <span className="truncate max-w-[140px]">{att.name}</span>
                <button
                  type="button"
                  onClick={() => onRemoveAttachment(att.id)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label={`Remove ${att.name}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Textarea */}
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={compact ? 1 : 2}
          placeholder={placeholder}
          aria-label="Prompt input"
          className={`w-full resize-none bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-none leading-relaxed ${
            compact ? 'text-sm max-h-28 px-1' : 'text-[15px] min-h-[56px] max-h-44 px-1'
          }`}
        />

        {/* Bottom Action Toolbar */}
        <div className="flex items-center justify-between gap-2 pt-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept=".html,.css,.js,.ts,.tsx,.jsx,.json,.md,.txt,.csv"
              onChange={handleFilePick}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Attach source file"
              aria-label="Attach file"
              className="w-8 h-8 rounded-full border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-600 transition-colors shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>

            {/* Model selector dropdown */}
            <div className="relative min-w-0">
              <button
                type="button"
                onClick={() => setModelOpen((o) => !o)}
                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors max-w-[190px] cursor-pointer whitespace-nowrap"
              >
                <span className="truncate">{currentModelLabel}</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>

              {modelOpen && (
                <>
                  <div className="fixed inset-0 z-20" onClick={() => setModelOpen(false)} />
                  <div
                    className={`absolute left-0 ${
                      compact ? 'bottom-full mb-2' : 'top-full mt-2'
                    } z-30 w-64 bg-white border border-slate-200 rounded-xl shadow-lg p-1.5 space-y-0.5`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onChangeModel('gemini', 'gemini-helium');
                        setModelOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                        settings.provider === 'gemini' && settings.geminiModel === 'gemini-helium'
                          ? 'bg-accent-soft text-accent font-medium'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div>Gemini Helium</div>
                      <div className="text-[11px] text-slate-500 font-normal">Balanced speed & coding quality</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onChangeModel('gemini', 'gemini-3.5-flash-lite');
                        setModelOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                        settings.provider === 'gemini' && settings.geminiModel === 'gemini-3.5-flash-lite'
                          ? 'bg-accent-soft text-accent font-medium'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div>Gemini 3.5 Flash Lite</div>
                      <div className="text-[11px] text-slate-500 font-normal">Fast iterative UI & text edits</div>
                    </button>
                    <div className="my-1 border-t border-slate-100" />
                    <button
                      type="button"
                      onClick={() => {
                        onChangeModel('coarena', settings.coarenaModel || 'gpt-4o-mini');
                        setModelOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                        settings.provider === 'coarena'
                          ? 'bg-accent-soft text-accent font-medium'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div>Coarena API Route</div>
                      <div className="text-[11px] text-slate-500 font-normal">
                        {settings.coarenaApiKey ? `Key active · ${settings.coarenaModel}` : 'Add API key in Settings'}
                      </div>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleSparkEnhance}
              title="Enhance prompt"
              aria-label="Enhance prompt"
              className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-600 transition-colors cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleToggleMic}
              title={listening ? 'Stop voice input' : 'Voice input'}
              aria-label={listening ? 'Stop voice input' : 'Voice input'}
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                listening ? 'bg-red-50 text-red-600' : 'hover:bg-slate-100 text-slate-600'
              }`}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            {isGenerating ? (
              <button
                type="button"
                onClick={onStop}
                title="Stop generation"
                aria-label="Stop generation"
                className="w-8 h-8 rounded-full bg-slate-900 hover:bg-slate-800 text-white flex items-center justify-center transition-colors ml-1 cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onSubmit}
                disabled={!value.trim()}
                title="Send prompt"
                aria-label="Send prompt"
                className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ml-1 ${
                  value.trim()
                    ? 'bg-accent text-white cursor-pointer'
                    : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                }`}
              >
                <ArrowUp className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
