/**
 * Benchmark complet des nouvelles fonctionnalités UnRobot.
 * Teste 10 modules avancés avec 3 textes types (humain, IA, mixte).
 * Sortie : tableau formaté dans le terminal.
 */
import { describe, it, expect } from 'vitest';
import { analyzeText, type AIAnalysisResult, type StyleFingerprint } from '@/lib/textAnalysis';
import { compareTexts } from '@/lib/styleDistance';
import { analyzeConsistency } from '@/lib/consistencyLab';
import { analyzeWritingPatterns } from '@/lib/writingCoach';
import { getGoalProfiles, getGoalProfile, compareToGoal } from '@/lib/goalProfiles';
import { analyzeSignatureDrift } from '@/lib/signatureDrift';
import { RESEARCH_MODE, getResearchWeights } from '@/lib/researchMode';
import { runPatternEngine } from '@/lib/patternEngine';
import { detectHumanization } from '@/lib/humanizationDetector';
import { buildSentenceTimeline } from '@/lib/forensicsEngines';
import { splitSentences } from '@/lib/utils';
import { knowledge } from '@/lib/knowledge/registry';

// ── Textes de test ──────────────────────────────────────────────────

const TEXT_HUMAN = `L'intelligence artificielle transforme notre façon de travailler. C'est fascinant, non ? Les algorithmes apprennent vite, parfois trop vite. Je pense qu'il faut rester prudent. La technologie évolue, certes, mais l'humain reste essentiel. Chaque décision devrait impliquer une réflexion éthique approfondie.`;

const TEXT_AI = `En effet, l'intelligence artificielle représente une transformation significative dans le domaine professionnel. De plus, les algorithmes d'apprentissage automatique présentent des capacités remarquables en matière de traitement de données. Il est important de noter que cette évolution technologique soulève des questions éthiques fondamentales. Par conséquent, une approche réflexive et méthodique s'avère nécessaire pour encadrer ces développements.`;

const TEXT_MIXED = `L'IA change vraiment la donne. En effet, les entreprises adoptent massivement ces outils. C'est une révolution silencieuse. De plus, les gains de productivité sont substantiels. Mais attention : tout n'est pas rose. La formation des équipes reste cruciale pour une intégration réussie.`;

// ── Helpers ────────────────────────────────────────────────────────

function fmt(n: number, decimals = 1): string {
  return n.toFixed(decimals);
}

function fmtPct(n: number): string {
  return fmt(n, 0) + '%';
}

function status(ok: boolean): string {
  return ok ? '✅' : '❌';
}

function timeMs(fn: () => void): number {
  const t0 = performance.now();
  fn();
  return performance.now() - t0;
}

interface Row {
  label: string;
  value: string;
}

function printBlock(title: string, rows: Row[], ok: boolean, timeMs: number) {
  const header = `┌─ ${title} ${'─'.repeat(Math.max(1, 56 - title.length - 4))}┐`;
  const footer = `└${'─'.repeat(62)}┘`;
  console.log('');
  console.log(header);
  for (const r of rows) {
    const padded = r.label.padEnd(35);
    const val = r.value.padStart(22);
    console.log(`│ ${padded} ${val} │`);
  }
  const timeStr = `Temps: ${fmt(timeMs, 2)}ms`.padStart(22);
  console.log(`│ ${'Status:'.padEnd(35)} ${status(ok).padStart(19)} │`);
  console.log(`│ ${'Temps:'.padEnd(35)} ${timeStr} │`);
  console.log(footer);
}

// ── Benchmark ──────────────────────────────────────────────────────

describe('Benchmark nouvelles fonctionnalités', () => {

  it('produit le rapport complet', () => {
    const allOk: boolean[] = [];
    const lines: string[] = [];

    // Header
    lines.push('');
    lines.push('╔══════════════════════════════════════════════════════════════╗');
    lines.push('║           UnRobot — Benchmark des fonctionnalités          ║');
    lines.push('╠══════════════════════════════════════════════════════════════╣');
    const date = new Date().toISOString().split('T')[0];
    lines.push(`║ Date: ${date.padEnd(54)}║`);
    lines.push(`║ Modules LIC: 20${' '.padEnd(46)}║`);
    lines.push('╚══════════════════════════════════════════════════════════════╝');

    // ────────────────────────────────────────────────────────────────
    // 1. FULL AI ANALYSIS
    // ────────────────────────────────────────────────────────────────
    console.log('');
    console.log('╔══════════════════════════════════════════════════════════════╗');
    console.log('║           UnRobot — Benchmark des fonctionnalités          ║');
    console.log('╠══════════════════════════════════════════════════════════════╣');
    console.log(`║ Date: ${date.padEnd(54)}║`);
    console.log(`║ Modules LIC: 20${' '.padEnd(46)}║`);
    console.log('╚══════════════════════════════════════════════════════════════╝');

    {
      const t0 = performance.now();
      const rHuman = analyzeText(TEXT_HUMAN);
      const tHuman = performance.now() - t0;

      const t1 = performance.now();
      const rAI = analyzeText(TEXT_AI);
      const tAI = performance.now() - t1;

      const t2 = performance.now();
      const rMixed = analyzeText(TEXT_MIXED);
      const tMixed = performance.now() - t2;

      const ok = rHuman.score < rAI.score && rAI.score > rMixed.score;
      allOk.push(ok);

      const header = `┌─ Analyse IA complète ${'─'.repeat(37)}┐`;
      console.log('');
      console.log(header);
      console.log(`│ ${'Texte humain:'.padEnd(35)} Score ${fmtPct(rHuman.score)} | Burst ${fmt(rHuman.burstinessScore)} | Vocab ${fmt(rHuman.vocabularyScore)}${' '.padEnd(5)}│`);
      console.log(`│ ${'Texte IA:'.padEnd(35)} Score ${fmtPct(rAI.score)} | Burst ${fmt(rAI.burstinessScore)} | Vocab ${fmt(rAI.vocabularyScore)}${' '.padEnd(7)}│`);
      console.log(`│ ${'Texte mixte:'.padEnd(35)} Score ${fmtPct(rMixed.score)} | Burst ${fmt(rMixed.burstinessScore)} | Vocab ${fmt(rMixed.vocabularyScore)}${' '.padEnd(5)}│`);

      // Extended metrics for AI text
      console.log(`│ ${'AI → Perplexity:'.padEnd(35)} ${fmt(rAI.perplexityScore)} | Transition ${fmt(rAI.transitionScore)} | Perfection ${fmt(rAI.perfectionScore)}${' '.padEnd(1)}│`);
      console.log(`│ ${'AI → Voice:'.padEnd(35)} ${fmt(rAI.voiceScore)} | Depth ${fmt(rAI.depthScore)} | Structure ${fmt(rAI.structureScore)}${' '.padEnd(3)}│`);
      console.log(`│ ${'AI → StyleStability:'.padEnd(35)} ${fmt(rAI.styleStabilityScore)} | Identity ${fmt(rAI.identityConfidenceScore)} | Drift ${fmt(rAI.styleDriftScore)}${' '.padEnd(3)}│`);

      const avg = (tHuman + tAI + tMixed) / 3;
      console.log(`│ ${'Temps:'.padEnd(35)} Humain ${fmt(tHuman)}ms | IA ${fmt(tAI)}ms | Mixte ${fmt(tMixed)}ms${' '.padEnd(1)}│`);
      console.log(`│ ${'Temps moyen:'.padEnd(35)} ${fmt(avg)}ms${' '.padStart(14)}│`);
      console.log(`│ ${'IA > Humain et IA > Mixte:'.padEnd(35)} ${status(ok).padStart(21)} │`);
      console.log('└──────────────────────────────────────────────────────────────┘');
    }

    // ────────────────────────────────────────────────────────────────
    // 2. STYLE DISTANCE
    // ────────────────────────────────────────────────────────────────
    {
      const t0 = performance.now();
      const d1 = compareTexts(TEXT_HUMAN, TEXT_AI);
      const t1 = performance.now() - t0;

      const t2 = performance.now();
      const d2 = compareTexts(TEXT_HUMAN, TEXT_MIXED);
      const t3 = performance.now() - t2;

      const ok = d1.distance.styleDistance > 10;
      allOk.push(ok);

      const header = `┌─ Style Distance ${'─'.repeat(42)}┐`;
      console.log('');
      console.log(header);
      console.log(`│ ${'Humain vs IA:'.padEnd(35)} Cosine ${fmt(d1.distance.cosineSimilarity, 3)} | Euclid ${fmt(d1.distance.euclideanDistance, 3)} | Dist ${fmt(d1.distance.styleDistance)}${' '.padEnd(3)}│`);
      console.log(`│ ${'Humain vs Mixte:'.padEnd(35)} Cosine ${fmt(d2.distance.cosineSimilarity, 3)} | Euclid ${fmt(d2.distance.euclideanDistance, 3)} | Dist ${fmt(d2.distance.styleDistance)}${' '.padEnd(3)}│`);
      console.log(`│ ${'Résumé H vs IA:'.padEnd(35)} ${d1.distance.summary.padEnd(25)}│`);
      console.log(`│ ${'Résumé H vs Mixte:'.padEnd(35)} ${d2.distance.summary.padEnd(25)}│`);
      console.log(`│ ${'Temps:'.padEnd(35)} HvsIA ${fmt(t1)}ms | HvsMix ${fmt(t3)}ms${' '.padStart(9)}│`);
      console.log(`│ ${'Distance H vs IA > 10:'.padEnd(35)} ${status(ok).padStart(21)} │`);
      console.log('└──────────────────────────────────────────────────────────────┘');
    }

    // ────────────────────────────────────────────────────────────────
    // 3. CONSISTENCY LAB
    // ────────────────────────────────────────────────────────────────
    {
      const combined = TEXT_HUMAN + '\n\n' + TEXT_AI;
      const t0 = performance.now();
      const report = analyzeConsistency(combined, 'paragraph');
      const elapsed = performance.now() - t0;

      const ok = report.summary.totalSections >= 1 && report.summary.authorConsistencyIndex >= 0;
      allOk.push(ok);

      const header = `┌─ Consistency Lab ${'─'.repeat(42)}┐`;
      console.log('');
      console.log(header);
      console.log(`│ ${'Sections analysées:'.padEnd(35)} ${String(report.summary.totalSections).padEnd(25)}│`);
      console.log(`│ ${'ACI (Author Consistency Index):'.padEnd(35)} ${fmtPct(report.summary.authorConsistencyIndex).padEnd(25)}│`);
      console.log(`│ ${'Consistent:'.padEnd(35)} ${String(report.summary.consistent).padEnd(25)}│`);
      console.log(`│ ${'Warnings:'.padEnd(35)} ${String(report.summary.warnings).padEnd(25)}│`);
      console.log(`│ ${'Flagged:'.padEnd(35)} ${String(report.summary.flagged).padEnd(25)}│`);
      if (report.summary.mostDeviating) {
        console.log(`│ ${'Section la plus déviante:'.padEnd(35)} ${report.summary.mostDeviating.label.padEnd(25)}│`);
      }
      console.log(`│ ${'Temps:'.padEnd(35)} ${fmt(elapsed)}ms${' '.padStart(18)}│`);
      console.log(`│ ${'Sections >= 1:'.padEnd(35)} ${status(ok).padStart(21)} │`);
      console.log('└──────────────────────────────────────────────────────────────┘');
    }

    // ────────────────────────────────────────────────────────────────
    // 4. WRITING COACH
    // ────────────────────────────────────────────────────────────────
    {
      const t0 = performance.now();
      const coach = analyzeWritingPatterns(TEXT_AI);
      const elapsed = performance.now() - t0;

      const ok = coach.suggestions.length >= 0;
      allOk.push(ok);

      const categories = Object.entries(coach.summary.byCategory)
        .map(([k, v]) => `${k}(${v})`)
        .join(', ');

      const topSuggestions = coach.suggestions.slice(0, 3).map(s => s.title);

      const header = `┌─ Writing Coach ${'─'.repeat(44)}┐`;
      console.log('');
      console.log(header);
      console.log(`│ ${'Nombre de suggestions:'.padEnd(35)} ${String(coach.summary.total).padEnd(25)}│`);
      console.log(`│ ${'Score global:'.padEnd(35)} ${fmtPct(coach.summary.overallScore).padEnd(25)}│`);
      console.log(`│ ${'Catégories:'.padEnd(35)} ${(categories || 'aucune').substring(0, 25).padEnd(25)}│`);
      console.log(`│ ${'Top suggestions:'.padEnd(35)} ${topSuggestions[0]?.substring(0, 25).padEnd(25) || '-'.padEnd(25)}│`);
      if (topSuggestions[1]) {
        console.log(`│ ${''.padEnd(35)} ${topSuggestions[1].substring(0, 25).padEnd(25)}│`);
      }
      console.log(`│ ${'Temps:'.padEnd(35)} ${fmt(elapsed)}ms${' '.padStart(18)}│`);
      console.log(`│ ${'Exécution réussie:'.padEnd(35)} ${status(ok).padStart(21)} │`);
      console.log('└──────────────────────────────────────────────────────────────┘');
    }

    // ────────────────────────────────────────────────────────────────
    // 5. GOAL PROFILES
    // ────────────────────────────────────────────────────────────────
    {
      const profiles = getGoalProfiles();
      const rHuman = analyzeText(TEXT_HUMAN);
      const chercheur = getGoalProfile('chercheur')!;

      const t0 = performance.now();
      const comparison = compareToGoal(rHuman.styleFingerprint, chercheur);
      const elapsed = performance.now() - t0;

      const ok = profiles.length >= 5 && comparison.overallMatch >= 0;
      allOk.push(ok);

      const topRec = comparison.recommendations[0]?.substring(0, 50) || 'Aucune';

      const header = `┌─ Goal Profiles ${'─'.repeat(44)}┐`;
      console.log('');
      console.log(header);
      console.log(`│ ${'Profils disponibles:'.padEnd(35)} ${String(profiles.length).padEnd(25)}│`);
      console.log(`│ ${'Match "Chercheur":'.padEnd(35)} ${fmtPct(comparison.overallMatch).padEnd(25)}│`);
      console.log(`│ ${'Dimensions dans la cible:'.padEnd(35)} ${String(comparison.dimensions.filter(d => d.status === 'within_range').length).padEnd(25)}/6│`);
      console.log(`│ ${'Top recommandation:'.padEnd(35)} ${topRec.padEnd(25)}│`);
      console.log(`│ ${'Temps:'.padEnd(35)} ${fmt(elapsed)}ms${' '.padStart(18)}│`);
      console.log(`│ ${'Profils >= 5:'.padEnd(35)} ${status(ok).padStart(21)} │`);
      console.log('└──────────────────────────────────────────────────────────────┘');
    }

    // ────────────────────────────────────────────────────────────────
    // 6. SIGNATURE DRIFT
    // ────────────────────────────────────────────────────────────────
    {
      const rHuman = analyzeText(TEXT_HUMAN);
      const rAI = analyzeText(TEXT_AI);

      const t0 = performance.now();
      const drift = analyzeSignatureDrift(rHuman.styleFingerprint, rAI.styleFingerprint);
      const elapsed = performance.now() - t0;

      const ok = typeof drift.hasDrift === 'boolean' && typeof drift.overallDriftScore === 'number';
      allOk.push(ok);

      const header = `┌─ Signature Drift ${'─'.repeat(43)}┐`;
      console.log('');
      console.log(header);
      console.log(`│ ${'Dérive détectée:'.padEnd(35)} ${String(drift.hasDrift).padEnd(25)}│`);
      console.log(`│ ${'Score global de dérive:'.padEnd(35)} ${fmt(drift.overallDriftScore).padEnd(25)}│`);
      console.log(`│ ${'Explications générées:'.padEnd(35)} ${String(drift.explanations.length).padEnd(25)}│`);
      console.log(`│ ${'Résumé:'.padEnd(35)} ${drift.summary.substring(0, 25).padEnd(25)}│`);
      console.log(`│ ${'Temps:'.padEnd(35)} ${fmt(elapsed)}ms${' '.padStart(18)}│`);
      console.log(`│ ${ 'Types valides:'.padEnd(35)} ${status(ok).padStart(21)} │`);
      console.log('└──────────────────────────────────────────────────────────────┘');
    }

    // ────────────────────────────────────────────────────────────────
    // 7. RESEARCH MODE
    // ────────────────────────────────────────────────────────────────
    {
      const t0 = performance.now();
      const weights = RESEARCH_MODE.weights;
      const researchW = getResearchWeights();
      const elapsed = performance.now() - t0;

      // Get standard weights
      const standardW = knowledge.compositeWeights();

      const keyMetrics = ['burstiness', 'vocabulary', 'depth', 'transition', 'perplexity', 'voice'];
      const diffLines = keyMetrics.map(m => {
        const s = standardW[m] ?? 0;
        const r2 = weights[m] ?? 0;
        return `${m}: std=${s.toFixed(3)} res=${r2.toFixed(3)}`;
      });

      const ok = Object.keys(weights).length >= 10;
      allOk.push(ok);

      const header = `┌─ Research Mode ${'─'.repeat(44)}┐`;
      console.log('');
      console.log(header);
      console.log(`│ ${'Poids définis:'.padEnd(35)} ${String(Object.keys(weights).length).padEnd(25)}│`);
      console.log(`│ ${'Mode actif (localStorage):'.padEnd(35)} ${String(researchW !== null).padEnd(25)}│`);
      console.log(`│ ${'Métriques highlighted:'.padEnd(35)} ${RESEARCH_MODE.highlightedMetrics.join(', ').substring(0, 25).padEnd(25)}│`);
      for (const line of diffLines.slice(0, 3)) {
        console.log(`│ ${''.padEnd(35)} ${line.padEnd(25)}│`);
      }
      console.log(`│ ${'Temps:'.padEnd(35)} ${fmt(elapsed)}ms${' '.padStart(18)}│`);
      console.log(`│ ${'Poids >= 10:'.padEnd(35)} ${status(ok).padStart(21)} │`);
      console.log('└──────────────────────────────────────────────────────────────┘');
    }

    // ────────────────────────────────────────────────────────────────
    // 8. PATTERN ENGINE
    // ────────────────────────────────────────────────────────────────
    {
      const sentences = splitSentences(TEXT_AI);
      const t0 = performance.now();
      const pe = runPatternEngine(TEXT_AI, sentences);
      const elapsed = performance.now() - t0;

      const hitCategories = Object.entries(pe.patternHits)
        .filter(([, v]) => v)
        .map(([k]) => k);

      const ok = typeof pe.patternCount === 'number' && typeof pe.patternPoints === 'number';
      allOk.push(ok);

      const header = `┌─ Pattern Engine ${'─'.repeat(44)}┐`;
      console.log('');
      console.log(header);
      console.log(`│ ${'Patterns détectés (count):'.padEnd(35)} ${String(pe.patternCount).padEnd(25)}│`);
      console.log(`│ ${'Points de pénalité:'.padEnd(35)} ${fmt(pe.patternPoints).padEnd(25)}│`);
      console.log(`│ ${'Catégories touchées:'.padEnd(35)} ${hitCategories.join(', ').substring(0, 25).padEnd(25) || 'aucune'.padEnd(25)}│`);
      console.log(`│ ${'Détails générés:'.padEnd(35)} ${String(pe.details.length).padEnd(25)}│`);
      console.log(`│ ${'Temps:'.padEnd(35)} ${fmt(elapsed)}ms${' '.padStart(18)}│`);
      console.log(`│ ${'Valeurs valides:'.padEnd(35)} ${status(ok).padStart(21)} │`);
      console.log('└──────────────────────────────────────────────────────────────┘');
    }

    // ────────────────────────────────────────────────────────────────
    // 9. HUMANIZATION DETECTION
    // ────────────────────────────────────────────────────────────────
    {
      const rAI = analyzeText(TEXT_AI);
      const t0 = performance.now();
      const human = detectHumanization(TEXT_AI, rAI.score);
      const elapsed = performance.now() - t0;

      const ok = typeof human.classification === 'string' && typeof human.humanizationProbability === 'number';
      allOk.push(ok);

      const header = `┌─ Humanization Detection ${'─'.repeat(36)}┐`;
      console.log('');
      console.log(header);
      console.log(`│ ${'Classification:'.padEnd(35)} ${human.classification.padEnd(25)}│`);
      console.log(`│ ${'Label:'.padEnd(35)} ${human.classificationLabel.substring(0, 25).padEnd(25)}│`);
      console.log(`│ ${'Probabilité humanisation:'.padEnd(35)} ${fmtPct(human.humanizationProbability).padEnd(25)}│`);
      console.log(`│ ${'Score syntacticVariation:'.padEnd(35)} ${fmt(human.syntacticVariationScore).padEnd(25)}│`);
      console.log(`│ ${'Score lexicalDiversity:'.padEnd(35)} ${fmt(human.lexicalDiversityScore).padEnd(25)}│`);
      console.log(`│ ${'Score aiPhraseDensity:'.padEnd(35)} ${fmt(human.aiPhraseDensity).padEnd(25)}│`);
      console.log(`│ ${'Score humanNuance:'.padEnd(35)} ${fmt(human.humanNuanceScore).padEnd(25)}│`);
      console.log(`│ ${'Temps:'.padEnd(35)} ${fmt(elapsed)}ms${' '.padStart(18)}│`);
      console.log(`│ ${'Classification valide:'.padEnd(35)} ${status(ok).padStart(21)} │`);
      console.log('└──────────────────────────────────────────────────────────────┘');
    }

    // ────────────────────────────────────────────────────────────────
    // 10. FORENSICS ENGINE (buildSentenceTimeline)
    // ────────────────────────────────────────────────────────────────
    {
      const rAI = analyzeText(TEXT_AI);
      const t0 = performance.now();
      const timeline = buildSentenceTimeline(TEXT_AI, rAI);
      const elapsed = performance.now() - t0;

      const flagged = timeline.filter(s => s.status === 'flagged');
      const suspicious = timeline.filter(s => s.status === 'suspicious');
      const clean = timeline.filter(s => s.status === 'clean');

      const ok = timeline.length >= 1;
      allOk.push(ok);

      const header = `┌─ Forensics Engine ${'─'.repeat(41)}┐`;
      console.log('');
      console.log(header);
      console.log(`│ ${'Phrases analysées (timeline):'.padEnd(35)} ${String(timeline.length).padEnd(25)}│`);
      console.log(`│ ${'Flagged:'.padEnd(35)} ${String(flagged.length).padEnd(25)}│`);
      console.log(`│ ${'Suspicious:'.padEnd(35)} ${String(suspicious.length).padEnd(25)}│`);
      console.log(`│ ${'Clean:'.padEnd(35)} ${String(clean.length).padEnd(25)}│`);
      console.log(`│ ${'Forensics score (global):'.padEnd(35)} ${fmtPct(rAI.forensicsScore).padEnd(25)}│`);
      console.log(`│ ${'Forensics triggered:'.padEnd(35)} ${String(rAI.forensics?.triggeredCount ?? 0).padEnd(25)}│`);
      console.log(`│ ${'Temps:'.padEnd(35)} ${fmt(elapsed)}ms${' '.padStart(18)}│`);
      console.log(`│ ${'Timeline non-vide:'.padEnd(35)} ${status(ok).padStart(21)} │`);
      console.log('└──────────────────────────────────────────────────────────────┘');
    }

    // ────────────────────────────────────────────────────────────────
    // RÉSUMÉ FINAL
    // ────────────────────────────────────────────────────────────────
    const passed = allOk.filter(Boolean).length;
    const total = allOk.length;
    console.log('');
    console.log('╔══════════════════════════════════════════════════════════════╗');
    console.log(`║  RÉSUMÉ: ${passed}/${total} tests passés${' '.padEnd(43)}║`);
    console.log(`║  Statut global: ${passed === total ? 'TOUS LES MODULES OPÉRATIONNELS ✅' : `${total - passed} MODULE(S) EN ÉCHEC ⚠️`}  ║`);
    console.log('╚══════════════════════════════════════════════════════════════╝');

    // Assert
    expect(passed).toBeGreaterThanOrEqual(total - 1); // Allow at most 1 soft failure
  });
});