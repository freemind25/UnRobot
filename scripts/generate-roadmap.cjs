const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  PageBreak, Header, Footer, PageNumber, NumberFormat,
  AlignmentType, HeadingLevel, WidthType, BorderStyle, ShadingType,
  TableOfContents, TableLayoutType,
} = require("docx");
const fs = require("fs");

// ── Palette: Lapis Tech (AI / Innovation) ──
const P = {
  bg: "#1A1F36", titleColor: "#FFFFFF", subtitleColor: "#B0B8D0",
  metaColor: "#8890A8", accent: "#667eea", footerColor: "#6A7090",
  primary: "#1A1F36", body: "#000000", secondary: "#5A6080", surface: "#F8F9FF",
};

const c = (hex) => hex.replace("#", "");
const allNoBorders = {
  top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE },
  left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE },
  insideHorizontal: { style: BorderStyle.NONE }, insideVertical: { style: BorderStyle.NONE },
};
const noBorders = { ...allNoBorders };
const headerBorder = {
  top: { style: BorderStyle.SINGLE, size: 1, color: "D0D0D0" },
  bottom: { style: BorderStyle.SINGLE, size: 2, color: P.accent },
  left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE },
};

// ── Helpers ──
function h1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 480, after: 200 },
    children: [new TextRun({ text, bold: true, size: 32, color: c(P.primary), font: { ascii: "Times New Roman", eastAsia: "SimHei" } })],
  });
}
function h2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 360, after: 160 },
    children: [new TextRun({ text, bold: true, size: 28, color: c(P.primary), font: { ascii: "Times New Roman", eastAsia: "SimHei" } })],
  });
}
function h3(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_3,
    spacing: { before: 240, after: 120 },
    children: [new TextRun({ text, bold: true, size: 24, color: "333333", font: { ascii: "Times New Roman", eastAsia: "SimHei" } })],
  });
}
function body(text) {
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED, spacing: { line: 312, after: 100 },
    children: [new TextRun({ text, size: 22, color: "000000", font: { ascii: "Times New Roman", eastAsia: "SimSun" } })],
  });
}
function bodyBold(label, text) {
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED, spacing: { line: 312, after: 100 },
    children: [
      new TextRun({ text: label, bold: true, size: 22, color: "000000", font: { ascii: "Times New Roman" } }),
      new TextRun({ text, size: 22, color: "000000", font: { ascii: "Times New Roman", eastAsia: "SimSun" } }),
    ],
  });
}
function star(rating) {
  const full = "\u2605".repeat(rating);
  const empty = "\u2606".repeat(5 - rating);
  return full + empty;
}
function goNoGo(verdict) {
  const color = verdict === "GO" ? "16A34A" : verdict === "REPORTER" ? "B45309" : "DC2626";
  return new Paragraph({
    spacing: { before: 60, after: 100 },
    children: [
      new TextRun({ text: "Arbitrage : ", bold: true, size: 22, color: "000000", font: { ascii: "Times New Roman" } }),
      new TextRun({ text: verdict, bold: true, size: 24, color, font: { ascii: "Times New Roman" } }),
    ],
  });
}
function metaRow(label, value) {
  return new Paragraph({
    spacing: { line: 312, after: 60 },
    children: [
      new TextRun({ text: label, bold: true, size: 22, color: "444444", font: { ascii: "Times New Roman" } }),
      new TextRun({ text: value, size: 22, color: "000000", font: { ascii: "Times New Roman", eastAsia: "SimSun" } }),
    ],
  });
}
function emptyLine() {
  return new Paragraph({ spacing: { before: 60, after: 60 }, children: [] });
}

// Simple table builder
function simpleTable(headers, rows) {
  const colW = Math.floor(100 / headers.length);
  const headerRow = new TableRow({
    tableHeader: true, cantSplit: true,
    children: headers.map(h => new TableCell({
      width: { size: colW, type: WidthType.PERCENTAGE },
      shading: { type: ShadingType.CLEAR, fill: "F0F2F8" },
      borders: headerBorder, margins: { top: 40, bottom: 40, left: 80, right: 80 },
      children: [new Paragraph({ spacing: { before: 0, after: 0 }, children: [new TextRun({ text: h, bold: true, size: 20, color: c(P.primary), font: { ascii: "Times New Roman" } })] })],
    })),
  });
  const dataRows = rows.map((row, ri) => new TableRow({
    cantSplit: true,
    children: row.map(cell => new TableCell({
      width: { size: colW, type: WidthType.PERCENTAGE },
      shading: ri % 2 === 1 ? { type: ShadingType.CLEAR, fill: "FAFBFF" } : undefined,
      borders: { top: { style: BorderStyle.SINGLE, size: 1, color: "E0E0E0" }, bottom: { style: BorderStyle.SINGLE, size: 1, color: "E0E0E0" }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } },
      margins: { top: 30, bottom: 30, left: 80, right: 80 },
      children: [new Paragraph({ spacing: { before: 0, after: 0 }, children: [new TextRun({ text: String(cell), size: 20, color: "000000", font: { ascii: "Times New Roman", eastAsia: "SimSun" } })] })],
    })),
  }));
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [headerRow, ...dataRows],
  });
}

// ═══════════════════════════════════════════════════════════════════════
//  COVER (R1 Pure Paragraph Left, Lapis Tech palette)
// ═══════════════════════════════════════════════════════════════════════
function buildCover() {
  const title = "MASTER DEVELOPMENT ROADMAP";
  const titleLines = [title];
  const titlePt = 28; // fit in 1 line
  const titleSize = titlePt * 2;
  const padL = 1200, padR = 800;
  const accentLeft = { style: BorderStyle.SINGLE, size: 8, color: P.accent, space: 12 };

  const children = [
    new Paragraph({ spacing: { before: 5000 } }),
    new Paragraph({
      indent: { left: padL, right: padR }, spacing: { after: 500 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: P.accent, space: 8 } },
      children: [new TextRun({ text: "P E R S O N A L   L I N G U I S T I C   I N T E L L I G E N C E", size: 16, color: P.accent, font: { ascii: "Calibri" }, characterSpacing: 60 })],
    }),
    new Paragraph({
      indent: { left: padL }, spacing: { after: 200, line: Math.ceil(titlePt * 23), lineRule: "atLeast" },
      children: [new TextRun({ text: titleLines[0], size: titleSize, bold: true, color: P.titleColor, font: { ascii: "Arial" } })],
    }),
    new Paragraph({
      indent: { left: padL }, spacing: { after: 800 },
      children: [new TextRun({ text: "UnRobot V2 \u2014 Industrialisation et maturation du moteur de d\u00e9tection linguistique hors ligne", size: 22, color: P.subtitleColor, font: { ascii: "Calibri" } })],
    }),
    ...[
      "Version 2.2.0 \u2014 545 tests, F1-IA 100%",
      "Document de r\u00e9f\u00e9rence officiel",
      "Juillet 2025",
    ].map(line => new Paragraph({
      indent: { left: padL + 200 }, spacing: { after: 80 },
      border: { left: accentLeft },
      children: [new TextRun({ text: line, size: 22, color: P.metaColor, font: { ascii: "Calibri" } })],
    })),
    new Paragraph({ spacing: { before: 2000 } }),
    new Paragraph({
      indent: { left: padL, right: padR },
      border: { top: { style: BorderStyle.SINGLE, size: 2, color: P.accent, space: 8 } },
      children: [
        new TextRun({ text: "CONFIDENTIEL", size: 16, color: P.footerColor, font: { ascii: "Calibri" } }),
        new TextRun({ text: "                                                              ", size: 16 }),
        new TextRun({ text: "v2.2.0", size: 16, color: P.footerColor, font: { ascii: "Calibri" } }),
      ],
    }),
  ];

  return new Paragraph({
    children: [new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      borders: allNoBorders,
      rows: [new TableRow({
        height: { value: 16838, rule: "exact" },
        children: [new TableCell({
          shading: { type: ShadingType.CLEAR, fill: P.bg }, borders: noBorders,
          children,
        })],
      })],
    })],
  });
}

// ═══════════════════════════════════════════════════════════════════════
//  FEATURE CARD BUILDER
// ═══════════════════════════════════════════════════════════════════════
function featureCard(id, name, category, priority, data) {
  const items = [];
  items.push(h2(`${id} \u2014 ${name}`));
  items.push(metaRow("Cat\u00e9gorie", category));
  items.push(metaRow("Priorit\u00e9", priority));
  items.push(metaRow("Valeur m\u00e9tier", star(data.businessValue)));
  items.push(metaRow("Valeur scientifique", star(data.scientificValue)));
  items.push(metaRow("Difficult\u00e9", star(data.difficulty)));
  items.push(metaRow("Temps estim\u00e9", data.estimatedTime));
  items.push(metaRow("D\u00e9pendances", data.dependencies || "Aucune"));
  items.push(metaRow("Risques", data.risks));
  items.push(goNoGo(data.verdict));

  items.push(emptyLine());
  items.push(new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text: "Description", bold: true, size: 22, underline: { type: "single" }, color: "000000", font: { ascii: "Times New Roman" } })] }));
  items.push(body(data.description));
  items.push(new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text: "Probl\u00e8me r\u00e9solu", bold: true, size: 22, underline: { type: "single" }, color: "000000", font: { ascii: "Times New Roman" } })] }));
  items.push(body(data.problem));
  items.push(new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text: "Crit\u00e8res d\u2019acceptation", bold: true, size: 22, underline: { type: "single" }, color: "000000", font: { ascii: "Times New Roman" } })] }));
  for (const ca of data.acceptanceCriteria) {
    items.push(new Paragraph({ spacing: { line: 312, after: 40 }, indent: { left: 400 },
      children: [new TextRun({ text: "\u2022  " + ca, size: 22, color: "000000", font: { ascii: "Times New Roman", eastAsia: "SimSun" } })] }));
  }
  items.push(new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text: "Tests n\u00e9cessaires", bold: true, size: 22, underline: { type: "single" }, color: "000000", font: { ascii: "Times New Roman" } })] }));
  for (const t of data.tests) {
    items.push(new Paragraph({ spacing: { line: 312, after: 40 }, indent: { left: 400 },
      children: [new TextRun({ text: "\u2022  " + t, size: 22, color: "000000", font: { ascii: "Times New Roman", eastAsia: "SimSun" } })] }));
  }
  items.push(new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text: "Impact", bold: true, size: 22, underline: { type: "single" }, color: "000000", font: { ascii: "Times New Roman" } })] }));
  for (const [k, v] of Object.entries(data.impact)) {
    items.push(metaRow(k, v));
  }
  items.push(new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text: "Analyse critique", bold: true, size: 22, underline: { type: "single" }, color: "000000", font: { ascii: "Times New Roman" } })] }));
  items.push(metaRow("D\u00e9cision", data.criticalAnalysis.decision));
  items.push(body(data.criticalAnalysis.justification));
  items.push(emptyLine());
  return items;
}

// ═══════════════════════════════════════════════════════════════════════
//  FEATURES DATA
// ═══════════════════════════════════════════════════════════════════════

const features = [
  // ── CATÉGORIE A ──
  {
    id: "UR-001", name: "Profil d\u2019\u00e9crivain V2 \u2014 Application r\u00e9elle du style", category: "A \u2014 \u00c0 faire absolument", priority: "P0",
    businessValue: 5, scientificValue: 5, difficulty: 4, estimatedTime: "5 \u2013 7 jours",
    dependencies: "Aucune", risks: "Complexit\u00e9 de la transformation stylistique sans LLM",
    verdict: "GO",
    description: "Le module writerProfile calcule 8 m\u00e9triques stylistiques (longueur moyenne de phrase, diversit\u00e9 lexicale, taux de connecteurs, etc.) mais la fonction applyProfile() ne r\u00e9alise que 2 transformations triviales. Cette fonctionnalit\u00e9 construit un vrai transfert de style en ajustant la variance des longueurs de phrases, le taux de contractions, la pr\u00e9f\u00e9rence de connecteurs, et le taux d\u2019exclamations et questions pour correspondre au profil appris. C\u2019est le c\u0153ur de la Personal Linguistic Intelligence.",
    problem: "Le profil d\u2019\u00e9crivain est calcul\u00e9 mais quasiment inutilis\u00e9. L\u2019utilisateur peut analyser son style mais ne peut pas le reproduire dans le texte humanis\u00e9. Cette promesse non tenue est la plus grande faille produit actuelle.",
    acceptanceCriteria: [
      "applyProfile() modifie au moins 5 dimensions stylistiques (variance de longueur, taux de contractions, connecteurs, 1re personne, ponctuation)",
      "Le score de pr\u00e9servation du style apr\u00e8s application est \u2265 70%",
      "Les transformations sont d\u00e9terministes et reproductibles",
      "Le profil est persist\u00e9 en localStorage avec export/import JSON",
    ],
    tests: [
      "Profil calcul\u00e9 sur 3 textes de 500+ mots chacun \u2014 v\u00e9rification de la stabilit\u00e9 des m\u00e9triques",
      "Application du profil \u2014 v\u00e9rification que chaque dimension est ajust\u00e9e",
      "Test de non-r\u00e9gression : le F1-IA ne doit pas baisser apr\u00e8s humanisation avec profil",
      "Benchmark avant/apr\u00e8s sur 50 textes \u2014 score de similarit\u00e9 stylistique",
    ],
    impact: { "LIC": "Aucun", "LKE": "Nouveau sous-module d\u2019application dans humanization.ts", "PLI": "Nouveau pipeline dans humanizer.ts", "Knowledge Packs": "Aucun", "Benchmarks": "Nouveau benchmark sp\u00e9cifique style preservation", "Scientific Registry": "Documentation des m\u00e9triques utilis\u00e9es", "Documentation": "Mise \u00e0 jour du manuel utilisateur" },
    criticalAnalysis: { decision: "Conserver et d\u00e9velopper", justification: "C\u2019est la fonctionnalit\u00e9 la plus diff\u00e9renciante d\u2019UnRobot. Aucun concurrent open-source ne propose un transfert de style bas\u00e9 sur un profil r\u00e9el. L\u2019effort est \u00e9lev\u00e9 mais la valeur est strat\u00e9gique." },
  },
  {
    id: "UR-002", name: "R\u00e9duction de la zone ind\u00e9termin\u00e9e \u2014 Nouveaux signaux faibles", category: "A \u2014 \u00c0 faire absolument", priority: "P0",
    businessValue: 5, scientificValue: 5, difficulty: 4, estimatedTime: "4 \u2013 6 jours",
    dependencies: "UR-006 (dataset enrichi)", risks: "Risque de cr\u00e9er des faux positifs si les seuils sont trop agressifs",
    verdict: "GO",
    description: "Actuellement, 58% des textes (125/215) sont class\u00e9s \u00ab ind\u00e9termin\u00e9s \u00bb. Le syst\u00e8me refuse de se prononcer sur la majorit\u00e9 des textes. Cette fonctionnalit\u00e9 d\u00e9veloppe de nouveaux signaux linguistiques sp\u00e9cifiques (distribution des longueurs de phrases par quantiles, coh\u00e9sion th\u00e9matique locale, pattern de ponctuation, analyse de la densit\u00e9 informationnelle par phrase) pour r\u00e9duire cette zone \u00e0 < 40%. L\u2019objectif est de maintenir F1-IA \u2265 95% tout en \u00e9valuant plus de textes.",
    problem: "Un syst\u00e8me qui refuse de se prononcer sur 58% des textes n\u2019est pas utile en pratique. L\u2019utilisateur a besoin d\u2019une r\u00e9ponse, m\u00eame nuanc\u00e9e. Le F1 de 100% actuel est un artefact statistique \u2014 il est atteint en excluant les textes difficiles.",
    acceptanceCriteria: [
      "Taux d\u2019ind\u00e9termin\u00e9s < 40% sur le benchmark de r\u00e9f\u00e9rence (215 textes)",
      "F1-IA \u2265 95% sur les textes \u00e9valu\u00e9s",
      "0 faux positif sur les 25 textes humains actuellement class\u00e9s humain",
      "Chaque nouveau signal est document\u00e9 avec sa justification scientifique",
    ],
    tests: [
      "Benchmark complet avant/apr\u00e8s sur les 215 textes",
      "Test de r\u00e9gression : chaque nouvelle r\u00e8gle valid\u00e9e individuellement",
      "Analyse de la matrice de confusion compl\u00e8te",
      "Test cross-validation 5-fold si possible",
    ],
    impact: { "LIC": "Nouveaux modules d\u2019analyse dans metrics.ts", "LKE": "Nouvelles r\u00e8gles de classification dans humanization.ts", "PLI": "Aucun impact", "Knowledge Packs": "Nouveaux param\u00e8tres configurables", "Benchmarks": "Mise \u00e0 jour du benchmark de r\u00e9f\u00e9rence", "Scientific Registry": "Documentation des nouveaux signaux", "Documentation": "Mise \u00e0 jour de l\u2019architecture" },
    criticalAnalysis: { decision: "Conserver", justification: "C\u2019est le probl\u00e8me num\u00e9ro 1 du produit. Sans cela, UnRobot reste un outil acad\u00e9mique. La difficult\u00e9 est r\u00e9elle mais le besoin est critique." },
  },
  {
    id: "UR-003", name: "Persistance du corpus de plagiat", category: "A \u2014 \u00c0 faire absolument", priority: "P0",
    businessValue: 4, scientificValue: 3, difficulty: 2, estimatedTime: "1 \u2013 2 jours",
    dependencies: "Aucune", risks: "Aucun risque significatif",
    verdict: "GO",
    description: "Le moteur de plagiat (MinHash + Winnowing + TF-IDF) fonctionne correctement mais le corpus de r\u00e9f\u00e9rence est stock\u00e9 uniquement en m\u00e9moire. Chaque rechargement de page perd toutes les r\u00e9f\u00e9rences import\u00e9es. Cette fonctionnalit\u00e9 ajoute une persistance via IndexedDB (pour les gros corpus) ou localStorage (pour les petits), avec une limite de 50 Mo.",
    problem: "La d\u00e9tection de plagiat est inutilisable en pratique. Un utilisateur qui importe 10 documents de r\u00e9f\u00e9rence et rafra\u00eechit la page perd tout son travail. C\u2019est une fonctionnalit\u00e9 d\u00e9clar\u00e9e mais non fonctionnelle.",
    acceptanceCriteria: [
      "Les r\u00e9f\u00e9rences persistent entre les sessions (fermeture/ouverture du navigateur)",
      "Export/import du corpus complet en JSON",
      "Limite de stockage de 50 Mo avec alerte utilisateur",
      "Performance inchang\u00e9e (< 200 ms pour l\u2019analyse avec 10 r\u00e9f\u00e9rences)",
    ],
    tests: [
      "Ajouter 5 r\u00e9f\u00e9rences, recharger la page \u2014 v\u00e9rifier qu\u2019elles sont toujours pr\u00e9sentes",
      "D\u00e9passement de la limite \u2014 v\u00e9rifier du message d\u2019alerte",
      "Export/import \u2014 v\u00e9rifier l\u2019int\u00e9grit\u00e9 des donn\u00e9es",
      "Performance : chronom\u00e9trer l\u2019analyse avec corpus persist\u00e9",
    ],
    impact: { "LIC": "Aucun", "LKE": "Aucun", "PLI": "Nouvelle couche de persistance", "Knowledge Packs": "Aucun", "Benchmarks": "Aucun", "Scientific Registry": "Aucun", "Documentation": "Mise \u00e0 jour du manuel" },
    criticalAnalysis: { decision: "Conserver", justification: "Effort minimal (1-2 jours), impact maximal. Une fonctionnalit\u00e9 cass\u00e9e qui devient fonctionnelle. Aucune raison de reporter." },
  },

  // ── CATÉGORIE B ──
  {
    id: "UR-004", name: "Diff\u00e9renciation r\u00e9elle des modes d\u2019humanisation", category: "B \u2014 Tr\u00e8s forte valeur", priority: "P1",
    businessValue: 4, scientificValue: 3, difficulty: 3, estimatedTime: "3 \u2013 5 jours",
    dependencies: "UR-001 (profil d\u2019\u00e9crivain)", risks: "Complexit\u00e9 de cr\u00e9er des r\u00e8gles sp\u00e9cifiques par mode",
    verdict: "GO",
    description: "L\u2019interface propose 7 modes (naturel, professionnel, acad\u00e9mique, expert, personnel, journalistique, cr\u00e9atif, SEO) mais 4 d\u2019entre eux (journalistique, cr\u00e9atif, SEO, expert) s\u2019effondrent dans le mode \u00ab naturel \u00bb via le mapping V2_TO_OLD_MODE. Cette fonctionnalit\u00e9 cr\u00e9e des ensembles de r\u00e8gles sp\u00e9cifiques \u00e0 chaque mode : le mode acad\u00e9mique \u00e9vite les contractions et privil\u00e9gie les tournures passives, le mode SEO optimise la densit\u00e9 de transitions, le mode personnel renforce la 1re personne et l\u2019oralit\u00e9.",
    problem: "L\u2019utilisateur per\u00e7oit 7 options mais re\u00e7oit en r\u00e9alit\u00e9 3 traitements diff\u00e9rents. C\u2019est trompeur et r\u00e9duit la confiance. Le slider d\u2019intensit\u00e9 0-100 est gaspill\u00e9 car 6 niveaux sont mapp\u00e9s \u00e0 3 intensit\u00e9s.",
    acceptanceCriteria: [
      "Chaque mode produit un r\u00e9sultat stylistiquement distinct (mesurable par au moins 3 m\u00e9triques)",
      "Le test A/B montre une diff\u00e9rence significative entre modes sur 20 textes tests",
      "Le slider d\u2019intensit\u00e9 utilise la plage compl\u00e8te 0-100 sans perte de granularit\u00e9",
    ],
    tests: [
      "Humaniser le m\u00eame texte en mode acad\u00e9mique et personnel \u2014 v\u00e9rifier des diff\u00e9rences mesurables",
      "Test de non-r\u00e9gression F1-IA pour chaque mode",
      "Benchmark de la diversit\u00e9 stylistique entre modes",
    ],
    impact: { "LIC": "Nouvelles sections dans humanization.ts pour chaque mode", "LKE": "R\u00e8gles mode-sp\u00e9cifiques", "PLI": "Refactor du mapping V2_TO_OLD_MODE", "Knowledge Packs": "Possibilit\u00e9 de configurer les r\u00e8gles par mode", "Benchmarks": "Nouveau benchmark mode diversity", "Scientific Registry": "Aucun", "Documentation": "Mise \u00e0 jour du manuel" },
    criticalAnalysis: { decision: "Conserver", justification: "Sans cette diff\u00e9renciation, l\u2019interface est mensong\u00e8re. Mais la d\u00e9pendance \u00e0 UR-001 la place en P1. Les modes sans profil d\u2019\u00e9crivain n\u2019auront qu\u2019une valeur limit\u00e9e." },
  },
  {
    id: "UR-005", name: "Moteur de diff robuste (LCS-based)", category: "B \u2014 Tr\u00e8s forte valeur", priority: "P1",
    businessValue: 4, scientificValue: 4, difficulty: 3, estimatedTime: "2 \u2013 3 jours",
    dependencies: "Aucune", risks: "Aucun risque significatif",
    verdict: "GO",
    description: "Le diffEngine actuel compare les mots adjacents un \u00e0 un, ce qui ne d\u00e9tecte pas correctement les insertions et suppressions en milieu de phrase. Cette fonctionnalit\u00e9 remplace l\u2019algorithme na\u00eff par un vrai diff bas\u00e9 sur LCS (Longest Common Subsequence) avec alignement au niveau des phrases et des mots. C\u2019est un pr\u00e9requis pour UR-001 (profil d\u2019\u00e9crivain) qui n\u00e9cessite une mesure pr\u00e9cise de la similarit\u00e9 avant/apr\u00e8s.",
    problem: "L\u2019affichage avant/apr\u00e8s dans BeforeAfterDiffView est impr\u00e9cis. Les statistiques \u00ab mots modifi\u00e9s \u00bb et \u00ab phrases touch\u00e9es \u00bb sont fausses quand l\u2019humanisation ins\u00e8re ou supprime des mots. Le score de pr\u00e9servation du style dans stylePreservation.ts est fauss\u00e9 par le mauvais diff.",
    acceptanceCriteria: [
      "Le diff d\u00e9tecte correctement les insertions, suppressions et substitutions",
      "Le nombre de \u00ab mots modifi\u00e9s \u00bb est exact sur 10 cas de test connus",
      "Performance : < 100 ms pour des textes de 1000 mots",
    ],
    tests: [
      "Test unitaire avec des cas connus (insertion, suppression, substitution)",
      "Test de performance sur textes de 100, 1000, 5000 mots",
      "Comparaison avant/apr\u00e8s avec le diff actuel sur 20 textes humanis\u00e9s",
    ],
    impact: { "LIC": "Aucun", "LKE": "Am\u00e9liore la fiabilit\u00e9 de BeforeAfterDiffView et stylePreservation", "PLI": "Remplacement de diffEngine.ts", "Knowledge Packs": "Aucun", "Benchmarks": "Aucun", "Scientific Registry": "Aucun", "Documentation": "Aucun" },
    criticalAnalysis: { decision: "Conserver", justification: "C\u2019est un blocage technique pour UR-001 et pour la fiabilit\u00e9 de l\u2019interface. L\u2019effort est mod\u00e9r\u00e9 et le b\u00e9n\u00e9fice est large." },
  },
  {
    id: "UR-006", name: "Dataset de r\u00e9f\u00e9rence canonique", category: "B \u2014 Tr\u00e8s forte valeur", priority: "P1",
    businessValue: 4, scientificValue: 5, difficulty: 3, estimatedTime: "3 \u2013 4 jours",
    dependencies: "Aucune", risks: "Temps de collecte et labellisation",
    verdict: "GO",
    description: "Le projet poss\u00e8de 16 fichiers dataset avec 2 224 doublons d\u00e9tect\u00e9s et une d\u00e9duplication bas\u00e9e sur les 100 premiers caract\u00e8res seulement. Cette fonctionnalit\u00e9 cr\u00e9e un dataset canonique unique, d\u00e9doublonn\u00e9 par hash complet, avec des labels v\u00e9rifi\u00e9s et un \u00e9quilibre 50/50 IA/humain. Objectif : 500+ \u00e9chantillons uniques de 300+ caract\u00e8res, couvrant 20+ domaines, en fran\u00e7ais et anglais.",
    problem: "Les benchmarks actuels sont biais\u00e9s par les doublons et le manque de diversit\u00e9. Le F1 de 100% est mesur\u00e9 sur 90 textes \u00e9valu\u00e9s sur 215, ce qui rend la m\u00e9trique peu repr\u00e9sentative. Sans un dataset propre, toute am\u00e9lioration du moteur est impossible \u00e0 \u00e9valuer.",
    acceptanceCriteria: [
      "1 fichier JSON canonique avec 500+ \u00e9chantillons uniques (hash complet)",
      "\u00c9quilibre 50/50 IA/humain (\u00b1 5%)",
      "Tous les \u00e9chantillons \u2265 300 caract\u00e8res",
      "20+ domaines couverts",
      "Labels v\u00e9rifi\u00e9s manuellement pour un sous-ensemble de 100",
    ],
    tests: [
      "Script de validation : v\u00e9rifie l\u2019absence de doublons, l\u2019\u00e9quilibre, la longueur minimale",
      "Benchmark F1 sur le nouveau dataset \u2014 comparaison avec l\u2019ancien",
      "Test de robustesse : le F1 ne doit pas varier de > 5 points entre les folds",
    ],
    impact: { "LIC": "Aucun", "LKE": "Nouvelle base de calibration", "PLI": "Aucun", "Knowledge Packs": "Aucun", "Benchmarks": "Remplacement du benchmark de r\u00e9f\u00e9rence", "Scientific Registry": "Documentation du dataset", "Documentation": "Aucun" },
    criticalAnalysis: { decision: "Conserver", justification: "C\u2019est un investissement fondamental. Sans dataset propre, toute am\u00e9lioration du moteur est une optimisation aveugle. Le risque est mod\u00e9r\u00e9 et le b\u00e9n\u00e9fice est permanent." },
  },
  {
    id: "UR-007", name: "Pipeline d\u2019analyse en Web Worker", category: "B \u2014 Tr\u00e8s forte valeur", priority: "P1",
    businessValue: 3, scientificValue: 2, difficulty: 3, estimatedTime: "3 \u2013 4 jours",
    dependencies: "Aucune", risks: "Complexit\u00e9 du transfert de donn\u00e9es entre main thread et worker",
    verdict: "GO",
    description: "Le pipeline d\u2019analyse ex\u00e9cute 17 modules s\u00e9quentiellement dans le thread principal. Pour les textes longs (> 5 000 mots), cela peut bloquer l\u2019UI pendant 200 ms ou plus. Cette fonctionnalit\u00e9 d\u00e9place l\u2019ex\u00e9cution du pipeline dans un Web Worker d\u00e9di\u00e9, avec un progress reporting pour une barre de progression en temps r\u00e9el.",
    problem: "L\u2019UI g\u00e8le pendant l\u2019analyse de textes longs. L\u2019utilisateur ne peut pas interagir avec l\u2019application pendant le calcul. C\u2019est une exp\u00e9rience utilisateur d\u00e9grad\u00e9e qui contredit la promesse d\u2019un outil professionnel.",
    acceptanceCriteria: [
      "L\u2019analyse ne bloque plus le thread principal (mesurable par DevTools)",
      "Barre de progression en temps r\u00e9el pendant l\u2019analyse",
      "L\u2019utilisateur peut annuler l\u2019analyse en cours",
      "Performance identique ou meilleure (\u00b1 10%)",
    ],
    tests: [
      "Analyser un texte de 10 000 mots \u2014 v\u00e9rifier que l\u2019UI reste r\u00e9active",
      "Chronom\u00e9trer avant/apr\u00e8s \u2014 pas de r\u00e9gression > 10%",
      "Test d\u2019annulation en cours d\u2019analyse",
    ],
    impact: { "LIC": "Aucun", "LKE": "Refactor de l\u2019appel au pipeline", "PLI": "Aucun", "Knowledge Packs": "Aucun", "Benchmarks": "Aucun", "Scientific Registry": "Aucun", "Documentation": "Aucun" },
    criticalAnalysis: { decision: "Conserver", justification: "L\u2019exp\u00e9rience utilisateur est un diff\u00e9renciateur important. Le worker existe d\u00e9j\u00e0 (textProcessor.worker.ts) mais n\u2019est pas utilis\u00e9 par le pipeline principal." },
  },

  // ── CATÉGORIE C ──
  {
    id: "UR-008", name: "Correction du plugin system (require \u2192 import)", category: "C \u2014 Confort", priority: "P2",
    businessValue: 2, scientificValue: 1, difficulty: 1, estimatedTime: "0,5 jour",
    dependencies: "Aucune", risks: "Aucun",
    verdict: "GO",
    description: "Le plugin engine utilise require() (ligne 374) dans un projet ESM. Cela provoque un crash \u00e0 l\u2019ex\u00e9cution dans tout environnement qui ne polyfill pas require(). De plus, APP_VERSION est cod\u00e9 en dur \u00e0 0.1.0 au lieu de lire package.json (2.2.0).",
    problem: "Le syst\u00e8me de plugins est inutilisable en production. C\u2019est une dette technique qui peut \u00eatre corrig\u00e9e rapidement.",
    acceptanceCriteria: [
      "Remplacement de require() par un import() dynamique",
      "APP_VERSION lu dynamiquement depuis package.json",
      "Les tests existants (23) passent toujours",
    ],
    tests: ["Test unitaire du chargement d\u2019un plugin", "V\u00e9rification de la version dans les logs"],
    impact: { "LIC": "Aucun", "LKE": "Aucun", "PLI": "Aucun", "Knowledge Packs": "Aucun", "Benchmarks": "Aucun", "Scientific Registry": "Aucun", "Documentation": "Aucun" },
    criticalAnalysis: { decision: "Conserver", justification: "Correction triviale (2 lignes) qui d\u00e9bloque une fonctionnalit\u00e9 enti\u00e8re. Aucune raison de ne pas la faire." },
  },
  {
    id: "UR-009", name: "Exclusion des datasets du build production", category: "C \u2014 Confort", priority: "P2",
    businessValue: 3, scientificValue: 1, difficulty: 1, estimatedTime: "0,5 jour",
    dependencies: "Aucune", risks: "Aucun",
    verdict: "GO",
    description: "1,9 Mo de fichiers JSON de datasets sont dans public/datasets/ et sont copi\u00e9s dans le build production. Ces datasets ne sont utilis\u00e9s que par le script de benchmark (CLI), jamais par l\u2019application web. Leur pr\u00e9sence alourdit inutilement le d\u00e9ploiement.",
    problem: "Chaque d\u00e9ploiement inclut 1,9 Mo de donn\u00e9es inutiles. C\u2019est du ballon inutile qui ralentit le t\u00e9l\u00e9chargement initial.",
    acceptanceCriteria: [
      "Les fichiers JSON ne sont plus dans le build production (dist/)",
      "Le script de benchmark peut toujours y acc\u00e9der via un chemin relatif",
      "Le build est r\u00e9duit d\u2019au moins 1,5 Mo",
    ],
    tests: ["Build production : v\u00e9rifier l\u2019absence des datasets", "Benchmark CLI : v\u00e9rifier qu\u2019il fonctionne toujours"],
    impact: { "LIC": "Aucun", "LKE": "Aucun", "PLI": "Aucun", "Knowledge Packs": "Aucun", "Benchmarks": "Le benchmark doit utiliser un chemin relatif au projet, pas public/", "Scientific Registry": "Aucun", "Documentation": "Aucun" },
    criticalAnalysis: { decision: "Conserver", justification: "Correction triviale via vite.config.ts (exclure public/datasets/ du build). Gain imm\u00e9diat, z\u00e9ro risque." },
  },
  {
    id: "UR-010", name: "Nettoyage de InnovationCenter", category: "C \u2014 Confort", priority: "P2",
    businessValue: 2, scientificValue: 1, difficulty: 2, estimatedTime: "1 jour",
    dependencies: "Aucune", risks: "Aucun",
    verdict: "REPORTER",
    description: "L\u2019InnovationCenter a 6 onglets dont 3 sont d\u00e9coratifs : Experiments (CRUD m\u00e9tadata sans ex\u00e9cution), Feature Flags (toggles jamais lus), Roadmap (read-only JSON). Cette fonctionnalit\u00e9 soit int\u00e8gre les flags dans le code, soit supprime les onglets non fonctionnels.",
    problem: "Des onglets non fonctionnels cr\u00e9ent de la confusion et de la dette. L\u2019utilisateur s\u2019attend \u00e0 ce que les Feature Flags fassent quelque chose.",
    acceptanceCriteria: [
      "Chaque onglet visible est fonctionnel",
      "Les onglets supprim\u00e9s ne laissent pas de code mort",
      "Les tests passent toujours",
    ],
    tests: ["Test de non-r\u00e9gression : les onglets restants fonctionnent", "V\u00e9rification de l\u2019absence de code mort"],
    impact: { "LIC": "Aucun", "LKE": "Aucun", "PLI": "Aucun", "Knowledge Packs": "Aucun", "Benchmarks": "Aucun", "Scientific Registry": "Aucun", "Documentation": "Aucun" },
    criticalAnalysis: { decision: "Reporter", justification: "Ce n\u2019est pas urgent. Les onglets sont inoffensifs tant qu\u2019ils ne sont pas li\u00e9s au parcours utilisateur principal. \u00c0 faire quand les fonctions A et B seront termin\u00e9es." },
  },
  {
    id: "UR-011", name: "RegressionPipeline \u2014 Couverture compl\u00e8te des m\u00e9triques", category: "C \u2014 Confort", priority: "P2",
    businessValue: 2, scientificValue: 3, difficulty: 1, estimatedTime: "0,5 jour",
    dependencies: "Aucune", risks: "Aucun",
    verdict: "GO",
    description: "Le regressionPipeline ne teste que 12 des 17+ m\u00e9triques. Les m\u00e9triques manquants sont : paragraphBalanceScore, passiveVoiceScore, forensicsScore, entropyScore, compressionRatioScore, zipfScore. Cela signifie qu\u2019une r\u00e9gression sur ces m\u00e9triques ne serait pas d\u00e9tect\u00e9e.",
    problem: "Le pipeline de r\u00e9gression ne couvre pas tous les modules. Une modification qui casserait forensicsScore ou entropyScore passerait les tests sans \u00eatre d\u00e9tect\u00e9e.",
    acceptanceCriteria: [
      "Tous les 17+ modules sont test\u00e9s par le pipeline de r\u00e9gression",
      "Le pipeline s\u2019ex\u00e9cute en < 30 secondes",
    ],
    tests: ["Ex\u00e9cuter le pipeline complet et v\u00e9rifier que toutes les m\u00e9triques apparaissent dans le rapport"],
    impact: { "LIC": "Aucun", "LKE": "Aucun", "PLI": "Aucun", "Knowledge Packs": "Aucun", "Benchmarks": "Pipeline de r\u00e9gression corrig\u00e9", "Scientific Registry": "Aucun", "Documentation": "Aucun" },
    criticalAnalysis: { decision: "Conserver", justification: "Correction triviale (ajouter des IDs au tableau METRIC_IDS). Essentielle pour la s\u00e9curit\u00e9 du refactoring futur." },
  },

  // ── CATÉGORIE D ──
  {
    id: "UR-012", name: "Knowledge Pack import fonctionnel", category: "D \u2014 Innovation", priority: "P3",
    businessValue: 3, scientificValue: 3, difficulty: 4, estimatedTime: "5 \u2013 7 jours",
    dependencies: "Aucune", risks: "Complexit\u00e9 de la migration des param\u00e8tres LIC",
    verdict: "REPORTER",
    description: "La fonction runMigrationSteps() dans knowledgeEngine.ts est un stub. Les packs sont export\u00e9s/import\u00e9s en JSON mais les \u00e9tapes de migration ne modifient pas r\u00e9ellement les seuils, poids et r\u00e8gles du LIC. Cette fonctionnalit\u00e9 wire les migrations pour qu\u2019elles modifient effectivement les valeurs dans le registre de connaissances.",
    problem: "La promesse des Knowledge Packs (communaut\u00e9-driven knowledge) est non tenue. L\u2019import cr\u00e9e un enregistrement de version mais ne change rien au moteur.",
    acceptanceCriteria: [
      "Chaque \u00e9tape de migration modifie effectivement un param\u00e8tre LIC",
      "L\u2019import d\u2019un pack modifie les poids, seuils ou patterns configur\u00e9s",
      "L\u2019utilisateur peut voir les changements avant/apr\u00e8s import",
    ],
    tests: ["Import d\u2019un pack test \u2014 v\u00e9rification que les valeurs LIC changent", "Rollback apr\u00e8s import"],
    impact: { "LIC": "Modification dynamique des param\u00e8tres", "LKE": "R\u00e9g\u00e9n\u00e9ration des r\u00e8gles apr\u00e8s migration", "PLI": "Aucun", "Knowledge Packs": "Fonctionnalit\u00e9 principale", "Benchmarks": "Nouveau benchmark import/export", "Scientific Registry": "Aucun", "Documentation": "Documentation du format de pack" },
    criticalAnalysis: { decision: "Reporter", justification: "La valeur communautaire est r\u00e9elle mais le moteur est encore en \u00e9volution active. Impl\u00e9menter les migrations maintenant cr\u00e9erait de la dette. Attendre que les r\u00e8gles de classification soient stabilis\u00e9es (apr\u00e8s UR-002)." },
  },
  {
    id: "UR-013", name: "D\u00e9tection multi-auteurs V2", category: "D \u2014 Innovation", priority: "P3",
    businessValue: 2, scientificValue: 3, difficulty: 4, estimatedTime: "7 \u2013 10 jours",
    dependencies: "UR-006 (dataset canonique)", risks: "Taux de faux positifs \u00e9lev\u00e9 avec l\u2019approche actuelle",
    verdict: "REPORTER",
    description: "Le module multiAuthor.ts utilise des seuils CV cod\u00e9s en dur sur 4 m\u00e9triques. Cette approche produit des taux de faux positifs \u00e9lev\u00e9s sur les textes \u00e0 variation naturelle. Une V2 n\u00e9cessiterait soit un classificateur supervis\u00e9, soit une approche par embedding stylistique, soit au minimum une calibration empirique sur un dataset annot\u00e9 multi-auteurs.",
    problem: "La d\u00e9tection multi-auteurs actuelle est un proof-of-concept qui ne peut pas \u00eatre utilis\u00e9 de mani\u00e8re fiable. Elle risque de discr\u00e9diter le produit si elle est expos\u00e9e sans avertissement.",
    acceptanceCriteria: [
      "Taux de faux positifs < 15% sur un corpus mono-auteur diversifi\u00e9",
      "Taux de d\u00e9tection > 70% sur un corpus multi-auteur annot\u00e9",
      "R\u00e9sultats reproductibles et expliqu\u00e9s",
    ],
    tests: ["Benchmark mono-auteur : FP < 15%", "Benchmark multi-auteur : recall > 70%", "Test de robustesse sur 10 textes mono-auteur \u00e0 forte variation"],
    impact: { "LIC": "Nouveau module d\u2019analyse", "LKE": "Nouvelles r\u00e8gles", "PLI": "Aucun", "Knowledge Packs": "Nouveaux param\u00e8tres", "Benchmarks": "Nouveau benchmark d\u00e9di\u00e9", "Scientific Registry": "Documentation de l\u2019approche", "Documentation": "Mise \u00e0 jour du manuel" },
    criticalAnalysis: { decision: "Reporter", justification: "L\u2019approche actuelle est fondamentalement limit\u00e9e. La refaire n\u00e9cessite soit un dataset annot\u00e9 multi-auteurs (qui n\u2019existe pas), soit un changement d\u2019approche algorithmique. Ce n\u2019est pas rentable \u00e0 court terme." },
  },

  // ── CATÉGORIE E ──
  {
    id: "UR-014", name: "AdaptiveHumanizer \u2014 R\u00e9\u00e9criture compl\u00e8te", category: "E \u2014 \u00c0 abandonner en l\u2019\u00e9tat", priority: "P3",
    businessValue: 1, scientificValue: 1, difficulty: 3, estimatedTime: "3 \u2013 5 jours",
    dependencies: "Aucune", risks: "Fonctionnalit\u00e9 sans valeur ajout\u00e9e",
    verdict: "ABANDONNER",
    description: "Le module adaptiveHumanizer ne fait rien de r\u00e9el : il recommande des param\u00e8tres mais ne les applique pas (humanizedText = texte original). Son biais vers le mode \u00ab naturel \u00bb (4/5 branches) le rend inutile. Il devrait \u00eatre soit supprim\u00e9, soit absorb\u00e9 par UR-004 (diff\u00e9renciation des modes).",
    problem: "Un bouton \u00ab Adaptatif \u00bb qui ne fait rien est pire que pas de bouton du tout.",
    acceptanceCriteria: ["Suppression ou int\u00e9gration dans UR-004"],
    tests: ["V\u00e9rification de la non-r\u00e9gression apr\u00e8s suppression"],
    impact: { "LIC": "Aucun", "LKE": "Suppression du module ou refonte", "PLI": "Suppression du bouton Adaptatif de la toolbar", "Knowledge Packs": "Aucun", "Benchmarks": "Aucun", "Scientific Registry": "Aucun", "Documentation": "Retirer du manuel" },
    criticalAnalysis: { decision: "Abandonner (en l\u2019\u00e9tat actuel)", justification: "La fonctionnalit\u00e9 ne fait rien. La supprimer est plus honn\u00eate que de la laisser. Si UR-004 est impl\u00e9ment\u00e9, le bouton Adaptatif peut \u00eatre repens\u00e9 comme un raccourci vers le mode recommand\u00e9." },
  },
  {
    id: "UR-015", name: "CLI et API REST", category: "E \u2014 \u00c0 abandonner en l\u2019\u00e9tat", priority: "P3",
    businessValue: 1, scientificValue: 1, difficulty: 1, estimatedTime: "0 jour (suppression)",
    dependencies: "Aucune", risks: "Aucun",
    verdict: "ABANDONNER",
    description: "Le CLI (src/cli/index.ts) et l\u2019API REST (src/api/server.ts) ont \u00e9t\u00e9 cr\u00e9\u00e9s comme d\u00e9monstration de polyvalence mais ne sont ni maintenus, ni document\u00e9s, ni test\u00e9s. Ils ajoutent de la complexit\u00e9 au projet sans b\u00e9n\u00e9fice utilisateur mesurable.",
    problem: "Code mort qui encombre le d\u00e9p\u00f4t et la surface d\u2019attaque.",
    acceptanceCriteria: ["Suppression de src/cli/ et src/api/"],
    tests: ["V\u00e9rification du build apr\u00e8s suppression"],
    impact: { "LIC": "Aucun", "LKE": "Aucun", "PLI": "Aucun", "Knowledge Packs": "Aucun", "Benchmarks": "Aucun", "Scientific Registry": "Aucun", "Documentation": "Retirer les r\u00e9f\u00e9rences au CLI et API dans le README" },
    criticalAnalysis: { decision: "Abandonner", justification: "Si un besoin CLI/API r\u00e9el \u00e9merge, il sera mieux con\u00e7u \u00e0 partir de z\u00e9ro. Le code actuel n\u2019apporte aucune valeur." },
  },
  {
    id: "UR-016", name: "Extension VS Code", category: "E \u2014 \u00c0 abandonner", priority: "P3",
    businessValue: 1, scientificValue: 1, difficulty: 2, estimatedTime: "0 jour (suppression du d\u00e9p\u00f4t)",
    dependencies: "Aucune", risks: "Aucun",
    verdict: "ABANDONNER",
    description: "L\u2019extension VS Code (vscode-extension/) a \u00e9t\u00e9 cr\u00e9\u00e9e comme proof-of-concept. Elle n\u2019est pas int\u00e9gr\u00e9e au moteur actuel et ne b\u00e9n\u00e9ficie d\u2019aucune mise \u00e0 jour depuis sa cr\u00e9ation.",
    problem: "Code non maintenu qui diverge du moteur principal.",
    acceptanceCriteria: ["Suppression du dossier vscode-extension/"],
    tests: ["Aucun test \u00e0 modifier"],
    impact: { "LIC": "Aucun", "LKE": "Aucun", "PLI": "Aucun", "Knowledge Packs": "Aucun", "Benchmarks": "Aucun", "Scientific Registry": "Aucun", "Documentation": "Aucun" },
    criticalAnalysis: { decision: "Abandonner", justification: "Une extension VS Code m\u00e9rite un d\u00e9veloppement d\u00e9di\u00e9. La version actuelle est un fragment sans avenir. Si le besoin r\u00e9\u00e9merge, on repartira de z\u00e9ro avec l\u2019API web." },
  },
];

// ═══════════════════════════════════════════════════════════════════════
//  DOCUMENT ASSEMBLY
// ═══════════════════════════════════════════════════════════════════════

// Cover section
const coverSection = {
  properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 0, bottom: 0, left: 0, right: 0 } } },
  children: [buildCover()],
};

// TOC section
const tocSection = {
  properties: {
    page: { size: { width: 11906, height: 16838 }, margin: { top: 1440, bottom: 1440, left: 1701, right: 1417 },
      pageNumbers: { start: 1, formatType: NumberFormat.UPPER_ROMAN } },
  },
  footers: {
    default: new Footer({
      children: [new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: "888888", font: { ascii: "Times New Roman" } })],
      })],
    }),
  },
  children: [
    new Paragraph({
      alignment: AlignmentType.CENTER, spacing: { before: 480, after: 360 },
      children: [new TextRun({ text: "Table des mati\u00e8res", bold: true, size: 32, color: "000000", font: { ascii: "Times New Roman", eastAsia: "SimHei" } })],
    }),
    new TableOfContents("Table of Contents", { hyperlink: true, headingStyleRange: "1-3" }),
    new Paragraph({
      spacing: { before: 200 },
      children: [new TextRun({ text: "Note : Pour mettre \u00e0 jour les num\u00e9ros de page, faites un clic droit sur la table ci-dessus et s\u00e9lectionnez \u00ab Mettre \u00e0 jour les champs \u00bb.", italics: true, size: 18, color: "888888", font: { ascii: "Times New Roman" } })],
    }),
    new Paragraph({ children: [new PageBreak()] }),
  ],
};

// Body section
const bodyChildren = [];

// ── 1. Introduction ──
bodyChildren.push(h1("1. Introduction"));
bodyChildren.push(body("Ce document est la roadmap de d\u00e9veloppement officielle d\u2019UnRobot V2. Il remplace toutes les listes, plans et roadmaps pr\u00e9c\u00e9dents. Chaque proposition a \u00e9t\u00e9 analys\u00e9e selon les 9 crit\u00e8res d\u00e9finis dans le cadre de r\u00e9f\u00e9rence : r\u00e9aliste, compatible, justifi\u00e9e, mesurable, faisable, rentable, maintenable, offline-first et scientifique."));
bodyChildren.push(body("UnRobot est dans une phase d\u2019industrialisation et de maturation. L\u2019architecture LIC (Linguistic Intelligence Core), LKE (Linguistic Knowledge Engine) et PLI (Personal Linguistic Intelligence) est stable. Le moteur d\u2019analyse est mature avec 17 modules, 18 r\u00e8gles de classification, 545 tests et un F1-IA de 100% sur les textes \u00e9valu\u00e9s. L\u2019objectif n\u2019est plus d\u2019ajouter des fonctionnalit\u00e9s, mais de construire le meilleur laboratoire d\u2019intelligence linguistique hors ligne possible."));
bodyChildren.push(body("L\u2019audit complet du codebase r\u00e9v\u00e8le cependant des faiblesses r\u00e9elles : un taux d\u2019ind\u00e9termination de 58% qui rend le produit peu d\u00e9cisif en pratique, un profil d\u2019\u00e9crivain calcul\u00e9 mais non appliqu\u00e9, des modes d\u2019humanisation identiques d\u00e9guis\u00e9s en options diff\u00e9rentes, un corpus de plagiat non persistant, et plusieurs fonctionnalit\u00e9s half-baked (Knowledge Packs, InnovationCenter, AdaptiveHumanizer). Cette roadmap adresse ces probl\u00e8mes avec 16 propositions class\u00e9es et arbitr\u00e9es."));

// ── 2. \u00c9tat actuel ──
bodyChildren.push(h1("2. \u00c9tat actuel du projet"));
bodyChildren.push(h2("2.1 M\u00e9triques cl\u00e9s"));
bodyChildren.push(simpleTable(
  ["M\u00e9trique", "Valeur", "Statut"],
  [
    ["Tests unitaires", "545 (22 fichiers)", "0 \u00e9chec"],
    ["F1-IA (textes \u00e9valu\u00e9s)", "100.0%", "0 FP, 0 FN sur 90 textes"],
    ["Taux d\u2019ind\u00e9termination", "58.1% (125/215)", "\u00c0 r\u00e9duire"],
    ["R\u00e8gles de classification", "18 (10 IA, 5 Humain, 1 Ind\u00e9t., 1 Insp.)", "Stable"],
    ["Modules d\u2019analyse", "17", "2 avec poids 0"],
    ["Cl\u00e9s i18n FR/EN", "~658", "Parit\u00e9 parfaite"],
    ["WASM (transfer)", "2.1 MB (Brotli)", "95% r\u00e9duction"],
    ["Build production", "5.38s", "Clean"],
  ],
));

bodyChildren.push(h2("2.2 Failles identifi\u00e9es par l\u2019audit"));
bodyChildren.push(body("L\u2019audit complet du codebase a r\u00e9v\u00e9l\u00e9 les failles suivantes, class\u00e9es par gravit\u00e9. Le F1-IA de 100% est un artefact statistique : il est atteint en excluant 58% des textes de l\u2019\u00e9valuation. Le taux de rappel r\u00e9el est de 54.6% pour les textes IA et 35.2% pour les textes humains. Le gap moyen IA/Humain n\u2019est que de 13.5 points, ce qui est dangereusement \u00e9troit. Le profil d\u2019\u00e9crivain, diff\u00e9renciateur cl\u00e9 d\u2019UnRobot, ne produit que 2 transformations triviales sur 8 m\u00e9triques calcul\u00e9es. Les 4 modes V2 sur 7 s\u2019effondrent dans le mode naturel via un mapping simpliste. Le diff engine est bas\u00e9 sur une comparaison de mots adjacents et non sur un vrai algorithme LCS, produisant des statistiques incorrectes."));

// ── 3. Classification ──
bodyChildren.push(h1("3. Classification des propositions"));
bodyChildren.push(simpleTable(
  ["Cat\u00e9gorie", "D\u00e9finition", "Nombre", "IDs"],
  [
    ["A \u2014 \u00c0 faire absolument", "Le produit est incomplet sans elles", "3", "UR-001, UR-002, UR-003"],
    ["B \u2014 Tr\u00e8s forte valeur", "Diff\u00e9renciation importante", "4", "UR-004, UR-005, UR-006, UR-007"],
    ["C \u2014 Am\u00e9liorations de confort", "Qualit\u00e9, maintenabilit\u00e9, UX", "4", "UR-008, UR-009, UR-010, UR-011"],
    ["D \u2014 Innovation", "\u00c0 conserver pour plus tard", "2", "UR-012, UR-013"],
    ["E \u2014 \u00c0 abandonner", "Fonctionnalit\u00e9s inutiles", "3", "UR-014, UR-015, UR-016"],
  ],
));

// ── 4. Vision synth\u00e9tique ──
bodyChildren.push(h1("4. Vision synth\u00e9tique"));
bodyChildren.push(simpleTable(
  ["ID", "Nom", "Cat\u00e9gorie", "Arbitrage", "Effort"],
  [
    ["UR-001", "Profil d\u2019\u00e9crivain V2", "A", "GO", "5\u20137j"],
    ["UR-002", "R\u00e9duction zone ind\u00e9termin\u00e9e", "A", "GO", "4\u20136j"],
    ["UR-003", "Persistance corpus plagiat", "A", "GO", "1\u20132j"],
    ["UR-004", "Diff\u00e9renciation modes", "B", "GO", "3\u20135j"],
    ["UR-005", "Moteur de diff LCS", "B", "GO", "2\u20133j"],
    ["UR-006", "Dataset canonique", "B", "GO", "3\u20134j"],
    ["UR-007", "Pipeline Web Worker", "B", "GO", "3\u20134j"],
    ["UR-008", "Correction plugin system", "C", "GO", "0,5j"],
    ["UR-009", "Exclure datasets du build", "C", "GO", "0,5j"],
    ["UR-010", "Nettoyage InnovationCenter", "C", "REPORTER", "1j"],
    ["UR-011", "RegressionPipeline complet", "C", "GO", "0,5j"],
    ["UR-012", "Knowledge Pack import", "D", "REPORTER", "5\u20137j"],
    ["UR-013", "Multi-auteurs V2", "D", "REPORTER", "7\u201310j"],
    ["UR-014", "AdaptiveHumanizer", "E", "ABANDONNER", "\u2014"],
    ["UR-015", "CLI et API REST", "E", "ABANDONNER", "\u2014"],
    ["UR-016", "Extension VS Code", "E", "ABANDONNER", "\u2014"],
  ],
));

// ── 5. Fiches d\u00e9taill\u00e9es ──
bodyChildren.push(h1("5. Fiches d\u00e9taill\u00e9es"));
for (const f of features) {
  bodyChildren.push(...featureCard(f.id, f.name, f.category, f.priority, f));
}

// ── 6. Ce qu\u2019il ne faut plus jamais d\u00e9velopper ──
bodyChildren.push(h1("6. Ce qu\u2019il ne faut plus jamais d\u00e9velopper"));
bodyChildren.push(body("Cette section liste les id\u00e9es qui doivent \u00eatre formellement exclues de toute future roadmap. Elles sont soit d\u00e9j\u00e0 couvertes par le march\u00e9, soit incompatibles avec la philosophie d\u2019UnRobot, soit apportent de la complexit\u00e9 sans valeur."));

bodyChildren.push(h2("6.1 Fonctionnalit\u00e9s g\u00e9n\u00e9ristes couvertes par le march\u00e9"));
bodyChildren.push(body("Chatbots, assistants IA g\u00e9n\u00e9ralistes, traduction automatique, g\u00e9n\u00e9ration de texte, r\u00e9sum\u00e9 automatique. Ces fonctionnalit\u00e9s sont le domaine de ChatGPT, DeepL, Gemini et d\u2019autres. UnRobot ne doit pas concurrencer ces outils. Sa valeur est dans l\u2019analyse linguistique et l\u2019humanisation, pas dans la g\u00e9n\u00e9ration."));

bodyChildren.push(h2("6.2 Fonctionnalit\u00e9s incompatibles avec la philosophie offline-first"));
bodyChildren.push(body("Toute fonctionnalit\u00e9 n\u00e9cessitant un appel API cloud. Cela inclut les analyses bas\u00e9es sur des mod\u00e8les LLM distants, le stockage cloud de donn\u00e9es utilisateur, l\u2019authentification OAuth, et les mises \u00e0 jour automatiques depuis un serveur central. Si une fonctionnalit\u00e9 ne peut pas fonctionner sans connexion internet, elle n\u2019a pas sa place dans UnRobot."));

bodyChildren.push(h2("6.3 Fonctionnalit\u00e9s qui complexifient inutilement"));
bodyChildren.push(body("Les tableaux de bord complexes avec des dizaines de KPI, les syst\u00e8mes de notification, les int\u00e9grations tierces (Notion, Slack, Google Docs), les th\u00e8mes multiples au-del\u00e0 du dark mode existant, les syst\u00e8mes de permissions et r\u00f4les utilisateur, et les API GraphQL. UnRobot est un laboratoire linguistique, pas une plateforme SaaS."));

bodyChildren.push(h2("6.4 Fonctionnalit\u00e9s scientifiquement injustifiables"));
bodyChildren.push(body("Toute fonctionnalit\u00e9 qui produit un score sans explication, une recommandation sans justification, ou un verdict sans preuve. Cela inclut les \u00ab AI detectors \u00bb opaques qui affichent un pourcentage sans d\u00e9tail, les \u00ab humanizers \u00bb qui modifient le texte sans journal des changements, et les analyses qui utilisent des bo\u00eetes noires (mod\u00e8les neuronaux non explicables)."));

// ── 7. Vision \u00e0 5 ans ──
bodyChildren.push(h1("7. Vision \u00e0 5 ans"));
bodyChildren.push(body("UnRobot V3 (2026-2027) sera un moteur d\u2019analyse linguistique hors ligne avec un taux de d\u00e9cision > 80% (contre 42% actuel) et un F1-IA > 95% sans exclusion massive. Le transfert de style sera le diff\u00e9renciateur cl\u00e9 : l\u2019utilisateur fournit un \u00e9chantillon de son \u00e9criture, et l\u2019humanisateur adapte le texte pour correspondre \u00e0 ce style sp\u00e9cifique."));
bodyChildren.push(body("UnRobot V4 (2028-2029) ajoutera l\u2019analyse multi-documents (comparer plusieurs textes d\u2019un m\u00eame auteur), la d\u00e9tection de paraphrase inter-textes, et un syst\u00e8me de preuve cryptographique (hash du fingerprint stylistique) pour certifier l\u2019authenticit\u00e9 d\u2019un texte. Ces \u00e9volutions restent dans le domaine de la Personal Linguistic Intelligence et ne n\u00e9cessitent aucun service cloud."));
bodyChildren.push(body("UnRobot V5 (2030) visera un moteur d\u2019apprentissage f\u00e9d\u00e9r\u00e9 capable de s\u2019adapter \u00e0 de nouveaux styles d\u2019\u00e9criture sans r\u00e9-entra\u00eenement complet, en utilisant le fingerprint stylistique comme seed. L\u2019objectif est un syst\u00e8me qui s\u2019am\u00e9liore avec l\u2019usage, comme un palais qui se familiarise avec l\u2019\u00e9criture de son utilisateur au fil du temps."));

const bodySection = {
  properties: {
    page: { size: { width: 11906, height: 16838 }, margin: { top: 1440, bottom: 1440, left: 1701, right: 1417 },
      pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL } },
  },
  headers: {
    default: new Header({
      children: [new Paragraph({
        alignment: AlignmentType.RIGHT, spacing: { after: 0 },
        children: [new TextRun({ text: "MASTER DEVELOPMENT ROADMAP \u2014 UnRobot V2", size: 16, color: "AAAAAA", font: { ascii: "Calibri" } })],
      })],
    }),
  },
  footers: {
    default: new Footer({
      children: [new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: "888888", font: { ascii: "Times New Roman" } })],
      })],
    }),
  },
  children: bodyChildren,
};

// ── Document ──
const doc = new Document({
  styles: {
    default: {
      document: {
        run: { font: { ascii: "Times New Roman", eastAsia: "SimSun" }, size: 22 },
        paragraph: { spacing: { line: 312 } },
      },
    },
  },
  sections: [coverSection, tocSection, bodySection],
});

// ── Write ──
const outPath = "/home/z/my-project/download/MASTER_DEVELOPMENT_ROADMAP_UnRobot_V2.docx";
Packer.toBuffer(doc).then(buf => {
  fs.writeFileSync(outPath, buf);
  console.log("OK:", outPath);
});