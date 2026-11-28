/**
 * Rule Editor Tab Component — CRUD for linguistic rules.
 *
 * Provides forms to create, view, and delete:
 * - Detail rules (analysis report triggers)
 * - Checklist rules (SUCKS verification)
 * - AI patterns (regex-based detection)
 * - AI phrases and connectors (weighted lists)
 */

import React, { useState, useCallback, useMemo } from "react";
import { toast } from "sonner";
import {
  Plus,
  Trash2,
  TestTube,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  CheckCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { knowledge } from "@/lib/knowledge/registry";
import {
  createDetailRule,
  createChecklistRule,
  createPattern,
  createPhrase,
  testPattern,
  getMetricOptions,
  getSeverityOptions,
  removeDetailRule,
  removeChecklistRule,
  removeAddedPhrase,
} from "@/lib/knowledge/ruleEditor";
import type {
  DetailRuleForm,
  ChecklistRuleForm,
  PatternRuleForm,
  PhraseForm,
} from "@/lib/knowledge/lke-types";

/* ── Type-specific sub-tabs ────────────────────────────────────── */

type RuleSubTab = 'detail' | 'checklist' | 'pattern' | 'phrase';

/* ── Detail Rule Form ──────────────────────────────────────────── */

const DetailRuleFormComp: React.FC<{ onCreated: () => void }> = ({ onCreated }) => {
  const metricOptions = useMemo(() => getMetricOptions(), []);
  const severityOptions = useMemo(() => getSeverityOptions(), []);
  const [form, setForm] = useState<DetailRuleForm>({
    metricId: '',
    conditionType: 'score',
    minScore: 50,
    severity: 'medium',
    category: '',
    issue: '',
    maxExamples: 0,
    examplesDataKey: '',
    conditionField: '',
    highThreshold: 0,
    suggestions: '',
  });

  const handleSubmit = useCallback(() => {
    const result = createDetailRule(form);
    if (result.success) {
      toast.success('Règle de détail créée');
      onCreated();
    } else {
      toast.error(result.error || 'Erreur');
    }
  }, [form, onCreated]);

  const update = useCallback((field: keyof DetailRuleForm, value: string | number) => {
    setForm(prev => ({ ...prev, [field]: value }));
  }, []);

  return (
    <div className="space-y-3 p-3 rounded-lg bg-background/50 border border-border">
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-[9px] uppercase tracking-wider text-muted-foreground block mb-1">Métrique</label>
          <select
            value={form.metricId}
            onChange={e => update('metricId', e.target.value)}
            className="w-full h-7 px-2 text-[10px] bg-card border border-border rounded focus:outline-none focus:ring-1 focus:ring-signal/50"
          >
            <option value="">-- Sélectionner --</option>
            {metricOptions.map(m => <option key={m.id} value={m.id}>{m.label} ({m.id})</option>)}
          </select>
        </div>
        <div>
          <label className="text-[9px] uppercase tracking-wider text-muted-foreground block mb-1">Type de condition</label>
          <select
            value={form.conditionType}
            onChange={e => update('conditionType', e.target.value)}
            className="w-full h-7 px-2 text-[10px] bg-card border border-border rounded focus:outline-none focus:ring-1 focus:ring-signal/50"
          >
            <option value="score">Score</option>
            <option value="dataAbove">Données au-dessus</option>
            <option value="dataBelow">Données en-dessous</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div>
          <label className="text-[9px] uppercase tracking-wider text-muted-foreground block mb-1">Seuil (0-100)</label>
          <input type="number" min={0} max={100} value={form.minScore} onChange={e => update('minScore', +e.target.value)} className="w-full h-7 px-2 text-[10px] bg-card border border-border rounded font-mono focus:outline-none focus:ring-1 focus:ring-signal/50" />
        </div>
        <div>
          <label className="text-[9px] uppercase tracking-wider text-muted-foreground block mb-1">Sévérité</label>
          <select value={form.severity} onChange={e => update('severity', e.target.value)} className="w-full h-7 px-2 text-[10px] bg-card border border-border rounded focus:outline-none focus:ring-1 focus:ring-signal/50">
            {severityOptions.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </div>
        <div>
          <label className="text-[9px] uppercase tracking-wider text-muted-foreground block mb-1">Max exemples</label>
          <input type="number" min={0} value={form.maxExamples} onChange={e => update('maxExamples', +e.target.value)} className="w-full h-7 px-2 text-[10px] bg-card border border-border rounded font-mono focus:outline-none focus:ring-1 focus:ring-signal/50" />
        </div>
      </div>

      {form.conditionType !== 'score' && (
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[9px] uppercase tracking-wider text-muted-foreground block mb-1">Champ condition</label>
            <input type="text" value={form.conditionField} onChange={e => update('conditionField', e.target.value)} placeholder="ex: ttr, pairs" className="w-full h-7 px-2 text-[10px] bg-card border border-border rounded focus:outline-none focus:ring-1 focus:ring-signal/50" />
          </div>
          <div>
            <label className="text-[9px] uppercase tracking-wider text-muted-foreground block mb-1">Seuil secondaire</label>
            <input type="number" min={0} max={100} value={form.highThreshold} onChange={e => update('highThreshold', +e.target.value)} className="w-full h-7 px-2 text-[10px] bg-card border border-border rounded font-mono focus:outline-none focus:ring-1 focus:ring-signal/50" />
          </div>
        </div>
      )}

      <div>
        <label className="text-[9px] uppercase tracking-wider text-muted-foreground block mb-1">Catégorie</label>
        <input type="text" value={form.category} onChange={e => update('category', e.target.value)} placeholder="ex: Structure IA, Vocabulaire" className="w-full h-7 px-2 text-[10px] bg-card border border-border rounded focus:outline-none focus:ring-1 focus:ring-signal/50" />
      </div>

      <div>
        <label className="text-[9px] uppercase tracking-wider text-muted-foreground block mb-1">Problème</label>
        <input type="text" value={form.issue} onChange={e => update('issue', e.target.value)} placeholder="Description du problème détecté" className="w-full h-7 px-2 text-[10px] bg-card border border-border rounded focus:outline-none focus:ring-1 focus:ring-signal/50" />
      </div>

      <div>
        <label className="text-[9px] uppercase tracking-wider text-muted-foreground block mb-1">Suggestions (une par ligne)</label>
        <textarea value={form.suggestions} onChange={e => update('suggestions', e.target.value)} rows={2} placeholder="Reformulez avec votre propre voix&#10;Introduisez des exemples concrets" className="w-full px-2 py-1.5 text-[10px] bg-card border border-border rounded resize-none focus:outline-none focus:ring-1 focus:ring-signal/50" />
      </div>

      <div className="flex justify-end">
        <Button size="sm" onClick={handleSubmit} className="h-7 px-3 text-[10px] bg-signal text-black hover:bg-signal/90">
          <Plus className="w-3 h-3 mr-1" /> Ajouter
        </Button>
      </div>
    </div>
  );
};

/* ── Pattern Form with tester ──────────────────────────────────── */

const PatternFormComp: React.FC<{ onCreated: () => void }> = ({ onCreated }) => {
  const [form, setForm] = useState<PatternRuleForm>({
    category: '',
    severity: 'medium',
    points: 3,
    regex: '',
    issue: '',
    suggestion: '',
    language: 'fr',
  });
  const [testText, setTestText] = useState('');
  const [testResult, setTestResult] = useState<{ matches: string[]; matchCount: number } | null>(null);

  const handleSubmit = useCallback(() => {
    const result = createPattern(form);
    if (result.success) {
      toast.success('Pattern créé');
      onCreated();
    } else {
      toast.error(result.error || 'Erreur');
    }
  }, [form, onCreated]);

  const handleTest = useCallback(() => {
    const result = testPattern(form.regex, testText);
    setTestResult(result);
  }, [form.regex, testText]);

  const update = useCallback((field: keyof PatternRuleForm, value: string | number) => {
    setForm(prev => ({ ...prev, [field]: value }));
  }, []);

  return (
    <div className="space-y-3 p-3 rounded-lg bg-background/50 border border-border">
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-[9px] uppercase tracking-wider text-muted-foreground block mb-1">Catégorie</label>
          <input type="text" value={form.category} onChange={e => update('category', e.target.value)} placeholder="ex: Académique, Corporate" className="w-full h-7 px-2 text-[10px] bg-card border border-border rounded focus:outline-none focus:ring-1 focus:ring-signal/50" />
        </div>
        <div>
          <label className="text-[9px] uppercase tracking-wider text-muted-foreground block mb-1">Langue</label>
          <select value={form.language} onChange={e => update('language', e.target.value)} className="w-full h-7 px-2 text-[10px] bg-card border border-border rounded focus:outline-none focus:ring-1 focus:ring-signal/50">
            <option value="fr">Français</option>
            <option value="en">English</option>
          </select>
        </div>
      </div>

      <div>
        <label className="text-[9px] uppercase tracking-wider text-muted-foreground block mb-1">Expression régulière</label>
        <input type="text" value={form.regex} onChange={e => update('regex', e.target.value)} placeholder="ex: \bien effet\b" className="w-full h-7 px-2 text-[10px] bg-card border border-border rounded font-mono focus:outline-none focus:ring-1 focus:ring-signal/50" />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-[9px] uppercase tracking-wider text-muted-foreground block mb-1">Sévérité</label>
          <select value={form.severity} onChange={e => update('severity', e.target.value)} className="w-full h-7 px-2 text-[10px] bg-card border border-border rounded focus:outline-none focus:ring-1 focus:ring-signal/50">
            <option value="low">Faible</option>
            <option value="medium">Moyen</option>
            <option value="high">Élevé</option>
          </select>
        </div>
        <div>
          <label className="text-[9px] uppercase tracking-wider text-muted-foreground block mb-1">Points</label>
          <input type="number" min={0} max={100} value={form.points} onChange={e => update('points', +e.target.value)} className="w-full h-7 px-2 text-[10px] bg-card border border-border rounded font-mono focus:outline-none focus:ring-1 focus:ring-signal/50" />
        </div>
      </div>

      <div>
        <label className="text-[9px] uppercase tracking-wider text-muted-foreground block mb-1">Problème</label>
        <input type="text" value={form.issue} onChange={e => update('issue', e.target.value)} placeholder="Description du problème" className="w-full h-7 px-2 text-[10px] bg-card border border-border rounded focus:outline-none focus:ring-1 focus:ring-signal/50" />
      </div>

      <div>
        <label className="text-[9px] uppercase tracking-wider text-muted-foreground block mb-1">Suggestion</label>
        <input type="text" value={form.suggestion} onChange={e => update('suggestion', e.target.value)} placeholder="Suggestion de correction" className="w-full h-7 px-2 text-[10px] bg-card border border-border rounded focus:outline-none focus:ring-1 focus:ring-signal/50" />
      </div>

      {/* Pattern tester */}
      <div className="border-t border-border pt-3">
        <label className="text-[9px] uppercase tracking-wider text-muted-foreground block mb-1">Tester le pattern</label>
        <div className="flex gap-2">
          <textarea
            value={testText}
            onChange={e => setTestText(e.target.value)}
            placeholder="Collez du texte pour tester..."
            rows={2}
            className="flex-1 px-2 py-1.5 text-[10px] bg-card border border-border rounded resize-none focus:outline-none focus:ring-1 focus:ring-signal/50"
          />
          <Button variant="outline" size="sm" onClick={handleTest} className="h-auto px-2 border-signal/40 text-signal hover:bg-signal/10">
            <TestTube className="w-3.5 h-3.5" />
          </Button>
        </div>
        {testResult && (
          <div className={`mt-2 p-2 rounded text-[10px] ${testResult.matchCount > 0 ? 'bg-amber-500/10 text-amber-500' : 'bg-emerald-500/10 text-emerald-500'}`}>
            {testResult.matchCount > 0 ? (
              <>
                {testResult.matchCount} correspondance(s) :
                <div className="mt-1 space-y-0.5">
                  {testResult.matches.slice(0, 5).map((m, i) => (
                    <div key={i} className="font-mono text-[9px]">→ {m}</div>
                  ))}
                </div>
              </>
            ) : 'Aucune correspondance'}
          </div>
        )}
      </div>

      <div className="flex justify-end">
        <Button size="sm" onClick={handleSubmit} className="h-7 px-3 text-[10px] bg-signal text-black hover:bg-signal/90">
          <Plus className="w-3 h-3 mr-1" /> Ajouter le pattern
        </Button>
      </div>
    </div>
  );
};

/* ── Phrase/Connector Form ─────────────────────────────────────── */

const PhraseFormComp: React.FC<{ onCreated: () => void }> = ({ onCreated }) => {
  const [form, setForm] = useState<PhraseForm>({
    text: '',
    weight: 2,
    type: 'phrase',
    language: 'fr',
  });

  const handleSubmit = useCallback(() => {
    const result = createPhrase(form);
    if (result.success) {
      toast.success(form.type === 'phrase' ? 'Phrase ajoutée' : 'Connecteur ajouté');
      onCreated();
    } else {
      toast.error(result.error || 'Erreur');
    }
  }, [form, onCreated]);

  const update = useCallback((field: keyof PhraseForm, value: string | number) => {
    setForm(prev => ({ ...prev, [field]: value }));
  }, []);

  return (
    <div className="space-y-3 p-3 rounded-lg bg-background/50 border border-border">
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-[9px] uppercase tracking-wider text-muted-foreground block mb-1">Type</label>
          <select value={form.type} onChange={e => update('type', e.target.value)} className="w-full h-7 px-2 text-[10px] bg-card border border-border rounded focus:outline-none focus:ring-1 focus:ring-signal/50">
            <option value="phrase">Phrase IA</option>
            <option value="connector">Connecteur</option>
          </select>
        </div>
        <div>
          <label className="text-[9px] uppercase tracking-wider text-muted-foreground block mb-1">Poids (1-5)</label>
          <input type="number" min={1} max={5} value={form.weight} onChange={e => update('weight', +e.target.value)} className="w-full h-7 px-2 text-[10px] bg-card border border-border rounded font-mono focus:outline-none focus:ring-1 focus:ring-signal/50" />
        </div>
      </div>

      <div>
        <label className="text-[9px] uppercase tracking-wider text-muted-foreground block mb-1">Texte</label>
        <input type="text" value={form.text} onChange={e => update('text', e.target.value)} placeholder="ex: il convient de noter que" className="w-full h-7 px-2 text-[10px] bg-card border border-border rounded focus:outline-none focus:ring-1 focus:ring-signal/50" />
      </div>

      <div className="flex justify-end">
        <Button size="sm" onClick={handleSubmit} className="h-7 px-3 text-[10px] bg-signal text-black hover:bg-signal/90">
          <Plus className="w-3 h-3 mr-1" /> Ajouter
        </Button>
      </div>
    </div>
  );
};

/* ── Checklist Rule Form ───────────────────────────────────────── */

const ChecklistRuleFormComp: React.FC<{ onCreated: () => void }> = ({ onCreated }) => {
  const metricOptions = useMemo(() => getMetricOptions(), []);
  const [form, setForm] = useState<ChecklistRuleForm>({
    label: '',
    type: 'pattern',
    patternFlag: '',
    scoreMetric: '',
    comparison: '>',
    value: 50,
  });

  const handleSubmit = useCallback(() => {
    const result = createChecklistRule(form);
    if (result.success) {
      toast.success('Règle de checklist créée');
      onCreated();
    } else {
      toast.error(result.error || 'Erreur');
    }
  }, [form, onCreated]);

  const update = useCallback((field: keyof ChecklistRuleForm, value: string | number) => {
    setForm(prev => ({ ...prev, [field]: value }));
  }, []);

  return (
    <div className="space-y-3 p-3 rounded-lg bg-background/50 border border-border">
      <div>
        <label className="text-[9px] uppercase tracking-wider text-muted-foreground block mb-1">Label</label>
        <input type="text" value={form.label} onChange={e => update('label', e.target.value)} placeholder="ex: Pas de phrases rhétoriques interdites" className="w-full h-7 px-2 text-[10px] bg-card border border-border rounded focus:outline-none focus:ring-1 focus:ring-signal/50" />
      </div>

      <div>
        <label className="text-[9px] uppercase tracking-wider text-muted-foreground block mb-1">Type de vérification</label>
        <select value={form.type} onChange={e => update('type', e.target.value)} className="w-full h-7 px-2 text-[10px] bg-card border border-border rounded focus:outline-none focus:ring-1 focus:ring-signal/50">
          <option value="pattern">Pattern</option>
          <option value="score">Score</option>
        </select>
      </div>

      {form.type === 'pattern' ? (
        <div>
          <label className="text-[9px] uppercase tracking-wider text-muted-foreground block mb-1">Pattern flag</label>
          <input type="text" value={form.patternFlag} onChange={e => update('patternFlag', e.target.value)} placeholder="ex: Voix passive, Langage hésitant" className="w-full h-7 px-2 text-[10px] bg-card border border-border rounded focus:outline-none focus:ring-1 focus:ring-signal/50" />
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="text-[9px] uppercase tracking-wider text-muted-foreground block mb-1">Métrique</label>
            <select value={form.scoreMetric} onChange={e => update('scoreMetric', e.target.value)} className="w-full h-7 px-2 text-[10px] bg-card border border-border rounded focus:outline-none focus:ring-1 focus:ring-signal/50">
              <option value="">--</option>
              {metricOptions.map(m => <option key={m.id} value={m.id}>{m.id}</option>)}
            </select>
          </div>
          <div>
            <label className="text-[9px] uppercase tracking-wider text-muted-foreground block mb-1">Opérateur</label>
            <select value={form.comparison} onChange={e => update('comparison', e.target.value)} className="w-full h-7 px-2 text-[10px] bg-card border border-border rounded focus:outline-none focus:ring-1 focus:ring-signal/50">
              <option value=">">&gt;</option>
              <option value="<">&lt;</option>
            </select>
          </div>
          <div>
            <label className="text-[9px] uppercase tracking-wider text-muted-foreground block mb-1">Valeur</label>
            <input type="number" min={0} max={100} value={form.value} onChange={e => update('value', +e.target.value)} className="w-full h-7 px-2 text-[10px] bg-card border border-border rounded font-mono focus:outline-none focus:ring-1 focus:ring-signal/50" />
          </div>
        </div>
      )}

      <div className="flex justify-end">
        <Button size="sm" onClick={handleSubmit} className="h-7 px-3 text-[10px] bg-signal text-black hover:bg-signal/90">
          <Plus className="w-3 h-3 mr-1" /> Ajouter
        </Button>
      </div>
    </div>
  );
};

/* ── Main Rule Editor Tab ──────────────────────────────────────── */

const RuleEditorTab: React.FC = () => {
  const [activeSub, setActiveSub] = useState<RuleSubTab>('detail');
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null);
  const [, setRefresh] = useState(0);

  const forceRefresh = useCallback(() => setRefresh(n => n + 1), []);

  // Get current rules from static LIC. The registry is mutable (rule editor +
  // dynamic overlay), so it is re-read on each render instead of being cached in
  // a memo keyed on a refresh counter.
  const detailRules = knowledge.allDetails();
  const checklistRules = knowledge.checklist();
  const patterns = knowledge.patterns();
  const phrases = knowledge.aiPhrases();
  const connectors = knowledge.connectors();

  const subTabs: { id: RuleSubTab; label: string; count: number }[] = [
    { id: 'detail', label: 'Règles de Détail', count: detailRules.length },
    { id: 'checklist', label: 'Checklist', count: checklistRules.length },
    { id: 'pattern', label: 'Patterns IA', count: patterns.length },
    { id: 'phrase', label: 'Phrases & Connecteurs', count: phrases.length + connectors.length },
  ];

  return (
    <div className="space-y-4">
      {/* Sub-tabs */}
      <div className="flex gap-1 p-1 rounded-lg bg-card/50 border border-border w-fit overflow-x-auto">
        {subTabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => { setActiveSub(tab.id); setExpandedIdx(null); }}
            className={`px-3 py-1.5 rounded-md text-[10px] font-medium transition-colors ${
              activeSub === tab.id
                ? 'bg-signal/10 text-signal'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {tab.label}
            <span className="ml-1.5 opacity-60">{tab.count}</span>
          </button>
        ))}
      </div>

      {/* Create form */}
      {activeSub === 'detail' && <DetailRuleFormComp onCreated={forceRefresh} />}
      {activeSub === 'checklist' && <ChecklistRuleFormComp onCreated={forceRefresh} />}
      {activeSub === 'pattern' && <PatternFormComp onCreated={forceRefresh} />}
      {activeSub === 'phrase' && <PhraseFormComp onCreated={forceRefresh} />}

      {/* Existing rules list */}
      <div className="space-y-1.5">
        <div className="text-[9px] uppercase tracking-wider text-muted-foreground">
          Règles existantes
        </div>
        <div className="max-h-[400px] overflow-y-auto space-y-1 custom-scrollbar">
          {activeSub === 'detail' && detailRules.map((r, i) => (
            <div key={i} className="rounded border border-border bg-card/30 p-2">
              <div
                className="flex items-center justify-between cursor-pointer"
                onClick={() => setExpandedIdx(expandedIdx === i ? null : i)}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {expandedIdx === i ? <ChevronDown className="w-3 h-3 text-muted-foreground shrink-0" /> : <ChevronRight className="w-3 h-3 text-muted-foreground shrink-0" />}
                  <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${r.severity === 'high' ? 'bg-red-500/10 text-red-400' : r.severity === 'medium' ? 'bg-amber-500/10 text-amber-400' : 'bg-emerald-500/10 text-emerald-400'}`}>
                    {r.severity}
                  </span>
                  <span className="text-[10px] text-muted-foreground">{r.category}</span>
                  <span className="text-[10px] text-muted-foreground font-mono">{r.metricId}</span>
                </div>
                <span className="text-[10px] font-mono text-muted-foreground">≥ {r.minScore}</span>
              </div>
              {expandedIdx === i && (
                <div className="mt-2 ml-5 space-y-1">
                  <p className="text-[10px] text-foreground">{r.issue}</p>
                  {r.suggestions && r.suggestions.length > 0 && (
                    <ul className="text-[10px] text-muted-foreground list-disc list-inside">
                      {r.suggestions.map((s, j) => <li key={j}>{s}</li>)}
                    </ul>
                  )}
                  {r.conditionType && r.conditionType !== 'score' && (
                    <div className="text-[9px] font-mono text-muted-foreground">
                      type: {r.conditionType} · field: {r.conditionField || '-'}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}

          {activeSub === 'checklist' && checklistRules.map((r, i) => (
            <div key={i} className="flex items-center gap-2 p-2 rounded border border-border bg-card/30">
              <span className="text-[10px] text-muted-foreground w-4 text-center">{i + 1}</span>
              <span className="text-[10px] text-foreground flex-1">{r.label}</span>
              <span className="text-[9px] font-mono text-muted-foreground px-1.5 py-0.5 rounded bg-background">{r.type}</span>
            </div>
          ))}

          {activeSub === 'pattern' && patterns.map((p, i) => (
            <div key={i} className="rounded border border-border bg-card/30 p-2">
              <div className="flex items-center gap-2">
                <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${p.severity === 'high' ? 'bg-red-500/10 text-red-400' : p.severity === 'medium' ? 'bg-amber-500/10 text-amber-400' : 'bg-emerald-500/10 text-emerald-400'}`}>
                  {p.severity}
                </span>
                <span className="text-[10px] text-muted-foreground">{p.category}</span>
                <span className="text-[10px] font-mono text-muted-foreground">{p.points}pts</span>
              </div>
              <p className="text-[10px] text-muted-foreground mt-1">{p.issue}</p>
              <div className="text-[9px] font-mono text-muted-foreground/60 mt-1 truncate">{p.regex.toString()}</div>
            </div>
          ))}

          {activeSub === 'phrase' && (
            <>
              <div className="text-[9px] text-muted-foreground mt-1">Phrases IA ({phrases.length})</div>
              {phrases.map((p, i) => (
                <div key={`p-${i}`} className="flex items-center gap-2 p-2 rounded border border-border bg-card/30">
                  <span className="text-[10px] text-foreground flex-1">{p.phrase}</span>
                  <span className="text-[10px] font-mono text-amber-400">{'★'.repeat(p.weight)}{'☆'.repeat(5 - p.weight)}</span>
                </div>
              ))}
              <div className="text-[9px] text-muted-foreground mt-2">Connecteurs ({connectors.length})</div>
              {connectors.map((c, i) => (
                <div key={`c-${i}`} className="flex items-center gap-2 p-2 rounded border border-border bg-card/30">
                  <span className="text-[10px] text-foreground flex-1">{c.connector}</span>
                  <span className="text-[10px] font-mono text-amber-400">{'★'.repeat(c.weight)}{'☆'.repeat(5 - c.weight)}</span>
                </div>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default RuleEditorTab;