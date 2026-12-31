import React, { useState } from "react";
import { FileText, Plus, Download, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

interface Section {
  id: string;
  title: string;
  content: string;
}

const STORAGE_KEY = "unrobot:manuscript";

export const ManuscriptEditor: React.FC = () => {
  const [sections, setSections] = useState<Section[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [{ id: crypto.randomUUID(), title: "Introduction", content: "" }];
    } catch {
      return [{ id: crypto.randomUUID(), title: "Introduction", content: "" }];
    }
  });
  const [activeId, setActiveId] = useState<string>(sections[0]?.id || "");

  const save = (updated: Section[]) => {
    setSections(updated);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(updated)); } catch {}
  };

  const active = sections.find((s) => s.id === activeId);

  const addSection = () => {
    const s: Section = { id: crypto.randomUUID(), title: `Section ${sections.length + 1}`, content: "" };
    save([...sections, s]);
    setActiveId(s.id);
  };

  const updateContent = (val: string) => {
    save(sections.map((s) => (s.id === activeId ? { ...s, content: val } : s)));
  };

  const updateTitle = (val: string) => {
    save(sections.map((s) => (s.id === activeId ? { ...s, title: val } : s)));
  };

  const removeSection = (id: string) => {
    const next = sections.filter((s) => s.id !== id);
    save(next);
    if (activeId === id) setActiveId(next[0]?.id || "");
  };

  const exportMd = () => {
    const md = sections.map((s) => `# ${s.title}\n\n${s.content}`).join("\n\n---\n\n");
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "manuscript.md"; a.click();
    URL.revokeObjectURL(url);
    toast.success("Export .md");
  };

  const exportTex = () => {
    const tex = sections.map((s) => `\\section{${s.title}}\n\n${s.content}`).join("\n\n");
    const full = `\\documentclass{article}\n\\begin{document}\n${tex}\n\\end{document}`;
    const blob = new Blob([full], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "manuscript.tex"; a.click();
    URL.revokeObjectURL(url);
    toast.success("Export .tex");
  };

  const exportPdf = () => {
    window.print();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
      {/* Sidebar sections */}
      <div className="space-y-2">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-medium font-machine text-foreground">Sections</h3>
          <Button size="sm" variant="ghost" onClick={addSection}>
            <Plus className="w-3.5 h-3.5" />
          </Button>
        </div>
        {sections.map((s) => (
          <div key={s.id} className="flex items-center gap-1">
            <button
              onClick={() => setActiveId(s.id)}
              className={`flex-1 text-left px-2 py-1.5 rounded-md text-xs font-machine truncate ${activeId === s.id ? "bg-signal/10 text-signal" : "text-muted-foreground hover:text-foreground"}`}
            >
              {s.title || "Sans titre"}
            </button>
            <button onClick={() => removeSection(s.id)} className="p-1 text-muted-foreground hover:text-destructive">
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        ))}
        <div className="flex gap-1 pt-2">
          <Button size="sm" variant="outline" onClick={exportMd} className="flex-1 text-xs">
            <Download className="w-3 h-3" /> .md
          </Button>
          <Button size="sm" variant="outline" onClick={exportTex} className="flex-1 text-xs">
            <Download className="w-3 h-3" /> .tex
          </Button>
          <Button size="sm" variant="outline" onClick={exportPdf} className="flex-1 text-xs">
            <Download className="w-3 h-3" /> PDF
          </Button>
        </div>
      </div>

      {/* Editor */}
      <div className="lg:col-span-3 space-y-2">
        {active ? (
          <>
            <Input value={active.title} onChange={(e) => updateTitle(e.target.value)} className="font-machine text-sm" />
            <Textarea
              value={active.content}
              onChange={(e) => updateContent(e.target.value)}
              placeholder="Rédigez votre section… utilisez [@key] pour citer."
              className="min-h-[400px] text-sm"
            />
            <p className="text-xs text-muted-foreground">
              {active.content.split(/\s+/).filter(Boolean).length} mots · {active.content.length} caractères
            </p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Sélectionnez une section.</p>
        )}
      </div>
    </div>
  );
};

export default ManuscriptEditor;
