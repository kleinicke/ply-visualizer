// Adapted from @deivse's smartAbbreviate in PR #16.
const ELLIPSIS = '…';

export function tokenize(name: string): string[] {
  // Decimals stay whole: 0.01 vs 0.05 must not become "01" vs "05".
  return name.match(/[\p{L}\p{M}]+|[0-9]+(?:\.[0-9]+)*|[^\p{L}\p{M}0-9]/gu) ?? [];
}

function lcs(a: string[], b: string[]): string[] {
  const n = a.length;
  const m = b.length;
  const dp: Uint16Array[] = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const out: string[] = [];
  for (let i = 0, j = 0; i < n && j < m;) {
    if (a[i] === b[j]) {
      out.push(a[i]);
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i++;
    } else {
      j++;
    }
  }
  return out;
}

/** Marks which tokens of `tokens` align with the common sequence. */
function alignCommon(tokens: string[], common: string[]): boolean[] {
  // common is already a subsequence of each row. Walk it once.
  let at = 0;
  return tokens.map(token => {
    if (token !== common[at]) {
      return false;
    }
    at++;
    return true;
  });
}

export function smartAbbreviate(names: readonly string[], minRun = 3): string[] {
  if (names.length < 2) {
    return [...names];
  }
  if (names.some(name => name.length > 4096)) {
    return [...names];
  }
  const tokenized = names.map(tokenize);
  // A generated path can contain thousands of punctuation tokens. Bound
  // both the largest temporary LCS matrix and work across the whole list.
  if (tokenized.some(row => row.length > 256)) {
    return [...names];
  }
  let budget = 1_000_000;
  let common = tokenized[0];
  for (let i = 1; i < tokenized.length && common.length; i++) {
    budget -= common.length * tokenized[i].length;
    if (budget < 0) {
      return [...names];
    }
    common = lcs(common, tokenized[i]);
  }
  if (!common.length) {
    return [...names];
  }
  const labels = tokenized.map((tokens, index) => {
    const marks = alignCommon(tokens, common);
    // key=value: when the value differs, the key is what makes it readable,
    // so keep "noise=" in front of "0.01" even though every name has it.
    for (let i = 1; i + 1 < tokens.length; i++) {
      if (tokens[i] === '=' && marks[i] && !marks[i + 1]) {
        marks[i] = false;
        if (marks[i - 1] && /^[\p{L}\p{N}]/u.test(tokens[i - 1])) {
          marks[i - 1] = false;
        }
      }
    }
    let out = '';
    for (let i = 0; i < tokens.length;) {
      if (!marks[i]) {
        out += tokens[i++];
        continue;
      }
      let j = i;
      let run = '';
      while (j < tokens.length && marks[j]) {
        run += tokens[j++];
      }
      const trailing = j === tokens.length;
      if (trailing && /^\.[A-Za-z0-9]+$/.test(run)) {
        // just the extension
      } else if (run.length < minRun) {
        out += run;
      } else if (!out.endsWith(ELLIPSIS)) {
        out += ELLIPSIS;
      }
      i = j;
    }
    // Identical names (or nothing distinctive) keep their full form.
    return out.replace(new RegExp(ELLIPSIS, 'g'), '').trim() ? out : names[index];
  });
  // Ambiguous labels are worse than truncated originals.
  const source = new Map<string, string>();
  for (const [i, label] of labels.entries()) {
    if (source.has(label) && source.get(label) !== names[i]) {
      return [...names];
    }
    source.set(label, names[i]);
  }
  return labels;
}
