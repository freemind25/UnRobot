import React, { useState, useEffect, useCallback, useRef } from "react";
import { Helmet } from "react-helmet-async";
import { Header } from "@/components/TextCleaner/Header";
import { Button } from "@/components/ui/button";
import {
  FlaskConical,
  Clock,
  Trash2,
  ScanSearch,
  Brain,
  Fingerprint,
  RotateCcw,
  Copy,
  LayoutDashboard,
  User,
  TrendingUp,
  Activity,
  AlertTriangle,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import { useAnalysis } from "@/contexts/useAnalysis";
import { cn } from "@/lib/utils";
import { fingerprintDB, type StoredFingerprint } from "@/lib/fingerprintDB";
import { computeEvolution, type EvolutionResult, type DimensionTrend } from "@/lib/evolutionEngine";

const FreeToolsPanel = React.lazy(() =>
  import("@/components/TextCleaner/FreeToolsPanel").then((m) => ({ default: m.FreeToolsPanel }))
);

/* ── Types ────────────────────────────────────────────────────────────── */

interface HistoryEntry {
  id: string;
  timestamp: number;
  page: string;
  textPreview: string;
  wordCount: number;
  score?: number;
}

type TabId = "dashboard" | "history" | "experiments" | "profile" | "tools";

/* ── Constants ────────────────────────────────────────────────────────── */

const PAGE_ICONS: Record<string, React.ElementType> = {
  analyse: ScanSearch,
  intelligence: Brain,
  forensics: Fingerprint,
};

const STORAGE_KEY = "unrobot-history";
const MAX_ENTRIES = 50;

const TAB_CONFIG: Record<TabId, { label: string; icon: React.ElementType; activeCls: string }> = {
  dashboard: { label: "Tableau de bord", icon: LayoutDashboard, activeCls: "bg-signal/10 text-signal" },
  history: { label: "Historique", icon: Clock, activeCls: "bg-signal/10 text-signal" },
  experiments: { label: "Expériences", icon: FlaskConical, activeCls: "bg-ambre/10 text-ambre" },
  profile: { label: "Profil", icon: User, activeCls: "bg-ambre/10 text-ambre" },
  tools: { label: "Outils", icon: Wrench, activeCls: "bg-signal/10 text-signal" },
};

/* ── Helpers ──────────────────────────────────────────────────────────── */

function loadHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function formatDate(ts: number) {
  return new Date(ts).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

function formatDateLong(iso: string) {
  return new Date(iso).toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" });
}

/* ── Sparkline (inline, tiny) ────────────────────────────────────────── */

const Sparkline: React.FC<{ values: number[]; color?: string }> = ({
  values, color = "currentColor",
}) => {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const w = 64, h = 24;
  const points = values
    .map((v, i) => `${(i / (values.length - 1)) * w},${h - ((v - min) / range) * (h - 4) - 2}`)
    .join(" ");
  return (
    <svg width={w} height={h} className="inline-block shrink-0">
      <polyline points={points} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};

function TrendArrow({ trend }: { trend: DimensionTrend["trend"] }) {
  const arrow = trend === "up" ? "↑" : trend === "down" ? "↓" : "→";
  const cls = trend === "up" ? "text-emerald-500" : trend === "down" ? "text-red-400" : "text-muted-foreground";
  return <span className={cn("font-mono text-xs font-bold", cls)}>{arrow}</span>;
}

/* ── Metric Card ──────────────────────────────────────────────────────── */

function MetricCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-lg border border-border bg-card/80 p-4">
      <p className="text-[11px] font-machine text-muted-foreground mb-1">{label}</p>
      <p className="text-lg font-bold font-machine text-foreground">{value}</p>
      {sub && <p className="text-[11px] text-muted-foreground/60 mt-0.5">{sub}</p>}
    </div>
  );
}

/* ── Component ────────────────────────────────────────────────────────── */

const Labs: React.FC = () => {
  const a = useAnalysis();
  const [history, setHistory] = useState<HistoryEntry[]>(loadHistory);
  const [activeTab, setActiveTab] = useState<TabId>("dashboard");

  // Dashboard state
  const [stats, setStats] = useState<{ total: number; languages: Record<string, number>; avgSentenceLength: number }>({ total: 0, languages: {}, avgSentenceLength: 0 });
  const [recentCount, setRecentCount] = useState(0);
  const [evolution, setEvolution] = useState<EvolutionResult | null>(null);
  const [latestFP, setLatestFP] = useState<StoredFingerprint | undefined>(undefined);
  const [loadingDB, setLoadingDB] = useState(true);

  // ── History side-effects (preserved from original) ──────────────────

  // L'effet lit a.analysis / a.text / a.wordCount : toutes les dépendances sont
  // déclarées, et la garde sur le score conserve le comportement d'origine
  // (une seule entrée d'historique par nouvelle valeur de score).
  const lastLoggedScore = useRef<number | undefined>(undefined);

  useEffect(() => {
    const score = a.analysis ? a.analysis.score : undefined;
    const scoreChanged = score !== lastLoggedScore.current;
    lastLoggedScore.current = score;
    if (!scoreChanged || !a.analysis || a.analysis.score === 0) return;
    const entry: HistoryEntry = {
      id: crypto.randomUUID(),
      timestamp: Date.now(),
      page: "analyse",
      textPreview: a.text.slice(0, 120),
      wordCount: a.wordCount,
      score: a.analysis.score,
    };
    setHistory((prev) => {
      const next = [entry, ...prev].slice(0, MAX_ENTRIES);
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* quota */ }
      return next;
    });
  }, [a.analysis, a.text, a.wordCount]);

  // ── Load IndexedDB data ─────────────────────────────────────────────

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoadingDB(true);
      try {
        const [s, latest, evo] = await Promise.all([
          fingerprintDB.getStats(),
          fingerprintDB.getLatest(),
          computeEvolution(),
        ]);
        if (cancelled) return;
        setStats(s);
        setLatestFP(latest);
        setEvolution(evo);
        // Recent count: fingerprints from last 30 days
        const all = await fingerprintDB.getAll();
        if (cancelled) return;
        const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
        setRecentCount(all.filter((fp) => new Date(fp.createdAt).getTime() > cutoff).length);
      } catch { /* db unavailable */ }
      setLoadingDB(false);
    })();
    return () => { cancelled = true; };
  }, []);

  // ── History callbacks (preserved) ───────────────────────────────────

  const clearHistory = useCallback(() => {
    setHistory([]);
    localStorage.removeItem(STORAGE_KEY);
    toast.success("Historique effacé");
  }, []);

  const restoreText = useCallback((entry: HistoryEntry) => {
    if (!entry.textPreview) return;
    a.setText(entry.textPreview);
    a.setAnalysis(null);
    toast.success("Texte restauré");
  }, [a]);

  const copyEntry = useCallback(async (entry: HistoryEntry) => {
    try { await navigator.clipboard.writeText(entry.textPreview); toast.success("Copié"); }
    catch { toast.error("Impossible de copier"); }
  }, []);

  // ── Derived dashboard data ──────────────────────────────────────────

  const mainLanguage = Object.entries(stats.languages).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "—";
  const scoredEntries = history.filter((e) => e.score !== undefined);
  const avgScore = scoredEntries.length > 0 ? Math.round(scoredEntries.reduce((s, e) => s + e.score!, 0) / scoredEntries.length) : null;
  const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const monthEntries = history.filter((e) => e.timestamp > thirtyDaysAgo);
  const pageCounts: Record<string, number> = {};
  history.forEach((e) => { pageCounts[e.page] = (pageCounts[e.page] || 0) + 1; });
  const topPage = Object.entries(pageCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "—";
  const anomalies = history.filter((e) => e.score !== undefined && (e.score! > 80 || e.score! < 10)).slice(0, 5);

  // ── Render ──────────────────────────────────────────────────────────

  return (
    <>
      <Helmet>
        <title>Labs — UnRobot</title>
        <meta name="description" content="Tableau de bord d'apprentissage, historique et expérimentations." />
      </Helmet>
      <div className="min-h-screen">
        <Header title="Labs" subtitle="Votre style → Vos progrès → Votre identité → Vos tendances → Vos anomalies" />
        <div className="container mx-auto max-w-4xl px-4 sm:px-6 pb-12 space-y-5">
          {/* Tab switcher */}
          <div className="flex gap-1 p-1 rounded-lg bg-card/50 border border-border w-fit overflow-x-auto">
            {(Object.entries(TAB_CONFIG) as [TabId, typeof TAB_CONFIG[TabId]][]).map(([id, cfg]) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={cn(
                  "px-4 py-2 rounded-md text-xs font-medium transition-colors font-machine whitespace-nowrap",
                  activeTab === id ? cfg.activeCls : "text-muted-foreground hover:text-foreground",
                )}
              >
                <cfg.icon className="w-3.5 h-3.5 inline mr-1.5" />
                {cfg.label}
                {id === "history" && history.length > 0 && <span className="ml-1.5 opacity-60">{history.length}</span>}
              </button>
            ))}
          </div>

          {/* ─── TAB: Tableau de bord ─────────────────────────────── */}
          {activeTab === "dashboard" && (
            <div className="space-y-6">
              {loadingDB ? (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {[...Array(4)].map((_, i) => (
                    <div key={i} className="rounded-lg border border-border bg-card/80 p-4 animate-pulse">
                      <div className="h-3 w-24 bg-muted rounded mb-2" />
                      <div className="h-6 w-16 bg-muted rounded" />
                    </div>
                  ))}
                </div>
              ) : (
                <>
                  {/* 4 summary cards */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <MetricCard label="Empreintes enregistrées" value={String(stats.total)} />
                    <MetricCard label="Analyses effectuées" value={String(history.length)} />
                    <MetricCard label="Langue principale" value={mainLanguage} sub={stats.total > 0 ? `${Object.values(stats.languages).reduce((a, b) => a + b, 0)} au total` : undefined} />
                    <MetricCard label="Longueur moy. phrases" value={stats.avgSentenceLength ? `${stats.avgSentenceLength} mots` : "—"} />
                  </div>

                  {/* Section A: Progression récente */}
                  <section className="space-y-3">
                    <h3 className="text-sm font-medium font-machine text-foreground flex items-center gap-2">
                      <Activity className="w-4 h-4 text-signal" />
                      Progression récente
                    </h3>
                    {latestFP ? (
                      <p className="text-[11px] text-muted-foreground font-machine">
                        Dernière empreinte : {formatDateLong(latestFP.createdAt)}
                      </p>
                    ) : (
                      <p className="text-[11px] text-muted-foreground">Aucune empreinte</p>
                    )}
                    {evolution && evolution.hasEnoughData ? (
                      <div className="space-y-2">
                        {evolution.dimensionTrends.map((dt) => {
                          const sparkColor = dt.trend === "up" ? "#10b981" : dt.trend === "down" ? "#f87171" : "currentColor";
                          const changeStr = dt.change > 0 ? `+${dt.change}%` : dt.change < 0 ? `${dt.change}%` : "0%";
                          return (
                            <div key={dt.dimension} className="flex items-center gap-3 rounded-md border border-border bg-background/40 px-3 py-2">
                              <span className="text-xs font-medium font-machine text-foreground min-w-[140px] truncate">{dt.label}</span>
                              <TrendArrow trend={dt.trend} />
                              <span className={cn("text-[11px] font-mono", dt.change > 0 ? "text-emerald-500" : dt.change < 0 ? "text-red-400" : "text-muted-foreground")}>
                                {changeStr}
                              </span>
                              <span className="ml-auto"><Sparkline values={dt.values.map((v) => v.value)} color={sparkColor} /></span>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="p-6 rounded-lg border border-dashed border-border/60 text-center">
                        <Activity className="w-7 h-7 text-muted-foreground/30 mx-auto mb-2" />
                        <p className="text-xs text-muted-foreground">Enregistrez au moins 2 empreintes pour voir votre progression</p>
                      </div>
                    )}
                  </section>

                  {/* Section B: Tendances */}
                  <section className="space-y-3">
                    <h3 className="text-sm font-medium font-machine text-foreground flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-signal" />
                      Tendances
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <MetricCard label="Score IA moyen" value={avgScore !== null ? `${avgScore}%` : "—"} />
                      <MetricCard label="Textes analysés ce mois" value={String(monthEntries.length)} />
                      <MetricCard label="Profil le plus actif" value={topPage === "—" ? "—" : { analyse: "Analyse", intelligence: "Intelligence", forensics: "Forensique" }[topPage] ?? topPage} />
                    </div>
                  </section>

                  {/* Section C: Anomalies */}
                  <section className="space-y-3">
                    <h3 className="text-sm font-medium font-machine text-foreground flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-destructive" />
                      Anomalies
                    </h3>
                    {anomalies.length > 0 ? (
                      <div className="space-y-2">
                        {anomalies.map((entry) => (
                          <div key={entry.id} className="p-3 rounded-lg border border-destructive/30 bg-destructive/5">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-[11px] font-machine text-muted-foreground">{formatDate(entry.timestamp)}</span>
                              <span className="text-[11px] font-bold font-machine text-destructive ml-auto">
                                Score inhabituel : {entry.score}%
                              </span>
                            </div>
                            <p className="text-xs text-foreground/70 line-clamp-2">{entry.textPreview || "(texte non disponible)"}</p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-6 rounded-lg border border-dashed border-border/60 text-center">
                        <AlertTriangle className="w-7 h-7 text-muted-foreground/30 mx-auto mb-2" />
                        <p className="text-xs text-muted-foreground">Aucune anomalie détectée</p>
                      </div>
                    )}
                  </section>
                </>
              )}
            </div>
          )}

          {/* ─── TAB: Historique (preserved) ──────────────────────── */}
          {activeTab === "history" && (
            <div className="space-y-3">
              {history.length === 0 ? (
                <div className="p-8 rounded-xl border border-dashed border-border/60 text-center">
                  <Clock className="w-8 h-8 text-muted-foreground/30 mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground">Aucune analyse enregistrée.</p>
                  <p className="text-xs text-muted-foreground/60 mt-1">Lancez une analyse IA depuis la page Analyse pour commencer.</p>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground font-machine">{history.length} entrée{history.length > 1 ? "s" : ""}</span>
                    <Button variant="ghost" size="sm" onClick={clearHistory} className="text-destructive hover:bg-destructive/10">
                      <Trash2 className="w-3.5 h-3.5" /> Effacer tout
                    </Button>
                  </div>
                  <div className="space-y-2">
                    {history.map((entry) => {
                      const PageIcon = PAGE_ICONS[entry.page] ?? ScanSearch;
                      const scoreColor = (entry.score ?? 0) < 30 ? "text-success" : (entry.score ?? 0) < 60 ? "text-warning" : "text-destructive";
                      return (
                        <div key={entry.id} className="p-3 sm:p-4 rounded-lg border border-border bg-card/80 hover:bg-card transition-colors group">
                          <div className="flex items-center gap-3 mb-1.5">
                            <PageIcon className="w-4 h-4 text-signal/60 shrink-0" />
                            <span className="text-[11px] font-machine text-muted-foreground">{formatDate(entry.timestamp)}</span>
                            <span className="text-[11px] text-muted-foreground/50">{entry.wordCount} mots</span>
                            {entry.score !== undefined && (
                              <span className={cn("text-[11px] font-bold font-machine ml-auto", scoreColor)}>IA {entry.score}%</span>
                            )}
                          </div>
                          <p className="text-xs text-foreground/80 line-clamp-2 mb-2 leading-relaxed">{entry.textPreview || "(texte non disponible)"}</p>
                          <div className="flex items-center gap-2 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                            <Button variant="ghost" size="sm" onClick={() => restoreText(entry)} className="h-7 text-xs">
                              <RotateCcw className="w-3 h-3" /> Restaurer
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => copyEntry(entry)} className="h-7 text-xs">
                              <Copy className="w-3 h-3" /> Copier
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {/* ─── TAB: Expériences (placeholder preserved) ─────────── */}
          {activeTab === "experiments" && (
            <div className="p-8 rounded-xl border border-dashed border-border/60 text-center">
              <FlaskConical className="w-8 h-8 text-ambre/40 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">Bientôt disponible.</p>
              <p className="text-xs text-muted-foreground/60 mt-1">Tests A/B, comparaisons de modèles et bancs d'essai.</p>
            </div>
          )}

          {/* ─── TAB: Outils ─────────────────────────────────────── */}
          {activeTab === "tools" && (
            <div className="space-y-4">
              <React.Suspense fallback={<div className="p-6 rounded-lg border border-border bg-card/80 animate-pulse"><div className="h-4 w-48 bg-muted rounded mb-3" /><div className="h-2 w-full bg-muted rounded" /></div>}>
                <FreeToolsPanel />
              </React.Suspense>
            </div>
          )}

          {/* ─── TAB: Profil ─────────────────────────────────────── */}
          {activeTab === "profile" && (
            <div className="space-y-5">
              {loadingDB ? (
                <div className="rounded-lg border border-border bg-card/80 p-6 animate-pulse">
                  <div className="h-4 w-40 bg-muted rounded mb-4" />
                  <div className="h-3 w-64 bg-muted rounded mb-2" />
                  <div className="h-3 w-48 bg-muted rounded" />
                </div>
              ) : latestFP ? (
                <>
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-medium font-machine text-foreground">{latestFP.label}</h3>
                      <p className="text-[11px] text-muted-foreground font-machine">{formatDateLong(latestFP.createdAt)}</p>
                    </div>
                    <span className="text-[11px] font-machine text-muted-foreground bg-card/80 border border-border rounded-md px-2.5 py-1">
                      {stats.total} empreinte{stats.total > 1 ? "s" : ""} au total
                    </span>
                  </div>
                  <div className="rounded-lg border border-border bg-card/80 overflow-hidden">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-border bg-card/50">
                          <th className="text-left px-4 py-2.5 font-medium font-machine text-muted-foreground">Dimension</th>
                          <th className="text-right px-4 py-2.5 font-medium font-machine text-muted-foreground">Valeur</th>
                        </tr>
                      </thead>
                      <tbody>
                        {([
                          ["Longueur de phrase", latestFP.fingerprint.sentenceLength, "mots"],
                          ["Densité lexicale", latestFP.fingerprint.vocabularyDensity, "TTR"],
                          ["Taux de connecteurs", latestFP.fingerprint.connectorRate, ""],
                          ["Taux de répétition", latestFP.fingerprint.repetitionRate, ""],
                          ["Complexité", latestFP.fingerprint.complexity, "caractères"],
                          ["Marqueurs personnels", latestFP.fingerprint.personalMarkers, ""],
                        ] as const).map(([label, value, unit], i) => (
                          <tr key={label} className={cn("border-b border-border/50 last:border-b-0", i % 2 === 1 && "bg-card/30")}>
                            <td className="px-4 py-2.5 text-foreground/80">{label}</td>
                            <td className="px-4 py-2.5 text-right font-mono text-foreground tabular-nums">
                              {typeof value === "number" ? (value % 1 === 0 ? value : value.toFixed(3)) : value}
                              {unit ? <span className="text-muted-foreground ml-1">{unit}</span> : null}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {latestFP.tags.length > 0 && (
                    <div className="flex items-center gap-2 flex-wrap">
                      {latestFP.tags.map((tag) => (
                        <span key={tag} className="text-[11px] font-machine px-2 py-0.5 rounded-full bg-ambre/10 text-ambre border border-ambre/20">{tag}</span>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <div className="p-8 rounded-xl border border-dashed border-border/60 text-center">
                  <User className="w-8 h-8 text-muted-foreground/30 mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground">Aucun profil enregistré.</p>
                  <p className="text-xs text-muted-foreground/60 mt-1">Sauvegardez une empreinte depuis la page Intelligence.</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default Labs;