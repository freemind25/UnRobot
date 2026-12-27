/**
 * Innovation Center Page — Phase 14
 *
 * Internal space for research, experiments, feature flags, and roadmap tracking.
 */

import React, { useState, useEffect } from 'react'

const EssayOutlinePanel = React.lazy(() =>
  import('@/components/TextCleaner/EssayOutlinePanel').then(m => ({ default: m.EssayOutlinePanel }))
);
import { Helmet } from 'react-helmet-async'
import { getFeatureFlags, toggleFeatureFlag, getInnovationRoadmap, getResearchNotes, saveResearchNote, getBenchmarkRuns } from '@/lib/innovationCenterStore'
import type { InnovationRoadmapItem, BenchmarkRun } from '@/lib/innovationCenter'
import { Header } from '@/components/TextCleaner/Header'
import { Button } from '@/components/ui/button'
import { FlaskConical, Flag, BookOpen, Map, ToggleLeft, ToggleRight, Plus, Trash2, BarChart3, TestTube, Package } from 'lucide-react'

type Tab = 'research' | 'flags' | 'roadmap' | 'benchmarks' | 'experiments' | 'knowledge' | 'compare' | 'atelier'

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: 'research', label: 'Recherche', icon: <BookOpen className="w-3.5 h-3.5" /> },
  { id: 'benchmarks', label: 'Benchmarks', icon: <BarChart3 className="w-3.5 h-3.5" /> },
  { id: 'compare', label: 'Concurrents', icon: <FlaskConical className="w-3.5 h-3.5" /> },
  { id: 'experiments', label: 'Expériences', icon: <TestTube className="w-3.5 h-3.5" /> },
  { id: 'knowledge', label: 'Knowledge', icon: <Package className="w-3.5 h-3.5" /> },
  { id: 'atelier', label: 'Atelier', icon: <BookOpen className="w-3.5 h-3.5" /> },
  { id: 'flags', label: 'Feature Flags', icon: <Flag className="w-3.5 h-3.5" /> },
  { id: 'roadmap', label: 'Roadmap', icon: <Map className="w-3.5 h-3.5" /> },
]

const STATUS_COLORS: Record<string, string> = {
  'planned': 'text-muted-foreground', 'in-progress': 'text-[var(--color-signal)]',
  'completed': 'text-success', 'deferred': 'text-warning',
}

interface JsonRoadmapItem { id: string; title: string; status: string; phase: number }

const STATUS_MAP: Record<string, InnovationRoadmapItem['status']> = {
  done: 'completed', 'in-progress': 'in-progress', planned: 'planned', deferred: 'deferred',
}

const InnovationCenter: React.FC = () => {
  const [tab, setTab] = useState<Tab>('roadmap')
  const [flags, setFlags] = useState(() => getFeatureFlags())
  const fallbackRoadmap = getInnovationRoadmap()
  const [roadmap, setRoadmap] = useState(fallbackRoadmap)
  const notes = getResearchNotes()
  const benchmarkRuns = getBenchmarkRuns()

  useEffect(() => {
    fetch('/innovation-roadmap.json')
      .then(r => r.json())
      .then((data: { items: JsonRoadmapItem[] }) => {
        setRoadmap(data.items.map(it => ({
          id: it.id, title: it.title, description: `Phase ${it.phase}`,
          status: STATUS_MAP[it.status] ?? 'planned', priority: 'medium' as const,
          milestone: `P${it.phase}`, estimatedSprint: it.phase,
          dependencies: [], tags: [],
        })))
      })
      .catch(() => { /* keep fallback */ })
  }, [])

  return (
    <>
      <Helmet>
        <title>Innovation Center — UnRobot</title>
        <meta name="description" content="Espace interne de recherche et expérimentation." />
      </Helmet>
      <div className="min-h-screen">
        <Header title="Innovation Center" subtitle="Recherche, expérimentation et suivi de la roadmap interne." />
        <div className="container mx-auto max-w-4xl px-4 sm:px-6 pb-12 space-y-5">
          {/* Tabs */}
          <div className="flex gap-1 border-b border-border pb-px">
            {TABS.map(t => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium transition-colors border-b-2 -mb-px ${
                  tab === t.id
                    ? 'border-[var(--color-signal)] text-[var(--color-signal)]'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                {t.icon}
                {t.label}
              </button>
            ))}
          </div>

          {/* Research */}
          {tab === 'research' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">{notes.length} note(s) de recherche</span>
                <Button variant="outline" size="sm"><Plus className="w-3 h-3" /> Nouvelle note</Button>
              </div>
              {notes.length === 0 && (
                <div className="text-center py-12 text-muted-foreground text-sm">
                  <FlaskConical className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  Aucune note de recherche. Commencez par documenter une observation ou une hypothèse.
                </div>
              )}
            </div>
          )}

          {/* Benchmarks */}
          {tab === 'benchmarks' && (
            <div className="space-y-3">
              <span className="text-xs text-muted-foreground">{benchmarkRuns.length} exécution(s) de benchmark</span>
              {benchmarkRuns.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground text-sm">
                  <BarChart3 className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  Aucun benchmark enregistré. Lancez le pipeline de régression pour voir les résultats ici.
                </div>
              ) : (
                benchmarkRuns.map(run => (
                  <div key={run.id} className="p-3 rounded-lg border border-border bg-card/50 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">{run.version}</span>
                        {run.commit && <span className="text-[10px] font-mono text-muted-foreground">{run.commit.slice(0, 7)}</span>}
                      </div>
                      <span className="text-[10px] text-muted-foreground">{new Date(run.timestamp).toLocaleString('fr-FR')}</span>
                    </div>
                    <div className="grid grid-cols-4 gap-2 text-center">
                      <div className="p-2 rounded bg-secondary/50">
                        <div className="text-[10px] text-muted-foreground">Score IA moy.</div>
                        <div className="text-sm font-bold">{run.summary.aiAvgScore}%</div>
                      </div>
                      <div className="p-2 rounded bg-secondary/50">
                        <div className="text-[10px] text-muted-foreground">Score Humain moy.</div>
                        <div className="text-sm font-bold">{run.summary.humanAvgScore}%</div>
                      </div>
                      <div className="p-2 rounded bg-secondary/50">
                        <div className="text-[10px] text-muted-foreground">Séparation</div>
                        <div className="text-sm font-bold">{run.summary.separation}</div>
                      </div>
                      <div className="p-2 rounded bg-secondary/50">
                        <div className="text-[10px] text-muted-foreground">Pass/Fail</div>
                        <div className="text-sm font-bold text-success">{run.summary.passed}<span className="text-muted-foreground font-normal">/{run.summary.totalTests}</span></div>
                      </div>
                    </div>
                    {run.results.length > 0 && (
                      <div className="space-y-1">
                        {run.results.slice(0, 5).map(r => (
                          <div key={r.corpusId} className="flex items-center justify-between text-xs">
                            <span className="text-muted-foreground">{r.source}</span>
                            <div className="flex items-center gap-2">
                              <span className={r.score >= 45 ? 'text-destructive font-medium' : 'text-success'}>{r.score}%</span>
                              {r.delta != null && <span className="text-[10px] text-muted-foreground">({r.delta > 0 ? '+' : ''}{r.delta})</span>}
                            </div>
                          </div>
                        ))}
                        {run.results.length > 5 && <span className="text-[10px] text-muted-foreground">+{run.results.length - 5} autres...</span>}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* Experiments */}
          {tab === 'experiments' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">0 expérience(s)</span>
                <Button variant="outline" size="sm"><Plus className="w-3 h-3" /> Nouvelle expérience</Button>
              </div>
              <div className="text-center py-12 text-muted-foreground text-sm">
                <TestTube className="w-8 h-8 mx-auto mb-2 opacity-30" />
                Aucune expérience enregistrée. Créez un test A/B pour comparer deux configurations du moteur.
              </div>
            </div>
          )}

          {/* Knowledge */}
          {tab === 'knowledge' && (
            <div className="space-y-3">
              <div className="p-3 rounded-lg border border-border bg-card/50 space-y-2">
                <div className="flex items-center gap-2">
                  <Package className="w-4 h-4 text-[var(--color-signal)]" />
                  <span className="text-sm font-medium">Knowledge Pack actuel</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2 rounded bg-secondary/50">
                    <div className="text-[10px] text-muted-foreground">Version</div>
                    <div className="font-medium">{typeof localStorage !== 'undefined' ? localStorage.getItem('unrobot-knowledge-version') || 'v2026.07' : 'v2026.07'}</div>
                  </div>
                  <div className="p-2 rounded bg-secondary/50">
                    <div className="text-[10px] text-muted-foreground">Métriques</div>
                    <div className="font-medium">17 modules actifs</div>
                  </div>
                  <div className="p-2 rounded bg-secondary/50">
                    <div className="text-[10px] text-muted-foreground">Patterns LIC</div>
                    <div className="font-medium">Chargé depuis registry</div>
                  </div>
                  <div className="p-2 rounded bg-secondary/50">
                    <div className="text-[10px] text-muted-foreground">Dernière mise à jour</div>
                    <div className="font-medium">{typeof localStorage !== 'undefined' ? (localStorage.getItem('unrobot-knowledge-last-update') || 'Jamais') : 'Jamais'}</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Feature Flags */}
          {tab === 'flags' && (
            <div className="space-y-2">
              {flags.map(flag => (
                <div key={flag.id} className="flex items-center justify-between p-3 rounded-lg border border-border bg-card/50">
                  <div>
                    <div className="text-sm font-medium text-foreground">{flag.name}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">{flag.description}</div>
                    <div className="flex gap-2 mt-1">
                      {flag.environments.map(env => (
                        <span key={env} className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-secondary text-muted-foreground">{env}</span>
                      ))}
                      {flag.rolloutPercent < 100 && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--color-signal)]/10 text-[var(--color-signal)]">{flag.rolloutPercent}%</span>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => setFlags(toggleFeatureFlag(flag.id))}
                    className="shrink-0 p-1 rounded hover:bg-secondary transition-colors"
                    aria-label={flag.enabled ? 'Désactiver' : 'Activer'}
                  >
                    {flag.enabled
                      ? <ToggleRight className="w-6 h-6 text-[var(--color-signal)]" />
                      : <ToggleLeft className="w-6 h-6 text-muted-foreground/40" />
                    }
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Roadmap */}
          {tab === 'roadmap' && (
            <div className="space-y-2">
              {roadmap.map((item, i) => (
                <div key={item.id} className="flex items-start gap-3 p-3 rounded-lg border border-border bg-card/50">
                  <span className="text-[10px] font-mono text-muted-foreground shrink-0 mt-0.5 w-5 text-right">{i + 1}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-foreground truncate">{item.title}</span>
                      <span className={`text-[10px] font-mono ${STATUS_COLORS[item.status] ?? ''}`}>{item.status}</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">{item.description}</p>
                    <div className="flex gap-2 mt-1">
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-secondary text-muted-foreground">{item.milestone}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-secondary text-muted-foreground">Sprint {item.estimatedSprint}</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded ${
                        item.priority === 'high' ? 'bg-destructive/10 text-destructive' :
                        item.priority === 'medium' ? 'bg-warning/10 text-warning' : 'bg-secondary text-muted-foreground'
                      }`}>{item.priority}</span>
                    </div>
                    <div className="flex gap-1 mt-1.5">
                      {item.tags.map(tag => (
                        <span key={tag} className="text-[9px] font-mono px-1 py-px rounded border border-border text-muted-foreground">{tag}</span>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Comparatif concurrents — inspired by wigolo's transparent 4-way benchmark */}
          {tab === 'compare' && (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">
                Comparaison honnête des capacités. Données basées sur les documentations publiques et nos propres tests (juillet 2026).
                Comme wigolo le fait : « judge on the evidence alone, no favoritism ».
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left p-2 font-medium text-muted-foreground">Capacité</th>
                      <th className="p-2 font-medium text-[var(--color-signal)]">UnRobot</th>
                      <th className="p-2 font-medium text-muted-foreground">GPTZero</th>
                      <th className="p-2 font-medium text-muted-foreground">Originality.ai</th>
                      <th className="p-2 font-medium text-muted-foreground">Copyleaks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      ['Detection 100% locale (offline)', true, false, false, false],
                      ['Modèle ONNX explicite (XGBoost v3, F1=0.97)', true, false, false, false],
                      ['Score décomposé par module (transparence)', true, false, false, false],
                      ['Détection de contournement (paraphrase shield)', true, 'partiel', false, false],
                      ['28 modules d\'analyse linguistique', true, '~7', '~5', '~6'],
                      ['Multi-langue (FR, EN, AR)', true, true, true, true],
                      ['Empreinte de style (fingerprint)', true, false, false, false],
                      ['Détection de plagiat (MinHash + TF-IDF)', true, false, true, true],
                      ['Humanisation assistée (OmniRoute)', true, false, false, false],
                      ['Détection d\'humanisation (anti-bypass)', true, false, false, false],
                      ['Analyse forensique (8 indicateurs)', true, false, false, false],
                      ['Système de knowledge packs (extensible)', true, false, false, false],
                      ['Classification HUMAN/MIXED/AI', true, true, false, false],
                      ['Lissage HMM par phrase', true, true, false, false],
                      ['Aucune clé API requise', true, false, false, false],
                      ['Open-source (AGPL-3.0)', true, false, false, false],
                      ['Coût par analyse', '0 €', '~0.01 $', '~0.03 $', '~0.02 $'],
                      ['Données stockées localement uniquement', true, false, false, false],
                    ].map(([feature, unrobot, gptzero, orig, copyleaks], i) => (
                      <tr key={i} className={i % 2 === 0 ? 'bg-card/30' : ''}>
                        <td className="p-2 text-foreground">{feature as string}</td>
                        <td className="p-2 text-center">
                          {typeof unrobot === 'boolean'
                            ? (unrobot ? '✓' : '—')
                            : <span className="font-mono text-[10px]">{unrobot as string}</span>
                          }
                        </td>
                        <td className="p-2 text-center text-muted-foreground">
                          {typeof gptzero === 'boolean'
                            ? (gptzero ? '✓' : '—')
                            : <span className="font-mono text-[10px]">{gptzero as string}</span>
                          }
                        </td>
                        <td className="p-2 text-center text-muted-foreground">
                          {typeof orig === 'boolean'
                            ? (orig ? '✓' : '—')
                            : <span className="font-mono text-[10px]">{orig as string}</span>
                          }
                        </td>
                        <td className="p-2 text-center text-muted-foreground">
                          {typeof copyleaks === 'boolean'
                            ? (copyleaks ? '✓' : '—')
                            : <span className="font-mono text-[10px]">{copyleaks as string}</span>
                          }
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-[10px] text-muted-foreground/60 text-right">
                Source : documentations publiques + tests internes. Dernière mise à jour : juillet 2026.
              </p>
            </div>
          )}

          {tab === 'atelier' && (
            <div className="space-y-3">
              <EssayOutlinePanel />
            </div>
          )}
        </div>
      </div>
    </>
  )
}

export default InnovationCenter