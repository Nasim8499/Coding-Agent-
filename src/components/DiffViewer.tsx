import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, RotateCcw, Copy, Check, Columns2, Rows3, FoldVertical, UnfoldVertical } from 'lucide-react';
import { computeLineDiff } from '../utils/diff';
import {
  TOKEN_CLASS_MAP,
  computeInlineDiff,
  detectLanguageFromPath,
  languageShortLabel,
  tokenizeLine,
} from '../utils/syntaxHighlight';
import type { HighlightLanguage, InlineRange } from '../utils/syntaxHighlight';

interface DiffViewerProps {
  id?: string;
  path: string;
  before: string;
  after: string;
  compact?: boolean;
  defaultMode?: 'split' | 'unified';
  forceExpanded?: boolean;
  onDiscard?: () => void;
}

function HighlightedText({ text, lang }: { text: string; lang: HighlightLanguage }) {
  const tokens = useMemo(() => tokenizeLine(text, lang), [text, lang]);
  return (
    <>
      {tokens.map((tok, i) => (
        <span key={i} className={TOKEN_CLASS_MAP[tok.kind]}>
          {tok.text}
        </span>
      ))}
    </>
  );
}

function InlineHighlightedLine({
  parts,
  lang,
  highlightClass,
}: {
  parts: InlineRange;
  lang: HighlightLanguage;
  highlightClass: string;
}) {
  return (
    <>
      {parts.prefix && <HighlightedText text={parts.prefix} lang={lang} />}
      {parts.changed && (
        <mark className={`${highlightClass} rounded-[2px] px-[1px] text-inherit not-italic`}>
          <HighlightedText text={parts.changed} lang={lang} />
        </mark>
      )}
      {parts.suffix && <HighlightedText text={parts.suffix} lang={lang} />}
      {!parts.prefix && !parts.changed && !parts.suffix && ' '}
    </>
  );
}

export function DiffViewer({
  id,
  path,
  before,
  after,
  compact = false,
  defaultMode = 'split',
  forceExpanded,
  onDiscard,
}: DiffViewerProps) {
  const [expanded, setExpanded] = useState(true);
  const [mode, setMode] = useState<'split' | 'unified'>(compact ? 'unified' : defaultMode);
  const [foldUnchanged, setFoldUnchanged] = useState(compact);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!compact) {
      setMode(defaultMode);
    }
  }, [compact, defaultMode]);

  useEffect(() => {
    if (typeof forceExpanded === 'boolean') {
      setExpanded(forceExpanded);
    }
  }, [forceExpanded]);

  const lang = useMemo(() => detectLanguageFromPath(path), [path]);
  const diff = useMemo(() => computeLineDiff(before, after), [before, after]);

  const visibleLines = useMemo(() => {
    if (!foldUnchanged) return diff.lines;
    const keep = new Set<number>();
    diff.lines.forEach((line, idx) => {
      if (line.type !== 'same') {
        for (let k = Math.max(0, idx - 2); k <= Math.min(diff.lines.length - 1, idx + 2); k += 1) {
          keep.add(k);
        }
      }
    });
    const filtered = diff.lines.filter((_, idx) => keep.has(idx));
    return compact ? filtered.slice(0, 80) : filtered;
  }, [diff.lines, foldUnchanged, compact]);

  const splitPairs = useMemo(() => {
    const pairs: Array<{
      oldLine?: number;
      oldText: string;
      oldType: 'same' | 'remove' | 'empty';
      newLine?: number;
      newText: string;
      newType: 'same' | 'add' | 'empty';
      inline?: { oldParts: InlineRange; newParts: InlineRange };
    }> = [];

    let i = 0;
    while (i < visibleLines.length) {
      const cur = visibleLines[i];
      if (cur.type === 'same') {
        pairs.push({
          oldLine: cur.oldLine,
          oldText: cur.content,
          oldType: 'same',
          newLine: cur.newLine,
          newText: cur.content,
          newType: 'same',
        });
        i += 1;
      } else if (cur.type === 'remove') {
        const next = visibleLines[i + 1];
        if (next && next.type === 'add') {
          pairs.push({
            oldLine: cur.oldLine,
            oldText: cur.content,
            oldType: 'remove',
            newLine: next.newLine,
            newText: next.content,
            newType: 'add',
            inline: computeInlineDiff(cur.content, next.content),
          });
          i += 2;
        } else {
          pairs.push({
            oldLine: cur.oldLine,
            oldText: cur.content,
            oldType: 'remove',
            newText: '',
            newType: 'empty',
          });
          i += 1;
        }
      } else {
        pairs.push({
          oldText: '',
          oldType: 'empty',
          newLine: cur.newLine,
          newText: cur.content,
          newType: 'add',
        });
        i += 1;
      }
    }
    return pairs;
  }, [visibleLines]);

  const handleCopyPatch = () => {
    const patchLines = [
      `--- a/${path}`,
      `+++ b/${path}`,
      ...diff.lines.map((l) => `${l.type === 'add' ? '+' : l.type === 'remove' ? '-' : ' '}${l.content}`),
    ].join('\n');
    void navigator.clipboard?.writeText(patchLines);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div
      id={id}
      className="border border-slate-200 rounded-xl overflow-hidden bg-white animate-fade-slide-up transition-colors scroll-mt-4"
    >
      {/* Header Toolbar */}
      <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="flex items-center gap-1.5 min-w-0 text-left cursor-pointer"
        >
          {expanded ? (
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          )}
          <span className="font-mono text-xs font-medium text-slate-800 truncate">{path}</span>
          <span className="text-[10px] font-mono text-slate-400 shrink-0">· {languageShortLabel(lang)}</span>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-1.5 font-mono text-[11px] tabular-nums">
            <span className="text-emerald-700">+{diff.additions}</span>
            <span className="text-red-600">-{diff.deletions}</span>
          </div>

          {!compact && expanded && (
            <>
              <button
                type="button"
                onClick={() => setFoldUnchanged((f) => !f)}
                title={foldUnchanged ? 'Show all lines' : 'Fold unchanged lines'}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 rounded cursor-pointer transition-colors"
              >
                {foldUnchanged ? <UnfoldVertical className="w-3 h-3" /> : <FoldVertical className="w-3 h-3" />}
                <span className="hidden md:inline">{foldUnchanged ? 'All' : 'Hunks'}</span>
              </button>

              <div className="flex items-center gap-0.5 p-0.5 bg-slate-200/70 rounded-md">
                <button
                  type="button"
                  onClick={() => setMode('split')}
                  title="Side-by-side comparison"
                  className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium rounded cursor-pointer transition-colors ${
                    mode === 'split' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Columns2 className="w-3 h-3" />
                  <span className="hidden sm:inline">Split</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('unified')}
                  title="Unified line comparison"
                  className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium rounded cursor-pointer transition-colors ${
                    mode === 'unified' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Rows3 className="w-3 h-3" />
                  <span className="hidden sm:inline">Unified</span>
                </button>
              </div>
            </>
          )}

          {!compact && (
            <button
              type="button"
              onClick={handleCopyPatch}
              title="Copy patch"
              className="p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded cursor-pointer transition-colors"
            >
              {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
            </button>
          )}

          {onDiscard && (
            <button
              type="button"
              onClick={onDiscard}
              title={`Revert changes in ${path}`}
              className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium text-slate-600 hover:text-red-600 hover:bg-red-50 rounded cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              Discard
            </button>
          )}
        </div>
      </div>

      {/* Diff Table Body */}
      {expanded && (
        <div className="overflow-auto max-h-[460px] font-mono text-[11px] leading-[20px]">
          {visibleLines.length === 0 ? (
            <div className="p-4 text-slate-500 font-sans text-xs">No line changes detected.</div>
          ) : mode === 'split' && !compact ? (
            <div className="min-w-[680px]">
              {/* Side-by-side column headers */}
              <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50/60 text-[10px] font-sans text-slate-500 sticky top-0 z-10">
                <div className="px-3 py-1 border-r border-slate-200">Original</div>
                <div className="px-3 py-1">Modified</div>
              </div>
              <table className="w-full border-collapse table-fixed">
                <tbody>
                  {splitPairs.map((pair, idx) => (
                    <tr key={idx} className="align-top">
                      {/* Left (Original) */}
                      <td className="w-10 px-2 text-right text-slate-400 select-none bg-slate-50/60 border-r border-slate-100 tabular-nums">
                        {pair.oldLine ?? ''}
                      </td>
                      <td
                        className={`w-[calc(50%-2.5rem)] px-2.5 whitespace-pre-wrap break-all border-r border-slate-200 ${
                          pair.oldType === 'remove'
                            ? 'bg-red-50/80'
                            : pair.oldType === 'empty'
                              ? 'bg-slate-50/90'
                              : 'bg-white'
                        }`}
                      >
                        {pair.oldType === 'empty' ? (
                          ' '
                        ) : pair.inline ? (
                          <InlineHighlightedLine
                            parts={pair.inline.oldParts}
                            lang={lang}
                            highlightClass="bg-red-200/80"
                          />
                        ) : (
                          <HighlightedText text={pair.oldText} lang={lang} />
                        )}
                      </td>

                      {/* Right (Modified) */}
                      <td className="w-10 px-2 text-right text-slate-400 select-none bg-slate-50/60 border-r border-slate-100 tabular-nums">
                        {pair.newLine ?? ''}
                      </td>
                      <td
                        className={`w-[calc(50%-2.5rem)] px-2.5 whitespace-pre-wrap break-all ${
                          pair.newType === 'add'
                            ? 'bg-emerald-50/80'
                            : pair.newType === 'empty'
                              ? 'bg-slate-50/90'
                              : 'bg-white'
                        }`}
                      >
                        {pair.newType === 'empty' ? (
                          ' '
                        ) : pair.inline ? (
                          <InlineHighlightedLine
                            parts={pair.inline.newParts}
                            lang={lang}
                            highlightClass="bg-emerald-200/80"
                          />
                        ) : (
                          <HighlightedText text={pair.newText} lang={lang} />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <table className="w-full border-collapse">
              <tbody>
                {visibleLines.map((line, idx) => {
                  const rowCls =
                    line.type === 'add'
                      ? 'bg-emerald-50/80'
                      : line.type === 'remove'
                        ? 'bg-red-50/80'
                        : 'bg-white';
                  const markerCls =
                    line.type === 'add'
                      ? 'text-emerald-700'
                      : line.type === 'remove'
                        ? 'text-red-600'
                        : 'text-slate-300';
                  const marker = line.type === 'add' ? '+' : line.type === 'remove' ? '-' : ' ';
                  return (
                    <tr key={idx} className={rowCls}>
                      <td className="w-9 px-2 text-right text-slate-400 select-none border-r border-slate-100 tabular-nums">
                        {line.oldLine ?? ''}
                      </td>
                      <td className="w-9 px-2 text-right text-slate-400 select-none border-r border-slate-100 tabular-nums">
                        {line.newLine ?? ''}
                      </td>
                      <td className={`w-5 text-center select-none font-semibold ${markerCls}`}>{marker}</td>
                      <td className="px-2.5 whitespace-pre">
                        <HighlightedText text={line.content} lang={lang} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
