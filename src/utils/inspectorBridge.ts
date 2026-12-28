import type { ProjectFile } from '../types/studio';

const BRIDGE_SCRIPT = `
<script>
(function () {
  var inspectMode = false;
  var hoveredEl = null;
  var selectedEl = null;

  var hoverBox = document.createElement('div');
  hoverBox.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483646;border:1.5px dashed #1a73e8;background:rgba(26,115,232,0.06);border-radius:4px;display:none;transition:all 80ms ease;';

  var selectBox = document.createElement('div');
  selectBox.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483647;border:2px solid #1a73e8;background:rgba(26,115,232,0.04);border-radius:4px;display:none;box-shadow:0 0 0 1px rgba(255,255,255,0.85);';

  var selectLabel = document.createElement('div');
  selectLabel.style.cssText = 'position:absolute;top:-22px;left:-1px;background:#1a73e8;color:#fff;font:500 10px/16px ui-monospace,SFMono-Regular,monospace;padding:1px 6px;border-radius:4px 4px 0 0;white-space:nowrap;';
  selectBox.appendChild(selectLabel);

  function mountOverlays() {
    if (!document.body) return;
    if (!hoverBox.parentNode) document.body.appendChild(hoverBox);
    if (!selectBox.parentNode) document.body.appendChild(selectBox);
  }

  function isOverlay(el) {
    return el === hoverBox || el === selectBox || selectBox.contains(el) || el === document.body || el === document.documentElement;
  }

  function getSelector(el) {
    if (!el || el === document.body) return 'body';
    if (el.id) return '#' + el.id;
    var parts = [];
    var curr = el;
    var depth = 0;
    while (curr && curr.nodeType === 1 && curr !== document.body && depth < 5) {
      var seg = curr.tagName.toLowerCase();
      if (curr.parentElement) {
        var siblings = Array.prototype.filter.call(curr.parentElement.children, function (c) {
          return c !== hoverBox && c !== selectBox;
        });
        var index = siblings.indexOf(curr);
        if (siblings.length > 1 && index >= 0) {
          seg += ':nth-child(' + (index + 1) + ')';
        }
      }
      parts.unshift(seg);
      curr = curr.parentElement;
      depth += 1;
    }
    return parts.join(' > ');
  }

  function updateBox(box, el) {
    if (!el || !el.getBoundingClientRect) {
      box.style.display = 'none';
      return null;
    }
    var r = el.getBoundingClientRect();
    box.style.display = 'block';
    box.style.top = r.top + 'px';
    box.style.left = r.left + 'px';
    box.style.width = r.width + 'px';
    box.style.height = r.height + 'px';
    return { top: r.top, left: r.left, width: r.width, height: r.height };
  }

  function serializeElement(el) {
    var cs = window.getComputedStyle(el);
    var rect = el.getBoundingClientRect();
    var directText = el.children.length === 0 ? (el.textContent || '') : (el.textContent || '').slice(0, 160);
    return {
      selector: getSelector(el),
      tagName: el.tagName.toLowerCase(),
      id: el.id || '',
      className: typeof el.className === 'string' ? el.className : '',
      text: directText.trim(),
      styles: {
        color: cs.color,
        backgroundColor: cs.backgroundColor,
        fontSize: cs.fontSize,
        fontWeight: cs.fontWeight,
        padding: cs.padding,
        borderRadius: cs.borderRadius,
        textAlign: cs.textAlign,
      },
      rect: { top: rect.top, left: rect.left, width: rect.width, height: rect.height },
      canMoveUp: Boolean(el.previousElementSibling && !isOverlay(el.previousElementSibling)),
      canMoveDown: Boolean(el.nextElementSibling && !isOverlay(el.nextElementSibling)),
    };
  }

  function getCleanHtml() {
    var clone = document.documentElement.cloneNode(true);
    var scripts = clone.querySelectorAll('script[data-studio-bridge="1"]');
    scripts.forEach(function (s) { s.remove(); });
    var h = clone.querySelector('[data-studio-overlay="hover"]');
    var s = clone.querySelector('[data-studio-overlay="select"]');
    if (h) h.remove();
    if (s) s.remove();
    return '<!doctype html>\\n' + clone.outerHTML;
  }

  function sendConsole(level, args) {
    var msg = Array.prototype.map.call(args, function (a) {
      if (typeof a === 'string') return a;
      try { return JSON.stringify(a); } catch (e) { return String(a); }
    }).join(' ');
    window.parent.postMessage({ type: 'STUDIO_CONSOLE', level: level, message: msg.slice(0, 400) }, '*');
  }

  ['log', 'warn', 'error', 'info'].forEach(function (lvl) {
    var orig = console[lvl];
    console[lvl] = function () {
      sendConsole(lvl, arguments);
      if (orig) orig.apply(console, arguments);
    };
  });

  window.addEventListener('error', function (e) {
    sendConsole('error', [e.message + (e.lineno ? ' (line ' + e.lineno + ')' : '')]);
  });

  document.addEventListener('DOMContentLoaded', mountOverlays);
  window.addEventListener('load', mountOverlays);

  hoverBox.setAttribute('data-studio-overlay', 'hover');
  selectBox.setAttribute('data-studio-overlay', 'select');

  document.addEventListener('mousemove', function (e) {
    if (!inspectMode) return;
    mountOverlays();
    var target = document.elementFromPoint(e.clientX, e.clientY);
    if (!target || isOverlay(target)) {
      hoverBox.style.display = 'none';
      return;
    }
    hoveredEl = target;
    updateBox(hoverBox, target);
  }, true);

  document.addEventListener('click', function (e) {
    if (!inspectMode) return;
    var target = e.target;
    if (!target || isOverlay(target)) return;
    e.preventDefault();
    e.stopPropagation();
    mountOverlays();
    selectedEl = target;
    hoverBox.style.display = 'none';
    updateBox(selectBox, target);
    selectLabel.textContent = '<' + target.tagName.toLowerCase() + '>';
    window.parent.postMessage({ type: 'STUDIO_ELEMENT_SELECTED', element: serializeElement(target) }, '*');
  }, true);

  window.addEventListener('scroll', function () {
    if (selectedEl) updateBox(selectBox, selectedEl);
    if (hoveredEl && inspectMode) updateBox(hoverBox, hoveredEl);
  }, true);

  window.addEventListener('message', function (e) {
    var data = e.data || {};
    if (data.type === 'STUDIO_SET_INSPECT') {
      inspectMode = Boolean(data.enabled);
      if (!inspectMode) {
        hoverBox.style.display = 'none';
        hoveredEl = null;
      }
      document.body.style.cursor = inspectMode ? 'crosshair' : '';
      return;
    }
    if (data.type === 'STUDIO_CLEAR_SELECTION') {
      selectedEl = null;
      selectBox.style.display = 'none';
      return;
    }
    if (!selectedEl) return;

    if (data.type === 'STUDIO_UPDATE_TEXT') {
      if (selectedEl.children.length === 0) {
        selectedEl.textContent = data.text;
      } else {
        var firstText = Array.prototype.find.call(selectedEl.childNodes, function (n) {
          return n.nodeType === 3 && n.textContent.trim().length > 0;
        });
        if (firstText) {
          firstText.textContent = data.text;
        } else {
          selectedEl.textContent = data.text;
        }
      }
      updateBox(selectBox, selectedEl);
      window.parent.postMessage({ type: 'STUDIO_HTML_CHANGED', html: getCleanHtml(), element: serializeElement(selectedEl) }, '*');
    } else if (data.type === 'STUDIO_UPDATE_CLASS') {
      selectedEl.className = data.className;
      updateBox(selectBox, selectedEl);
      window.parent.postMessage({ type: 'STUDIO_HTML_CHANGED', html: getCleanHtml(), element: serializeElement(selectedEl) }, '*');
    } else if (data.type === 'STUDIO_UPDATE_STYLES') {
      var patch = data.styles || {};
      Object.keys(patch).forEach(function (k) {
        selectedEl.style[k] = patch[k];
      });
      updateBox(selectBox, selectedEl);
      window.parent.postMessage({ type: 'STUDIO_HTML_CHANGED', html: getCleanHtml(), element: serializeElement(selectedEl) }, '*');
    } else if (data.type === 'STUDIO_DUPLICATE') {
      var copy = selectedEl.cloneNode(true);
      selectedEl.insertAdjacentElement('afterend', copy);
      selectedEl = copy;
      updateBox(selectBox, selectedEl);
      window.parent.postMessage({ type: 'STUDIO_HTML_CHANGED', html: getCleanHtml(), element: serializeElement(selectedEl) }, '*');
    } else if (data.type === 'STUDIO_MOVE_UP') {
      var prev = selectedEl.previousElementSibling;
      if (prev && !isOverlay(prev)) {
        selectedEl.parentElement.insertBefore(selectedEl, prev);
        updateBox(selectBox, selectedEl);
        window.parent.postMessage({ type: 'STUDIO_HTML_CHANGED', html: getCleanHtml(), element: serializeElement(selectedEl) }, '*');
      }
    } else if (data.type === 'STUDIO_MOVE_DOWN') {
      var next = selectedEl.nextElementSibling;
      if (next && !isOverlay(next)) {
        selectedEl.parentElement.insertBefore(next, selectedEl);
        updateBox(selectBox, selectedEl);
        window.parent.postMessage({ type: 'STUDIO_HTML_CHANGED', html: getCleanHtml(), element: serializeElement(selectedEl) }, '*');
      }
    } else if (data.type === 'STUDIO_DELETE') {
      var parent = selectedEl.parentElement;
      if (parent && selectedEl !== document.body) {
        selectedEl.remove();
        selectedEl = null;
        selectBox.style.display = 'none';
        window.parent.postMessage({ type: 'STUDIO_HTML_CHANGED', html: getCleanHtml(), element: null }, '*');
      }
    }
  });
})();
</script>`.replace('<script>', '<script data-studio-bridge="1">');

export function buildPreviewDocument(files: ProjectFile[]): string {
  const htmlFile = files.find((f) => f.path.toLowerCase() === 'index.html')
    || files.find((f) => f.path.toLowerCase().endsWith('.html'));

  const cssFiles = files.filter((f) => f.path.toLowerCase().endsWith('.css'));
  const cssInject = cssFiles.length > 0
    ? `<style data-studio-bridge="1">\n${cssFiles.map((f) => f.content).join('\n')}\n</style>`
    : '';

  if (!htmlFile) {
    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <script src="https://cdn.tailwindcss.com"></script>
  ${cssInject}
</head>
<body class="bg-white text-slate-900 p-8 font-sans">
  <div class="max-w-xl mx-auto p-6 rounded-xl bg-slate-50 border border-slate-200">
    <h1 class="text-lg font-semibold">No index.html found</h1>
    <p class="text-sm text-slate-600 mt-2">Ask the AI coding agent to scaffold a previewable HTML page for this repository.</p>
  </div>
  ${BRIDGE_SCRIPT}
</body>
</html>`;
  }

  let doc = htmlFile.content;
  if (cssInject) {
    if (doc.includes('</head>')) {
      doc = doc.replace('</head>', `${cssInject}\n</head>`);
    } else {
      doc = `${cssInject}\n${doc}`;
    }
  }
  if (doc.includes('</body>')) {
    doc = doc.replace('</body>', `${BRIDGE_SCRIPT}\n</body>`);
  } else {
    doc = `${doc}\n${BRIDGE_SCRIPT}`;
  }
  return doc;
}
