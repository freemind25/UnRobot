import React, { useState, useEffect } from "react";
import { Download, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

interface Ref {
  id: string;
  key: string;
  title: string;
  author: string;
  year: number;
  doi: string;
  bibtex: string;
}

interface CrossrefItem {
  title: string;
  author: string;
  year: number;
  doi: string;
  journal: string;
}

function toRef(item: CrossrefItem): Ref {
  const key = `${(item.author.split(" ")[0] || "anon").toLowerCase()}${item.year}`;
  return {
    id: crypto.randomUUID(),
    key,
    title: item.title,
    author: item.author,
    year: item.year,
    doi: item.doi,
    bibtex: `@article{${key},\n  title={${item.title || "Untitled"}},\n  author={${item.author || "Unknown"}},\n  year=${item.year},\n  journal={${item.journal || "Unknown"}},\n  doi=${item.doi}\n}`,
  };
}

function parseCrossrefItem(i: any): CrossrefItem {
  const title = i.title?.[0] || "";
  const author = (i.author || []).map((a: any) => `${a.given || ""} ${a.family || ""}`.trim()).join(" and ") || "";
  const year = i["published-print"]?.date?.[0]?.year || i["published-online"]?.date?.[0]?.year || new Date().getFullYear();
  const doi = i.DOI || "";
  const journal = i["container-title"]?.[0] || "";
  return { title, author, year, doi, journal };
}

export const ReferenceManager: React.FC = () => {
  const [refs, setRefs] = useState<Ref[]>([]);
  const [newTitle, setNewTitle] = useState("");
  const [newAuthor, setNewAuthor] = useState("");
  const [newYear, setNewYear] = useState("");
  const [newDoi, setNewDoi] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<CrossrefItem[]>([]);
  const [searching, setSearching] = useState(false);

  // Load saved refs from localStorage
  const loadSaved = () => {
    try {
      const raw = localStorage.getItem("unrobot:refs");
      if (raw) {
        const parsed = JSON.parse(raw);
        const normalized: Ref[] = (Array.isArray(parsed) ? parsed : []).map((r: any) => {
          if (r && r.bibtex) return r as Ref;
          // Migrate legacy entries (e.g. saved from OpenAlexSearch before fix)
          const title = r?.title || "";
          const author = r?.author || "";
          const year = r?.year || new Date().getFullYear();
          const doi = r?.doi || "";
          const venue = r?.venue || "Unknown";
          const key = `${(author.split(" ")[0] || "anon").toLowerCase()}${year}`;
          return {
            id: r?.id || crypto.randomUUID(),
            key,
            title,
            author,
            year,
            doi,
            bibtex: `@article{${key},\n  title={${title || "Untitled"}}},\n  author={${author || "Unknown"}}},\n  year=${year},\n  journal={${venue}},\n  doi=${doi}\n}`,
          };
        });
        setRefs(normalized);
      }
    } catch {}
  };

  useEffect(() => loadSaved(), []);
  useEffect(() => {
    try { localStorage.setItem("unrobot:refs", JSON.stringify(refs)); } catch {}
  }, [refs]);

  const search = async () => {
    if (!searchQuery.trim()) return;
    setSearching(true);
    setSearchResults([]);
    try {
      const isDoi = /10\.\d{4,}\//.test(searchQuery);
      let url: string;
      if (isDoi) {
        url = `https://api.crossref.org/works/${encodeURIComponent(searchQuery.trim())}`;
      } else {
        url = `https://api.crossref.org/works?query=${encodeURIComponent(searchQuery.trim())}&rows=8`;
      }
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const items = isDoi ? [data.message] : (data.message?.items || []);
      const parsed = items.map(parseCrossrefItem);
      setSearchResults(parsed);
      if (parsed.length === 0) toast.info("Aucun résultat");
    } catch (e) {
      console.error(e);
      toast.error("Erreur de recherche Crossref");
    } finally {
      setSearching(false);
    }
  };

  const addRef = (item: CrossrefItem) => {
    if (refs.some((r) => r.doi && r.doi === item.doi)) {
      toast.info("Déjà dans les références");
      return;
    }
    const newRef = toRef(item);
    setRefs((prev) => [...prev, newRef]);
    toast.success("Référence ajoutée");
  };

  return (
    <div className="space-y-4">
      {/* Saved references */}

      <div className="rounded-lg border border-border bg-card/80 p-4 space-y-3">
        <h3 className="text-sm font-medium font-machine text-foreground mb-2">Références sauvegardées</h3>
        {refs.length === 0 ? (
          <p className="text-xs text-muted-foreground">Aucune référence sauvegardée.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {refs.map((r) => (
              <div key={r.id} className="p-3 rounded-md border border-border bg-card/50 text-xs font-mono">
                <pre className="whitespace-pre-wrap">{r.bibtex}</pre>
                <div className="mt-1 flex gap-2">
                  <Button size="sm" variant="ghost" onClick={() => navigator.clipboard.writeText(r.bibtex)} className="text-xs">
                    <Download className="w-3 h-3" /> BibTeX
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setRefs((p) => p.filter((x) => x.id !== r.id))} className="text-xs text-destructive">
                    <Trash2 className="w-3 h-3" /> Suppr
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
        <Button size="sm" variant="outline" onClick={() => setRefs([])} className="text-xs w-full">
          Tout effacer
        </Button>
      </div>

      {/* Add manually */}

      <div className="rounded-lg border border-border bg-card/80 p-4 space-y-3">
        <h3 className="text-sm font-medium font-machine text-foreground mb-2">Ajouter manuellement</h3>
        <Input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Titre" className="font-mono text-sm" />
        <Input value={newAuthor} onChange={(e) => setNewAuthor(e.target.value)} placeholder="Auteur(s)" className="font-mono text-sm" />
        <Input value={newYear} onChange={(e) => setNewYear(e.target.value)} placeholder="Année" className="font-mono text-sm" />
        <Input value={newDoi} onChange={(e) => setNewDoi(e.target.value)} placeholder="DOI (optionnel)" className="font-mono text-sm" />
        <Button size="sm" variant="default" onClick={() => {
          if (!newTitle.trim()) return toast.error("Titre requis");
          const key = `${newAuthor.split(" ")[0] || "anon"}${newYear || ""}`;
          const newRef: Ref = {
            id: crypto.randomUUID(),
            key,
            title: newTitle,
            author: newAuthor,
            year: parseInt(newYear) || new Date().getFullYear(),
            doi: newDoi || "",
            bibtex: `@article{${key},\n  title={${newTitle || "Untitled"}},\n  author={${newAuthor || "Unknown"}},\n  year=${parseInt(newYear) || new Date().getFullYear()},\n  doi=${newDoi || ""}\n}`,
          };
          setRefs((prev) => [...prev, newRef]);
          toast.success("Référence ajoutée manuellement");
          setNewTitle(""); setNewAuthor(""); setNewYear(""); setNewDoi("");
        }}>
          Ajouter
        </Button>
      </div>

      {/* Search via Crossref */}

      <div className="rounded-lg border border-border bg-card/80 p-4 space-y-3">
        <h3 className="text-sm font-medium font-machine text-foreground mb-2">Recherche Crossref</h3>
        <div className="flex gap-2">
          <Input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="DOI ou titre…" className="font-mono text-sm flex-1" onKeyDown={(e) => e.key === "Enter" && search()} />
          <Button size="sm" variant="default" disabled={searching} onClick={search}>
            {searching ? "Recherche…" : "Chercher"}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground mt-1">Entrez un DOI ou un titre de paper. Résultats de Crossref.</p>

        {searchResults.length > 0 && (
          <div className="space-y-2 mt-3">
            {searchResults.map((item, idx) => (
              <div key={idx} className="p-3 rounded-md border border-border bg-card/50 text-xs">
                <h4 className="font-medium text-foreground text-sm leading-tight">{item.title || "Sans titre"}</h4>
                <p className="text-muted-foreground mt-1">
                  {item.author || "Auteur inconnu"} · {item.year} · {item.journal || "Revue inconnue"}
                </p>
                {item.doi && (
                  <a href={`https://doi.org/${item.doi}`} target="_blank" rel="noreferrer" className="text-signal hover:underline text-[10px]">
                    {item.doi}
                  </a>
                )}
                <div className="mt-2">
                  <Button size="sm" variant="outline" onClick={() => addRef(item)} className="text-xs">
                    + Ajouter
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default ReferenceManager;
