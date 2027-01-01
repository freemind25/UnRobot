import React, { useState, useMemo } from "react";
import { ShieldCheck, AlertTriangle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { extractCitationKeys, extractRefKeys, orphanCitations, uncitedRefs, detectBrokenWikiLinks, extractWikiLinks } from "@/lib/researchUtils";

export const AiAudit: React.FC = () => {
  const [text, setText] = useState("");
  const [refs, setRefs] = useState("");

  const audit = useMemo(() => {
    const citedKeys = extractCitationKeys(text);
    const refKeys = extractRefKeys(refs);
    const orphanCites = orphanCitations(citedKeys, refKeys);
    const uncited = uncitedRefs(citedKeys, refKeys);
    const wikiLinks = extractWikiLinks(text);
    const brokenWiki = detectBrokenWikiLinks(text);
    return { citedKeys, refKeys, orphanCites, uncitedRefs: uncited, wikiLinks, brokenWiki };
  }, [text, refs]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="space-y-2">
        <label className="text-xs font-medium text-muted-foreground">Texte du manuscrit</label>
        <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Collez votre texte avec citations [@key]…" className="min-h-[240px] text-sm" />
      </div>
      <div className="space-y-2">
        <label className="text-xs font-medium text-muted-foreground">Références (BibTeX)</label>
        <Textarea value={refs} onChange={(e) => setRefs(e.target.value)} placeholder="@article{key, ...}" className="min-h-[240px] font-mono text-sm" />
      </div>
      <div className="lg:col-span-2 space-y-3">
        <Button size="sm" variant="default" onClick={() => toast.success("Audit terminé")}>
          <ShieldCheck className="w-3.5 h-3.5" /> Lancer l'audit
        </Button>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <AuditCard
            title="Citations orphelines"
            items={audit.orphanCites}
            ok={audit.orphanCites.length === 0}
            okMsg="Aucune citation orpheline"
            badMsg="Cité mais absent des références"
          />
          <AuditCard
            title="Références non citées"
            items={audit.uncitedRefs}
            ok={audit.uncitedRefs.length === 0}
            okMsg="Toutes les références sont citées"
            badMsg="Dans les références mais non cité"
          />
          <AuditCard
            title="Liens wiki cassés"
            items={audit.brokenWiki}
            ok={audit.brokenWiki.length === 0}
            okMsg={audit.wikiLinks.length === 0 ? "Aucun lien wiki" : `${audit.wikiLinks.length} lien(s), tous valides`}
            badMsg="Lien sans titre de section correspondant"
          />
        </div>
        <div className="text-xs text-muted-foreground space-y-1">
          <p>Citations détectées: {audit.citedKeys.length} · Références: {audit.refKeys.length}</p>
        </div>
      </div>
    </div>
  );
};

const AuditCard: React.FC<{ title: string; items: string[]; ok: boolean; okMsg: string; badMsg: string }> = ({ title, items, ok, okMsg, badMsg }) => (
  <div className={`rounded-lg border p-3 ${ok ? "border-emerald-500/30 bg-emerald-500/5" : "border-amber-500/30 bg-amber-500/5"}`}>
    <div className="flex items-center gap-2 mb-1">
      {ok ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <AlertTriangle className="w-4 h-4 text-amber-500" />}
      <span className="text-xs font-medium font-machine text-foreground">{title}</span>
    </div>
    {ok ? (
      <p className="text-xs text-muted-foreground">{okMsg}</p>
    ) : (
      <>
        <p className="text-xs text-muted-foreground mb-1">{badMsg}</p>
        <div className="flex flex-wrap gap-1">
          {items.map((it) => (
            <span key={it} className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-amber-500/10 text-amber-700">{it}</span>
          ))}
        </div>
      </>
    )}
  </div>
);

export default AiAudit;
