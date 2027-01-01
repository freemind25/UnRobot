import React, { useState } from "react";
import { Search, Download, ExternalLink, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { overlapScore, toBibtex as toBibtexUtil } from "@/lib/researchUtils";

interface Work {
  id: string;
  title: string;
  author: string;
  year: number;
  venue: string;
  doi: string;
  abstract: string;
  citedBy: number;
  overlap: number;
}



export const OpenAlexSearch: React.FC = () => {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Work[]>([]);
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState<Set<string>>(new Set());

  const search = async () => {
    if (!query.trim()) return;
    setLoading(true);
    try {
      const url = `https://api.openalex.org/works?search=${encodeURIComponent(query)}&per_page=12&select=id,title,authorships,publication_year,primary_location,doi,abstract_inverted_index,cited_by_count`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const works: Work[] = (data.results || []).map((r: any) => {
        const author = r.authorships?.[0]?.author?.display_name || "Unknown";
        const venue = r.primary_location?.source?.display_name || "Unknown venue";
        const abstract = r.abstract_inverted_index
          ? Object.keys(r.abstract_inverted_index).slice(0, 40).join(" ")
          : "";
        return {
          id: r.id,
          title: r.title || "Untitled",
          author,
          year: r.publication_year || 0,
          venue,
          doi: r.doi || "",
          abstract,
          citedBy: r.cited_by_count || 0,
          overlap: overlapScore(r.title || "", query),
        };
      });
      setResults(works);
      if (works.length === 0) toast.info("Aucun résultat");
    } catch (e) {
      toast.error("Erreur de recherche OpenAlex");
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const save = (w: Work) => {
    try {
      const key = "unrobot:refs";
      const raw = localStorage.getItem(key);
      const list = raw ? JSON.parse(raw) : [];
      const bibtex = toBibtexUtil({ title: w.title, author: w.author, year: w.year, doi: w.doi, venue: w.venue });
      const refKey = `${(w.author.split(" ")[0] || "anon").toLowerCase()}${w.year}`;
      list.push({
        id: w.id,
        key: refKey,
        title: w.title,
        author: w.author,
        year: w.year,
        doi: w.doi,
        bibtex,
        savedAt: Date.now(),
      });
      localStorage.setItem(key, JSON.stringify(list));
      setSaved((prev) => new Set(prev).add(w.id));
      toast.success("Sauvegardé dans les références");
    } catch {
      toast.error("Erreur de sauvegarde");
    }
  };

  const copyBibtex = async (w: Work) => {
    try {
      await navigator.clipboard.writeText(toBibtexUtil({ title: w.title, author: w.author, year: w.year, doi: w.doi, venue: w.venue }));
      toast.success("BibTeX copié");
    } catch {
      toast.error("Impossible de copier");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="ex: urban trees heat exposure, minimum wage…"
          onKeyDown={(e) => e.key === "Enter" && search()}
          className="flex-1"
        />
        <Button onClick={search} disabled={loading}>
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
          Rechercher
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Recherche live sur OpenAlex (250M+ travaux). Overlap Radar = chevauchement avec la requête.
      </p>

      <div className="space-y-3">
        {results.map((w) => (
          <div key={w.id} className="rounded-lg border border-border bg-card/80 p-4 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-semibold text-foreground leading-tight">{w.title}</h3>
                <p className="text-xs text-muted-foreground mt-1">
                  {w.author} · {w.year} · {w.venue}
                </p>
              </div>
              <span className="shrink-0 px-2 py-0.5 rounded text-[10px] font-mono bg-signal/10 text-signal border border-signal/20">
                Overlap {w.overlap}%
              </span>
            </div>
            {w.abstract && (
              <p className="text-xs text-foreground/70 line-clamp-2">{w.abstract}…</p>
            )}
            <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
              <span>Cité {w.citedBy}×</span>
              {w.doi && (
                <a href={`https://doi.org/${w.doi}`} target="_blank" rel="noreferrer" className="text-signal hover:underline flex items-center gap-1">
                  DOI <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
            <div className="flex gap-2 pt-1">
              <Button size="sm" variant="outline" onClick={() => save(w)} disabled={saved.has(w.id)}>
                {saved.has(w.id) ? "Sauvegardé" : "Sauvegarder"}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => copyBibtex(w)}>
                <Download className="w-3.5 h-3.5" /> BibTeX
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default OpenAlexSearch;
