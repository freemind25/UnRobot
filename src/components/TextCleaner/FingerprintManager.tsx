import React, { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogHeader, DialogBody } from "@/components/ui/dialog";
import { fingerprintDB, type StoredFingerprint } from "@/lib/fingerprintDB";
import {
  Fingerprint,
  Save,
  Trash2,
  Database,
  Clock,
  Tag,
} from "lucide-react";

interface FingerprintManagerProps {
  currentFingerprint?: {
    sentenceLength: number;
    vocabularyDensity: number;
    connectorRate: number;
    repetitionRate: number;
    complexity: number;
    personalMarkers: number;
  } | null;
  onProfileSelect?: (fp: StoredFingerprint) => void;
}

const LANGUAGE_LABELS: Record<string, string> = {
  fr: "FR",
  en: "EN",
  mixte: "Mixte",
};

const LANGUAGE_VARIANT: Record<string, "signal" | "ambre" | "outline"> = {
  fr: "signal",
  en: "ambre",
  mixte: "outline",
};

function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
  } catch {
    return iso;
  }
}

export const FingerprintManager: React.FC<FingerprintManagerProps> = ({
  currentFingerprint,
  onProfileSelect,
}) => {
  const [fingerprints, setFingerprints] = useState<StoredFingerprint[]>([]);
  const [stats, setStats] = useState<{ total: number; languages: Record<string, number>; avgSentenceLength: number }>({
    total: 0,
    languages: {},
    avgSentenceLength: 0,
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [language, setLanguage] = useState<"fr" | "en" | "mixte">("fr");

  // Load fingerprints and stats on mount
  const loadData = useCallback(async () => {
    const [fps, s] = await Promise.all([fingerprintDB.getAll(), fingerprintDB.getStats()]);
    setFingerprints(fps);
    setStats(s);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // ── Save handler ──────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!currentFingerprint) {
      toast.error("Aucune empreinte linguistique à sauvegarder");
      return;
    }
    if (!label.trim()) {
      toast.error("Veuillez saisir un nom pour ce profil");
      return;
    }
    try {
      const tags = tagsInput
        .split(",")
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean);
      await fingerprintDB.save({
        label: label.trim(),
        tags,
        language,
        fingerprint: { ...currentFingerprint },
        textLength: 0,
        sentenceCount: 0,
      });
      toast.success("Empreinte sauvegardée");
      setSaveDialogOpen(false);
      setLabel("");
      setTagsInput("");
      setLanguage("fr");
      loadData();
    } catch {
      toast.error("Erreur lors de la sauvegarde");
    }
  };

  // ── Delete handler ────────────────────────────────────────────────────
  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await fingerprintDB.delete(id);
    if (selectedId === id) setSelectedId(null);
    toast.success("Empreinte supprimée");
    loadData();
  };

  // ── Select handler ────────────────────────────────────────────────────
  const handleSelect = (fp: StoredFingerprint) => {
    setSelectedId(fp.id);
    onProfileSelect?.(fp);
  };

  return (
    <div className="space-y-3 p-4 rounded-lg border border-border bg-card/50">
      {/* ── Header ──────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-signal" />
          <span className="text-sm font-medium font-machine">Empreintes sauvegardées</span>
        </div>
        <Button
          size="sm"
          variant="outline"
          disabled={!currentFingerprint}
          onClick={() => setSaveDialogOpen(true)}
        >
          <Save className="w-3.5 h-3.5" />
          <span className="font-machine">Sauvegarder</span>
        </Button>
      </div>

      {/* ── List ────────────────────────────────────────────────────── */}
      {fingerprints.length === 0 ? (
        <div className="py-8 text-center">
          <Fingerprint className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" />
          <p className="text-xs text-muted-foreground font-human">
            Aucune empreinte sauvegardée.
            <br />
            Analysez un texte puis cliquez sur « Sauvegarder ».
          </p>
        </div>
      ) : (
        <div className="max-h-96 overflow-y-auto space-y-1.5 pr-1">
          {fingerprints.map((fp) => (
            <button
              key={fp.id}
              onClick={() => handleSelect(fp)}
              className={`
                w-full text-left rounded-md border px-3 py-2.5 transition-colors duration-150
                ${
                  selectedId === fp.id
                    ? "border-signal/60 bg-signal/10"
                    : "border-border bg-background/40 hover:bg-accent/50 hover:border-border"
                }
              `}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium font-machine truncate">{fp.label}</span>
                    <Badge variant={LANGUAGE_VARIANT[fp.language] ?? "outline"} className="shrink-0">
                      {LANGUAGE_LABELS[fp.language] ?? fp.language}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatDate(fp.createdAt)}
                    </span>
                    {fp.tags.length > 0 && (
                      <span className="flex items-center gap-1">
                        <Tag className="w-3 h-3" />
                        {fp.tags.slice(0, 3).join(", ")}
                        {fp.tags.length > 3 && ` +${fp.tags.length - 3}`}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  onClick={(e) => handleDelete(fp.id, e)}
                  className="p-1 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors shrink-0"
                  aria-label={`Supprimer ${fp.label}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* ── Stats footer ────────────────────────────────────────────── */}
      {stats.total > 0 && (
        <div className="flex items-center justify-between text-xs text-muted-foreground border-t border-border pt-2">
          <span className="font-machine">
            {stats.total} empreinte{stats.total > 1 ? "s" : ""}
          </span>
          <div className="flex items-center gap-2">
            {Object.entries(stats.languages).map(([lang, count]) => (
              <Badge key={lang} variant={LANGUAGE_VARIANT[lang] ?? "outline"} className="text-[10px] px-1.5 py-0">
                {LANGUAGE_LABELS[lang] ?? lang} ({count})
              </Badge>
            ))}
            <span className="ml-1">
              moy. {stats.avgSentenceLength} mots/phrase
            </span>
          </div>
        </div>
      )}

      {/* ── Save Dialog ─────────────────────────────────────────────── */}
      <Dialog open={saveDialogOpen} onOpenChange={setSaveDialogOpen}>
        <DialogHeader title="Sauvegarder l'empreinte" onClose={() => setSaveDialogOpen(false)}>
          Conservez ce profil linguistique pour le réutiliser plus tard.
        </DialogHeader>
        <DialogBody>
          <div className="space-y-4">
            {/* Label */}
            <div className="space-y-1.5">
              <label htmlFor="fp-label" className="text-xs font-medium font-machine text-foreground">
                Nom du profil
              </label>
              <Input
                id="fp-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="ex: Mon style académique, Chapitre 3…"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSave();
                }}
              />
            </div>

            {/* Language selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium font-machine text-foreground">Langue</label>
              <div className="flex gap-2">
                {(["fr", "en", "mixte"] as const).map((lang) => (
                  <button
                    key={lang}
                    onClick={() => setLanguage(lang)}
                    className={`
                      px-3 py-1.5 rounded-md text-xs font-medium font-machine border transition-colors
                      ${
                        language === lang
                          ? "border-signal bg-signal/15 text-signal"
                          : "border-border bg-background text-muted-foreground hover:border-border hover:text-foreground"
                      }
                    `}
                  >
                    {LANGUAGE_LABELS[lang]}
                  </button>
                ))}
              </div>
            </div>

            {/* Tags */}
            <div className="space-y-1.5">
              <label htmlFor="fp-tags" className="text-xs font-medium font-machine text-foreground">
                Tags <span className="font-normal text-muted-foreground">(séparés par des virgules)</span>
              </label>
              <Input
                id="fp-tags"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="ex: academic, fr, chapitre3"
              />
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-2 pt-1">
              <Button size="sm" variant="ghost" onClick={() => setSaveDialogOpen(false)}>
                Annuler
              </Button>
              <Button size="sm" onClick={handleSave} disabled={!label.trim()}>
                <Save className="w-3.5 h-3.5" />
                Sauvegarder
              </Button>
            </div>
          </div>
        </DialogBody>
      </Dialog>
    </div>
  );
};