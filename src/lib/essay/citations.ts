// Phase 3 : citations (6 styles) + générateur d'essai + Crossref optionnel
// ════════════════════════════════════════════════════════════════

export interface Source {
  author: string;
  year: string | number;
  title: string;
  container?: string;
  publisher?: string;
  doi?: string;
  url?: string;
  type?: string;
}

export const STYLES = ["APA", "MLA", "Chicago", "Harvard", "IEEE", "Vancouver"] as const;
export type Style = (typeof STYLES)[number];

export function formatCitation(src: Source, style: Style): string {
  const a = src.author, y = src.year, ti = src.title;
  const c = src.container || src.publisher || "n.p.";
  const doi = src.doi ? ` https://doi.org/${src.doi}` : "";
  switch (style) {
    case "APA": return `${a} (${y}). ${ti}. ${c}.${doi}`;
    case "MLA": return `${a}. “${ti}.” ${c}, ${y}.${doi}`;
    case "Chicago": return `${a}. ${y}. “${ti}.” ${c}.${doi}`;
    case "Harvard": return `${a} (${y}) ‘${ti}’, ${c}.${doi}`;
    case "IEEE": return `[${y}] ${a}, “${ti},” ${c}.${doi}`;
    case "Vancouver": return `${a}. ${ti}. ${c}; ${y}.${doi}`;
  }
}

export function formatAllStyles(src: Source): Record<Style, string> {
  return Object.fromEntries(STYLES.map((s) => [s, formatCitation(src, s)])) as Record<Style, string>;
}

const TYPE_FR: Record<string, string> = {
  "journal-article": "Article de revue",
  "book-chapter": "Chapitre de livre",
  book: "Livre",
  "proceedings-article": "Article de conférence",
  report: "Rapport",
  "posted-content": "Prépublication",
  "peer-review": "Évaluation par les pairs",
  component: "Composant",
  dataset: "Jeu de données",
};

export function crossrefToSource(item: any): Source & { typeFR: string } {
  const authors = Array.isArray(item.author) && item.author.length
    ? item.author.map((a: any) => [a.family, a.given].filter(Boolean).join(", ")).join(" & ")
    : "Auteur inconnu";
  const year = item.issued?.["date-parts"]?.[0]?.[0] ?? "s.d.";
  const title = Array.isArray(item.title) && item.title[0] ? item.title[0] : "Titre inconnu";
  const container = Array.isArray(item["container-title"]) && item["container-title"][0]
    ? item["container-title"][0]
    : (item.publisher ?? "");
  return {
    author: authors,
    year: String(year),
    title,
    container,
    publisher: item.publisher ?? "",
    doi: item.DOI ?? undefined,
    url: item.URL ?? undefined,
    type: item.type ?? "",
    typeFR: TYPE_FR[item.type] ?? "Autre",
  };
}

// Cache mémoire 15 min (polite pool Crossref).
const _crossrefCache = new Map<string, { at: number; data: (Source & { typeFR: string })[] }>();
const CROSSREF_TTL = 15 * 60 * 1000;

export async function searchWorks(query: string, rows = 5): Promise<(Source & { typeFR: string })[]> {
  const q = query.trim().slice(0, 200);
  if (!q) return [];
  const key = `${q}::${rows}`;
  const hit = _crossrefCache.get(key);
  if (hit && Date.now() - hit.at < CROSSREF_TTL) return hit.data;

  const url = `https://api.crossref.org/works?query.bibliographic=${encodeURIComponent(q)}&rows=${rows}` +
    `&select=DOI,title,author,issued,container-title,publisher,type,URL`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "EssayLab/1.0 (educational; mailto:essaylab@example.org)", Accept: "application/json" },
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`Crossref HTTP ${res.status}`);
    const json: any = await res.json();
    const items = json?.message?.items ?? [];
    const data = items.map(crossrefToSource).filter((s: Source) => s.title !== "Titre inconnu");
    _crossrefCache.set(key, { at: Date.now(), data });
    return data;
  } finally {
    clearTimeout(timer);
  }
}

