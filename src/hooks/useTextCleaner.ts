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
/** Variation courante, persistée avec l'historique : après un rechargement,
 *  « Varier » doit proposer une variante inédite, pas rejouer une déjà vue. */
const VARIATION_KEY = "unrobot:variation";
const MAX_HISTORY = 5;
const NATURAL_SCORE_THRESHOLD = 30;
const DEFAULT_MAX_PASSES = 5;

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
  // Compteur de variante : la graine étant déterministe, « Varier » doit la
  // faire évoluer explicitement (décision D5). Restauré au chargement.
  const [variation, setVariation] = useState<number>(() => {
    try {
      const raw = localStorage.getItem(VARIATION_KEY);
      if (raw === null) return 0;
      const parsed = Number.parseInt(raw, 10);
      return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    } catch {
      return 0;
    }
  });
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

  // Persistance de la variation (même logique que l'historique : immédiate).
  useEffect(() => {
    try {
      // Variation 0 = référence : rien à persister, on nettoie la clé.
      if (variation > 0) localStorage.setItem(VARIATION_KEY, String(variation));
      else localStorage.removeItem(VARIATION_KEY);
    } catch {
      /* quota / mode privé : la variation reste en mémoire */
    }
  }, [variation]);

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
    [text, intensity, mode, untilNatural, profile, pushHistory],
  );

  const historyRef = useRef<string[]>(history);
  historyRef.current = history;

  /** « Varier » : repart du texte d'origine (dernier instantané) et demande
   *  une autre variante déterministe de la même opération. */
  const varyHumanize = useCallback(() => {
    const snapshots = historyRef.current;
    const source =
      humanizeSourceRef.current ?? (snapshots.length > 0 ? snapshots[snapshots.length - 1] : text);
    if (!source || !workerRef.current) return;
    humanizeSourceRef.current = source;
    const nextVariation = variation + 1;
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
  }, [text, variation, intensity, mode, untilNatural, profile]);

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