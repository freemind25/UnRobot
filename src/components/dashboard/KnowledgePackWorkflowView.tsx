/**
 * Knowledge Pack Workflow View
 *
 * Full workflow UI for Knowledge Pack management: current version display,
 * export/import, version history, and rollback capabilities.
 */

import { useState, useCallback, useRef } from 'react';
import {
  Package, Download, Upload, History, RotateCcw, CheckCircle2, XCircle,
  AlertTriangle, FileJson, Database, Clock, Tag, Shield, ChevronDown, ChevronUp,
  Info, RefreshCw, ArrowRight, ArrowLeftRight,
} from 'lucide-react';
import {
  getActiveVersion, buildBundle, validatePack, importPack, rollbackTo,
} from '@/lib/knowledgeEngine';
import type { KnowledgeVersion, KnowledgePackBundle, ImportResult } from '@/lib/knowledgePack';

// ── Content counters config ──────────────────────────────────────────

const CONTENT_ITEMS = [
  { key: 'metricsCount' as const, icon: Activity, label: 'Métriques' },
  { key: 'rulesCount' as const, icon: Shield, label: 'Règles' },
  { key: 'detectorsCount' as const, icon: AlertTriangle, label: 'Détecteurs' },
  { key: 'thresholdsCount' as const, icon: Tag, label: 'Seuils' },
  { key: 'datasetsCount' as const, icon: Database, label: 'Datasets' },
  { key: 'papersCount' as const, icon: FileJson, label: 'Articles' },
  { key: 'recommendationsCount' as const, icon: Info, label: 'Recommandations' },
] as const;

// ── Migration step type labels ───────────────────────────────────────

const STEP_TYPE_LABELS: Record<string, string> = {
  add_metric: 'Ajout métrique',
  remove_metric: 'Suppression métrique',
  update_threshold: 'Mise à jour seuil',
  add_rule: 'Ajout règle',
  remove_rule: 'Suppression règle',
  rename_metric: 'Renommage métrique',
};

// ── Empty import result for validation failures ──────────────────────

const EMPTY_RESULT: ImportResult = {
  success: false,
  version: '',
  report: {
    fromVersion: '',
    toVersion: '',
    date: '',
    changes: {
      metricsCount: 0, rulesCount: 0, detectorsCount: 0,
      thresholdsCount: 0, datasetsCount: 0, papersCount: 0, recommendationsCount: 0,
    },
    migration: { fromVersion: '', toVersion: '', steps: [] },
  },
  canRollback: false,
};

// ── Component ────────────────────────────────────────────────────────

export default function KnowledgePackWorkflowView() {
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [rollbackResult, setRollbackResult] = useState<{ success: boolean; from: string; to: string } | null>(null);
  const [exportSuccess, setExportSuccess] = useState(false);
  const [expandedHistory, setExpandedHistory] = useState(false);
  const [expandedMigration, setExpandedMigration] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeVersion = getActiveVersion();

  // ── Export handler ─────────────────────────────────────────────────

  const handleExport = useCallback(() => {
    const bundle = buildBundle();
    const json = JSON.stringify(bundle, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `unrobot-knowledge-pack-${bundle.manifest.version}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setExportSuccess(true);
    setTimeout(() => setExportSuccess(false), 3000);
  }, []);

  // ── Import handler ─────────────────────────────────────────────────

  const handleFileImport = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        const validation = validatePack(json);
        if (!validation.valid) {
          setValidationErrors(validation.errors);
          setImportResult({ ...EMPTY_RESULT });
          return;
        }
        setValidationErrors([]);
        const result = importPack(json);
        setImportResult(result);
      } catch {
        setValidationErrors(['Fichier JSON invalide : impossible de parser le contenu.']);
        setImportResult({ ...EMPTY_RESULT });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }, []);

  // ── Rollback handler ───────────────────────────────────────────────

  const handleRollback = useCallback((version: string) => {
    const result = rollbackTo(version);
    setRollbackResult({
      success: result.success,
      from: result.fromVersion,
      to: result.toVersion,
    });
  }, []);

  // ── Render ─────────────────────────────────────────────────────────

  return (
    <div className="space-y-3">
      {/* ═══ Section 1: Current Version Card ═══ */}
      {activeVersion ? (
        <div className="p-4 rounded-lg border border-border bg-card/50 space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-xs font-medium text-muted-foreground">Knowledge Pack</div>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--color-signal)]/10 text-[var(--color-signal)]">
              {activeVersion.version}
            </span>
          </div>

          <div className="flex items-center gap-3 text-[11px]">
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <Clock className="w-3 h-3" />
              <span>{new Date(activeVersion.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
            </div>
            <span className={`inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded ${
              activeVersion.isActive
                ? 'bg-emerald-500/10 text-emerald-400'
                : 'bg-secondary text-muted-foreground'
            }`}>
              {activeVersion.isActive ? 'Active' : 'Inactive'}
            </span>
          </div>

          {activeVersion.manifest?.description && (
            <p className="text-xs text-muted-foreground">{activeVersion.manifest.description}</p>
          )}

          {/* Content counters: 3 + 4 grid */}
          <div className="grid grid-cols-4 gap-2 pt-2 border-t border-border sm:grid-cols-7">
            {CONTENT_ITEMS.map(({ key, icon: Icon, label }) => {
              const count = activeVersion.manifest?.contents?.[key] ?? 0;
              return (
                <div key={key} className="flex flex-col items-center gap-1 p-2 rounded bg-secondary/30">
                  <Icon className="w-3.5 h-3.5 text-muted-foreground" />
                  <span className="text-sm font-mono font-medium text-foreground">{count}</span>
                  <span className="text-[10px] text-muted-foreground leading-none">{label}</span>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="text-center py-12 text-muted-foreground text-sm">
          <Database className="w-8 h-8 mx-auto mb-2 opacity-30" />
          <p>Aucune version de Knowledge Pack active.</p>
          <p className="text-[11px] mt-1">Importez un bundle pour initialiser le système.</p>
        </div>
      )}

      {/* ═══ Section 2: Action Buttons ═══ */}
      <div className="flex gap-2">
        <button
          onClick={handleExport}
          className="flex items-center gap-1.5 rounded-md border border-border bg-secondary/50 hover:bg-secondary px-3 py-1.5 text-xs transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          Exporter le bundle
        </button>

        <button
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-1.5 rounded-md border border-border bg-secondary/50 hover:bg-secondary px-3 py-1.5 text-xs transition-colors"
        >
          <Upload className="w-3.5 h-3.5" />
          Importer un bundle
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json"
          className="hidden"
          onChange={handleFileImport}
        />
      </div>

      {/* Export success feedback */}
      {exportSuccess && (
        <div className="flex items-center gap-2 p-2.5 rounded-md border border-emerald-500/20 bg-emerald-500/5 text-xs text-emerald-400">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          Bundle exporté avec succès
        </div>
      )}

      {/* ═══ Section 3: Version History ═══ */}
      <div className="p-4 rounded-lg border border-border bg-card/50 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-medium">
            <History className="w-3.5 h-3.5 text-muted-foreground" />
            Historique des versions
          </div>
          <button
            onClick={() => setExpandedHistory(v => !v)}
            className="p-0.5 rounded hover:bg-secondary transition-colors"
          >
            {expandedHistory
              ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" />
              : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
            }
          </button>
        </div>

        {expandedHistory && (
          <div className="text-xs text-muted-foreground flex items-center gap-1.5 pt-1">
            <Info className="w-3 h-3 shrink-0" />
            Historique non disponible — la fonction `getPackHistory()` n'est pas accessible publiquement.
          </div>
        )}
      </div>

      {/* ═══ Section 4: Import Result Panel ═══ */}
      {importResult && (
        <div className={`p-4 rounded-lg border space-y-3 ${
          importResult.success
            ? 'border-emerald-500/20 bg-emerald-500/5'
            : 'border-red-500/20 bg-red-500/5'
        }`}>
          {importResult.success ? (
            <>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-xs font-medium text-emerald-400">Import réussi</span>
              </div>

              <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                <span className="font-mono text-foreground">{importResult.report.fromVersion || 'none'}</span>
                <ArrowRight className="w-3 h-3" />
                <span className="font-mono text-[var(--color-signal)]">{importResult.report.toVersion}</span>
              </div>

              {/* Content changes */}
              <div className="grid grid-cols-4 gap-1.5 pt-2 border-t border-border/50 sm:grid-cols-7">
                {CONTENT_ITEMS.map(({ key, label }) => {
                  const count = importResult.report.changes?.[key] ?? 0;
                  return (
                    <div key={key} className="text-center p-1.5 rounded bg-secondary/30">
                      <div className="text-xs font-mono font-medium text-foreground">{count}</div>
                      <div className="text-[9px] text-muted-foreground leading-none">{label}</div>
                    </div>
                  );
                })}
              </div>

              {/* Migration steps */}
              {importResult.report.migration?.steps?.length > 0 && (
                <div className="pt-2 border-t border-border/50">
                  <button
                    onClick={() => setExpandedMigration(v => !v)}
                    className="flex items-center gap-1.5 text-[11px] text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <ArrowLeftRight className="w-3 h-3" />
                    <span>{importResult.report.migration.steps.length} étape(s) de migration</span>
                    {expandedMigration
                      ? <ChevronUp className="w-3 h-3" />
                      : <ChevronDown className="w-3 h-3" />
                    }
                  </button>

                  {expandedMigration && (
                    <div className="mt-2 space-y-1 max-h-48 overflow-y-auto">
                      {importResult.report.migration.steps.map((step, i) => (
                        <div
                          key={`${step.type}-${step.targetId}-${i}`}
                          className="flex items-start gap-2 p-1.5 rounded bg-secondary/30 text-[11px]"
                        >
                          <span className="text-[10px] font-mono text-muted-foreground shrink-0 w-4 text-right">
                            {i + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] font-mono px-1 py-px rounded bg-[var(--color-signal)]/10 text-[var(--color-signal)]">
                                {STEP_TYPE_LABELS[step.type] ?? step.type}
                              </span>
                              <span className="font-mono text-foreground">{step.targetId}</span>
                            </div>
                            <p className="text-muted-foreground mt-0.5">{step.description}</p>
                            {(step.oldValue !== undefined || step.newValue !== undefined) && (
                              <div className="flex items-center gap-1.5 mt-0.5 text-[10px]">
                                {step.oldValue !== undefined && (
                                  <span className="font-mono text-muted-foreground line-through">{String(step.oldValue)}</span>
                                )}
                                {step.oldValue !== undefined && step.newValue !== undefined && (
                                  <ArrowRight className="w-2.5 h-2.5 text-muted-foreground" />
                                )}
                                {step.newValue !== undefined && (
                                  <span className="font-mono text-emerald-400">{String(step.newValue)}</span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {importResult.canRollback && (
                <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground pt-1">
                  <RotateCcw className="w-3 h-3" />
                  Restauration possible vers {importResult.previousVersion}
                </div>
              )}
            </>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <XCircle className="w-4 h-4 text-red-400 shrink-0" />
                <span className="text-xs font-medium text-red-400">Échec de l'import</span>
              </div>

              {validationErrors.length > 0 && (
                <div className="space-y-1 pt-2 border-t border-border/50">
                  {validationErrors.map((err, i) => (
                    <div key={i} className="flex items-center gap-2 text-[11px] text-red-400/80">
                      <span className="w-1 h-1 rounded-full bg-red-400/50 shrink-0" />
                      {err}
                    </div>
                  ))}
                </div>
              )}

              <p className="text-[11px] text-muted-foreground">
                Corriger et réessayer. Le fichier doit être un JSON valide avec un manifest, un checksum et une migration.
              </p>
            </>
          )}
        </div>
      )}

      {/* ═══ Section 5: Rollback Result Panel ═══ */}
      {rollbackResult && (
        <div className={`p-4 rounded-lg border space-y-2 ${
          rollbackResult.success
            ? 'border-emerald-500/20 bg-emerald-500/5'
            : 'border-red-500/20 bg-red-500/5'
        }`}>
          {rollbackResult.success ? (
            <>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-xs font-medium text-emerald-400">Restauration réussie</span>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                <span className="font-mono text-foreground">{rollbackResult.from}</span>
                <ArrowRight className="w-3 h-3" />
                <span className="font-mono text-[var(--color-signal)]">{rollbackResult.to}</span>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <XCircle className="w-4 h-4 text-red-400 shrink-0" />
                <span className="text-xs font-medium text-red-400">Échec de la restauration</span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                La version cible est introuvable dans l'historique.
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}