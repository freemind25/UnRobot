/**
 * KnowledgePackPanel — Panneau de gestion des Knowledge Packs
 *
 * Sous-onglets :
 *  - Explorer    : Parcourir les modules de connaissances
 *  - Packs       : Créer, exporter, importer, supprimer des packs
 *  - Comparaison : Diff côte à côte de deux packs
 */

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { useKnowledgePackStore } from '@/lib/knowledge/knowledgePackStore'
import { comparePacks } from '@/lib/knowledge/knowledgePackEngine'
import type { KnowledgeModuleSelection } from '@/lib/knowledge/knowledgePackEngine'
import type { DomainType } from '@/lib/knowledge/domainTemplates'
import {
  Database, Package, GitCompare, Plus, Download, Upload, Trash2,
  ChevronRight, ChevronDown, CheckCircle2, XCircle, AlertTriangle,
} from 'lucide-react'

// ── Sub-tabs ────────────────────────────────────────────────────────

type SubTab = 'explorer' | 'packs' | 'comparaison'

const SUB_TABS: { id: SubTab; label: string; icon: React.ReactNode }[] = [
  { id: 'explorer', label: 'Explorer', icon: <Database className="w-3.5 h-3.5" /> },
  { id: 'packs', label: 'Packs', icon: <Package className="w-3.5 h-3.5" /> },
  { id: 'comparaison', label: 'Comparaison', icon: <GitCompare className="w-3.5 h-3.5" /> },
]

// ── Domain labels ──────────────────────────────────────────────────

const DOMAIN_LABELS: Record<DomainType, string> = {
  academic: 'Académique',
  journalistic: 'Journalistique',
  technical: 'Technique',
  creative: 'Créatif',
  business: 'Professionnel',
  legal: 'Juridique',
}

// ── All modules checkbox default ───────────────────────────────────

const ALL_MODULES: KnowledgeModuleSelection = {
  metrics: true, patterns: true, rules: true, forensics: true,
  humanization: true, modeWeights: true, domainTemplates: true, phrases: true,
}

const MODULE_LABELS: Record<keyof KnowledgeModuleSelection, string> = {
  metrics: 'Métriques', patterns: 'Patterns IA', rules: 'Règles',
  forensics: 'Forensique', humanization: 'Humanisation',
  modeWeights: 'Poids par mode', domainTemplates: 'Domaines', phrases: 'Phrases & Connecteurs',
}

// ══════════════════════════════════════════════════════════════════
//  Explorer Sub-tab
// ══════════════════════════════════════════════════════════════════

function ExplorerTab() {
  const { availableModules, stats } = useKnowledgePackStore()
  const [expandedModule, setExpandedModule] = useState<string | null>(null)

  // Get a small sample of items for expanded modules
  const sampleItems = useMemo(() => {
    const store = useKnowledgePackStore.getState()
    // We re-use the modules list — the item samples are shown from the data
    return null
  }, [])

  return (
    <div className="space-y-4">
      {/* Stats bar */}
      {stats && (
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {[
            { label: 'Métriques', val: stats.totalMetrics },
            { label: 'Patterns', val: stats.totalPatterns },
            { label: 'Règles', val: stats.totalRules },
            { label: 'Forensics', val: stats.totalForensics },
            { label: 'Modes', val: stats.totalModes },
            { label: 'Domaines', val: stats.totalDomains },
          ].map((s) => (
            <div key={s.label} className="text-center p-2 rounded bg-secondary/50">
              <div className="text-base font-bold text-foreground">{s.val}</div>
              <div className="text-[10px] text-muted-foreground">{s.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Module cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {availableModules.map((mod) => {
          const isExpanded = expandedModule === mod.id
          return (
            <div
              key={mod.id}
              className="rounded-lg border border-border bg-card/50 p-3 cursor-pointer hover:bg-card/80 transition-colors"
              onClick={() => setExpandedModule(isExpanded ? null : mod.id)}
            >
              <div className="flex items-center justify-between">
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-foreground">{mod.label}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">{mod.description}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0 ml-2">
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-secondary text-muted-foreground">
                    {mod.itemCount}
                  </span>
                  {isExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
                  )}
                </div>
              </div>
              {isExpanded && (
                <div className="mt-2 pt-2 border-t border-border">
                  <div className="text-[10px] text-muted-foreground">
                    Module « {mod.label} » — {mod.itemCount} éléments disponibles.
                    {mod.itemCount > 5 && ' Les 5 premiers sont affichés ci-dessous.'}
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════
//  Packs Sub-tab
// ══════════════════════════════════════════════════════════════════

function PacksTab() {
  const {
    packs, selectedPackId, comparisonPair,
    createPack, deletePack, selectPack, setComparisonPair,
    exportPack, importPack, importValidation,
  } = useKnowledgePackStore()

  const [showCreateForm, setShowCreateForm] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [domain, setDomain] = useState<DomainType | ''>('')
  const [modules, setModules] = useState<KnowledgeModuleSelection>({ ...ALL_MODULES })
  const fileInputRef = useRef<HTMLInputElement>(null)

  const activeModuleCount = (m: KnowledgeModuleSelection) =>
    Object.values(m).filter(Boolean).length

  const handleCreate = () => {
    if (!name.trim()) return
    createPack({
      name: name.trim(),
      description: description.trim() || 'Pack de connaissances personnalisé',
      domain: domain || undefined,
      modules,
    })
    setName('')
    setDescription('')
    setDomain('')
    setModules({ ...ALL_MODULES })
    setShowCreateForm(false)
  }

  const handleExport = (id: string) => {
    const json = exportPack(id)
    if (!json) return
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `knowledge-pack-${id}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleImportClick = () => {
    fileInputRef.current?.click()
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const text = reader.result as string
      importPack(text)
    }
    reader.readAsText(file)
    // Reset input
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const toggleCompare = (id: string) => {
    if (!comparisonPair) {
      setComparisonPair([id, ''])
      return
    }
    if (comparisonPair[0] === id) {
      setComparisonPair(null)
      return
    }
    if (!comparisonPair[1]) {
      setComparisonPair([comparisonPair[0], id])
      return
    }
    // Already 2 selected — reset and start new pair
    setComparisonPair([id, ''])
  }

  const isInPair = (id: string) =>
    comparisonPair?.[0] === id || comparisonPair?.[1] === id

  const toggleModule = (key: keyof KnowledgeModuleSelection) => {
    setModules((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  return (
    <div className="space-y-4">
      {/* Actions bar */}
      <div className="flex items-center gap-2 flex-wrap">
        <button
          onClick={() => setShowCreateForm(!showCreateForm)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          Créer un pack
        </button>
        <button
          onClick={handleImportClick}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-border bg-card/50 text-foreground hover:bg-card transition-colors"
        >
          <Upload className="w-3.5 h-3.5" />
          Importer
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json"
          className="hidden"
          onChange={handleFileChange}
        />
      </div>

      {/* Create form */}
      {showCreateForm && (
        <div className="rounded-lg border border-border bg-card/50 p-4 space-y-3">
          <div className="text-sm font-medium text-foreground">Nouveau Knowledge Pack</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] text-muted-foreground block mb-1">Nom *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Mon pack personnalisé"
                className="w-full px-2.5 py-1.5 rounded border border-border bg-background text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <div>
              <label className="text-[10px] text-muted-foreground block mb-1">Domaine (optionnel)</label>
              <select
                value={domain}
                onChange={(e) => setDomain(e.target.value as DomainType | '')}
                className="w-full px-2.5 py-1.5 rounded border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              >
                <option value="">— Aucun —</option>
                {(Object.entries(DOMAIN_LABELS) as [DomainType, string][]).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="text-[10px] text-muted-foreground block mb-1">Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Description du pack"
              className="w-full px-2.5 py-1.5 rounded border border-border bg-background text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          <div>
            <label className="text-[10px] text-muted-foreground block mb-1.5">
              Modules ({activeModuleCount(modules)}/8 sélectionnés)
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {(Object.entries(MODULE_LABELS) as [keyof KnowledgeModuleSelection, string][]).map(([key, label]) => (
                <label
                  key={key}
                  className={`flex items-center gap-1.5 px-2 py-1.5 rounded text-xs cursor-pointer transition-colors ${
                    modules[key] ? 'bg-primary/10 text-primary' : 'bg-secondary/50 text-muted-foreground'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={modules[key] as boolean}
                    onChange={() => toggleModule(key)}
                    className="sr-only"
                  />
                  {modules[key] && <CheckCircle2 className="w-3 h-3" />}
                  {!modules[key] && <XCircle className="w-3 h-3 opacity-40" />}
                  {label}
                </label>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleCreate}
              disabled={!name.trim() || activeModuleCount(modules) === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Package className="w-3.5 h-3.5" />
              Créer
            </button>
            <button
              onClick={() => setShowCreateForm(false)}
              className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              Annuler
            </button>
          </div>
        </div>
      )}

      {/* Import validation result */}
      {importValidation && (
        <div
          className={`rounded-lg border p-3 ${
            importValidation.valid
              ? 'border-success/30 bg-success/5'
              : 'border-destructive/30 bg-destructive/5'
          }`}
        >
          <div className="flex items-center gap-1.5 mb-1">
            {importValidation.valid ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-success" />
                <span className="text-xs font-medium text-success">Pack importé avec succès</span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-3.5 h-3.5 text-destructive" />
                <span className="text-xs font-medium text-destructive">Erreur d'importation</span>
              </>
            )}
          </div>
          {!importValidation.valid && (
            <ul className="text-[10px] text-destructive/80 space-y-0.5 ml-5 list-disc">
              {importValidation.errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Packs list */}
      {packs.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground text-sm">
          <Package className="w-8 h-8 mx-auto mb-2 opacity-30" />
          Aucun pack de connaissances créé.
        </div>
      ) : (
        <div className="space-y-2 max-h-96 overflow-y-auto">
          {packs.map((pack) => (
            <div
              key={pack.id}
              className={`rounded-lg border p-3 transition-colors cursor-pointer ${
                selectedPackId === pack.id
                  ? 'border-primary bg-primary/5'
                  : isInPair(pack.id)
                  ? 'border-warning bg-warning/5'
                  : 'border-border bg-card/50 hover:bg-card'
              }`}
              onClick={() => selectPack(selectedPackId === pack.id ? null : pack.id)}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-foreground truncate">{pack.name}</span>
                    {pack.domain && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-secondary text-muted-foreground shrink-0">
                        {DOMAIN_LABELS[pack.domain]}
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-0.5 line-clamp-1">{pack.description}</p>
                  <div className="flex items-center gap-2 mt-1.5 text-[10px] text-muted-foreground">
                    <span>v{pack.version}</span>
                    <span>•</span>
                    <span>{activeModuleCount(pack.modules)}/8 modules</span>
                    <span>•</span>
                    <span>{new Date(pack.exportedAt).toLocaleString('fr-FR')}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                  <button
                    onClick={() => handleExport(pack.id)}
                    className="p-1 rounded hover:bg-secondary/50 text-muted-foreground hover:text-foreground transition-colors"
                    title="Exporter en JSON"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => toggleCompare(pack.id)}
                    className={`p-1 rounded transition-colors ${
                      isInPair(pack.id)
                        ? 'bg-warning/10 text-warning'
                        : 'hover:bg-secondary/50 text-muted-foreground hover:text-foreground'
                    }`}
                    title="Sélectionner pour comparaison"
                  >
                    <GitCompare className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => deletePack(pack.id)}
                    className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                    title="Supprimer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════
//  Comparaison Sub-tab
// ══════════════════════════════════════════════════════════════════

function ComparaisonTab() {
  const { packs, comparisonPair, setComparisonPair } = useKnowledgePackStore()

  const diffResult = useMemo(() => {
    if (!comparisonPair || !comparisonPair[0] || !comparisonPair[1]) return null
    const packA = packs.find((p) => p.id === comparisonPair[0])
    const packB = packs.find((p) => p.id === comparisonPair[1])
    if (!packA || !packB) return null
    return comparePacks(packA, packB)
  }, [packs, comparisonPair])

  if (!comparisonPair || !comparisonPair[1]) {
    return (
      <div className="text-center py-12 text-muted-foreground text-sm">
        <GitCompare className="w-8 h-8 mx-auto mb-2 opacity-30" />
        <p className="mb-2">Sélectionnez 2 packs pour les comparer.</p>
        <p className="text-xs">
          Utilisez le bouton <GitCompare className="w-3 h-3 inline" /> sur les cartes de packs.
        </p>
        {comparisonPair && comparisonPair[0] && (
          <p className="text-xs mt-2">
            1/2 sélectionné — sélectionnez un second pack.
            <button
              onClick={() => setComparisonPair(null)}
              className="ml-2 text-destructive hover:underline"
            >
              Réinitialiser
            </button>
          </p>
        )}
      </div>
    )
  }

  const packA = packs.find((p) => p.id === comparisonPair[0])
  const packB = packs.find((p) => p.id === comparisonPair[1])

  if (!packA || !packB || !diffResult) {
    return (
      <div className="text-center py-12 text-muted-foreground text-sm">
        <AlertTriangle className="w-8 h-8 mx-auto mb-2 opacity-30" />
        <p>Impossible de trouver les packs sélectionnés.</p>
        <button
          onClick={() => setComparisonPair(null)}
          className="mt-2 text-xs text-destructive hover:underline"
        >
          Réinitialiser la sélection
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {/* Summary */}
      <div className="flex items-center justify-between p-3 rounded-lg border border-border bg-card/50">
        <span className="text-sm font-medium text-foreground truncate">{packA.name}</span>
        <GitCompare className="w-3.5 h-3.5 text-muted-foreground shrink-0 mx-2" />
        <span className="text-sm font-medium text-foreground truncate">{packB.name}</span>
      </div>

      <p className="text-xs text-muted-foreground">{diffResult.summary}</p>

      {/* Diff results */}
      <div className="space-y-2 max-h-96 overflow-y-auto">
        {/* Added */}
        {diffResult.added.length > 0 && (
          <div className="rounded-lg border border-success/20 bg-success/5 p-3">
            <div className="flex items-center gap-1.5 mb-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-success" />
              <span className="text-xs font-medium text-success">
                Ajouts ({diffResult.added.length})
              </span>
            </div>
            <ul className="space-y-0.5 max-h-32 overflow-y-auto">
              {diffResult.added.map((path, i) => (
                <li key={i} className="text-[10px] font-mono text-success/80 pl-4">
                  + {path}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Removed */}
        {diffResult.removed.length > 0 && (
          <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-3">
            <div className="flex items-center gap-1.5 mb-2">
              <XCircle className="w-3.5 h-3.5 text-destructive" />
              <span className="text-xs font-medium text-destructive">
                Suppressions ({diffResult.removed.length})
              </span>
            </div>
            <ul className="space-y-0.5 max-h-32 overflow-y-auto">
              {diffResult.removed.map((path, i) => (
                <li key={i} className="text-[10px] font-mono text-destructive/80 pl-4">
                  - {path}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Modified */}
        {diffResult.modified.length > 0 && (
          <div className="rounded-lg border border-warning/20 bg-warning/5 p-3">
            <div className="flex items-center gap-1.5 mb-2">
              <AlertTriangle className="w-3.5 h-3.5 text-warning" />
              <span className="text-xs font-medium text-warning">
                Modifications ({diffResult.modified.length})
              </span>
            </div>
            <ul className="space-y-1.5 max-h-48 overflow-y-auto">
              {diffResult.modified.map((m, i) => (
                <li key={i} className="text-[10px] font-mono">
                  <span className="text-muted-foreground">{m.path} :</span>{' '}
                  <span className="text-destructive/70 line-through">
                    {typeof m.before === 'number' ? m.before : JSON.stringify(m.before)}
                  </span>
                  {' → '}
                  <span className="text-success/70">
                    {typeof m.after === 'number' ? m.after : JSON.stringify(m.after)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Identical */}
        {diffResult.added.length === 0 && diffResult.removed.length === 0 && diffResult.modified.length === 0 && (
          <div className="text-center py-6 text-muted-foreground text-xs">
            <CheckCircle2 className="w-6 h-6 mx-auto mb-1 text-success" />
            Les deux packs sont identiques.
          </div>
        )}
      </div>

      {/* Reset button */}
      <button
        onClick={() => setComparisonPair(null)}
        className="text-xs text-muted-foreground hover:text-foreground transition-colors"
      >
        ← Réinitialiser la sélection
      </button>
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════
//  Main Panel
// ══════════════════════════════════════════════════════════════════

const KnowledgePackPanel: React.FC = () => {
  const [subTab, setSubTab] = useState<SubTab>('explorer')
  const { loadModuleInfo, comparisonPair } = useKnowledgePackStore()

  useEffect(() => {
    loadModuleInfo()
  }, [loadModuleInfo])

  return (
    <div className="space-y-3">
      {/* Sub-tab bar */}
      <div className="flex items-center gap-1 border-b border-border pb-1">
        {SUB_TABS.map((st) => (
          <button
            key={st.id}
            onClick={() => setSubTab(st.id)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-t text-xs font-medium transition-colors ${
              subTab === st.id
                ? 'text-foreground bg-card border-b-2 border-primary'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {st.icon}
            {st.label}
            {st.id === 'comparaison' && comparisonPair && comparisonPair[1] && (
              <span className="w-1.5 h-1.5 rounded-full bg-warning" />
            )}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {subTab === 'explorer' && <ExplorerTab />}
      {subTab === 'packs' && <PacksTab />}
      {subTab === 'comparaison' && <ComparaisonTab />}
    </div>
  )
}

export default KnowledgePackPanel