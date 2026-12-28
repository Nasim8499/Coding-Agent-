import type { StudioProject } from '../types/studio';

const ANALYTICS_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>PulseMetrics — Q3 Revenue Overview</title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-50 text-slate-900 font-sans antialiased">
  <div class="max-w-6xl mx-auto p-6 md:p-8 space-y-6">
    <header class="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200">
      <div>
        <h1 class="text-2xl font-semibold tracking-tight text-slate-900">Financial Overview</h1>
        <p class="text-sm text-slate-500 mt-1">Real-time revenue, retention, and operating cash flow across Q3</p>
      </div>
      <div class="flex items-center gap-2">
        <button id="range-btn" class="px-3.5 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 transition">Jul 1 – Sep 30</button>
        <button id="export-btn" class="px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition">Export Report</button>
      </div>
    </header>

    <section class="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <div class="bg-white border border-slate-200 rounded-xl p-5">
        <p class="text-xs text-slate-500">Total Revenue</p>
        <p class="text-2xl font-semibold tracking-tight mt-2 tabular-nums">$412,500</p>
        <p class="text-xs text-emerald-700 mt-1.5">+14.2% vs Q2</p>
      </div>
      <div class="bg-white border border-slate-200 rounded-xl p-5">
        <p class="text-xs text-slate-500">Monthly Recurring</p>
        <p class="text-2xl font-semibold tracking-tight mt-2 tabular-nums">$137,500</p>
        <p class="text-xs text-emerald-700 mt-1.5">+8.9% net growth</p>
      </div>
      <div class="bg-white border border-slate-200 rounded-xl p-5">
        <p class="text-xs text-slate-500">Operating Expenses</p>
        <p class="text-2xl font-semibold tracking-tight mt-2 tabular-nums">$189,200</p>
        <p class="text-xs text-slate-600 mt-1.5">-6.1% efficiency gain</p>
      </div>
      <div class="bg-white border border-slate-200 rounded-xl p-5">
        <p class="text-xs text-slate-500">Net Cash Flow</p>
        <p class="text-2xl font-semibold tracking-tight mt-2 tabular-nums">$223,300</p>
        <p class="text-xs text-emerald-700 mt-1.5">+19.7% margin</p>
      </div>
    </section>

    <section class="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div class="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6">
        <div class="flex items-center justify-between mb-6">
          <h2 class="text-sm font-semibold text-slate-900">Revenue Trend</h2>
          <span class="text-xs text-slate-500">Actual vs Target ($K)</span>
        </div>
        <div class="flex items-end gap-3 h-48 pt-4">
          <div class="flex-1 flex flex-col items-center gap-2">
            <div class="w-full bg-blue-600 rounded-t-md transition-all" style="height:58%"></div>
            <span class="text-xs text-slate-500">Jul</span>
          </div>
          <div class="flex-1 flex flex-col items-center gap-2">
            <div class="w-full bg-blue-600 rounded-t-md transition-all" style="height:71%"></div>
            <span class="text-xs text-slate-500">Aug</span>
          </div>
          <div class="flex-1 flex flex-col items-center gap-2">
            <div class="w-full bg-blue-600 rounded-t-md transition-all" style="height:82%"></div>
            <span class="text-xs text-slate-500">Sep</span>
          </div>
          <div class="flex-1 flex flex-col items-center gap-2">
            <div class="w-full bg-blue-500 rounded-t-md transition-all" style="height:76%"></div>
            <span class="text-xs text-slate-500">Oct</span>
          </div>
          <div class="flex-1 flex flex-col items-center gap-2">
            <div class="w-full bg-blue-600 rounded-t-md transition-all" style="height:90%"></div>
            <span class="text-xs text-slate-500">Nov</span>
          </div>
          <div class="flex-1 flex flex-col items-center gap-2">
            <div class="w-full bg-slate-900 rounded-t-md transition-all" style="height:96%"></div>
            <span class="text-xs text-slate-500">Dec</span>
          </div>
        </div>
      </div>

      <div class="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 class="text-sm font-semibold text-slate-900">Key Revenue Drivers</h2>
        <div class="divide-y divide-slate-100 text-sm">
          <div class="py-3 flex justify-between"><span class="text-slate-600">New Enterprise</span><span class="font-medium tabular-nums">$155,000</span></div>
          <div class="py-3 flex justify-between"><span class="text-slate-600">Expansion</span><span class="font-medium tabular-nums">$68,400</span></div>
          <div class="py-3 flex justify-between"><span class="text-slate-600">Annual Renewals</span><span class="font-medium tabular-nums">$189,100</span></div>
        </div>
        <button id="drilldown-btn" class="w-full py-2 text-xs font-medium text-blue-700 bg-blue-50 rounded-lg hover:bg-blue-100 transition">Inspect Forecast</button>
      </div>
    </section>

    <section class="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div class="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
        <h2 class="text-sm font-semibold text-slate-900">Recent Transactions</h2>
        <span class="text-xs text-slate-500">Updated today</span>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-sm text-left">
          <thead class="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
            <tr><th class="px-6 py-3 font-medium">Date</th><th class="px-6 py-3 font-medium">Customer</th><th class="px-6 py-3 font-medium">Plan</th><th class="px-6 py-3 font-medium text-right">Amount</th><th class="px-6 py-3 font-medium">Status</th></tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr class="hover:bg-slate-50"><td class="px-6 py-3.5 text-slate-500 tabular-nums">Dec 27</td><td class="px-6 py-3.5 font-medium">Northwind Labs</td><td class="px-6 py-3.5 text-slate-600">Scale Annual</td><td class="px-6 py-3.5 text-right tabular-nums">$12,400</td><td class="px-6 py-3.5 text-emerald-700">Paid</td></tr>
            <tr class="hover:bg-slate-50"><td class="px-6 py-3.5 text-slate-500 tabular-nums">Dec 26</td><td class="px-6 py-3.5 font-medium">Alder Studio</td><td class="px-6 py-3.5 text-slate-600">Team Monthly</td><td class="px-6 py-3.5 text-right tabular-nums">$1,850</td><td class="px-6 py-3.5 text-emerald-700">Paid</td></tr>
            <tr class="hover:bg-slate-50"><td class="px-6 py-3.5 text-slate-500 tabular-nums">Dec 25</td><td class="px-6 py-3.5 font-medium">Cinder Systems</td><td class="px-6 py-3.5 text-slate-600">Growth Plan</td><td class="px-6 py-3.5 text-right tabular-nums">$4,200</td><td class="px-6 py-3.5 text-amber-700">Pending</td></tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
  <script>
    document.getElementById('export-btn').addEventListener('click', function () {
      console.log('Exported Q3 financial summary CSV');
      this.textContent = 'Exported ✓';
      setTimeout(() => (this.textContent = 'Export Report'), 1800);
    });
    document.getElementById('drilldown-btn').addEventListener('click', function () {
      console.info('Forecast projection loaded for Q4 (+16.4% target)');
    });
  </script>
</body>
</html>`;

const COMMERCE_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Arcturus — Modern Home Goods</title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-white text-slate-900 font-sans antialiased">
  <header class="border-b border-slate-200 px-6 py-4 flex items-center justify-between max-w-6xl mx-auto">
    <span class="text-lg font-semibold tracking-tight">ARCTURUS</span>
    <nav class="hidden sm:flex items-center gap-6 text-xs text-slate-600">
      <a href="#collection" class="hover:text-slate-900">Collections</a>
      <a href="#collection" class="hover:text-slate-900">Lighting</a>
      <a href="#collection" class="hover:text-slate-900">Ceramics</a>
    </nav>
    <button id="cart-btn" class="text-xs font-medium px-3.5 py-2 border border-slate-200 rounded-lg hover:bg-slate-50">Cart (<span id="cart-count">0</span>)</button>
  </header>

  <main class="max-w-6xl mx-auto px-6 py-12 space-y-12">
    <section class="bg-slate-50 rounded-2xl p-8 md:p-12 border border-slate-200">
      <h1 class="text-3xl md:text-4xl font-semibold tracking-tight max-w-xl">The art of quiet, architectural living.</h1>
      <p class="text-slate-600 mt-3 max-w-lg text-sm leading-relaxed">A curated series of hand-finished ceramic lamps, travertine vessels, and sculpted stoneware designed for calm modern spaces.</p>
      <a href="#collection" class="inline-block mt-6 px-5 py-2.5 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 transition">Explore Collection</a>
    </section>

    <section id="collection" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
      <article class="border border-slate-200 rounded-xl p-4 flex flex-col">
        <div class="aspect-square rounded-lg bg-stone-100 mb-4 flex items-center justify-center text-stone-500 text-xs">Ceramic Lamp</div>
        <h3 class="font-medium text-sm">Calma Table Lamp</h3>
        <p class="text-xs text-slate-500 mt-1">Warm beige linen shade</p>
        <div class="mt-auto pt-4 flex items-center justify-between">
          <span class="text-sm font-semibold tabular-nums">$385</span>
          <button onclick="addToCart('Calma Table Lamp')" class="px-3 py-1.5 bg-slate-900 text-white text-xs rounded-md hover:bg-slate-800">Add</button>
        </div>
      </article>
      <article class="border border-slate-200 rounded-xl p-4 flex flex-col">
        <div class="aspect-square rounded-lg bg-stone-100 mb-4 flex items-center justify-center text-stone-500 text-xs">Travertine Vase</div>
        <h3 class="font-medium text-sm">Petra Stone Vase</h3>
        <p class="text-xs text-slate-500 mt-1">Honed travertine form</p>
        <div class="mt-auto pt-4 flex items-center justify-between">
          <span class="text-sm font-semibold tabular-nums">$245</span>
          <button onclick="addToCart('Petra Stone Vase')" class="px-3 py-1.5 bg-slate-900 text-white text-xs rounded-md hover:bg-slate-800">Add</button>
        </div>
      </article>
      <article class="border border-slate-200 rounded-xl p-4 flex flex-col">
        <div class="aspect-square rounded-lg bg-stone-100 mb-4 flex items-center justify-center text-stone-500 text-xs">Wall Sconce</div>
        <h3 class="font-medium text-sm">Eclipse Sconce</h3>
        <p class="text-xs text-slate-500 mt-1">Speckled matte porcelain</p>
        <div class="mt-auto pt-4 flex items-center justify-between">
          <span class="text-sm font-semibold tabular-nums">$310</span>
          <button onclick="addToCart('Eclipse Sconce')" class="px-3 py-1.5 bg-slate-900 text-white text-xs rounded-md hover:bg-slate-800">Add</button>
        </div>
      </article>
      <article class="border border-slate-200 rounded-xl p-4 flex flex-col">
        <div class="aspect-square rounded-lg bg-stone-100 mb-4 flex items-center justify-center text-stone-500 text-xs">Marble Cylinder</div>
        <h3 class="font-medium text-sm">Ossa Marble Vase</h3>
        <p class="text-xs text-slate-500 mt-1">Grey veined stone</p>
        <div class="mt-auto pt-4 flex items-center justify-between">
          <span class="text-sm font-semibold tabular-nums">$290</span>
          <button onclick="addToCart('Ossa Marble Vase')" class="px-3 py-1.5 bg-slate-900 text-white text-xs rounded-md hover:bg-slate-800">Add</button>
        </div>
      </article>
    </section>
  </main>
  <script>
    let count = 0;
    function addToCart(name) {
      count += 1;
      document.getElementById('cart-count').textContent = String(count);
      console.log('Added to cart:', name);
    }
  </script>
</body>
</html>`;

const CANVAS_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Architect Canvas — System Blueprint</title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-50 text-slate-900 font-sans antialiased">
  <header class="bg-white border-b border-slate-200 px-6 py-3.5 flex items-center justify-between">
    <h1 class="text-base font-semibold tracking-tight">Architect Canvas</h1>
    <button id="add-node" class="px-3.5 py-1.5 text-xs font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition">Add Service Node</button>
  </header>
  <main id="board" class="max-w-5xl mx-auto p-8 grid grid-cols-1 md:grid-cols-3 gap-6">
    <div class="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
      <p class="text-xs text-slate-500">Client Layer</p>
      <h2 class="font-semibold text-sm mt-1">Web & Mobile App</h2>
      <p class="text-xs text-slate-600 mt-2">React SPA with edge caching and optimistic state sync.</p>
    </div>
    <div class="bg-white border border-blue-200 rounded-xl p-5 shadow-sm">
      <p class="text-xs text-blue-700">API Gateway</p>
      <h2 class="font-semibold text-sm mt-1">Auth & Routing</h2>
      <p class="text-xs text-slate-600 mt-2">Rate-limited REST gateway with token verification.</p>
    </div>
    <div class="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
      <p class="text-xs text-slate-500">Data Store</p>
      <h2 class="font-semibold text-sm mt-1">Primary Cluster</h2>
      <p class="text-xs text-slate-600 mt-2">Replicated storage with automated nightly snapshots.</p>
    </div>
  </main>
  <script>
    let idx = 1;
    document.getElementById('add-node').addEventListener('click', () => {
      const card = document.createElement('div');
      card.className = 'bg-white border border-slate-200 rounded-xl p-5 shadow-sm';
      card.innerHTML = '<p class="text-xs text-slate-500">Worker</p><h2 class="font-semibold text-sm mt-1">Queue Processor ' + idx + '</h2><p class="text-xs text-slate-600 mt-2">Background event consumer added interactively.</p>';
      document.getElementById('board').appendChild(card);
      console.log('Created node Queue Processor', idx);
      idx += 1;
    });
  </script>
</body>
</html>`;

const DOCS_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>DevPortal — API Reference</title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-white text-slate-900 font-sans antialiased">
  <div class="max-w-5xl mx-auto px-6 py-10 grid grid-cols-1 md:grid-cols-4 gap-8">
    <aside class="space-y-4 border-r border-slate-200 pr-4">
      <h2 class="text-sm font-semibold">Documentation</h2>
      <ul class="space-y-2 text-xs text-slate-600">
        <li class="font-medium text-teal-700">Getting Started</li>
        <li>Authentication</li>
        <li>Webhooks</li>
        <li>Rate Limits</li>
      </ul>
    </aside>
    <main class="md:col-span-3 space-y-6">
      <div>
        <h1 class="text-2xl font-semibold tracking-tight">Getting Started</h1>
        <p class="text-sm text-slate-600 mt-2 leading-relaxed">Authenticate requests using a scoped bearer token from your workspace settings. All endpoints return structured JSON responses over HTTPS.</p>
      </div>
      <div class="bg-slate-50 border border-slate-200 rounded-xl p-5">
        <div class="flex items-center justify-between mb-3">
          <span class="text-xs font-medium text-slate-700">Authentication Request</span>
          <button id="copy-btn" class="text-xs text-teal-700 hover:underline">Copy</button>
        </div>
        <pre class="text-xs font-mono text-slate-800 overflow-x-auto">curl -X POST https://api.devportal.example/v1/auth \\
  -H "Content-Type: application/json" \\
  -d '{"grant_type": "client_credentials"}'</pre>
      </div>
    </main>
  </div>
  <script>
    document.getElementById('copy-btn').addEventListener('click', function () {
      console.log('Copied sample curl snippet');
      this.textContent = 'Copied';
      setTimeout(() => (this.textContent = 'Copy'), 1500);
    });
  </script>
</body>
</html>`;

export const INITIAL_PROJECTS: StudioProject[] = [
  {
    id: 'proj-analytics',
    name: 'PulseMetrics Dashboard',
    description: 'Clean financial analytics workspace with Q3 revenue bars, key drivers, and transaction ledger.',
    category: 'Analytics',
    stack: 'HTML · Tailwind · JS',
    thumbnail: '/src/assets/images/gallery_analytics_app_1798421934297.jpg',
    updatedAt: '2m ago',
    isGallery: false,
    repoFullName: 'studio-demo/pulse-metrics',
    branch: 'main',
    branches: ['main', 'feature/q4-forecast', 'fix/table-align'],
    files: [
      { path: 'index.html', content: ANALYTICS_HTML, language: 'html', updatedAt: '2m ago' },
      {
        path: 'styles.css',
        content: `/* Custom dashboard overrides */\n:root {\n  --brand-primary: #1a73e8;\n}\nbody {\n  font-feature-settings: "tnum" on;\n}\n`,
        language: 'css',
        updatedAt: '12m ago',
      },
      {
        path: 'README.md',
        content: `# PulseMetrics Dashboard\n\nUltra-clean financial reporting studio built with Build Studio.\n`,
        language: 'markdown',
        updatedAt: '1h ago',
      },
    ],
    commits: [
      {
        id: 'c1',
        sha: 'a8f31c2',
        message: 'Refine revenue chart spacing and tabular figures',
        author: 'Studio Agent',
        branch: 'main',
        timestamp: '2m ago',
        filesChanged: 2,
      },
      {
        id: 'c2',
        sha: '4d92e10',
        message: 'Initial Q3 overview dashboard scaffold',
        author: 'You',
        branch: 'main',
        timestamp: '1h ago',
        filesChanged: 3,
      },
    ],
    deployments: [
      {
        id: 'd1',
        provider: 'vercel',
        status: 'READY',
        url: 'https://pulse-metrics-demo.vercel.app',
        branch: 'main',
        createdAt: '18m ago',
        mode: 'demo',
        logs: [
          'Detected static HTML + Tailwind workspace',
          'Optimized 3 assets (18.4 KB total)',
          'Deployment live at https://pulse-metrics-demo.vercel.app',
        ],
      },
    ],
    messages: [],
    pendingDiffs: [],
    hasUncommittedChanges: false,
  },
  {
    id: 'proj-commerce',
    name: 'Arcturus Storefront',
    description: 'Minimalist modern home goods catalog with interactive cart state and editorial layout.',
    category: 'E-Commerce',
    stack: 'HTML · Tailwind · JS',
    thumbnail: '/src/assets/images/gallery_commerce_app_1798421933308.jpg',
    updatedAt: '1h ago',
    isGallery: true,
    repoFullName: 'studio-demo/arcturus-store',
    branch: 'main',
    branches: ['main', 'feature/checkout-drawer'],
    files: [{ path: 'index.html', content: COMMERCE_HTML, language: 'html', updatedAt: '1h ago' }],
    commits: [
      {
        id: 'cc1',
        sha: '91bc4e2',
        message: 'Add interactive cart badge counter',
        author: 'Studio Agent',
        branch: 'main',
        timestamp: '1h ago',
        filesChanged: 1,
      },
    ],
    deployments: [],
    messages: [],
    pendingDiffs: [],
    hasUncommittedChanges: false,
  },
  {
    id: 'proj-canvas',
    name: 'Architect Canvas',
    description: 'Collaborative system architecture board with interactive service node creation.',
    category: 'Developer Tools',
    stack: 'HTML · Tailwind · JS',
    thumbnail: '/src/assets/images/gallery_canvas_app_1798421934600.jpg',
    updatedAt: '3h ago',
    isGallery: true,
    repoFullName: 'studio-demo/architect-canvas',
    branch: 'main',
    branches: ['main', 'feature/connectors'],
    files: [{ path: 'index.html', content: CANVAS_HTML, language: 'html', updatedAt: '3h ago' }],
    commits: [
      {
        id: 'cv1',
        sha: '71ef22a',
        message: 'Scaffold node grid and interactive add control',
        author: 'You',
        branch: 'main',
        timestamp: '3h ago',
        filesChanged: 1,
      },
    ],
    deployments: [],
    messages: [],
    pendingDiffs: [],
    hasUncommittedChanges: false,
  },
  {
    id: 'proj-docs',
    name: 'DevPortal Reference',
    description: 'Structured API documentation portal with left rail navigation and copyable request blocks.',
    category: 'Docs',
    stack: 'HTML · Tailwind · JS',
    thumbnail: '/src/assets/images/gallery_docs_app_1798421934712.jpg',
    updatedAt: 'Yesterday',
    isGallery: true,
    repoFullName: 'studio-demo/devportal-docs',
    branch: 'main',
    branches: ['main'],
    files: [{ path: 'index.html', content: DOCS_HTML, language: 'html', updatedAt: 'Yesterday' }],
    commits: [
      {
        id: 'cd1',
        sha: '52ab9f1',
        message: 'Add Getting Started auth example',
        author: 'You',
        branch: 'main',
        timestamp: 'Yesterday',
        filesChanged: 1,
      },
    ],
    deployments: [],
    messages: [],
    pendingDiffs: [],
    hasUncommittedChanges: false,
  },
];

export const CAPABILITY_PILLS = [
  { label: 'Landing page', prompt: 'Build a clean white SaaS landing page with hero, 3-column feature grid, pricing table, and responsive navbar.' },
  { label: 'Analytics app', prompt: 'Create a financial analytics dashboard with KPI cards, monthly bar chart, and filterable transactions table.' },
  { label: 'Storefront', prompt: 'Design a minimalist modern storefront with category filters, product grid, and working slide-over cart counter.' },
  { label: 'API docs', prompt: 'Generate a clean technical documentation portal with sidebar navigation, endpoint reference, and copyable curl blocks.' },
  { label: 'Portfolio', prompt: 'Build a crisp editorial developer portfolio with selected case studies, timeline, and contact card.' },
  { label: 'Task planner', prompt: 'Create a clean kanban task planner where users can add, filter, complete, and reorder items.' },
];

export function createBlankProject(name: string, prompt: string): StudioProject {
  const safeTitle = name.trim() || 'New Studio Project';
  const starterHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle.replace(/[<>&"]/g, '')}</title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-white text-slate-900 font-sans antialiased">
  <main class="max-w-4xl mx-auto px-6 py-16 space-y-6">
    <h1 class="text-3xl font-semibold tracking-tight">${safeTitle.replace(/[<>&"]/g, '')}</h1>
    <p class="text-slate-600 text-sm leading-relaxed max-w-2xl">Initialized for: ${prompt.slice(0, 180).replace(/[<>&"]/g, '')}</p>
    <div class="p-6 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-500">
      Generating workspace preview...
    </div>
  </main>
</body>
</html>`;

  return {
    id: `proj-${Date.now()}`,
    name: safeTitle,
    description: prompt.slice(0, 110),
    category: 'Custom',
    stack: 'HTML · Tailwind · JS',
    updatedAt: 'Just now',
    isGallery: false,
    branch: 'main',
    branches: ['main'],
    files: [{ path: 'index.html', content: starterHtml, language: 'html', updatedAt: 'Just now' }],
    commits: [],
    deployments: [],
    messages: [],
    pendingDiffs: [],
    hasUncommittedChanges: true,
  };
}
