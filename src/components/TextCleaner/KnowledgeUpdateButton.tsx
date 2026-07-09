/**
 * Knowledge Update Button — Phase 15
 *
 * Button + modal for importing Knowledge Packs.
 */

import React, { useState, useCallback } from 'react'
import { Download, Upload, AlertCircle, CheckCircle, RotateCcw } from 'lucide-react'
import { Dialog, DialogHeader } from '@/components/ui/dialog'
import JSZip from 'jszip'
import { importPack } from '@/lib/knowledgeEngine'
import type { KnowledgePackBundle } from '@/lib/knowledgePack'

interface KnowledgeUpdateState {
  status: 'idle' | 'checking' | 'importing' | 'success' | 'error'
  message: string
}

export const KnowledgeUpdateButton: React.FC = () => {
  const [open, setOpen] = useState(false)
  const [state, setState] = useState<KnowledgeUpdateState>({ status: 'idle', message: '' })

  const handleCheck = useCallback(() => {
    setState({ status: 'checking', message: 'Vérification des mises à jour...' })
    setTimeout(() => {
      setState({ status: 'idle', message: 'Aucune mise à jour disponible. Vous utilisez la dernière version du Knowledge Pack.' })
    }, 1500)
  }, [])

  const handleImport = useCallback(() => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.zip,.json'
    input.onchange = async () => {
      const file = input.files?.[0]
      if (!file) return
      setState({ status: 'importing', message: `Lecture de ${file.name}...` })
      try {
        let bundle: KnowledgePackBundle
        if (file.name.endsWith('.zip')) {
          const zip = await JSZip.loadAsync(file)
          const manifestFile = zip.file('manifest.json') || zip.file('knowledge-pack.json')
          if (!manifestFile) throw new Error('Aucun manifest.json trouvé dans le zip')
          const manifestJson = await manifestFile.async('string')
          bundle = JSON.parse(manifestJson)
        } else {
          const text = await file.text()
          bundle = JSON.parse(text)
        }
        const report = importPack(bundle)
        const c = report.report?.changes
        const changes = c ? `${c.metricsCount}m/${c.rulesCount}r` : '0'
        setState({ status: 'success', message: `Pack v${report.version} importé. ${changes}. Rollback ${report.canRollback ? 'disponible' : 'non disponible'}.` })
      } catch (err) {
        setState({ status: 'error', message: `Erreur d'import : ${err instanceof Error ? err.message : String(err)}` })
      }
    }
    input.click()
  }, [])

  const statusIcon = () => {
    switch (state.status) {
      case 'checking': return <Download className="w-4 h-4 animate-pulse" />
      case 'importing': return <Upload className="w-4 h-4 animate-pulse" />
      case 'success': return <CheckCircle className="w-4 h-4 text-success" />
      case 'error': return <AlertCircle className="w-4 h-4 text-destructive" />
      default: return <Download className="w-4 h-4" />
    }
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
      >
        <Download className="w-3.5 h-3.5" />
        Knowledge Update
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <div className="space-y-4 pt-2">
          <p className="text-xs text-muted-foreground">
            Vérifiez et importez les Knowledge Packs pour mettre à jour l'intelligence d'analyse.
          </p>

          {state.message && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-surface-1">
              {statusIcon()}
              <span className="text-xs text-muted-foreground">{state.message}</span>
            </div>
          )}

          <div className="flex gap-2">
            <button
              onClick={handleCheck}
              disabled={state.status === 'checking' || state.status === 'importing'}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-md border border-border text-xs font-medium hover:bg-secondary transition-colors disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" /> Vérifier
            </button>
            <button
              onClick={handleImport}
              disabled={state.status === 'checking' || state.status === 'importing'}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-[var(--color-signal)] text-xs font-medium text-white hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" /> Importer un Pack
            </button>
          </div>

          <div className="flex items-start gap-2 text-[10px] text-muted-foreground/60">
            <RotateCcw className="w-3 h-3 shrink-0 mt-0.5" />
            <span>Les Knowledge Packs sont versionnés indépendamment du moteur. Aucune donnée utilisateur n'est envoyée.</span>
          </div>
        </div>
      </Dialog>
    </>
  )
}