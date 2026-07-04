import React, { useState, useCallback, useMemo, useRef } from "react";
import { Helmet } from "react-helmet-async";
import { Breadcrumbs, PAGE_BREADCRUMBS } from "@/components/SEO/Breadcrumbs";
import { toast } from "sonner";
import { Header, ZoneLabel } from "@/components/TextCleaner/Header";
import { Button } from "@/components/ui/button";
import {
  Download,
  Upload,
  RotateCcw,
  CheckCircle,
  AlertTriangle,
  Brain,
  FileJson,
  ChevronDown,
  ChevronRight,
  Copy,
  Info,
} from "lucide-react";
import { knowledge } from "@/lib/knowledge/registry";
import type { MetricConfig } from "@/lib/knowledge/types";
import { useTranslation } from "@/i18n";

/* ── Types ──────────────────────────────────────────────────────── */

interface EditableMetric {
  id: string;
  label: string;
  weight: number;
  multiplier?: number;
  minWords?: number;
  minSentences?: number;
  minUniqueWords?: number;
  thresholds: Record<string, number>;
  params: Record<string, number>;
}

interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

type TabId = "metrics" | "global" | "humanization" | "patterns";

/* ── Helpers ────────────────────────────────────────────────────── */

function deepCloneMetrics(): Record<string, EditableMetric> {
  const raw = knowledge.allMetrics();
  const result: Record<string, EditableMetric> = {};
  for (const [id, cfg] of Object.entries(raw)) {
    result[id] = {
      id: cfg.id,
      label: cfg.label,
      weight: cfg.weight,
      multiplier: cfg.multiplier,
      minWords: cfg.minWords,
      minSentences: cfg.minSentences,
      minUniqueWords: cfg.minUniqueWords,
      thresholds: cfg.thresholds ? { ...cfg.thresholds } : {},
      params: cfg.params ? { ...cfg.params } : {},
    };
  }
  return result;
}

/* ── Metric Card Component ──────────────────────────────────────── */

const MetricRow: React.FC<{
  metric: EditableMetric;
  onChange: (id: string, field: string, value: number) => void;
  onThresholdChange: (id: string, key: string, value: number) => void;
  onParamChange: (id: string, key: string, value: number) => void;
  expanded: boolean;
  onToggle: () => void;
}> = ({ metric, onChange, onThresholdChange, onParamChange, expanded, onToggle }) => {
  const { t } = useTranslation();
  const hasDetails = Object.keys(metric.thresholds).length > 0 || Object.keys(metric.params).length > 0;

  return (
    <div className="rounded-lg border border-border bg-card/50 overflow-hidden">
      <div
        className="flex items-center gap-3 p-3 cursor-pointer hover:bg-white/[0.02] transition-colors"
        onClick={onToggle}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onToggle(); }}
      >
        {hasDetails ? (
          expanded ? <ChevronDown className="w-3.5 h-3.5 text-muted-foreground shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
        ) : (
          <span className="w-3.5" />
        )}
        <span className="text-xs font-medium text-foreground flex-1 min-w-0 truncate">{metric.label}</span>
        <span className="text-[9px] font-mono text-muted-foreground">{metric.id}</span>
        <div className="flex items-center gap-1.5">
          <label className="text-[9px] text-muted-foreground">{t("knowledgePacks.weight")}</label>
          <input
            type="number"
            step="0.01"
            min="0"
            max="1"
            value={metric.weight}
            onChange={(e) => onChange(metric.id, 'weight', parseFloat(e.target.value) || 0)}
            onClick={(e) => e.stopPropagation()}
            className="w-16 h-6 text-[10px] text-center bg-background border border-border rounded px-1 font-mono focus:outline-none focus:ring-1 focus:ring-signal/50"
          />
        </div>
        {metric.multiplier !== undefined && (
          <div className="flex items-center gap-1.5">
            <label className="text-[9px] text-muted-foreground">{t("knowledgePacks.multiplier")}</label>
            <input
              type="number"
              step="1"
              min="0"
              value={metric.multiplier}
              onChange={(e) => onChange(metric.id, 'multiplier', parseFloat(e.target.value) || 0)}
              onClick={(e) => e.stopPropagation()}
              className="w-16 h-6 text-[10px] text-center bg-background border border-border rounded px-1 font-mono focus:outline-none focus:ring-1 focus:ring-signal/50"
            />
          </div>
        )}
        <span className={`w-2 h-2 rounded-full shrink-0 ${metric.weight > 0 ? 'bg-signal' : 'bg-muted-foreground/30'}`} title={metric.weight > 0 ? t("knowledgePacks.composite") : t("knowledgePacks.observational")} />
      </div>

      {expanded && hasDetails && (
        <div className="border-t border-border p-3 space-y-3 bg-background/30">
          {Object.keys(metric.thresholds).length > 0 && (
            <div>
              <div className="text-[9px] uppercase tracking-wider text-muted-foreground mb-1.5">{t("knowledgePacks.thresholdsSection")}</div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {Object.entries(metric.thresholds).map(([key, val]) => (
                  <div key={key} className="flex items-center gap-1.5">
                    <label className="text-[9px] text-muted-foreground truncate min-w-0">{key}</label>
                    <input
                      type="number"
                      step="0.01"
                      value={val}
                      onChange={(e) => onThresholdChange(metric.id, key, parseFloat(e.target.value) || 0)}
                      className="w-16 h-5 text-[10px] text-center bg-background border border-border rounded px-1 font-mono focus:outline-none focus:ring-1 focus:ring-signal/50"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
          {Object.keys(metric.params).length > 0 && (
            <div>
              <div className="text-[9px] uppercase tracking-wider text-muted-foreground mb-1.5">{t("knowledgePacks.parameters")}</div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {Object.entries(metric.params).map(([key, val]) => (
                  <div key={key} className="flex items-center gap-1.5">
                    <label className="text-[9px] text-muted-foreground truncate min-w-0">{key}</label>
                    <input
                      type="number"
                      step="0.01"
                      value={val}
                      onChange={(e) => onParamChange(metric.id, key, parseFloat(e.target.value) || 0)}
                      className="w-16 h-5 text-[10px] text-center bg-background border border-border rounded px-1 font-mono focus:outline-none focus:ring-1 focus:ring-signal/50"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

/* ── Main Page ──────────────────────────────────────────────────── */

const KnowledgePacks: React.FC = () => {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<TabId>("metrics");
  const [metrics, setMetrics] = useState<Record<string, EditableMetric>>(deepCloneMetrics);
  const [expandedMetric, setExpandedMetric] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [validation, setValidation] = useState<ValidationResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── Metric editing ──────────────────────────────────────────────
  const handleChange = useCallback((id: string, field: string, value: number) => {
    setMetrics(prev => ({
      ...prev,
      [id]: { ...prev[id], [field]: value },
    }));
    setIsDirty(true);
    setValidation(null);
  }, []);

  const handleThresholdChange = useCallback((id: string, key: string, value: number) => {
    setMetrics(prev => ({
      ...prev,
      [id]: {
        ...prev[id],
        thresholds: { ...prev[id].thresholds, [key]: value },
      },
    }));
    setIsDirty(true);
    setValidation(null);
  }, []);

  const handleParamChange = useCallback((id: string, key: string, value: number) => {
    setMetrics(prev => ({
      ...prev,
      [id]: {
        ...prev[id],
        params: { ...prev[id].params, [key]: value },
      },
    }));
    setIsDirty(true);
    setValidation(null);
  }, []);

  // ── Reset ───────────────────────────────────────────────────────
  const handleReset = useCallback(() => {
    setMetrics(deepCloneMetrics());
    setIsDirty(false);
    setValidation(null);
    toast.success(t("knowledgePacks.resetToDefaults"));
  }, [t]);

  // ── Validate ────────────────────────────────────────────────────
  const handleValidate = useCallback(() => {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Check weights sum
    const totalWeight = Object.values(metrics)
      .filter(m => m.weight > 0)
      .reduce((sum, m) => sum + m.weight, 0);

    if (Math.abs(totalWeight - 1.0) > 0.05) {
      warnings.push(t("knowledgePacks.weightSumWarning", { total: totalWeight.toFixed(3) }));
    }

    for (const [id, m] of Object.entries(metrics)) {
      if (m.weight < 0) errors.push(t("knowledgePacks.negativeWeight", { label: m.label, id }));
      if (m.weight > 1) errors.push(t("knowledgePacks.weightOverOne", { label: m.label, id }));
      if (m.multiplier !== undefined && m.multiplier < 0) {
        errors.push(t("knowledgePacks.negativeMultiplier", { label: m.label, id }));
      }
      for (const [key, val] of Object.entries(m.thresholds)) {
        if (val < 0) errors.push(t("knowledgePacks.negativeThreshold", { label: m.label, id, key }));
      }
      for (const [key, val] of Object.entries(m.params)) {
        if (val < 0) errors.push(t("knowledgePacks.negativeParam", { label: m.label, id, key }));
      }
    }

    const result = { valid: errors.length === 0, errors, warnings };
    setValidation(result);
    if (result.valid && result.warnings.length === 0) {
      toast.success(t("knowledgePacks.validationSuccess"));
    } else if (result.valid) {
      toast.warning(t("knowledgePacks.warningsDetected", { count: result.warnings.length }));
    } else {
      toast.error(t("knowledgePacks.validationErrorsCount", { count: result.errors.length }));
    }
  }, [metrics, t]);

  // ── Export ──────────────────────────────────────────────────────
  const handleExport = useCallback(() => {
    const payload = {
      version: "v2026.07",
      exportedAt: new Date().toISOString(),
      metrics,
      global: knowledge.global(),
      humanization: knowledge.humanization(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `unrobot-knowledge-pack-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success(t("knowledgePacks.exported"));
  }, [metrics, t]);

  // ── Import ──────────────────────────────────────────────────────
  const handleImport = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(ev.target?.result as string);
        if (data.metrics && typeof data.metrics === 'object') {
          setMetrics(data.metrics);
          setIsDirty(true);
          setValidation(null);
          toast.success(t("knowledgePacks.imported", { count: Object.keys(data.metrics).length }));
        } else {
          toast.error(t("knowledgePacks.invalidFormat"));
        }
      } catch {
        toast.error(t("knowledgePacks.readError"));
      }
    };
    reader.readAsText(file);
    // Reset input
    e.target.value = '';
  }, [t]);

  // ── Copy to clipboard ───────────────────────────────────────────
  const handleCopy = useCallback(() => {
    const payload = {
      version: "v2026.07",
      exportedAt: new Date().toISOString(),
      metrics,
    };
    navigator.clipboard.writeText(JSON.stringify(payload, null, 2))
      .then(() => toast.success(t("knowledgePacks.copied")))
      .catch(() => toast.error(t("knowledgePacks.copyFailed")));
  }, [metrics, t]);

  // ── Computed ────────────────────────────────────────────────────
  const metricList = useMemo(() => Object.values(metrics), [metrics]);
  const compositeCount = useMemo(() => metricList.filter(m => m.weight > 0).length, [metricList]);
  const totalWeight = useMemo(() => metricList.reduce((s, m) => s + m.weight, 0), [metricList]);

  // ── Patterns data ───────────────────────────────────────────────
  const frPatterns = useMemo(() => {
    const patterns = knowledge.patterns();
    return patterns.filter(p => {
      const cat = p.category;
      return !cat.startsWith('EN:');
    });
  }, []);

  const enPatterns = useMemo(() => {
    const patterns = knowledge.patterns();
    return patterns.filter(p => p.category.startsWith('EN:'));
  }, []);

  // ── Global config ───────────────────────────────────────────────
  const globalConfig = useMemo(() => knowledge.global(), []);

  // ── Humanization config ─────────────────────────────────────────
  const humanizationConfig = useMemo(() => knowledge.humanization(), []);

  // ── Tabs ────────────────────────────────────────────────────────
  const tabs: { id: TabId; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: "metrics", label: t("knowledgePacks.tabMetrics"), icon: <Brain className="w-3.5 h-3.5 inline mr-1.5" />, badge: compositeCount },
    { id: "global", label: t("knowledgePacks.tabGlobal"), icon: <FileJson className="w-3.5 h-3.5 inline mr-1.5" /> },
    { id: "humanization", label: t("knowledgePacks.tabHumanization"), icon: <Info className="w-3.5 h-3.5 inline mr-1.5" /> },
    { id: "patterns", label: t("knowledgePacks.tabPatterns"), icon: <Copy className="w-3.5 h-3.5 inline mr-1.5" />, badge: frPatterns.length + enPatterns.length },
  ];

  const tabColors: Record<TabId, { active: string; inactive: string }> = {
    metrics: { active: "bg-signal/10 text-signal", inactive: "text-muted-foreground hover:text-foreground" },
    global: { active: "bg-ambre/10 text-ambre", inactive: "text-muted-foreground hover:text-foreground" },
    humanization: { active: "bg-ambre/10 text-ambre", inactive: "text-muted-foreground hover:text-foreground" },
    patterns: { active: "bg-signal/10 text-signal", inactive: "text-muted-foreground hover:text-foreground" },
  };

  return (
    <>
      <Helmet>
        <title>Knowledge Packs — UnRobot</title>
        <meta name="description" content={t("knowledgePacks.metaDescription")} />
        <link rel="canonical" href="https://unrobot.app/knowledge" />
        <meta property="og:url" content="https://unrobot.app/knowledge" />
        <meta property="og:site_name" content="UnRobot" />
        <Breadcrumbs items={PAGE_BREADCRUMBS["/knowledge"]} />
      </Helmet>
      <div className="min-h-screen">
        <Header
          title="Knowledge Packs"
          subtitle={t("knowledgePacks.subtitle")}
        />

        <div className="container mx-auto max-w-4xl px-4 sm:px-6 pb-12 space-y-5">
          {/* Stats bar */}
          <div className="flex flex-wrap items-center gap-4 text-[10px] text-muted-foreground font-mono">
            <span>{t("knowledgePacks.metricsCountLabel", { count: metricList.length })}</span>
            <span className="text-signal">{t("knowledgePacks.composites", { count: compositeCount })}</span>
            <span>{t("knowledgePacks.totalWeight", { total: totalWeight.toFixed(3) })}</span>
            {isDirty && <span className="text-amber-500">{t("knowledgePacks.unsavedChanges")}</span>}
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleValidate} className="border-signal/40 text-signal hover:bg-signal/10 hover:text-signal">
              <CheckCircle className="w-3.5 h-3.5" />
              {t("knowledgePacks.validate")}
            </Button>
            <Button variant="outline" size="sm" onClick={handleExport} className="border-border text-foreground hover:bg-accent">
              <Download className="w-3.5 h-3.5" />
              {t("knowledgePacks.export")}
            </Button>
            <Button variant="outline" size="sm" onClick={handleImport} className="border-border text-foreground hover:bg-accent">
              <Upload className="w-3.5 h-3.5" />
              {t("knowledgePacks.import")}
            </Button>
            <Button variant="outline" size="sm" onClick={handleCopy} className="border-border text-foreground hover:bg-accent">
              <Copy className="w-3.5 h-3.5" />
              {t("knowledgePacks.copy")}
            </Button>
            <Button variant="ghost" size="sm" onClick={handleReset}>
              <RotateCcw className="w-3.5 h-3.5" />
              {t("knowledgePacks.reset")}
            </Button>
            <input ref={fileInputRef} type="file" accept=".json" className="hidden" onChange={handleFileChange} />
          </div>

          {/* Validation results */}
          {validation && (
            <div className="space-y-2 animate-fade-in">
              {validation.errors.map((err, i) => (
                <div key={`err-${i}`} className="flex items-start gap-2 p-2.5 rounded-lg bg-destructive/10 border border-destructive/20 text-xs text-destructive">
                  <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  {err}
                </div>
              ))}
              {validation.warnings.map((w, i) => (
                <div key={`warn-${i}`} className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs text-amber-500">
                  <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  {w}
                </div>
              ))}
              {validation.valid && validation.warnings.length === 0 && (
                <div className="flex items-center gap-2 p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-500">
                  <CheckCircle className="w-3.5 h-3.5" />
                  {t("knowledgePacks.allChecksPassed")}
                </div>
              )}
            </div>
          )}

          {/* Tabs */}
          <div className="flex gap-1 p-1 rounded-lg bg-card/50 border border-border w-fit overflow-x-auto">
            {tabs.map((tab) => {
              const colors = tabColors[tab.id];
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-4 py-2 rounded-md text-xs font-medium transition-colors font-machine ${
                    activeTab === tab.id ? colors.active : colors.inactive
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                  {tab.badge !== undefined && tab.badge > 0 && (
                    <span className="ml-1.5 opacity-60">{tab.badge}</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Metrics Tab */}
          {activeTab === "metrics" && (
            <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1 custom-scrollbar">
              {metricList.map((m) => (
                <MetricRow
                  key={m.id}
                  metric={m}
                  onChange={handleChange}
                  onThresholdChange={handleThresholdChange}
                  onParamChange={handleParamChange}
                  expanded={expandedMetric === m.id}
                  onToggle={() => setExpandedMetric(prev => prev === m.id ? null : m.id)}
                />
              ))}
            </div>
          )}

          {/* Global Tab */}
          {activeTab === "global" && (
            <div className="space-y-4">
              <div className="rounded-lg border border-border bg-card/50 p-4 space-y-4">
                <div className="text-[9px] uppercase tracking-wider text-muted-foreground">{t("knowledgePacks.globalConfig")}</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="flex justify-between p-2 rounded bg-background/50">
                    <span className="text-muted-foreground">{t("knowledgePacks.maxPatternPoints")}</span>
                    <span className="font-mono">{globalConfig.maxPatternPoints}</span>
                  </div>
                  <div className="flex justify-between p-2 rounded bg-background/50">
                    <span className="text-muted-foreground">{t("knowledgePacks.minAnalysisLength")}</span>
                    <span className="font-mono">{globalConfig.minAnalysisLength} {t("knowledgePacks.minAnalysisLengthUnit")}</span>
                  </div>
                  <div className="flex justify-between p-2 rounded bg-background/50">
                    <span className="text-muted-foreground">{t("knowledgePacks.maxExamples")}</span>
                    <span className="font-mono">{globalConfig.maxExamples}</span>
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-border bg-card/50 p-4 space-y-3">
                <div className="text-[9px] uppercase tracking-wider text-muted-foreground">SUCKS</div>
                {Object.entries(globalConfig.sucks).map(([key, dim]) => (
                  <div key={key} className="p-2 rounded bg-background/50 space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium">{key}</span>
                      <span className="text-muted-foreground font-mono">{dim.weight}</span>
                    </div>
                    {dim.bonus && <div className="text-[10px] text-muted-foreground">{t("knowledgePacks.bonus", { value: dim.bonus })}</div>}
                    {dim.penalty && <div className="text-[10px] text-muted-foreground">{t("knowledgePacks.penalty", { value: dim.penalty })}</div>}
                    {dim.threshold && <div className="text-[10px] text-muted-foreground">{t("knowledgePacks.thresholdLabel", { value: dim.threshold })}</div>}
                    {dim.flag && <div className="text-[10px] text-muted-foreground">{t("knowledgePacks.flag", { value: dim.flag })}</div>}
                  </div>
                ))}
              </div>

              <div className="rounded-lg border border-border bg-card/50 p-4 space-y-3">
                <div className="text-[9px] uppercase tracking-wider text-muted-foreground">Pattern Engine</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  <div className="flex justify-between p-2 rounded bg-background/50">
                    <span className="text-muted-foreground">{t("knowledgePacks.staccatoMinWords")}</span>
                    <span className="font-mono">{globalConfig.patternEngine.staccatoMinWords}</span>
                  </div>
                  <div className="flex justify-between p-2 rounded bg-background/50">
                    <span className="text-muted-foreground">{t("knowledgePacks.staccatoRun")}</span>
                    <span className="font-mono">{globalConfig.patternEngine.staccatoRunLength}</span>
                  </div>
                  <div className="flex justify-between p-2 rounded bg-background/50">
                    <span className="text-muted-foreground">{t("knowledgePacks.pointsPerHit")}</span>
                    <span className="font-mono">{globalConfig.patternEngine.staccatoPointsPerHit}</span>
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-border bg-card/50 p-4 space-y-3">
                <div className="text-[9px] uppercase tracking-wider text-muted-foreground">{t("knowledgePacks.colorThresholds")}</div>
                <div className="space-y-1.5">
                  {globalConfig.colorThresholds.map((ct, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs p-2 rounded bg-background/50">
                      <span className="w-3 h-3 rounded-full" style={{ backgroundColor: ct.color }} />
                      <span className="text-muted-foreground">{t("knowledgePacks.scoreGte", { min: ct.min })}</span>
                      <span className="font-mono text-muted-foreground">{ct.color}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Humanization Tab */}
          {activeTab === "humanization" && (
            <div className="space-y-4">
              <div className="rounded-lg border border-border bg-card/50 p-4 space-y-3">
                <div className="text-[9px] uppercase tracking-wider text-muted-foreground">{t("knowledgePacks.humanizationConfig")}</div>
                <div className="text-xs text-muted-foreground">
                  {t("knowledgePacks.minTextLength", { count: humanizationConfig.minTextLength })}
                </div>
              </div>

              <div className="rounded-lg border border-border bg-card/50 p-4 space-y-3">
                <div className="text-[9px] uppercase tracking-wider text-muted-foreground">{t("knowledgePacks.subScores", { count: Object.keys(humanizationConfig.scores).length })}</div>
                <div className="max-h-[400px] overflow-y-auto space-y-2 custom-scrollbar">
                  {Object.entries(humanizationConfig.scores).map(([id, cfg]) => (
                    <div key={id} className="p-2.5 rounded bg-background/50 space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium">{id}</span>
                        <span className="text-muted-foreground">minItems: {cfg.minItems}</span>
                      </div>
                      {Object.keys(cfg.thresholds).length > 0 && (
                        <div className="text-[10px] text-muted-foreground">
                          {t("knowledgePacks.thresholdsLabel", { values: Object.entries(cfg.thresholds).map(([k, v]) => `${k}=${v}`).join(', ') })}
                        </div>
                      )}
                      {Object.keys(cfg.params).length > 0 && (
                        <div className="text-[10px] text-muted-foreground">
                          {t("knowledgePacks.paramsLabel", { values: Object.entries(cfg.params).map(([k, v]) => `${k}=${v}`).join(', ') })}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-border bg-card/50 p-4 space-y-3">
                <div className="text-[9px] uppercase tracking-wider text-muted-foreground">{t("knowledgePacks.classificationRules")}</div>
                <div className="max-h-[300px] overflow-y-auto space-y-2 custom-scrollbar">
                  {humanizationConfig.classificationRules.map((rule, i) => (
                    <div key={i} className="p-2.5 rounded bg-background/50 space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium">{rule.name}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-signal/10 text-signal">{rule.classification}</span>
                      </div>
                      <div className="text-[10px] text-muted-foreground">{rule.label}</div>
                      <div className="text-[10px] text-muted-foreground font-mono">
                        {rule.conditions.map(c => `${c.score}${c.op}${c.value}`).join(' & ')}
                        {rule.confirmConditions && ` | confirm: ${rule.confirmConditions.map(c => `${c.score}${c.op}${c.value}`).join(' | ')}`}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Patterns Tab */}
          {activeTab === "patterns" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="text-xs text-muted-foreground">
                  {t("knowledgePacks.patternsCount", { fr: frPatterns.length, en: enPatterns.length })}
                </div>
              </div>

              {/* FR Patterns */}
              <div className="rounded-lg border border-border bg-card/50 overflow-hidden">
                <div className="p-3 border-b border-border">
                  <div className="text-xs font-medium text-foreground">{t("knowledgePacks.frPatterns", { count: frPatterns.length })}</div>
                </div>
                <div className="max-h-[350px] overflow-y-auto space-y-0.5 p-2 custom-scrollbar">
                  {frPatterns.map((p, i) => (
                    <div key={`fr-${i}`} className="p-2 rounded hover:bg-white/[0.02] transition-colors">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-signal/10 text-signal font-medium">{p.severity}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-background text-muted-foreground">{p.points}pts</span>
                        <span className="text-[10px] text-muted-foreground truncate">{p.category}</span>
                      </div>
                      <div className="text-[10px] text-muted-foreground">{p.issue}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* EN Patterns */}
              <div className="rounded-lg border border-border bg-card/50 overflow-hidden">
                <div className="p-3 border-b border-border">
                  <div className="text-xs font-medium text-foreground">{t("knowledgePacks.enPatterns", { count: enPatterns.length })}</div>
                </div>
                <div className="max-h-[350px] overflow-y-auto space-y-0.5 p-2 custom-scrollbar">
                  {enPatterns.map((p, i) => (
                    <div key={`en-${i}`} className="p-2 rounded hover:bg-white/[0.02] transition-colors">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-ambre/10 text-ambre font-medium">{p.severity}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-background text-muted-foreground">{p.points}pts</span>
                        <span className="text-[10px] text-muted-foreground truncate">{p.category}</span>
                      </div>
                      <div className="text-[10px] text-muted-foreground">{p.issue}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default KnowledgePacks;