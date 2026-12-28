export type AccentTheme = 'blue' | 'slate' | 'indigo' | 'teal';
export type DensityMode = 'comfortable' | 'compact';
export type DeviceViewport = 'desktop' | 'tablet' | 'mobile';
export type SidebarSection = 'home' | 'workspace' | 'files' | 'git' | 'deployments';
export type AIProvider = 'gemini' | 'coarena';

export interface ProjectFile {
  path: string;
  content: string;
  language: string;
  updatedAt: string;
}

export interface FileDiffRecord {
  path: string;
  action: 'create' | 'update' | 'delete';
  before: string;
  after: string;
}

export interface GitCommitItem {
  id: string;
  sha: string;
  message: string;
  author: string;
  branch: string;
  timestamp: string;
  filesChanged: number;
  url?: string;
}

export interface DeploymentRecord {
  id: string;
  provider: 'vercel' | 'netlify' | 'cloudflare';
  status: 'READY' | 'BUILDING' | 'ERROR';
  url: string;
  branch: string;
  createdAt: string;
  logs: string[];
  mode: 'live' | 'demo';
}

export interface AgentMessage {
  id: string;
  role: 'user' | 'assistant' | 'error';
  text: string;
  timestamp: string;
  providerUsed?: string;
  modelUsed?: string;
  edits?: FileDiffRecord[];
  followUps?: string[];
}

export interface StudioProject {
  id: string;
  name: string;
  description: string;
  category: string;
  stack: string;
  thumbnail?: string;
  updatedAt: string;
  isGallery?: boolean;
  repoFullName?: string;
  branch: string;
  branches: string[];
  files: ProjectFile[];
  commits: GitCommitItem[];
  deployments: DeploymentRecord[];
  messages: AgentMessage[];
  pendingDiffs: FileDiffRecord[];
  hasUncommittedChanges: boolean;
}

export interface ConsoleLogEntry {
  id: string;
  level: 'log' | 'warn' | 'error' | 'info';
  message: string;
  timestamp: string;
}

export interface SelectedElementRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface SelectedElementInfo {
  selector: string;
  tagName: string;
  id: string;
  className: string;
  text: string;
  styles: {
    color: string;
    backgroundColor: string;
    fontSize: string;
    fontWeight: string;
    padding: string;
    borderRadius: string;
    textAlign: string;
  };
  rect: SelectedElementRect;
  canMoveUp: boolean;
  canMoveDown: boolean;
}

export interface AISuggestionItem {
  id: string;
  label: string;
  description: string;
  newText?: string;
  stylePatch?: Record<string, string>;
}

export interface GitHubRepoSummary {
  id: number;
  name: string;
  fullName: string;
  owner: string;
  isPrivate: boolean;
  defaultBranch: string;
  description: string;
  updatedAt: string;
  htmlUrl: string;
}

export interface PluginSettings {
  provider: AIProvider;
  geminiModel: string;
  coarenaApiKey: string;
  coarenaBaseUrl: string;
  coarenaModel: string;
  coarenaStatus: 'idle' | 'testing' | 'connected' | 'error';
  coarenaStatusMessage: string;
  githubToken: string;
  githubUser: { login: string; name: string; avatarUrl: string } | null;
  vercelToken: string;
  vercelAccount: string;
  netlifyToken: string;
  netlifySiteId: string;
  netlifyAccount: string;
  cloudflareToken: string;
  cloudflareAccountId: string;
  cloudflareProjectName: string;
  cloudflareAccount: string;
}

export interface StudioPreferences {
  accent: AccentTheme;
  density: DensityMode;
  sidebarCollapsed: boolean;
}

export interface PromptAttachment {
  id: string;
  name: string;
  size: number;
  type: string;
  previewText?: string;
}
