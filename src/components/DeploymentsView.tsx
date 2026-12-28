import React, { useState } from 'react';
import { Rocket, ExternalLink, Loader2, Menu, CheckCircle2, AlertCircle, Settings } from 'lucide-react';
import type { PluginSettings, StudioProject } from '../types/studio';

interface DeploymentsViewProps {
  project: StudioProject;
  settings: PluginSettings;
  onDeploy: (provider: 'vercel' | 'netlify' | 'cloudflare') => Promise<void>;
  onOpenSettings: () => void;
  onOpenMobileNav: () => void;
}

const PROVIDERS: Array<{ id: 'vercel' | 'netlify' | 'cloudflare'; name: string; desc: string }> = [
  { id: 'vercel', name: 'Vercel', desc: 'Zero-config edge previews with instant immutable URLs.' },
  { id: 'netlify', name: 'Netlify', desc: 'Automated site provisioning and atomic CDN deploys.' },
  { id: 'cloudflare', name: 'Cloudflare Pages', desc: 'Global edge delivery directly from your Pages project.' },
];

export function DeploymentsView({
  project,
  settings,
  onDeploy,
  onOpenSettings,
  onOpenMobileNav,
}: DeploymentsViewProps) {
  const [busyProvider, setBusyProvider] = useState<'vercel' | 'netlify' | 'cloudflare' | null>(null);
  const [error, setError] = useState('');

  const handleDeploy = async (id: 'vercel' | 'netlify' | 'cloudflare') => {
    setBusyProvider(id);
    setError('');
    try {
      await onDeploy(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Deployment failed.');
    } finally {
      setBusyProvider(null);
    }
  };

  const isConnected = (id: 'vercel' | 'netlify' | 'cloudflare') => {
    if (id === 'vercel') return Boolean(settings.vercelToken);
    if (id === 'netlify') return Boolean(settings.netlifyToken);
    return Boolean(settings.cloudflareToken);
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 h-full bg-white overflow-hidden">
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
            <h1 className="font-display font-semibold text-sm text-slate-900">Deployments</h1>
            <p className="text-[11px] text-slate-500">
              {project.name} · branch {project.branch}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenSettings}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <Settings className="w-3.5 h-3.5" />
          Configure plugins
        </button>
      </header>

      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="max-w-5xl mx-auto space-y-6">
          {error && (
            <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* 1-click provider deploy cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {PROVIDERS.map((p) => {
              const live = isConnected(p.id);
              return (
                <div key={p.id} className="border border-slate-200 rounded-2xl p-5 bg-slate-50/60 flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-display font-semibold text-sm text-slate-900">{p.name}</h2>
                    <span className={`text-[11px] font-medium ${live ? 'text-emerald-700' : 'text-slate-500'}`}>
                      {live ? 'Live API' : 'Demo mode'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed flex-1">{p.desc}</p>
                  <button
                    type="button"
                    disabled={busyProvider !== null}
                    onClick={() => void handleDeploy(p.id)}
                    className="w-full inline-flex items-center justify-center gap-2 py-2 text-xs font-medium rounded-xl bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {busyProvider === p.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Rocket className="w-3.5 h-3.5" />
                    )}
                    Deploy to {p.name}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Deployment History & Logs */}
          <div className="space-y-3">
            <h2 className="font-display font-semibold text-sm text-slate-900">Build history & logs</h2>
            {project.deployments.length === 0 ? (
              <div className="border border-slate-200 bg-slate-50 rounded-2xl p-8 text-center text-xs text-slate-500">
                No deployments yet. Trigger a 1-click deploy above to generate preview logs and a live URL.
              </div>
            ) : (
              <div className="space-y-3">
                {project.deployments.map((dep) => (
                  <div key={dep.id} className="border border-slate-200 rounded-2xl overflow-hidden bg-white">
                    <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 text-xs">
                        <CheckCircle2 className={`w-4 h-4 ${dep.status === 'ERROR' ? 'text-red-600' : 'text-emerald-600'}`} />
                        <span className="font-semibold text-slate-900 capitalize">{dep.provider}</span>
                        <span className="text-slate-400">·</span>
                        <span className="font-mono text-slate-600">{dep.branch}</span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-500">{dep.createdAt}</span>
                        {dep.mode === 'demo' && (
                          <>
                            <span className="text-slate-400">·</span>
                            <span className="text-slate-500">Simulated</span>
                          </>
                        )}
                      </div>
                      {dep.url && (
                        <a
                          href={dep.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                        >
                          {dep.url.replace(/^https?:\/\//, '')}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                    <div className="p-3.5 bg-slate-50 font-mono text-[11px] text-slate-700 space-y-1">
                      {dep.logs.map((line, i) => (
                        <div key={i}>{line}</div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
