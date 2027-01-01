// Pure utility functions for the Research workspace.
// Extracted from components so they can be unit-tested.

export function overlapScore(title: string, query: string): number {
  const qTokens = new Set(query.toLowerCase().split(/\s+/).filter((t) => t.length > 3));
  const tTokens = title.toLowerCase().split(/\s+/);
  if (qTokens.size === 0) return 0;
  let hit = 0;
  for (const t of tTokens) if (qTokens.has(t)) hit++;
  return Math.min(Math.round((hit / qTokens.size) * 100), 100);
}

// ---------- OLS ----------

function matMul(A: number[][], B: number[][]): number[][] {
  const r = A.length, c = B[0].length, k = B.length;
  const out: number[][] = Array.from({ length: r }, () => Array(c).fill(0));
  for (let i = 0; i < r; i++)
    for (let j = 0; j < c; j++)
      for (let t = 0; t < k; t++) out[i][j] += A[i][t] * B[t][j];
  return out;
}

function transpose(M: number[][]): number[][] {
  return M[0].map((_, j) => M.map((r) => r[j]));
}

function invert(M: number[][]): number[][] | null {
  const n = M.length;
  const aug = M.map((r, i) => [...r, ...Array(n).fill(0).map((_, j) => (i === j ? 1 : 0))]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(aug[r][col]) > Math.abs(aug[pivot][col])) pivot = r;
    if (Math.abs(aug[pivot][col]) < 1e-12) return null;
    [aug[col], aug[pivot]] = [aug[pivot], aug[col]];
    const pv = aug[col][col];
    for (let j = 0; j < 2 * n; j++) aug[col][j] /= pv;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = aug[r][col];
      for (let j = 0; j < 2 * n; j++) aug[r][j] -= f * aug[col][j];
    }
  }
  return aug.map((r) => r.slice(n));
}

export interface OlsResult {
  beta: number[];
  se: number[];
  r2: number;
  n: number;
}

export function olsRegression(X: number[][], y: number[]): OlsResult | null {
  const Xt = transpose(X);
  const XtX = matMul(Xt, X);
  const XtXinv = invert(XtX);
  if (!XtXinv) return null;
  const Xty = matMul(Xt, y.map((v) => [v]));
  const beta = matMul(XtXinv, Xty).map((r) => r[0]);
  const n = y.length;
  const k = beta.length;
  const resid = y.map((yi, i) => yi - X[i].reduce((s, xij, j) => s + xij * beta[j], 0));
  const sse = resid.reduce((s, r) => s + r * r, 0);
  const ybar = y.reduce((s, v) => s + v, 0) / n;
  const sst = y.reduce((s, v) => s + (v - ybar) ** 2, 0);
  const r2 = sst === 0 ? 1 : 1 - sse / sst;
  const sigma2 = sse / (n - k);
  const se = XtXinv.map((row, i) => Math.sqrt(sigma2 * row[i]));
  return { beta, se, r2, n };
}

// ---------- Wiki links ----------

export function extractWikiLinks(content: string): string[] {
  return (content.match(/\[\[([^\]]+)\]\]/g) || []).map((m) => m.slice(2, -2).trim());
}

export function detectBrokenWikiLinks(text: string): string[] {
  const wikiLinks = extractWikiLinks(text);
  const headings = new Set(
    (text.match(/^#{1,6}\s+(.+)$/gm) || []).map((h) => h.replace(/^#+\s+/, "").trim().toLowerCase())
  );
  return wikiLinks.filter((l) => !headings.has(l.toLowerCase()));
}

// ---------- Citations ----------

export function extractCitationKeys(text: string): string[] {
  const citeRegex = /\[@?([^\]]+)\]/g;
  const keys = new Set<string>();
  let m: RegExpExecArray | null;
  while ((m = citeRegex.exec(text)) !== null) {
    m[1].split(/[,;]/).forEach((k) => keys.add(k.trim().replace(/^@/, "")));
  }
  return [...keys];
}

export function extractRefKeys(refsText: string): string[] {
  const keys = new Set<string>();
  refsText.split(/\n/).forEach((line) => {
    const m = line.match(/^@\w+\{([^,]+),/);
    if (m) keys.add(m[1].trim());
  });
  return [...keys];
}

export function orphanCitations(cited: string[], refs: string[]): string[] {
  const refSet = new Set(refs);
  return cited.filter((k) => !refSet.has(k));
}

export function uncitedRefs(cited: string[], refs: string[]): string[] {
  const citeSet = new Set(cited);
  return refs.filter((k) => !citeSet.has(k));
}

// ---------- BibTeX ----------

export interface BibWork {
  title: string;
  author: string;
  year: number;
  doi: string;
  venue?: string;
}

export function toBibtex(w: BibWork): string {
  const key = `${(w.author.split(" ")[0] || "anon").toLowerCase()}${w.year}`;
  return `@article{${key},\n  title={${w.title || "Untitled"}},\n  author={${w.author || "Unknown"}},\n  year={${w.year}},\n  journal={${w.venue || "Unknown"}},\n  doi={${w.doi || ""}}\n}`;
}

export function parseBibtex(bib: string): { title: string; author: string; year: number; doi: string } | null {
  const m = bib.match(/@\w+\{[^,]+,(.*)\}/s);
  if (!m) return null;
  const fields = m[1].split(",");
  const obj: Record<string, string> = {};
  fields.forEach((f) => {
    const fm = f.match(/^\s*"?([^"\s,=]+)"?\s*=\s*(.+)/);
    if (fm) obj[fm[1].trim()] = fm[2].trim().replace(/^"|"$/g, "").replace(/[{}]/g, "");
  });
  return {
    title: obj.title || "",
    author: obj.author || "",
    year: obj.year ? parseInt(obj.year, 10) || 0 : 0,
    doi: obj.doi || "",
  };
}

// ---------- Word count ----------

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function countChars(text: string): number {
  return text.length;
}
