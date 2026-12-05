import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import { toast } from "sonner";
import { useStableSnapshot } from "./useStableSnapshot";
import type {
  HumanizeIntensity,
  HumanizeMode,
  HumanizeStats,
  ChangeLog,
} from "@/lib/humanizer";
import type { CleanStats } from "@/lib/cleaner";
import type { WriterProfile } from "@/lib/writerProfile";

export type { HumanizeIntensity, HumanizeMode, HumanizeStats, ChangeLog };
export type { CleanStats };

const STORAGE_KEY = "unrobot:draft-text";
/** Historique d'annulation persisté : sans lui, un rechargement rendait la
 *  version d'origine définitivement inaccessible (AUD-FUNC-001). */
const HISTORY_KEY = "unrobot:undo-history";
/** Variations déjà produites, persistées avec l'historique : après un
 *  rechargement, « Varier » doit proposer une variante inédite, pas rejouer
 *  une déjà vue. */
const VARIATION_KEY = "unrobot:variation";
/** Une entrée par texte déjà humanisé (empreinte → dernière variation vue). */
const VARIATION_MAX_ENTRIES = 50;
const MAX_HISTORY = 5;
const NATURAL_SCORE_THRESHOLD = 30;
const DEFAULT_MAX_PASSES = 5;

/** Empreinte 64 bits d'un texte (deux FNV-1a 32 bits) : clé de suivi des
 *  variantes, sans écrire les textes eux-mêmes dans le localStorage. */
function textFingerprint(text: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 0x01000193);
    h2 = Math.imul(h2 ^ (code + i), 0x01000193) ^ (h2 >>> 15);
  }
  return (h1 >>> 0).toString(16).padStart(8, "0") + (h2 >>> 0).toString(16).padStart(8, "0");
}

/** Dernière variation produite pour chaque texte. Le suivi est par texte :
 *  varier A ne fait ni sauter de variante pour B, ni reproposer une variante
 *  déjà affichée pour A. */
type SeenVariations = Record<string, number>;

function loadSeenVariations(): SeenVariations {
  try {
    const raw = localStorage.getItem(VARIATION_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return {};
    const entries = Object.entries(parsed as Record<string, unknown>).filter(
      ([key, value]) =>
        /^[0-9a-f]{16}$/.test(key) &&
        typeof value === "number" &&
        Number.isInteger(value) &&
        value >= 0,
    );
    return Object.fromEntries(entries) as SeenVariations;
  } catch {
    // Inclut l'ancien format (un simple entier) : on repart de zéro.
    return {};
  }
}

export const useTextCleaner = () => {
  const [text, setText] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) ?? "";
    } catch {
      return "";
    }
  });
  const [isProcessing, setIsProcessing] = useState(false);
  const [isHumanizing, setIsHumanizing] = useState(false);
  const [isCleaned, setIsCleaned] = useState(false);
  const [isHumanized, setIsHumanized] = useState(false);
  const [stats, setStats] = useState<CleanStats | null>(null);
  const [humanizeStats, setHumanizeStats] = useState<HumanizeStats | null>(null);
  const [intensity, setIntensity] = useState<HumanizeIntensity>("moderate");
  const [mode, setMode] = useState<HumanizeMode>("naturel");
  // La graine étant déterministe, « Varier » doit faire évoluer une variation
  // explicite (décision D5) ; le suivi des variantes déjà vues est par texte
  // et restauré au chargement.
  const [seenVariations, setSeenVariations] = useState<SeenVariations>(loadSeenVariations);
  // Dernière variation demandée dans cette session (exposée pour l'UI/tests).
  const [variation, setVariation] = useState(0);
  const [untilNatural, setUntilNatural] = useState(false);
  const [profile, setProfile] = useState<WriterProfile | null>(null);
  // Pile d'historique (jusqu'à MAX_HISTORY versions précédentes) pour "Annuler".
  // Restaurée depuis le stockage local : l'annulation survit au rechargement.
  const [history, setHistory] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      if (!raw) return [];
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((v): v is string => typeof v === "string").slice(-MAX_HISTORY)
        : [];
    } catch {
      return [];
    }
  });

  const workerRef = useRef<Worker | null>(null);
  // Texte sur lequel porte l'humanisation courante : « Varier » doit en
  // repartir, et non du résultat déjà humanisé si l'utilisateur a cliqué
  // « Humaniser » deux fois de suite.
  const humanizeSourceRef = useRef<string | null>(null);

  useEffect(() => {
    try {
      workerRef.current = new Worker(
        new URL("../workers/textProcessor.worker.ts", import.meta.url),
        { type: "module" }
      );
    } catch (err) {
      console.error("Impossible de créer le Web Worker :", err);
      toast.error("Le moteur de traitement n'a pas pu démarrer. Réessayez en rafraîchissant la page.");
      return;
    }

    workerRef.current.onmessage = (e) => {
      const { action, result } = e.data;
      if (action === "clean") {
        setText(result.cleanedText);
        setStats(result.stats);
        setIsCleaned(true);
        setIsProcessing(false);
        toast.success("Nettoyage terminé");
      } else if (action === "humanize") {
        setText(result.humanizedText);
        setHumanizeStats(result);
        setIsHumanized(true);
        setIsHumanizing(false);
        toast.success(`Humanisation terminée — ${result.modificationsCount} modification${result.modificationsCount > 1 ? "s" : ""}`);
      }
    };

    workerRef.current.onerror = (err) => {
      console.error("Worker error:", err);
      setIsProcessing(false);
      setIsHumanizing(false);
      toast.error("Une erreur est survenue pendant le traitement, veuillez réessayer.");
    };

    return () => workerRef.current?.terminate();
  }, []);

  // Persistance locale du texte en cours (debounce ~1s).
  useEffect(() => {
    const id = setTimeout(() => {
      try {
        if (text) localStorage.setItem(STORAGE_KEY, text);
        else localStorage.removeItem(STORAGE_KEY);
      } catch {
        /* quota / mode privé : on ignore */
      }
    }, 1000);
    return () => clearTimeout(id);
  }, [text]);

  // Persistance du suivi par texte (même logique que l'historique : immédiate).
  useEffect(() => {
    try {
      if (Object.keys(seenVariations).length > 0)
        localStorage.setItem(VARIATION_KEY, JSON.stringify(seenVariations));
      else localStorage.removeItem(VARIATION_KEY);
    } catch {
      /* quota / mode privé : le suivi reste en mémoire */
    }
  }, [seenVariations]);

  // Persistance de l'historique (non débouncée : une annulation doit être
  // disponible immédiatement, même si l'onglet est fermé juste après).
  useEffect(() => {
    try {
      if (history.length > 0) localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
      else localStorage.removeItem(HISTORY_KEY);
    } catch {
      /* quota / mode privé : l'annulation reste disponible en mémoire */
    }
  }, [history]);

  const pushHistory = useCallback((snapshot: string) => {
    setHistory((prev) => [...prev, snapshot].slice(-MAX_HISTORY));
  }, []);

  /** Enregistre la variation produite pour un texte. Monotone : on ne
   *  redescend jamais, sinon « Varier » reproposerait une variante déjà vue
   *  après un « Humaniser » revenu à la référence. */
  const recordVariation = useCallback((source: string, value: number) => {
    const key = textFingerprint(source);
    setSeenVariations((prev) => {
      if (prev[key] !== undefined && prev[key] >= value) return prev;
      const next: SeenVariations = { ...prev, [key]: value };
      const keys = Object.keys(next);
      if (keys.length > VARIATION_MAX_ENTRIES) delete next[keys[0]];
      return next;
    });
  }, []);

  const performClean = useCallback(() => {
    if (!text || !workerRef.current) return;
    pushHistory(text);
    setIsProcessing(true);
    workerRef.current.postMessage({ action: "clean", text });
  }, [text, pushHistory]);

  /**
   * `overrides` applique le mode/intensité choisis dans le même événement que
   * le clic. Sans eux, `setIntensity()` étant asynchrone, l'humanisation
   * partait avec le réglage précédent (AUD-FUNC-005).
   */
  const performHumanize = useCallback(
    (overrides?: { intensity?: HumanizeIntensity; mode?: HumanizeMode }) => {
      if (!text || !workerRef.current) return;
      humanizeSourceRef.current = text;
      pushHistory(text);
      // « Humaniser » repart de la variante de référence : « Varier » est le
      // seul chemin qui incrémente la variation.
      recordVariation(text, 0);
      setVariation(0);
      setIsHumanizing(true);
      workerRef.current.postMessage({
        action: "humanize",
        text,
        options: {
          intensity: overrides?.intensity ?? intensity,
          mode: overrides?.mode ?? mode,
          variation: 0,
          targetScore: untilNatural ? NATURAL_SCORE_THRESHOLD : undefined,
          maxPasses: DEFAULT_MAX_PASSES,
          profile,
        },
      });
    },
    [text, intensity, mode, untilNatural, profile, pushHistory, recordVariation],
  );

  const historyRef = useRef<string[]>(history);
  historyRef.current = history;

  /** « Varier » : repart du texte d'origine (dernier instantané) et demande
   *  une autre variante déterministe de la même opération. */
  const varyHumanize = useCallback(() => {
    const snapshots = historyRef.current;
    const lastSnapshot = snapshots[snapshots.length - 1];
    // Après un rechargement, `humanizeSourceRef` est vide : on ne reprend le
    // dernier instantané que s'il s'agit d'un texte déjà humanisé, sinon on
    // varierait un texte resté dans l'historique sans rapport avec l'éditeur.
    const source =
      humanizeSourceRef.current ??
      (lastSnapshot !== undefined && seenVariations[textFingerprint(lastSnapshot)] !== undefined
        ? lastSnapshot
        : text);
    if (!source || !workerRef.current) return;
    humanizeSourceRef.current = source;
    // Variation suivante de CE texte (et non d'un compteur global).
    const nextVariation = (seenVariations[textFingerprint(source)] ?? 0) + 1;
    recordVariation(source, nextVariation);
    setVariation(nextVariation);
    setText(source);
    setIsHumanizing(true);
    workerRef.current.postMessage({
      action: "humanize",
      text: source,
      options: {
        intensity,
        mode,
        variation: nextVariation,
        targetScore: untilNatural ? NATURAL_SCORE_THRESHOLD : undefined,
        maxPasses: DEFAULT_MAX_PASSES,
        profile,
      },
    });
  }, [text, seenVariations, recordVariation, intensity, mode, untilNatural, profile]);

  const undo = useCallback(() => {
    const prev = historyRef.current;
    if (prev.length === 0) return;
    const previous = prev[prev.length - 1];
    setHistory((h) => h.slice(0, -1));
    humanizeSourceRef.current = null;
    setText(previous);
    setIsCleaned(false);
    setIsHumanized(false);
    setStats(null);
    setHumanizeStats(null);
    toast.success("Version précédente restaurée");
  }, []);

  const clearAll = useCallback(() => {
    setText("");
    setIsCleaned(false);
    setIsHumanized(false);
    setStats(null);
    setHumanizeStats(null);
    setHistory([]);
    setSeenVariations({});
    setVariation(0);
    humanizeSourceRef.current = null;
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(HISTORY_KEY);
      localStorage.removeItem(VARIATION_KEY);
    } catch {
      /* ignore */
    }
  }, []);

  const wordCount = useMemo(() => {
    return text.trim() ? text.trim().split(/\s+/).length : 0;
  }, [text]);

  const canUndo = history.length > 0;

  // L'objet retourné est stabilisé par `useStableSnapshot` : la fabrique
  // déclare les champs une seule fois et le hook en dérive les dépendances,
  // donc un champ ajouté ici ne peut pas être oublié dans une liste écrite à la
  // main. Sans cette stabilité, l'objet changeait d'identité à chaque rendu et
  // tout `useMemo`/`useEffect` qui s'appuie dessus (dont la valeur du contexte
  // d'analyse) était invalidé alors qu'aucune valeur n'avait changé.
  return useStableSnapshot(() => ({
    text,
    setText,
    isProcessing,
    isHumanizing,
    isCleaned,
    isHumanized,
    stats,
    humanizeStats,
    intensity,
    setIntensity,
    mode,
    setMode,
    variation,
    varyHumanize,
    untilNatural,
    setUntilNatural,
    profile,
    setProfile,
    performClean,
    performHumanize,
    undo,
    canUndo,
    clearAll,
    wordCount,
  }));
};