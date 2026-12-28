import React from 'react';
import {
  Sparkles,
  LayoutDashboard,
  FolderTree,
  GitBranch,
  Rocket,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  X,
} from 'lucide-react';
import type { SidebarSection, StudioProject } from '../types/studio';

interface SidebarProps {
  activeSection: SidebarSection;
  onSelectSection: (section: SidebarSection) => void;
  projects: StudioProject[];
  activeProjectId: string;
  onSelectProject: (id: string) => void;
  onNewProject: () => void;
  onOpenSettings: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  uncommittedCount: number;
}

const NAV_ITEMS: Array<{ id: SidebarSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'home', label: 'Build', icon: Sparkles },
  { id: 'workspace', label: 'Live Preview', icon: LayoutDashboard },
  { id: 'files', label: 'File Tree', icon: FolderTree },
  { id: 'git', label: 'Git Activity', icon: GitBranch },
  { id: 'deployments', label: 'Deployments', icon: Rocket },
];

export function Sidebar({
  activeSection,
  onSelectSection,
  projects,
  activeProjectId,
  onSelectProject,
  onNewProject,
  onOpenSettings,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  uncommittedCount,
}: SidebarProps) {
  const renderNavContent = (isMobile: boolean) => {
    const showLabels = isMobile || !collapsed;

    return (
      <div className="flex flex-col h-full bg-slate-50/70 border-r border-slate-200 select-none">
        {/* Top Brand Row */}
        <div className={`h-14 flex items-center border-b border-slate-200/80 px-3 ${showLabels ? 'justify-between' : 'justify-center'}`}>
          {showLabels && (
            <button
              type="button"
              onClick={() => {
                onSelectSection('home');
                if (isMobile) onCloseMobile();
              }}
              className="flex items-center gap-2.5 text-left cursor-pointer group"
            >
              <span className="w-7 h-7 rounded-lg bg-accent flex items-center justify-center shrink-0">
                <Sparkles className="w-3.5 h-3.5 text-white" />
              </span>
              <span className="font-display font-semibold text-sm tracking-tight text-slate-900 whitespace-nowrap">
                Build Studio
              </span>
            </button>
          )}
          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/60 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/60 transition-colors cursor-pointer"
            >
              {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
          )}
        </div>

        {/* Primary Action */}
        <div className="p-2.5">
          <button
            type="button"
            onClick={() => {
              onNewProject();
              if (isMobile) onCloseMobile();
            }}
            className={`w-full flex items-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-900 text-xs font-medium transition-colors cursor-pointer ${
              showLabels ? 'px-3 py-2.5 justify-start' : 'p-2.5 justify-center'
            }`}
            title="New project"
          >
            <Plus className="w-4 h-4 text-accent shrink-0" />
            {showLabels && <span className="whitespace-nowrap">New project</span>}
          </button>
        </div>

        {/* Main Navigation */}
        <nav className="px-2.5 space-y-0.5" aria-label="Primary studio navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectSection(item.id);
                  if (isMobile) onCloseMobile();
                }}
                title={!showLabels ? item.label : undefined}
                className={`w-full flex items-center gap-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  showLabels ? 'px-3 py-2 justify-between' : 'p-2.5 justify-center'
                } ${
                  active
                    ? 'bg-accent-soft text-accent'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  {showLabels && <span className="truncate whitespace-nowrap">{item.label}</span>}
                </span>
                {showLabels && item.id === 'git' && uncommittedCount > 0 && (
                  <span className="text-[11px] font-mono tabular-nums text-accent">{uncommittedCount}</span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Recent Projects / Repos */}
        {showLabels && (
          <div className="mt-5 px-3 flex-1 overflow-y-auto min-h-0">
            <div className="text-xs font-medium text-slate-500 px-1 mb-2">Projects</div>
            <div className="space-y-0.5">
              {projects.slice(0, 8).map((proj) => {
                const active = proj.id === activeProjectId && activeSection !== 'home';
                return (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() => {
                      onSelectProject(proj.id);
                      if (isMobile) onCloseMobile();
                    }}
                    className={`w-full flex flex-col text-left px-2.5 py-2 rounded-lg transition-colors cursor-pointer ${
                      active ? 'bg-white border border-slate-200 text-slate-900' : 'text-slate-600 hover:bg-slate-200/50 hover:text-slate-900 border border-transparent'
                    }`}
                  >
                    <span className="text-xs font-medium truncate">{proj.name}</span>
                    <span className="text-[11px] text-slate-500 truncate">
                      {proj.branch} · {proj.updatedAt}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {!showLabels && <div className="flex-1" />}

        {/* Bottom Settings */}
        <div className="p-2.5 border-t border-slate-200/80">
          <button
            type="button"
            onClick={() => {
              onOpenSettings();
              if (isMobile) onCloseMobile();
            }}
            title={!showLabels ? 'Settings & Plugins' : undefined}
            className={`w-full flex items-center gap-2.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/50 transition-colors cursor-pointer ${
              showLabels ? 'px-3 py-2 justify-start' : 'p-2.5 justify-center'
            }`}
          >
            <Settings className="w-4 h-4 shrink-0" />
            {showLabels && <span className="whitespace-nowrap">Settings & plugins</span>}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop / Windows collapsible rail */}
      <aside
        className={`hidden lg:block shrink-0 h-full transition-[width] duration-200 ease-out ${
          collapsed ? 'w-16' : 'w-60'
        }`}
      >
        {renderNavContent(false)}
      </aside>

      {/* Mobile & iPad drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/25 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full bg-white shadow-xl">
            {renderNavContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
