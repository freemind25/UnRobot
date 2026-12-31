import React, { useState, useMemo } from "react";
import { Network, Plus, Trash2, Link as LinkIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { extractWikiLinks } from "@/lib/researchUtils";

interface Note {
  id: string;
  title: string;
  content: string;
  links: string[];
}

const STORAGE_KEY = "unrobot:notes";

const extractLinks = extractWikiLinks;

export const NotesGraph: React.FC = () => {
  const [notes, setNotes] = useState<Note[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [activeId, setActiveId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");

  const save = (updated: Note[]) => {
    setNotes(updated);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {}
  };

  const createNote = () => {
    const n: Note = { id: crypto.randomUUID(), title: title || "Sans titre", content: "", links: [] };
    save([...notes, n]);
    setTitle("");
    setActiveId(n.id);
    setContent("");
  };

  const updateContent = (val: string) => {
    setContent(val);
    if (activeId) {
      const links = extractLinks(val);
      save(notes.map((n) => (n.id === activeId ? { ...n, content: val, links } : n)));
    }
  };

  const activeNote = notes.find((n) => n.id === activeId);

  const backlinks = useMemo(() => {
    if (!activeNote) return [];
    return notes.filter((n) => n.id !== activeNote.id && n.links.includes(activeNote.title));
  }, [notes, activeNote]);

  // Build graph nodes/edges
  const graphNodes = useMemo(() => notes.map((n, i) => ({ ...n, x: 100 + (i % 5) * 120, y: 80 + Math.floor(i / 5) * 100 })), [notes]);
  const graphEdges = useMemo(() => {
    const edges: { from: string; to: string }[] = [];
    notes.forEach((n) => {
      n.links.forEach((l) => {
        const target = notes.find((x) => x.title === l);
        if (target) edges.push({ from: n.id, to: target.id });
      });
    });
    return edges;
  }, [notes]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Notes list + editor */}
      <div className="space-y-3">
        <div className="flex gap-2">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Titre de la note" className="flex-1" />
          <Button size="sm" onClick={createNote}>
            <Plus className="w-4 h-4" /> Nouvelle
          </Button>
        </div>
        <div className="flex gap-2 flex-wrap">
          {notes.map((n) => (
            <button
              key={n.id}
              onClick={() => { setActiveId(n.id); setContent(n.content); }}
              className={`px-2 py-1 rounded-md text-xs font-machine border ${activeId === n.id ? "bg-signal/10 text-signal border-signal/30" : "bg-card/80 text-muted-foreground border-border"}`}
            >
              {n.title}
            </button>
          ))}
        </div>
        {activeNote && (
          <div className="space-y-2">
            <Textarea
              value={content}
              onChange={(e) => updateContent(e.target.value)}
              placeholder="Contenu… utilisez [[Titre]] pour lier."
              className="min-h-[200px] text-sm"
            />
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <LinkIcon className="w-3.5 h-3.5" />
              Liens: {activeNote.links.join(", ") || "aucun"}
            </div>
            {backlinks.length > 0 && (
              <div className="text-xs text-muted-foreground">
                Backlinks: {backlinks.map((b) => b.title).join(", ")}
              </div>
            )}
            <Button size="sm" variant="ghost" onClick={() => {
              save(notes.filter((n) => n.id !== activeId));
              setActiveId(null);
              setContent("");
              toast.success("Note supprimée");
            }} className="text-destructive">
              <Trash2 className="w-3.5 h-3.5" /> Supprimer
            </Button>
          </div>
        )}
      </div>

      {/* Graph */}
      <div className="rounded-lg border border-border bg-card/80 p-4">
        <p className="text-xs font-machine text-muted-foreground mb-2">
          Graphe de connaissances — {notes.length} nœuds, {graphEdges.length} liens
        </p>
        <svg width="100%" height="320" viewBox="0 0 700 400" className="bg-background/40 rounded">
          {graphEdges.map((e, i) => {
            const from = graphNodes.find((n) => n.id === e.from);
            const to = graphNodes.find((n) => n.id === e.to);
            if (!from || !to) return null;
            return <line key={i} x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="currentColor" strokeOpacity="0.3" strokeWidth="1.5" />;
          })}
          {graphNodes.map((n) => (
            <g key={n.id} onClick={() => { setActiveId(n.id); setContent(n.content); }} style={{ cursor: "pointer" }}>
              <circle cx={n.x} cy={n.y} r="18" fill="var(--color-signal)" fillOpacity="0.15" stroke="var(--color-signal)" strokeWidth="1.5" />
              <text x={n.x} y={n.y + 4} textAnchor="middle" fontSize="9" fill="currentColor" className="font-machine">
                {n.title.slice(0, 10)}
              </text>
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
};

export default NotesGraph;
