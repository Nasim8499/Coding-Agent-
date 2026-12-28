export type TokenKind =
  | 'plain'
  | 'comment'
  | 'keyword'
  | 'string'
  | 'number'
  | 'tag'
  | 'attr'
  | 'property'
  | 'punctuation';

export interface SyntaxToken {
  kind: TokenKind;
  text: string;
}

export type HighlightLanguage = 'html' | 'css' | 'js' | 'json' | 'md' | 'text';

const JS_KEYWORDS = new Set([
  'import', 'export', 'from', 'default', 'const', 'let', 'var', 'function',
  'return', 'if', 'else', 'for', 'while', 'switch', 'case', 'break', 'continue',
  'try', 'catch', 'finally', 'throw', 'new', 'class', 'extends', 'interface',
  'type', 'async', 'await', 'true', 'false', 'null', 'undefined', 'typeof',
  'instanceof', 'in', 'of', 'void', 'this', 'super', 'as', 'satisfies',
]);

export function detectLanguageFromPath(filePath: string): HighlightLanguage {
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.html') || lower.endsWith('.htm') || lower.endsWith('.xml') || lower.endsWith('.svg')) return 'html';
  if (lower.endsWith('.css') || lower.endsWith('.scss')) return 'css';
  if (lower.endsWith('.ts') || lower.endsWith('.tsx') || lower.endsWith('.js') || lower.endsWith('.jsx') || lower.endsWith('.mjs')) return 'js';
  if (lower.endsWith('.json')) return 'json';
  if (lower.endsWith('.md') || lower.endsWith('.markdown')) return 'md';
  return 'text';
}

export function languageShortLabel(lang: HighlightLanguage): string {
  switch (lang) {
    case 'html':
      return 'HTML';
    case 'css':
      return 'CSS';
    case 'js':
      return 'JS/TS';
    case 'json':
      return 'JSON';
    case 'md':
      return 'MD';
    default:
      return 'TXT';
  }
}

export const TOKEN_CLASS_MAP: Record<TokenKind, string> = {
  plain: 'text-slate-800',
  comment: 'text-slate-400 italic',
  keyword: 'text-indigo-700 font-medium',
  string: 'text-emerald-700',
  number: 'text-amber-700',
  tag: 'text-blue-700 font-medium',
  attr: 'text-sky-700',
  property: 'text-blue-700',
  punctuation: 'text-slate-500',
};

function tokenizeHtmlLine(line: string): SyntaxToken[] {
  const trimmed = line.trimStart();
  if (trimmed.startsWith('<!--')) {
    return [{ kind: 'comment', text: line }];
  }
  const tokens: SyntaxToken[] = [];
  const regex = /(<!--[\s\S]*?-->|<\/?[A-Za-z0-9-]+|\/?>|"[^"]*"|'[^']*'|[\w:-]+(?==)|[=])/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let insideTag = false;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ kind: 'plain', text: line.slice(lastIndex, match.index) });
    }
    const val = match[0];
    if (val.startsWith('<!--')) {
      tokens.push({ kind: 'comment', text: val });
    } else if (val.startsWith('<')) {
      insideTag = true;
      tokens.push({ kind: 'tag', text: val });
    } else if (val === '>' || val === '/>') {
      insideTag = false;
      tokens.push({ kind: 'punctuation', text: val });
    } else if (val.startsWith('"') || val.startsWith("'")) {
      tokens.push({ kind: insideTag ? 'string' : 'plain', text: val });
    } else if (val === '=') {
      tokens.push({ kind: 'punctuation', text: val });
    } else if (insideTag) {
      tokens.push({ kind: 'attr', text: val });
    } else {
      tokens.push({ kind: 'plain', text: val });
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < line.length) {
    tokens.push({ kind: 'plain', text: line.slice(lastIndex) });
  }
  return tokens;
}

function tokenizeCssLine(line: string): SyntaxToken[] {
  const trimmed = line.trimStart();
  if (trimmed.startsWith('/*') || trimmed.startsWith('*') || trimmed.startsWith('*/')) {
    return [{ kind: 'comment', text: line }];
  }
  const tokens: SyntaxToken[] = [];
  const propMatch = line.match(/^(\s*)([--A-Za-z0-9]+)(\s*:\s*)(.*?)(\s*;?\s*)$/);
  if (propMatch && !trimmed.startsWith('@') && !line.includes('{')) {
    const [, indent, prop, colon, val, semi] = propMatch;
    if (indent) tokens.push({ kind: 'plain', text: indent });
    tokens.push({ kind: 'property', text: prop });
    tokens.push({ kind: 'punctuation', text: colon });
    // Highlight numbers/colors inside value
    const valRegex = /(#[0-9a-fA-F]{3,8}|"[^"]*"|'[^']*'|[-]?\d+(?:\.\d+)?(?:px|rem|em|%|ms|s|vh|vw|deg)?)/g;
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = valRegex.exec(val)) !== null) {
      if (m.index > last) tokens.push({ kind: 'plain', text: val.slice(last, m.index) });
      const part = m[0];
      const kind: TokenKind = part.startsWith('"') || part.startsWith("'") ? 'string' : 'number';
      tokens.push({ kind, text: part });
      last = valRegex.lastIndex;
    }
    if (last < val.length) tokens.push({ kind: 'plain', text: val.slice(last) });
    if (semi) tokens.push({ kind: 'punctuation', text: semi });
    return tokens;
  }

  const regex = /(\/\*[\s\S]*?\*\/|[.#]?[A-Za-z_-][A-Za-z0-9_-]*(?=\s*[{,:])|[{};:])/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(line)) !== null) {
    if (m.index > last) tokens.push({ kind: 'plain', text: line.slice(last, m.index) });
    const val = m[0];
    if (val.startsWith('/*')) tokens.push({ kind: 'comment', text: val });
    else if (/[{};:]/.test(val)) tokens.push({ kind: 'punctuation', text: val });
    else tokens.push({ kind: 'tag', text: val });
    last = regex.lastIndex;
  }
  if (last < line.length) tokens.push({ kind: 'plain', text: line.slice(last) });
  return tokens;
}

function tokenizeJsOrJsonLine(line: string, isJson: boolean): SyntaxToken[] {
  const tokens: SyntaxToken[] = [];
  const regex = isJson
    ? /("(?:\\.|[^"\\])*"(?=\s*:)|"(?:\\.|[^"\\])*"|\b(?:true|false|null)\b|[-]?\d+(?:\.\d+)?|[{}\[\],:])/g
    : /(\/\/.*$|\/\*[\s\S]*?\*\/|`(?:\\.|[^`\\])*`|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b[A-Za-z_$][A-Za-z0-9_$]*\b|\b\d+(?:\.\d+)?\b|[{}()\[\];.,:?!<>=+\-*/&|]+)/g;

  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(line)) !== null) {
    if (m.index > last) tokens.push({ kind: 'plain', text: line.slice(last, m.index) });
    const val = m[0];
    if (isJson) {
      if (val.startsWith('"')) {
        const after = line.slice(regex.lastIndex).trimStart();
        tokens.push({ kind: after.startsWith(':') ? 'attr' : 'string', text: val });
      } else if (val === 'true' || val === 'false' || val === 'null') {
        tokens.push({ kind: 'keyword', text: val });
      } else if (/^[-]?\d/.test(val)) {
        tokens.push({ kind: 'number', text: val });
      } else {
        tokens.push({ kind: 'punctuation', text: val });
      }
    } else if (val.startsWith('//') || val.startsWith('/*')) {
      tokens.push({ kind: 'comment', text: val });
    } else if (val.startsWith('"') || val.startsWith("'") || val.startsWith('`')) {
      tokens.push({ kind: 'string', text: val });
    } else if (/^\d/.test(val)) {
      tokens.push({ kind: 'number', text: val });
    } else if (JS_KEYWORDS.has(val)) {
      tokens.push({ kind: 'keyword', text: val });
    } else if (/^[{}()\[\];.,:?!<>=+\-*/&|]+$/.test(val)) {
      tokens.push({ kind: 'punctuation', text: val });
    } else {
      tokens.push({ kind: 'plain', text: val });
    }
    last = regex.lastIndex;
  }
  if (last < line.length) tokens.push({ kind: 'plain', text: line.slice(last) });
  return tokens;
}

function tokenizeMarkdownLine(line: string): SyntaxToken[] {
  const trimmed = line.trimStart();
  if (trimmed.startsWith('#')) return [{ kind: 'tag', text: line }];
  if (trimmed.startsWith('```')) return [{ kind: 'comment', text: line }];
  if (trimmed.startsWith('-') || trimmed.startsWith('*')) {
    return [{ kind: 'punctuation', text: line.slice(0, line.indexOf(trimmed[0]) + 1) }, { kind: 'plain', text: line.slice(line.indexOf(trimmed[0]) + 1) }];
  }
  return [{ kind: 'plain', text: line }];
}

export function tokenizeLine(line: string, lang: HighlightLanguage): SyntaxToken[] {
  if (!line) return [{ kind: 'plain', text: ' ' }];
  switch (lang) {
    case 'html':
      return tokenizeHtmlLine(line);
    case 'css':
      return tokenizeCssLine(line);
    case 'js':
      return tokenizeJsOrJsonLine(line, false);
    case 'json':
      return tokenizeJsOrJsonLine(line, true);
    case 'md':
      return tokenizeMarkdownLine(line);
    default:
      return [{ kind: 'plain', text: line }];
  }
}

export interface InlineRange {
  prefix: string;
  changed: string;
  suffix: string;
}

/**
 * Fast O(n) inline character diff for paired modified lines in side-by-side view.
 */
export function computeInlineDiff(oldStr: string, newStr: string): { oldParts: InlineRange; newParts: InlineRange } {
  let start = 0;
  const minLen = Math.min(oldStr.length, newStr.length);
  while (start < minLen && oldStr[start] === newStr[start]) {
    start += 1;
  }

  let oldEnd = oldStr.length;
  let newEnd = newStr.length;
  while (oldEnd > start && newEnd > start && oldStr[oldEnd - 1] === newStr[newEnd - 1]) {
    oldEnd -= 1;
    newEnd -= 1;
  }

  return {
    oldParts: {
      prefix: oldStr.slice(0, start),
      changed: oldStr.slice(start, oldEnd),
      suffix: oldStr.slice(oldEnd),
    },
    newParts: {
      prefix: newStr.slice(0, start),
      changed: newStr.slice(start, newEnd),
      suffix: newStr.slice(newEnd),
    },
  };
}
