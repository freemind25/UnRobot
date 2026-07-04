/**
 * Innovation Center Page — Phase 14
 *
 * Internal space for research, experiments, feature flags, and roadmap tracking.
 */

import React, { useState, useEffect } from 'react'
import { Helmet } from 'react-helmet-async'
import { getFeatureFlags, toggleFeatureFlag, getInnovationRoadmap, getResearchNotes, saveResearchNote } from '@/lib/innovationCenterStore'
import type { InnovationRoadmapItem } from '@/lib/innovationCenter'
import { Header } from '@/components/TextCleaner/Header'
import { Button } from '@/components/ui/button'
import { FlaskConical, Flag, BookOpen, Map, ToggleLeft, ToggleRight, Plus, Trash2 } from 'lucide-react'

type Tab = 'research' | 'flags' | 'roadmap'

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: 'research', label: 'Recherche', icon: <BookOpen className="w-3.5 h-3.5" /> },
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
  const flags = getFeatureFlags()
  const fallbackRoadmap = getInnovationRoadmap()
  const [roadmap, setRoadmap] = useState(fallbackRoadmap)
  const notes = getResearchNotes()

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
                    onClick={() => toggleFeatureFlag(flag.id)}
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
        </div>
      </div>
    </>
  )
}

export default InnovationCenter