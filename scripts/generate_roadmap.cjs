const fs = require("fs");
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  PageBreak, Header, Footer, PageNumber, NumberFormat,
  AlignmentType, HeadingLevel, WidthType, BorderStyle, ShadingType,
  TableOfContents, SectionType, TableLayoutType, LevelFormat,
} = require("docx");

// ── Palette: GO-1 (Graphite Orange) for cover + mood body colors ──
const P = {
  primary: "2C3E50", body: "000000", secondary: "607080",
  accent: "E67E22", surface: "FDF8F3",
};
const c = (hex) => hex.replace("#", "");

// Cover palette GO-1
const CP = {
  bg: "1A2330", titleColor: "FFFFFF", subtitleColor: "B0B8C0",
  metaColor: "90989F", footerColor: "687078", accent: "D4875A",
};

// Table tokens from GO-1
const T = {
  headerBg: "D4875A", headerText: "FFFFFF",
  accentLine: "D4875A", innerLine: "DDD0C8", surface: "F8F0EB",
};

// ── Borders ──
const NB = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const noBorders = { top: NB, bottom: NB, left: NB, right: NB };
const allNoBorders = { top: NB, bottom: NB, left: NB, right: NB, insideHorizontal: NB, insideVertical: NB };

// ── Helpers ──
function h1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 480, after: 200, line: 312 },
    children: [new TextRun({ text, bold: true, size: 32, color: c(P.primary), font: { ascii: "Times New Roman" } })],
  });
}

function h2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 360, after: 160, line: 312 },
    children: [new TextRun({ text, bold: true, size: 28, color: c(P.primary), font: { ascii: "Times New Roman" } })],
  });
}

function h3(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_3,
    spacing: { before: 240, after: 120, line: 312 },
    children: [new TextRun({ text, bold: true, size: 24, color: c(P.primary), font: { ascii: "Times New Roman" } })],
  });
}

function p(text) {
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { after: 120, line: 312 },
    children: [new TextRun({ text, size: 24, color: c(P.body), font: { ascii: "Times New Roman" } })],
  });
}

function pBold(label, text) {
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { after: 120, line: 312 },
    children: [
      new TextRun({ text: label, bold: true, size: 24, color: c(P.body), font: { ascii: "Times New Roman" } }),
      new TextRun({ text, size: 24, color: c(P.body), font: { ascii: "Times New Roman" } }),
    ],
  });
}

function bullet(text, ref = "bl1", level = 0) {
  return new Paragraph({
    numbering: { reference: ref, level },
    spacing: { after: 60, line: 312 },
    children: [new TextRun({ text, size: 24, color: c(P.body), font: { ascii: "Times New Roman" } })],
  });
}

function emptyPara() {
  return new Paragraph({ children: [new TextRun({ text: "", size: 2 })] });
}

// Table helpers
function headerCell(text, widthPct) {
  return new TableCell({
    width: { size: widthPct, type: WidthType.PERCENTAGE },
    shading: { type: ShadingType.CLEAR, fill: T.headerBg },
    borders: { top: NB, bottom: NB, left: NB, right: NB },
    margins: { top: 60, bottom: 60, left: 120, right: 120 },
    tableHeader: true,
    children: [new Paragraph({
      children: [new TextRun({ text, bold: true, size: 21, color: T.headerText, font: { ascii: "Calibri" } })],
    })],
  });
}

function dataCell(text, widthPct, idx = 0) {
  return new TableCell({
    width: { size: widthPct, type: WidthType.PERCENTAGE },
    shading: idx % 2 === 0 ? { type: ShadingType.CLEAR, fill: T.surface } : undefined,
    borders: { top: NB, bottom: NB, left: NB, right: NB },
    margins: { top: 60, bottom: 60, left: 120, right: 120 },
    children: [new Paragraph({
      children: [new TextRun({ text, size: 21, color: c(P.body), font: { ascii: "Calibri" } })],
    })],
  });
}

function makeTable(headers, rows, widths) {
  const tableRows = [
    new TableRow({
      tableHeader: true, cantSplit: true,
      children: headers.map((h, i) => headerCell(h, widths[i])),
    }),
    ...rows.map((row, rIdx) =>
      new TableRow({
        cantSplit: true,
        children: row.map((cell, i) => dataCell(cell, widths[i], rIdx)),
      })
    ),
  ];
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 2, color: T.accentLine },
      bottom: { style: BorderStyle.SINGLE, size: 2, color: T.accentLine },
      left: NB, right: NB,
      insideHorizontal: { style: BorderStyle.SINGLE, size: 1, color: T.innerLine },
      insideVertical: NB,
    },
    rows: tableRows,
  });
}

// ── Cover R4: Top Color Block ──
function calcTitleLayout(title, maxWidthTwips, preferredPt = 40, minPt = 24) {
  const charWidth = (pt) => pt * 20;
  const charsPerLine = (pt) => Math.floor(maxWidthTwips / charWidth(pt));
  let titlePt = preferredPt;
  let lines;
  while (titlePt >= minPt) {
    const cpl = charsPerLine(titlePt);
    if (cpl < 2) { titlePt -= 2; continue; }
    lines = title.split(" ");
    if (lines.length <= 3) {
      // Recombine lines to fit charsPerLine
      const fitted = [];
      let current = "";
      for (const word of lines) {
        if ((current + " " + word).trim().length > cpl && current) {
          fitted.push(current.trim());
          current = word;
        } else {
          current = (current + " " + word).trim();
        }
      }
      if (current) fitted.push(current);
      if (fitted.length <= 3) { lines = fitted; break; }
    }
    titlePt -= 2;
  }
  if (!lines || lines.length > 3) {
    lines = title.split(" ");
    titlePt = minPt;
  }
  return { titlePt, titleLines: lines };
}

function buildCoverR4(config) {
  const padL = 1200, padR = 800;
  const availableWidth = 11906 - padL - padR;
  const { titlePt, titleLines } = calcTitleLayout(config.title, availableWidth, 40, 26);
  const titleSize = titlePt * 2;

  const titleBlockHeight = titleLines.length * (titlePt * 23 + 200);
  const englishLabelH = config.englishLabel ? (9 * 23 + 500) : 0;
  const subtitleH = config.subtitle ? (12 * 23 + 200) : 0;
  const upperContentH = englishLabelH + titleBlockHeight + subtitleH;
  const UPPER_MIN = 7500;
  const UPPER_H = Math.max(UPPER_MIN, upperContentH + 1500 + 800);
  const DIVIDER_H = 60;

  const contentEstimate = englishLabelH + titleLines.length * (titlePt * 23 + 200) + subtitleH;
  const spacerIntrinsic = 280;
  const topSpacing = Math.max(UPPER_H - contentEstimate - spacerIntrinsic - 800, 400);

  const upperBlock = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: allNoBorders,
    rows: [new TableRow({
      height: { value: UPPER_H, rule: "exact" },
      children: [new TableCell({
        shading: { fill: CP.bg }, borders: noBorders,
        verticalAlign: "top",
        margins: { left: padL, right: padR },
        children: [
          new Paragraph({ spacing: { before: topSpacing } }),
          config.englishLabel ? new Paragraph({
            spacing: { after: 500 },
            children: [new TextRun({ text: config.englishLabel.split("").join(" "),
              size: 18, color: CP.accent, font: { ascii: "Calibri" }, characterSpacing: 60 })],
          }) : null,
          ...titleLines.map((line, i) => new Paragraph({
            spacing: { after: i < titleLines.length - 1 ? 100 : 200 },
            children: [new TextRun({ text: line, size: titleSize, bold: true,
              color: CP.titleColor, font: { ascii: "Arial" } })],
          })),
          config.subtitle ? new Paragraph({
            spacing: { after: 100 },
            children: [new TextRun({ text: config.subtitle, size: 24, color: CP.subtitleColor,
              font: { ascii: "Arial" } })],
          }) : null,
        ].filter(Boolean),
      })],
    })],
  });

  const divider = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: allNoBorders,
    rows: [new TableRow({
      height: { value: DIVIDER_H, rule: "exact" },
      children: [new TableCell({ borders: noBorders,
        shading: { fill: CP.accent }, children: [emptyPara()] })],
    })],
  });

  const lowerContent = [
    new Paragraph({ spacing: { before: 800 } }),
    ...(config.metaLines || []).map(line => new Paragraph({
      indent: { left: padL }, spacing: { after: 100 },
      children: [new TextRun({ text: line, size: 28, color: CP.metaColor, font: { ascii: "Arial" } })],
    })),
    new Paragraph({ spacing: { before: 2000 } }),
    new Paragraph({
      indent: { left: padL },
      children: [
        new TextRun({ text: config.footerLeft || "", size: 22, color: "909090" }),
        new TextRun({ text: "          " }),
        new TextRun({ text: config.footerRight || "", size: 22, color: "909090" }),
      ],
    }),
  ];

  return [new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: allNoBorders,
    rows: [new TableRow({
      height: { value: 16838, rule: "exact" },
      children: [new TableCell({
        shading: { fill: "FFFFFF" }, borders: noBorders,
        verticalAlign: "top",
        children: [upperBlock, divider, ...lowerContent],
      })],
    })],
  })];
}

// ═══════════════════════════════════════════
// DOCUMENT CONTENT
// ═══════════════════════════════════════════

const coverConfig = {
  title: "UnRobot V2 — Roadmap Strategique",
  englishLabel: "PRODUCT ROADMAP",
  subtitle: "Intelligence Workspace : de la stabilisation a l'innovation continue",
  metaLines: [
    "Version finale — Structure consolidee",
    "16 phases / 4 milestones de livraison",
  ],
  footerLeft: "UnRobot",
  footerRight: "Juillet 2026",
};

// ── Body Content ──
const bodyChildren = [];

// ═══ EXECUTIVE SUMMARY ═══
bodyChildren.push(h1("Resume executif"));

bodyChildren.push(p(
  "Ce document presente la roadmap strategique definitive pour UnRobot V2, un outil d'analyse linguistique et d'humanisation de texte positionne comme Intelligence Workspace. La feuille de route couvre 16 phases de developpement reparties en 4 milestones de livraison, chacun apportant une valeur incrementale mesurable pour l'utilisateur final. L'approche retenue privilegie la stabilisation avant l'innovation, la transparence systematique de chaque resultat, et une architecture modulaire permettant l'evolution continue sans remise en question du moteur existant."
));

bodyChildren.push(p(
  "Trois ajustements strategiques ont ete integres par rapport a la version precedente de la roadmap, apres une analyse croisee des retours techniques et produit. Premierement, le baseline de performance est etabli des la Phase 1 et un Sprint Performance est insere entre les phases d'Explainable AI et de Forensics, plutot qu'apres le doublement du volume de modules. Deuxiemement, un corpus de reference minimal (Human + 3 LLM) est cree des le depart pour servir de filet de regression tout au long du developpement, le corpus etant etendu a 9 sources au Sprint 13. Troisiemement, la roadmap est structuree en 4 milestones independamment livrables et valuable, garantissant que l'arret apres n'importe quel milestone produit un produit ameliore."
));

bodyChildren.push(p(
  "Les principes directeurs du projet sont clairs : aucun score n'est affiche sans preuve, aucune recommandation n'est emise sans justification, aucune transformation n'est appliquee sans explication, et aucune metrique n'est calculee si elle n'est pas scientifiquement demonstrable. L'intelligence d'UnRobot evolue par des Knowledge Packs versionnes, independants du moteur. Ces regles ne sont pas des aspirations mais des contraintes techniques imposees a chaque Pull Request."
));

// ═══ SECTION 1: ETAT ACTUEL ═══
bodyChildren.push(h1("1. Etat actuel et problematique"));

bodyChildren.push(p(
  "UnRobot dispose aujourd'hui d'un moteur d'analyse linguistique fonctionnel avec 17 modules de detection couvrant les metriques statistiques, stylistiques et structurelles. L'architecture repose sur un pipeline modulaire (LIC) capable de traiter un texte et de produire un ensemble de scores, de regles declenchees et de recommandations. Le produit fonctionne en mode bureau via une interface Next.js avec Tailwind CSS et shadcn/ui, utilisant actuellement une palette bleue (#3B6CF5) sur fond zinc avec les polices Outfit et JetBrains Mono."
));

bodyChildren.push(p(
  "Cependant, plusieurs problemes limitent la capacite du produit a atteindre son positionnement cible d'Intelligence Workspace. Les interfaces actuelles manquent de profondeur analytique : les AnalysisDetail se limitent a un titre et une description, sans confiance, impact, severite, localisation ou recommandation structuree. L'experience utilisateur ne permet pas d'explorer les resultats en profondeur, de comprendre pourquoi un score est attribue, ou de visualiser les transformations proposees avant de les appliquer. Par ailleurs, le systeme de humanization est monolithique et ne permet pas de preserver le style, le ton ou la terminologie specifique de l'auteur."
));

bodyChildren.push(p(
  "La roadmap V2 repond a ces problemes en suivant une progression logique : stabiliser le moteur existant, construire une interface qui rend l'intelligence visible et explicable, enrichir le systeme de humanization avec des modes et protections, creer un laboratoire d'analyse forensique, et mettre en place un systeme de mise a jour continue de l'intelligence via des Knowledge Packs versionnes. Aucune de ces phases ne necessite une reecriture du moteur ; elles s'appuient toutes sur l'architecture LIC existante."
));

// ═══ SECTION 2: PHASE 0 ═══
bodyChildren.push(h1("2. Vision produit et principes directeurs (Phase 0)"));

bodyChildren.push(p(
  "La Phase 0 pose les fondations strategiques du produit avant tout developpement. Contrairement a une approche sequentielle classique, cette phase est executee en parallele de la Phase 1 (Stabilisation) pour eviter le syndrome d'analyse paralysis tout en garantissant que chaque decision technique est alignee sur une vision produit claire. Trois livrables composent cette phase : la Product Vision, les Design Principles et la Definition of Done. Un quatrieme document, les Architecture Decision Records (ADR), est initie des la Phase 0 et enrichi au fil des sprints."
));

bodyChildren.push(h2("2.1 Product Vision"));

bodyChildren.push(p(
  "La Product Vision est un document d'une page qui definit pourquoi UnRobot existe, ce qui le differencie de la concurrence, et a qui il s'adresse. Elle inclut la mission (rendre l'intelligence linguistique accessible et explicable), la vision (devenir la reference en matiere d'analyse et d'humanisation de texte transparente), le positionnement (outil professionnel desktop, pas un service cloud), la differenciation (aucun score sans preuve, aucun conseil sans justification), et les personas (chercheurs academiques, redacteurs professionnels, editeurs de contenu). Ce document stipule egalement ce qu'UnRobot n'est PAS : un outil de triche, un bypass de detection, ou un generateur de texte."
));

bodyChildren.push(h2("2.2 Design Principles"));

bodyChildren.push(p(
  "Les Design Principles sont les regles invariantes du produit qui guident chaque decision de conception. Elles incluent : le texte est toujours au centre de l'interface (pas de chrome superflu), chaque score est explicable via un Rule Inspector, chaque transformation est reversible avec un Before/After visible, aucune boite noire n'est toleree dans le pipeline d'analyse, le produit fonctionne en mode offline (Privacy by Design), et les Knowledge Packs sont independants du moteur. Ces principes ne sont pas negociables et servent de critere d'acceptation pour toute nouvelle fonctionnalite."
));

bodyChildren.push(h2("2.3 Definition of Done"));

bodyChildren.push(p(
  "La Definition of Done etablit les criteres qu'une fonctionnalite doit satisfaire pour etre consideree comme terminee. Chaque livrable doit respecter sept dimensions : UI (conforme au design system), UX (valide par test utilisateur ou prototype), Tests (couverture > 90%, tests unitaires, integration et non-regression), Documentation (README, ADR si decision architecturale, commentaires pour logique complexe), Benchmark (resultats sur le corpus de reference), Performance (respect des budgets definis), et Accessibilite (navigation clavier, contraste WCAG AA, support lecteur d'ecran pour les EvidenceCards et metriques). Si une seule dimension n'est pas satisfaite, la fonctionnalite n'est pas terminee."
));

// ═══ SECTION 3: FEUILLE DE ROUTE ═══
bodyChildren.push(h1("3. Feuille de route detaillee"));

bodyChildren.push(p(
  "La feuille de route est organisee en 16 phases regroupees en 4 milestones de livraison. Chaque phase produit des livrables concrets et verifiables. Les phases au sein d'un meme milestone peuvent etre ameliorees de maniere iterative, mais les milestones eux-memes constituent des points de livraison independants : si le projet doit s'arreter apres un milestone, l'utilisateur dispose quand meme d'un produit nettement ameliore par rapport a la version precedente."
));

// ── Phase 1 ──
bodyChildren.push(h2("Phase 1 — Stabilisation + Baseline Performance"));

bodyChildren.push(p(
  "Cette phase verrouille le moteur actuel avant toute evolution. L'objectif est d'atteindre une base solide sur laquelle construire les fonctionnalites V2. Les taches incluent la correction de toutes les erreurs TypeScript restantes, l'atteinte d'une couverture de tests superieure a 90% sur le LIC et les modules, l'ajout de tests de non-regression couvrant les cas limites et les regressions connues, le gel des API publiques (aucune modification breaking sans versionning), et la documentation complete des interfaces. Un ajustement critique par rapport a la version precedente : le baseline de performance est mesure des cette phase, pas plus tard. Cela signifie profiler le temps d'analyse pour des textes de 10 000, 50 000 et 100 000 mots, mesurer l'empreinte memoire, et documenter les resultats comme reference pour les phases futures."
));

bodyChildren.push(pBold("Livrables : ", "Tests unitaires et d'integration > 90%, tests de non-regression, CI verte, API documentees et gelees, baseline de performance mesure et documente."));

// ── Phase 2 ──
bodyChildren.push(h2("Phase 2 — Wireframes, Prototype et Validation UX"));

bodyChildren.push(p(
  "Avant d'ecrire une seule ligne de code pour la nouvelle interface, cette phase s'assure que la conception est validee par les utilisateurs. Le processus suit quatre etapes sequentielles : Wireframe (maquettes basse fidelite de l'AppShell, de l'Analyse Workspace en 3 colonnes, du Forensics Lab et du Dashboard), Prototype (maquettes haute fidelite interactives avec les vrais composants du design system), Validation (tests utilisateurs representatifs des personas cibles pour verifier la comprehension et l'efficacite des parcours), puis passage au developpement. Cette phase est cruciale parce qu'elle evite de construire une interface qui devra etre refaite. Le cout d'iteration sur un wireframe est negligeable compare au cout de refonte d'un composant implique dans 15 ecrans."
));

bodyChildren.push(pBold("Livrables : ", "Wireframes valides, prototype interactif Figma, rapport de validation utilisateur, specifications techniques pour le developpement."));

// ── Phase 3 ──
bodyChildren.push(h2("Phase 3 — Nouvelle Interface (AppShell + Composants + Analyse V2)"));

bodyChildren.push(p(
  "Cette phase implemente la nouvelle interface en suivant les specifications validees en Phase 2. Le travail est divise en trois volets. Premier volet, le nouvel AppShell : un Header avec navigation et theming, une Sidebar de navigation entre les vues (Analyse, Intelligence, Forensics, Labs), un Workspace central avec systeme d'onglets, et un Intelligence Panel lateral contextuel. Deuxieme volet, les nouveaux composants : MetricCard (score + confiance + tendance), EvidenceCard (preuve + citation du texte source), SuggestionCard (recommandation + impact attendu + gain espere), DNAProgress (visualisation de l'ADN linguistique), ScoreGauge (jauge circulaire pour les scores globaux), et Heatmap (carte de chaleur des phrases). Troisieme volet, la refonte de l'ecran Analyse en 3 colonnes : Sidebar (navigation dans le document), Editor (texte source avec annotations visuelles), Intelligence (panel contextuel avec les resultats d'analyse). Un nouvel ecran Forensics est egalement cree avec les composants de base."
));

bodyChildren.push(pBold("Livrables : ", "AppShell fonctionnel, 6 composants nouveaux, Analyse Workspace en 3 colonnes, ecran Forensics, navigation complete."));

// ── Phase 4 ──
bodyChildren.push(h2("Phase 4 — Explainable AI"));

bodyChildren.push(p(
  "L'Explainable AI est le pilier differentiant d'UnRobot V2. Cette phase enrichit la structure AnalysisDetail pour passer d'un simple titre/description a un objet complet comprenant : id, module, titre, description, confiance (pourcentage avec intervalle), impact (faible/moyen/fort/critique), severite, localisation (paragraphe, phrase), sentenceId, recommandation, expectedGain (amelioration quantitative attendue) et references (sources scientifiques). Chaque regle du LIC est mise a jour pour retourner quatre informations systematiques : Pourquoi (la logique de la regle), Preuve (la citation exacte du texte source qui declenche la regle), Impact (la consequence sur le score global), et Comment corriger (les actions concretes). Le Rule Inspector est cree comme composant interactif permettant de naviguer dans cette chaine : Regle > Evidence > Reason > Recommendation > Expected Gain."
));

bodyChildren.push(pBold("Livrables : ", "Interface AnalysisDetail enrichie, Rule Inspector interactif, evidence enrichie pour chaque regle, chaines explicatives completes."));

// ── Phase 5 ──
bodyChildren.push(h2("Phase 5 — Humanization V2 (Partie 1)"));

bodyChildren.push(p(
  "La premiere partie de la refonte de la humanization introduit les modes de humanization et le mecanisme de progression. Sept modes sont crees : Natural (ton conversationnel equilibre), Academic (registre formel et structure), Business (professionnel et concis), Journalistic (narratif et engage), Creative (expressif et imaginitif), SEO (optimise pour les moteurs de recherche) et Technical (vocabulaire specialise et precis). Chaque mode modifie le LIC sans toucher au moteur d'analyse, ce qui signifie que les scores restent coherents quel que soit le mode choisi. Le systeme de Progressive Humanization est implemente avec 5 niveaux (0, 25, 50, 75, 100) permettant a l'utilisateur de controler finement l'intensite de la transformation. Un curseur visuel et un apercu en temps reel accompagnent chaque ajustement."
));

bodyChildren.push(pBold("Livrables : ", "7 modes de humanization fonctionnels, Progressive Humanization avec 5 niveaux, apercu en temps reel."));

// ── Phase 6 ──
bodyChildren.push(h2("Phase 6 — Humanization V2 (Partie 2)"));

bodyChildren.push(p(
  "La seconde partie complete le systeme de humanization avec les protections et les outils de comparaison. Trois systemes de protection sont implementes : la Protection des Mots-cles (Protected Terms) qui empeche la modification de termes specifiques definis par l'utilisateur, la Protection des Citations (Protected Citations) qui preserve les citations textuelles integrales, et la Protection Terminologique avec 4 domaines specialises (Medical, Legal, Programming, Scientific). Le systeme Before/After est cree pour afficher cote a cote le texte original et le texte transforme, avec un diff visuel mettant en evidence chaque modification. Enfin, le Style Preservation analyse et affiche quatre dimensions du style original : Vocabulary (richesse lexicale), Tone (registre et tonalite), Intent (intention de l'auteur) et Meaning (preservation du sens). Ces quatre dimensions sont mesurees avant et apres transformation pour garantir que la humanization respecte la voix de l'auteur."
));

bodyChildren.push(pBold("Livrables : ", "3 systemes de protection, Before/After avec diff visuel, Style Preservation avec 4 dimensions mesurees."));

// ── Phase 7 ──
bodyChildren.push(h2("Phase 7 — Performance"));

bodyChildren.push(p(
  "Ce sprint est positionne apres les phases 4-6 (Explainable AI + Humanization) et avant les phases 8-9 (Forensics), un choix delibere par rapport a la version precedente qui le plaçait apres le doublement du volume de modules. A ce stade, les patterns d'utilisation reels sont connus grace aux phases precedentes, ce qui rend l'optimisation plus ciblee et plus efficace. Les objectifs sont mesurables : analyse complete en moins de 1 seconde pour 100 000 mots, memoire stable sans fuite sur des textes longs, et temps de reponse de l'interface inferieur a 100 ms pour les interactions. Les techniques d'optimisation incluent le profiling systematique des goulots d'etranglement, la mise en cache des resultats intermediaires, le lazy loading des modules d'analyse non critiques, et l'optimisation des parcours de donnees dans le pipeline LIC. Un benchmark automatique compare les performances avant et apres chaque optimisation pour verifier qu'il n'y a pas de regression."
));

bodyChildren.push(pBold("Livrables : ", "Analyse < 1s pour 100k mots, memoire stable, profiling complet, cache et lazy loading, benchmark de performance automatisé."));

// ── Phase 8 ──
bodyChildren.push(h2("Phase 8 — Linguistic Forensics Lab (Partie 1)"));

bodyChildren.push(p(
  "Le Linguistic Forensics Lab est un nouvel espace d'analyse approfondie qui permet d'explorer les resultats au niveau de la phrase individuelle. Cette premiere partie implemente les composants fondamentaux : la Heatmap (carte de chaleur visualisant le niveau de detection phrase par phrase), le Sentence Inspector (inspection detaillee de chaque phrase avec ses metriques individuelles et ses evidence), et l'Evidence Graph (graphe connectant les evidence entre elles pour reveler les patterns transversaux dans le texte). Ces trois composants forment le flux d'analyse du Lab : l'utilisateur commence par la vue d'ensemble (Heatmap), zoome sur une phrase suspecte (Sentence Inspector), puis explore les connexions entre les evidence (Evidence Graph). Chaque composant respecte le principe directeur : aucune information n'est presentee sans sa preuve associee."
));

bodyChildren.push(pBold("Livrables : ", "Heatmap phrase par phrase, Sentence Inspector avec metriques detaillees, Evidence Graph interactif."));

// ── Phase 9 ──
bodyChildren.push(h2("Phase 9 — Linguistic Forensics Lab (Partie 2)"));

bodyChildren.push(p(
  "La seconde partie du Forensics Lab ajoute trois outils d'analyse avancee. Le Transformation Replay permet de rejouer pas a pas chaque transformation appliquee par le LIC, avec la possibilite d'annuler ou de modifier individuellement chaque etape. La Humanization Heatmap visualise, pour chaque phrase du texte, l'intensite et le type de modification apportee par la humanization, permettant a l'utilisateur de verifier que les zones sensibles ont ete preservees. Enfin, la Detection Simulation est un outil innovant qui ne produit pas un score GPTZero (ce qui serait trompeur et non scientifique), mais qui decompose la detection en quatre dimensions reelles : Statistical Detection (profil statistique du texte), Style Detection (coherence stylistique), Rhythm Detection (variations rythmiques) et Lexical Detection (diversite et richesse du vocabulaire). Chaque dimension est mesuree independamment, avec des seuils et des explanations, offrant une bien meilleure comprehension qu'un score unique."
));

bodyChildren.push(pBold("Livrables : ", "Transformation Replay, Humanization Heatmap, Detection Simulation en 4 dimensions."));

// ── Phase 10 ──
bodyChildren.push(h2("Phase 10 — Knowledge Update System"));

bodyChildren.push(p(
  "Ce sprint implemente le systeme de mise a jour de l'intelligence d'UnRobot via des Knowledge Packs versionnes. L'architecture suit le flux : App Engine > Knowledge Packs > LIC > Modules. Un Knowledge Pack est un archive contenant des fichiers JSON structures : metrics.json (definitions des metriques), thresholds.json (seuils de declenchement), rules.json (regles d'analyse), datasets.json (donnees de reference), detectors.json (detecteurs de patterns), papers.json (references scientifiques) et recommendations.json (recommandations associees). Chaque pack possede un numero de version (format vYYYY.MM, ex: v2026.08) et un manifest declarant son contenu. Le systeme d'import/export permet de telecharger un pack, de le valider, de l'installer et de migrer le LIC vers la nouvelle version, puis de generer un rapport de mise a jour detaille (+4 metriques, +12 regles, etc.). Aucune donnee utilisateur n'est envoyee lors de ce processus."
));

bodyChildren.push(pBold("Livrables : ", "Systeme de Knowledge Packs fonctionnel, import/export, versioning, rapport de mise a jour, 7 fichiers JSON structures."));

// ── Phase 11 ──
bodyChildren.push(h2("Phase 11 — Rollback et Migration"));

bodyChildren.push(p(
  "Ce sprint complette le systeme de Knowledge Packs en ajoutant les mecanismes de securite essentiels. Chaque pack inclut desormais un Manifest (description du contenu), un script de Migration (transformation des donnees existantes vers le nouveau format), un script de Rollback (retour a la version precedente en cas de probleme), un Checksum (verification de l'integrite du pack) et une matrice de Compatibility (quelles versions du moteur sont compatibles). Le flux de mise a jour devient : telecharger le pack > verifier le checksum > tester sur un corpus de reference > installer > valider les resultats > rollback si necessaire. Ce mecanisme garantit qu'une mise a jour defectueuse ne bloque jamais le systeme. Le rollback restaure l'integralite de l'etat precedent, y compris les regles, les seuils et les metriques."
));

bodyChildren.push(pBold("Livrables : ", "Systeme de rollback fonctionnel, checksum, matrice de compatibilite, scripts de migration automatises."));

// ── Phase 12 ──
bodyChildren.push(h2("Phase 12 — Scientific Reports"));

bodyChildren.push(p(
  "Ce sprint cree la capacite de generer des rapports scientifiques complets a partir des analyses. Chaque rapport est structure en sept sections : Executive Summary (synthese des resultats), Metrics (tableau detaille de toutes les metriques avec confiance et tendance), Evidence (liste complete des preuves avec citation source), Heatmap (visualisation de la repartition des scores), DNA (profil linguistique complet avec les 4 dimensions), Recommendations (liste priorisee des actions recommandees avec impact attendu) et Appendix (donnees brutes, parametres d'analyse). Quatre formats d'export sont supportes : PDF (pour impression et archivage), DOCX (pour edition et collaboration), Markdown (pour integration dans des workflows techniques) et HTML (pour partage en ligne). Chaque rapport est autonome et reproductible : les memes donnees et les memes parametres produisent le meme rapport."
));

bodyChildren.push(pBold("Livrables : ", "Rapports scientifiques en 7 sections, exports PDF/DOCX/Markdown/HTML, reproductibilite garantie."));

// ── Phase 13 ──
bodyChildren.push(h2("Phase 13 — Benchmark Automatique"));

bodyChildren.push(p(
  "Ce sprint etend le corpus de reference initialement cree en Phase 1 et met en place un systeme de benchmark automatique. Le corpus final couvre 9 sources : textes humains (reference), GPT-4, Claude, Gemini, Mistral, Llama, Mixtral, Qwen et DeepSeek. Pour chaque source, le corpus inclut des textes de differentes longueurs (court, moyen, long) et de differents styles (academique, conversationnel, technique, creatif). A chaque nouvelle version d'UnRobot, le benchmark s'execute automatiquement et compare les resultats avec la version precedente. Si une modification degrade les resultats sur une ou plusieurs sources, le CI bloque la fusion et alerte l'equipe. Ce systeme transforme chaque mise a jour en une experience scientifique controlee, eliminant les regressions non intentionnelles et fournissant des donnees objectives sur la progression."
));

bodyChildren.push(pBold("Livrables : ", "Corpus de reference a 9 sources, pipeline de benchmark automatique, integration CI, rapports de regression."));

// ── Phase 14 ──
bodyChildren.push(h2("Phase 14 — Innovation Center"));

bodyChildren.push(p(
  "L'Innovation Center est un espace interne invisible pour l'utilisateur final, accessible uniquement aux developpeurs et aux chercheurs. Il centralise cinq modules : Research (notes de recherche, hypotheses, resultats d'experiments), Benchmarks (historique des benchmarks, comparaisons inter-versions, tendances de performance), Experiments (prototypage de nouvelles metriques et regles en environnement isole), Knowledge (gestion des Knowledge Packs en developpement) et Roadmap (suivi de la roadmap, feature flags, planification des sprints). Un fichier innovation-roadmap.json structure les idees en backlog priorise, et un fichier benchmark-history.json conserve l'historique complet des performances. L'Innovation Center fonctionne en parallele du produit principal et ne l'affecte jamais en production."
));

bodyChildren.push(pBold("Livrables : ", "Innovation Center avec 5 modules, feature flags, historique de benchmarks, notes de recherche structurees."));

// ── Phase 15 ──
bodyChildren.push(h2("Phase 15 — Veille continue"));

bodyChildren.push(p(
  "La veille continue est un processus operationnel mensuel (estime a 1 jour par mois) qui permet de maintenir l'intelligence d'UnRobot a jour. Le mecanisme est simple : un bouton Knowledge Update dans l'interface permet de telecharger un nouveau Knowledge Pack, de le valider automatiquement (checksum, compatibilite, tests sur le corpus de reference), de l'importer dans le LIC, et de generer un rapport de migration. Si la validation echoue a n'importe quelle etape, le pack est rejete et le systeme reste sur la version actuelle. Ce processus ne requiert aucune expertise technique de l'utilisateur final et ne transmet aucune donnee utilisateur. La veille continue garantit qu'UnRobot reste a jour avec les dernieres recherches en linguistique computationnelle et en detection automatique, sans que l'utilisateur n'ait a comprendre les details techniques de la mise a jour."
));

bodyChildren.push(pBold("Livrables : ", "Bouton Knowledge Update, validation automatique, rapport de migration, processus mensuel documente."));

// ═══ SECTION 4: MILESTONES ═══
bodyChildren.push(h1("4. Jalons de livraison (Milestones)"));

bodyChildren.push(p(
  "La roadmap est structuree en 4 milestones de livraison. Chaque milestone est independamment valuable et livrable, ce qui signifie que le projet peut s'arreter apres n'importe quel milestone en livrant un produit ameliore. Cette structure reduit le risque lie a la duree totale du projet (estimee a 16-17 sprints, soit environ 8 mois) en garantissant de la valeur a chaque etape intermediaire. Le tableau ci-dessous resume les 4 milestones avec leurs phases associees, leurs livrables principaux et la version du produit qu'ils representent."
));

bodyChildren.push(
  makeTable(
    ["Milestone", "Phases", "Livrables principaux", "Version"],
    [
      ["M1", "0 a 3", "Fondations produit + nouvelle interface", "V2.0 Alpha"],
      ["M2", "4 a 6", "Explainable AI + Humanization", "V2.0"],
      ["M3", "7 a 9", "Performance + Forensics Lab", "V2.1"],
      ["M4", "10 a 15", "Knowledge + Reports + Innovation", "V2.2"],
    ],
    [12, 14, 44, 30]
  )
);

bodyChildren.push(p(
  "Le Milestone M1 produit un produit avec une interface completement redesignee, stable et testee, pret pour la validation utilisateur. Le Milestone M2 est le premier produit commercialement shippable : il inclut l'Explainable AI et la Humanization, les deux fonctionnalites les plus differençiantes. Le Milestone M3 ajoute la performance et le Forensics Lab, transformant UnRobot en un outil d'analyse linguistique profonde. Le Milestone M4 complete la vision avec les Knowledge Packs, les rapports scientifiques et l'innovation continue."
));

// ═══ SECTION 5: FEATURES ABANDONNEES ═══
bodyChildren.push(h1("5. Fonctionnalites abandonnees"));

bodyChildren.push(p(
  "Plusieurs fonctionnalites ont ete definitivement supprimees de la roadmap apres analyse. Ces decisions ne sont pas des reports mais des choix strategiques motives par des considerations techniques, ethiques et de positionnement produit. Le tableau ci-dessous liste les fonctionnalites abandonnees avec la justification de chaque suppression."
));

bodyChildren.push(
  makeTable(
    ["Fonctionnalite", "Raison de l'abandon"],
    [
      ["Nouveau Metric Registry", "Le systeme actuel est suffisant ; un nouveau registry apporte de la complexite sans valeur utilisateur mesurable."],
      ["Nouveau Framework / Runner", "La reecriture du LIC et des modules est un risque inutile. L'architecture existante est modulaire et extensible."],
      ["Bypass Score", "Non ethique, juridiquement risqué, contraire au positionnement produit d'outil transparent."],
      ["Pass Turnitin / GPTZero", "Implique de tromper les systemes de detection, ce qui est contraire a la mission d'UnRobot."],
      ["Undetectable Score", "Concept scientifiquement invalide. Aucun texte ne peut etre garanti comme indetectable."],
    ],
    [35, 65]
  )
);

// ═══ SECTION 6: FEATURES DIFFERENCIANTES ═══
bodyChildren.push(h1("6. Fonctionnalites differençiantes"));

bodyChildren.push(p(
  "Les fonctionnalites suivantes constituent le coeur de la valeur d'UnRobot V2. Elles sont classees par ordre d'importance strategique. Chacune est un atout concurrentiel difficile a reproduire par la concurrence, car elle necessite une infrastructure technique specifique (corpus de reference, pipeline d'explicabilite, systeme de packs versionnes) qui ne peut pas etre copiee rapidement."
));

bodyChildren.push(
  makeTable(
    ["Fonctionnalite", "Description", "Avantage concurrentiel"],
    [
      ["Explain Every Change", "Chaque modification est accompagnee de sa justification, preuve et impact.", "Transparence totale, confiance utilisateur."],
      ["Rule Inspector", "Navigation dans la chaine Regle > Evidence > Reason > Recommendation.", "Comprehension profonde, apprentissage."],
      ["Detection Simulation", "4 dimensions reelles (Statistique, Style, Rythme, Lexical).", "Analyse scientifique, pas un score noir."],
      ["Knowledge Update", "Mise a jour continue via packs versionnes independants du moteur.", "Evolvabilite sans reecriture."],
      ["Humanization Heatmap", "Visualisation phrase par phrase des modifications de humanization.", "Controle fin, verification visuelle."],
      ["Progressive Humanization", "5 niveaux de 0 a 100 pour controler l'intensite.", "Adapte a chaque cas d'usage."],
      ["Style Preservation", "4 dimensions mesurees avant/apres (Vocab, Tone, Intent, Meaning).", "Respect de la voix de l'auteur."],
      ["Before/After Metrics", "Comparaison cote a cote avec diff visuel et metriques.", "Verification et confiance."],
      ["Scientific Report", "Rapports en 7 sections exportables en 4 formats.", "Communication professionnelle."],
      ["Linguistic DNA", "Profil linguistique complet et unique de chaque texte.", "Differentiation fondamentale."],
      ["Forensics Lab", "Espace d'analyse phrase par phrase avec graph et replay.", "Expertise approfondie."],
    ],
    [28, 42, 30]
  )
);

// ═══ SECTION 7: QUALITE TRANSVERSALE ═══
bodyChildren.push(h1("7. Regles de qualite transversales"));

bodyChildren.push(p(
  "Certaines regles s'appliquent a l'ensemble du projet, independamment de la phase en cours. Elles ne sont pas des recommandations mais des contraintes techniques imposees a chaque Pull Request. Le non-respect de ces regles bloque la fusion de la PR dans la branche principale."
));

bodyChildren.push(h2("7.1 Testing continu"));

bodyChildren.push(p(
  "Le testing n'est pas un sprint ponctuel mais une activite transversale. Aucune Pull Request n'est fusionnee si la couverture de tests tombe en dessous de 90%, si les tests UI echouent, si le benchmark echoue, si les snapshots changent sans validation explicite, ou si la performance regresse par rapport au baseline etabli en Phase 1. Ces cinq gates sont automatises dans la CI et ne peuvent pas etre contournes. Le testing est la responsabilite de chaque developpeur, pas d'une equipe QA separee."
));

bodyChildren.push(h2("7.2 Validation de metriques"));

bodyChildren.push(p(
  "Chaque nouvelle metrique suit un pipeline de validation avant integration. Le pipeline comprend 5 etapes : la definition de la metrique avec ses hypotheses, le test sur le corpus de reference (textes humains vs textes generes), l'analyse de correlation (la metrique discrimine-t-elle efficacement les deux categories ?), la mesure de l'impact (la metrique ameliore-t-elle les resultats globaux ?), et la validation finale par comparaison avec la version precedente. Si une metrique ne passe pas l'une de ces etapes, elle n'est pas integree. Ce pipeline evite l'accumulation de metriques inutiles qui compliqueraient le produit sans ameliorer les resultats."
));

bodyChildren.push(h2("7.3 Responsive : cible desktop"));

bodyChildren.push(p(
  "Conformement a l'analyse du contexte d'utilisation, le produit cible prioritairement le desktop (100% supporte) et la tablette en mode paysage (supportee). Le mobile n'est pas supporte. L'Analyse Workspace en 3 colonnes et le Forensics Lab sont concus pour des ecrans larges et ne seront pas adaptes aux petits formats. Cette decision permet de concentrer les efforts sur la profondeur fonctionnelle plutot que sur l'adaptation a des formats qui ne correspondent pas aux cas d'usage professionnels d'UnRobot."
));

bodyChildren.push(h2("7.4 Accessibilite"));

bodyChildren.push(p(
  "L'accessibilite vise le niveau WCAG 2.1 AA minimum. Les exigences concretes incluent : navigation complete au clavier pour toutes les vues et composants, support des lecteurs d'ecran pour les EvidenceCards et les metriques (labels ARIA, ordre de lecture logique), verification du contraste (surtout en dark mode avec la palette purple/amber), et test avec au moins un lecteur d'ecran (NVDA ou equivalent) avant chaque livraison de milestone. Ces exigences sont incluses dans la Definition of Done et verifiees lors des tests d'acceptation."
));

// ═══ SECTION 8: RISQUES ═══
bodyChildren.push(h1("8. Risques et mitigation"));

bodyChildren.push(p(
  "La gestion des risques est essentielle pour un projet de cette envergure. Le tableau ci-dessous identifie les principaux risques, leur probabilite, leur impact et les mesures de mitigation associees. Ces risques sont revus a chaque debut de milestone et les mesures de mitigation sont ajustees en fonction de l'etat reel du projet."
));

bodyChildren.push(
  makeTable(
    ["Risque", "Probabilite", "Impact", "Mitigation"],
    [
      ["Duree totale depassee (8+ mois)", "Elevee", "Moyen", "Milestones independants livrables ; priorisation stricte."],
      ["Derive des priorites entre M1 et M4", "Moyenne", "Eleve", "Revue de roadmap a chaque milestone ; ADR pour chaque pivot."],
      ["Performance degradee par l'ajout de modules", "Moyenne", "Eleve", "Baseline en Phase 1 ; Sprint Performance avant le doublement."],
      ["Knowledge Pack incompatible", "Faible", "Eleve", "Checksum + matrice de compatibilite + rollback automatise."],
      ["Validation UX non concluante", "Moyenne", "Moyen", "Phase 2 dediee ; itérations wireframe avant code."],
      ["Couverture tests en dessous de 90%", "Faible", "Moyen", "Gates CI automatises ; testing transversal obligatoire."],
    ],
    [28, 16, 16, 40]
  )
);

bodyChildren.push(p(
  "Le risque principal identifie est la duree totale du projet. Estimee a 16-17 sprints (environ 8 mois pour une equipe reduite), cette duree expose le projet a la derive prioritaire : entre le Sprint 1 et le Sprint 10, le marche, la concurrence et les attentes utilisateurs auront evolue. La mitigation principale est la structure en milestones independamment livrables, qui permet de livrer de la valeur regulierement et de s'adapter aux changements sans remettre en question le travail deja realise. Chaque milestone est un point de decision : continuer, ajuster les priorites, ou livrer la version actuelle."
));

// ═══ ASSEMBLE DOCUMENT ═══
const DOCX_SCRIPTS = "/home/z/my-project/skills/docx/scripts";

const doc = new Document({
  styles: {
    default: {
      document: {
        run: { font: { ascii: "Times New Roman" }, size: 24, color: c(P.body) },
        paragraph: { spacing: { line: 312 } },
      },
      heading1: {
        run: { font: { ascii: "Times New Roman" }, size: 32, bold: true, color: c(P.primary) },
        paragraph: { spacing: { before: 480, after: 200, line: 312 } },
      },
      heading2: {
        run: { font: { ascii: "Times New Roman" }, size: 28, bold: true, color: c(P.primary) },
        paragraph: { spacing: { before: 360, after: 160, line: 312 } },
      },
      heading3: {
        run: { font: { ascii: "Times New Roman" }, size: 24, bold: true, color: c(P.primary) },
        paragraph: { spacing: { before: 240, after: 120, line: 312 } },
      },
    },
  },
  numbering: {
    config: [
      {
        reference: "bl1",
        levels: [{
          level: 0,
          format: LevelFormat.BULLET,
          text: "\u2022",
          alignment: AlignmentType.LEFT,
          style: { paragraph: { indent: { left: 720, hanging: 360 } } },
        }],
      },
    ],
  },
  sections: [
    // Section 1: Cover (no page number)
    {
      properties: {
        page: {
          size: { width: 11906, height: 16838 },
          margin: { top: 0, bottom: 0, left: 0, right: 0 },
        },
      },
      children: buildCoverR4(coverConfig),
    },
    // Section 2: TOC (Roman numerals)
    {
      properties: {
        type: SectionType.NEXT_PAGE,
        page: {
          size: { width: 11906, height: 16838 },
          margin: { top: 1440, bottom: 1440, left: 1701, right: 1417 },
          pageNumbers: { start: 1, formatType: NumberFormat.UPPER_ROMAN },
        },
      },
      footers: {
        default: new Footer({
          children: [new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: "808080" })],
          })],
        }),
      },
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 480, after: 360 },
          children: [new TextRun({ text: "Table des matieres", bold: true, size: 32, font: { ascii: "Times New Roman" } })],
        }),
        new TableOfContents("Table of Contents", { hyperlink: true, headingStyleRange: "1-3" }),
        new Paragraph({
          spacing: { before: 200 },
          children: [new TextRun({
            text: "Note : Cette table des matieres est generee via des codes de champ. Pour actualiser les numeros de page, faites un clic droit sur la table et selectionnez \u00ab Mettre a jour les champs \u00bb.",
            italics: true, size: 18, color: "888888",
          })],
        }),
        new Paragraph({ children: [new PageBreak()] }),
      ],
    },
    // Section 3: Body (Arabic numerals starting from 1)
    {
      properties: {
        type: SectionType.NEXT_PAGE,
        page: {
          size: { width: 11906, height: 16838 },
          margin: { top: 1440, bottom: 1440, left: 1701, right: 1417 },
          pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL },
        },
      },
      headers: {
        default: new Header({
          children: [new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [new TextRun({ text: "UnRobot V2 — Roadmap Strategique", size: 18, color: "808080", font: { ascii: "Times New Roman" } })],
          })],
        }),
      },
      footers: {
        default: new Footer({
          children: [new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: "808080" })],
          })],
        }),
      },
      children: bodyChildren,
    },
  ],
});

const OUTPUT = "/home/z/my-project/download/UnRobot_V2_Roadmap_Strategique.docx";

Packer.toBuffer(doc).then(buf => {
  fs.writeFileSync(OUTPUT, buf);
  console.log("Document generated:", OUTPUT);
}).catch(err => {
  console.error("Error:", err);
  process.exit(1);
});