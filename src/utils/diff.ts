export interface DiffLine {
  type: 'same' | 'add' | 'remove';
  content: string;
  oldLine?: number;
  newLine?: number;
}

export interface DiffResult {
  lines: DiffLine[];
  additions: number;
  deletions: number;
}

/**
 * Simple, fast LCS-based line diff with safeguard cap for very large files.
 */
export function computeLineDiff(before: string, after: string): DiffResult {
  const a = before.replace(/\r\n/g, '\n').split('\n');
  const b = after.replace(/\r\n/g, '\n').split('\n');

  if (a.length * b.length > 120000) {
    // Fallback linear diff for huge files to keep UI silky at 60fps
    const lines: DiffLine[] = [];
    const maxLen = Math.max(a.length, b.length);
    let additions = 0;
    let deletions = 0;
    for (let i = 0; i < maxLen; i += 1) {
      if (a[i] === b[i]) {
        lines.push({ type: 'same', content: a[i] ?? '', oldLine: i + 1, newLine: i + 1 });
      } else {
        if (i < a.length) {
          deletions += 1;
          lines.push({ type: 'remove', content: a[i], oldLine: i + 1 });
        }
        if (i < b.length) {
          additions += 1;
          lines.push({ type: 'add', content: b[i], newLine: i + 1 });
        }
      }
    }
    return { lines, additions, deletions };
  }

  const n = a.length;
  const m = b.length;
  const dp: Int32Array[] = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));

  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const lines: DiffLine[] = [];
  let i = 0;
  let j = 0;
  let additions = 0;
  let deletions = 0;

  while (i < n && j < m) {
    if (a[i] === b[j]) {
      lines.push({ type: 'same', content: a[i], oldLine: i + 1, newLine: j + 1 });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      lines.push({ type: 'remove', content: a[i], oldLine: i + 1 });
      deletions += 1;
      i += 1;
    } else {
      lines.push({ type: 'add', content: b[j], newLine: j + 1 });
      additions += 1;
      j += 1;
    }
  }

  while (i < n) {
    lines.push({ type: 'remove', content: a[i], oldLine: i + 1 });
    deletions += 1;
    i += 1;
  }
  while (j < m) {
    lines.push({ type: 'add', content: b[j], newLine: j + 1 });
    additions += 1;
    j += 1;
  }

  return { lines, additions, deletions };
}
