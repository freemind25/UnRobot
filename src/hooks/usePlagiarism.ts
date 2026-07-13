import { useState, useCallback, useRef, useEffect } from "react";
import { toast } from "sonner";
import { addReference, removeReference, getCorpus, clearCorpus, getCorpusSize, analyzePlagiarism, ensureCorpusLoaded, type PlagiarismResult, type PlagiarismConfig, type ReferenceDocument } from "@/lib/plagiarism";

export const usePlagiarism = () => {
  const [references, setReferences] = useState<ReferenceDocument[]>([]);
  const [lastResult, setLastResult] = useState<PlagiarismResult | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const sizeRef = useRef(0);

  // Load corpus from IndexedDB on mount (replaces localStorage bootstrap)
  useEffect(() => {
    ensureCorpusLoaded().then(() => {
      const docs = getCorpus();
      setReferences([...docs]);
      sizeRef.current = docs.length;
      setIsLoaded(true);
    });
  }, []);

  const sync = useCallback(() => {
    const d = getCorpus();
    setReferences([...d]);
    sizeRef.current = d.length;
    // No more manual localStorage save — engine persists to IndexedDB
  }, []);

  const checkPlagiarism = useCallback((text: string, config?: PlagiarismConfig): PlagiarismResult | null => {
    if (sizeRef.current === 0) {
      toast.error("Ajoutez au moins un document de référence.");
      return null;
    }
    setIsChecking(true);
    // analyzePlagiarism is now async (IndexedDB load), but we fire-and-forget
    // for UI responsiveness. The result is set when ready.
    let result: PlagiarismResult = { overallScore: 0, maxSimilarity: 0, referencesChecked: 0, matches: [], analysisTimeMs: 0, inputShingleCount: 0 };
    analyzePlagiarism(text, config).then((r) => {
      result = r;
      setLastResult(r);
      setIsChecking(false);
      if (r.overallScore > 0) { toast.warning(`Similarité : ${r.overallScore}%`); } else { toast.success("Aucune similarité détectée."); }
    }).catch(() => { setIsChecking(false); });
    return null;
  }, []);

  const addRef = useCallback((text: string, name: string) => {
    const d = addReference(text, name);
    sync();
    toast.success(`« ${name} » ajouté`);
    return d;
  }, [sync]);

  const removeRef = useCallback((id: string) => {
    if (removeReference(id)) { sync(); toast.success("Référence supprimée"); }
  }, [sync]);

  const clearAllRefs = useCallback(() => {
    clearCorpus();
    sync();
    setLastResult(null);
    toast.success("Corpus vidé");
  }, [sync]);

  const importFile = useCallback(async (file: File) => {
    try {
      const c = await file.text();
      if (!c.trim()) { toast.error("Fichier vide."); return; }
      addRef(c, file.name);
    } catch { toast.error("Lecture impossible."); }
  }, [addRef]);

  return { checkPlagiarism, addRef, removeRef, clearAllRefs, references, corpusSize: sizeRef.current, lastResult, isChecking, importFile, isCorpusLoaded: isLoaded };
};