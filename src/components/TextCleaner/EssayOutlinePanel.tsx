import React, { useState } from "react";
import { Button } from "@/components/ui/button";

interface EssayOutlinePanelProps {
  initialSubject?: string;
  initialType?: string;
  initialLength?: string;
  initialTone?: string;
}

export const EssayOutlinePanel: React.FC<EssayOutlinePanelProps> = ({
  initialSubject = "L'impact de l'intelligence artificielle sur l'éducation",
  initialType = "Essai argumentatif",
  initialLength = "medium",
  initialTone = "Académique neutre",
}) => {
  const [subject, setSubject] = useState(initialSubject);
  const [type, setType] = useState(initialType);
  const [length, setLength] = useState(initialLength);
  const [tone, setTone] = useState(initialTone);
  const [outline, setOutline] = useState<string[]>([]);

  const generateOutline = () => {
    const templates: Record<string, string[]> = {
      short: [
        "Introduction – contexte et problématique",
        "Argument 1 avec exemple",
        "Argument 2 avec données",
        "Conclusion – synthèse et perspectives",
      ],
      medium: [
        "Introduction – contexte, question de recherche",
        "Thèse et définition des termes clés",
        "Développement 1 – analyse théorique",
        "Développement 2 – étude de cas",
        "Développement 3 – contre-argument et réplique",
        "Conclusion – synthèse, limites, pistes de recherche futures",
      ],
      long: [
        "Introduction – contexte général, définition du problème, importance du sujet",
        "État de l’art – synthèse des travaux récents",
        "Cadre théorique – concepts et modèles pertinents",
        "Méthodologie – approche de recherche, collecte de données",
        "Résultats – présentation des findings principaux",
        "Discussion – interprétation, comparaison avec la littérature",
        "Conclusion – synthèse, contributions, perspectives d’avenir, questions ouvertes",
      ],
    };
    const key = length === "long" ? "long" : length === "short" ? "short" : "medium";
    const points = templates[key] || templates.medium;
    setOutline(points.map((p, i) => `${i + 1}. ${p}`));
  };

  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-border p-4 bg-card/50">
        <h2 className="font-medium mb-3">Générateur d’outline d’essai</h2>

        <div className="grid grid-cols-2 gap-3 mb-3">
          <label className="text-xs text-muted-foreground block">Sujet</label>
          <input
            value={subject}
            onChange={e => setSubject(e.target.value)}
            className="w-full rounded border p-2"
            placeholder="Ex: L’impact de l’IA sur l’éducation"
          />
        </div>

        <div className="grid grid-cols-2 gap-3 mb-3">
          <label className="text-xs text-muted-foreground block">Type</label>
          <select
            value={type}
            onChange={e => setType(e.target.value)}
            className="w-full rounded border p-2"
          >
            <option value="Essai argumentatif">Essai argumentatif</option>
            <option value="Dissertation">Dissertation</option>
            <option value="Revue de littérature">Revue de littérature</option>
            <option value="Étude de cas">Étude de cas</option>
            <option value="Rapport de recherche">Rapport de recherche</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-3">
          <label className="text-xs text-muted-foreground block">Longueur</label>
          <select
            value={length}
            onChange={e => setLength(e.target.value)}
            className="w-full rounded border p-2"
          >
            <option value="short">Court (~300 mots)</option>
            <option value="medium" selected>Moyen (~600 mots)</option>
            <option value="long">Long (~1000 mots)</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-3">
          <label className="text-xs text-muted-foreground block">Ton</label>
          <select
            value={tone}
            onChange={e => setTone(e.target.value)}
            className="w-full rounded border p-2"
          >
            <option value="Académique neutre">Académique neutre</option>
            <option value="Argumentatif">Argumentatif</option>
            <option value="Descriptif">Descriptif</option>
            <option value="Critique">Critique</option>
          </select>
        </div>

        <Button
          onClick={generateOutline}
          className="w-full mt-2"
          variant="outline"
        >
          Générer l’outline
        </Button>
      </div>

      {outline.length > 0 && (
        <div className="mt-4 p-3 rounded-lg border border-border bg-card/50">
          <h3 className="font-medium text-muted-foreground mb-2">Outline suggéré</h3>
          <ol className="list-decimal space-y-1 text-sm">
            {outline.map(item => (
              <li key={item}>{item}</li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
};
