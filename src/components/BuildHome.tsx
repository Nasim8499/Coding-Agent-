import React, { useState } from 'react';
import { ArrowUpRight, Layers } from 'lucide-react';
import { CAPABILITY_PILLS } from '../data/templates';
import { PromptComposer } from './PromptComposer';
import type { AIProvider, PluginSettings, PromptAttachment, StudioProject } from '../types/studio';

interface BuildHomeProps {
  promptValue: string;
  onPromptChange: (v: string) => void;
  onSubmitPrompt: (overridePrompt?: string) => void;
  isGenerating: boolean;
  onStop: () => void;
  settings: PluginSettings;
  onChangeModel: (provider: AIProvider, model: string) => void;
  attachments: PromptAttachment[];
  onAddAttachment: (att: PromptAttachment) => void;
  onRemoveAttachment: (id: string) => void;
  projects: StudioProject[];
  onOpenProject: (projectId: string) => void;
}

export function BuildHome({
  promptValue,
  onPromptChange,
  onSubmitPrompt,
  isGenerating,
  onStop,
  settings,
  onChangeModel,
  attachments,
  onAddAttachment,
  onRemoveAttachment,
  projects,
  onOpenProject,
}: BuildHomeProps) {
  const [activeTab, setActiveTab] = useState<'my-apps' | 'gallery'>('gallery');
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const visibleProjects =
    activeTab === 'my-apps'
      ? projects.filter((p) => !p.isGallery)
      : projects;

  return (
    <div className="flex-1 overflow-y-auto bg-white">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-20">
        {/* Centered Hero Prompt Section */}
        <section className="max-w-2xl mx-auto text-center space-y-6 animate-fade-slide-up">
          <div className="space-y-3">
            <h1 className="font-display font-semibold tracking-tight text-slate-900 text-3xl sm:text-4xl md:text-[42px] leading-[1.15] [text-wrap:balance]">
              Build your ideas with Gemini
            </h1>
            <p className="text-sm sm:text-[15px] text-slate-500 max-w-lg mx-auto leading-relaxed">
              Prompt, inspect elements live, review multi-file diffs, and push straight to GitHub or cloud hosts.
            </p>
          </div>

          <div className="text-left pt-2">
            <PromptComposer
              value={promptValue}
              onChange={onPromptChange}
              onSubmit={() => onSubmitPrompt()}
              onStop={onStop}
              isGenerating={isGenerating}
              settings={settings}
              onChangeModel={onChangeModel}
              attachments={attachments}
              onAddAttachment={onAddAttachment}
              onRemoveAttachment={onRemoveAttachment}
            />
          </div>

          {/* Horizontal capability pills */}
          <div className="flex items-center justify-start sm:justify-center gap-2 overflow-x-auto no-scrollbar pb-1 pt-1">
            {CAPABILITY_PILLS.map((pill) => (
              <button
                key={pill.label}
                type="button"
                onClick={() => onPromptChange(pill.prompt)}
                className="px-3.5 py-1.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                {pill.label}
              </button>
            ))}
          </div>
        </section>

        {/* My apps / Gallery section */}
        <section className="mt-16 md:mt-20 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setActiveTab('my-apps')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'my-apps'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                My apps
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('gallery')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'gallery'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Gallery
              </button>
            </div>
            <span className="text-xs text-slate-500 tabular-nums">
              {visibleProjects.length} {visibleProjects.length === 1 ? 'workspace' : 'workspaces'}
            </span>
          </div>

          {visibleProjects.length === 0 ? (
            <div className="border border-slate-200 bg-slate-50 rounded-2xl p-10 text-center space-y-2">
              <p className="text-sm font-medium text-slate-900">No saved apps yet</p>
              <p className="text-xs text-slate-500">Describe an idea above or open a starter from the Gallery.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {visibleProjects.map((project) => {
                const hasImg = Boolean(project.thumbnail) && !brokenImages[project.id];
                return (
                  <button
                    key={project.id}
                    type="button"
                    onClick={() => onOpenProject(project.id)}
                    className="group flex flex-col text-left bg-slate-50/60 hover:bg-slate-50 border border-slate-200 hover:border-slate-300 rounded-2xl overflow-hidden transition-all duration-150 cursor-pointer"
                  >
                    <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden relative border-b border-slate-200/80">
                      {hasImg ? (
                        <img
                          src={project.thumbnail}
                          alt={project.name}
                          referrerPolicy="no-referrer"
                          onError={() => setBrokenImages((prev) => ({ ...prev, [project.id]: true }))}
                          className="w-full h-full object-cover object-top group-hover:scale-[1.02] transition-transform duration-200"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 text-slate-400 p-4 text-center">
                          <Layers className="w-6 h-6 mb-2 text-slate-400" />
                          <span className="text-xs font-medium text-slate-500 line-clamp-1">{project.name}</span>
                        </div>
                      )}
                    </div>
                    <div className="p-4 flex flex-col gap-1.5 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-display font-semibold text-sm text-slate-900 leading-snug line-clamp-1">
                          {project.name}
                        </h3>
                        <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-slate-900 shrink-0 transition-colors" />
                      </div>
                      <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">{project.description}</p>
                      <div className="mt-auto pt-2.5 text-[11px] text-slate-500 flex items-center gap-1.5">
                        <span>{project.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{project.updatedAt}</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
