/**
 * Tests pour modDegeneration (Neural Degeneration Score)
 * et modRetrievalComposition (Retrieval vs Composition Score).
 */

import { describe, it, expect } from "vitest";
import { analyzeDegeneration } from "../modDegeneration";
import { analyzeRetrievalComposition } from "../modRetrievalComposition";

// ── Textes de test ──

const AI_MONOTONE = `Il est important de noter que cette question revêt une importance capitale. Il est essentiel de souligner que de nombreux experts s'accordent sur ce point. Il convient de mentionner que les données confirment cette tendance. Il est important de noter que les résultats sont très significatifs. Il est essentiel de souligner que cette approche est prometteuse. Il convient de mentionner que les perspectives sont encourageantes. Il est important de noter que les recherches se poursuivent activement. Il est essentiel de souligner que ce domaine est en pleine évolution. Il convient de mentionner que les implications sont considérables. Il est important de noter que les conclusions sont claires et nettes.`;

const AI_FACTUAL = `En 2023, le marché mondial de l'intelligence artificielle a atteint 196 milliards de dollars. Selon les experts, cette croissance devrait se poursuivre avec un taux annuel de 37%. Les États-Unis représentent 40% de ce marché, suivis par la Chine avec 25%. Le secteur de la santé représente 20% des applications. En 2022, les investissements ont totalisé 142 milliards de dollars. L'année 2021 a vu une augmentation de 88% par rapport à 2020.`;

const HUMAN_NATURAL = `J'ai regardé le match hier. C'était nul, franchement. Le but du milieu, wow ! Bref, ce matin je suis crevé. On verra bien la semaine prochaine. Enfin je crois. Peut-être qu'il fait beau dehors.`;

const HUMAN_CREATIVE = `Imaginez un instant que chaque goutte de pluie raconte une histoire différente. C'est fascinant, n'est-ce pas ? Les Anciens croyaient que le ciel pleurait — une idée poétique qui me passionne depuis l'enfance. Prenez un simple parapluie : objet banal, disais-je. Mais quand on le regarde de plus près, ses coutures racontent l'usure du temps. Étonnant, non ?`;

const ARABIC_AI = `من المهم أن نلاحظ أن هذا الموضوع يكتسب أهمية متزايدة في الوقت الحالي. من الضروري الإشارة إلى أن التطورات الأخيرة تشير إلى اتجاه واعد. في هذا السياق، يمكن القول إن الأبحاث تقدم نتائج مشجعة. من ناحية أخرى، علاوة على ذلك، بناءً على ما تقدم، من الضروري الإشارة إلى أن هذا المجال يحتاج مزيداً من الدراسة.`;

// ── Degeneration Tests ──

describe("modDegeneration", () => {
  it("texte IA monotone → au moins 2 causes détectées", () => {
    const result = analyzeDegeneration(AI_MONOTONE);
    expect(result.causes.length).toBeGreaterThanOrEqual(2);
    expect(result.causes.some(c => c.category === "generic_formulations")).toBe(true);
    expect(result.causes.some(c => c.category === "structural_monotony")).toBe(true);
  });

  it("texte humain naturel → peu de causes dégénérescence", () => {
    const result = analyzeDegeneration(HUMAN_NATURAL);
    expect(result.causes.length).toBeLessThanOrEqual(3);
  });

  it("texte créatif → score bas, pas de monotonic", () => {
    const result = analyzeDegeneration(HUMAN_CREATIVE);
    expect(result.score).toBeLessThan(40);
  });

  it("texte arabe AI → détecte les formulations génériques", () => {
    const result = analyzeDegeneration(ARABIC_AI);
    expect(result.score).toBeGreaterThanOrEqual(30);
    expect(result.causes.some(c => c.category === "generic_formulations")).toBe(true);
  });

  it("chaque cause a les champs requis", () => {
    const result = analyzeDegeneration(AI_MONOTONE);
    for (const cause of result.causes) {
      expect(cause.category).toBeTruthy();
      expect(cause.label).toBeTruthy();
      expect(cause.explanation).toBeTruthy();
      expect(typeof cause.score).toBe("number");
      expect(cause.details).toBeTruthy();
    }
  });

  it("texte trop court → score 0", () => {
    const result = analyzeDegeneration(" court");
    expect(result.score).toBe(0);
  });

  it("texte vide → score 0", () => {
    const result = analyzeDegeneration("");
    expect(result.score).toBe(0);
  });

  it("summary est une chaîne non vide", () => {
    const result = analyzeDegeneration(AI_MONOTONE);
    expect(result.summary).toBeTruthy();
    expect(typeof result.summary).toBe("string");
  });
});

// ── Retrieval vs Composition Tests ──

describe("modRetrievalComposition", () => {
  it("texte factuel → au moins des marqueurs factuels", () => {
    const result = analyzeRetrievalComposition(AI_FACTUAL);
    expect(result.signals.length).toBe(5);
    // Le signal factuel doit avoir une valeur > 0
    const factual = result.signals.find(s => s.label.includes("factuels"));
    expect(factual).toBeDefined();
    expect(factual!.value).toBeGreaterThan(0);
  });

  it("texte créatif → composition élevée", () => {
    const result = analyzeRetrievalComposition(HUMAN_CREATIVE);
    expect(result.compositionScore).toBeGreaterThanOrEqual(40);
  });

  it("texte monotone IA → 5 signaux calculés", () => {
    const result = analyzeRetrievalComposition(AI_MONOTONE);
    expect(result.signals.length).toBe(5);
  });

  it("chaque signal a type, label, value, weight, explanation", () => {
    const result = analyzeRetrievalComposition(AI_FACTUAL);
    for (const s of result.signals) {
      expect(["retrieval", "composition"]).toContain(s.type);
      expect(s.label).toBeTruthy();
      expect(typeof s.value).toBe("number");
      expect(typeof s.weight).toBe("number");
      expect(s.explanation).toBeTruthy();
    }
  });

  it("ratio est entre 0 et 1", () => {
    const result = analyzeRetrievalComposition(AI_FACTUAL);
    expect(result.ratio).toBeGreaterThanOrEqual(0);
    expect(result.ratio).toBeLessThanOrEqual(1);
  });

  it("retrievalScore + compositionScore ~ 100", () => {
    const result = analyzeRetrievalComposition(HUMAN_NATURAL);
    const sum = result.retrievalScore + result.compositionScore;
    expect(sum).toBeGreaterThan(50);
    expect(sum).toBeLessThanOrEqual(200);
  });

  it("commentaire est une chaîne non vide", () => {
    const result = analyzeRetrievalComposition(AI_FACTUAL);
    expect(result.comment).toBeTruthy();
    expect(typeof result.comment).toBe("string");
  });

  it("texte court → scores 50/50", () => {
    const result = analyzeRetrievalComposition("trop court");
    expect(result.retrievalScore).toBe(50);
    expect(result.compositionScore).toBe(50);
  });
});