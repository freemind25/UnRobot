#!/usr/bin/env python3
"""
Generate the UnRobot V2 User Manual as a styled HTML file,
then convert it to PDF via html2pdf-next.js.
"""

import os

PDF_SKILL_DIR = "/home/z/my-project/skills/pdf"
OUTPUT_HTML = "/home/z/my-project/download/manual-unrobot-v2.html"
OUTPUT_PDF = "/home/z/my-project/docs/manuel-utilisation-unrobot-v2.pdf"
OUTPUT_DIR = "/home/z/my-project/docs"

# Ensure output dirs exist
os.makedirs(OUTPUT_DIR, exist_ok=True)

# ── Color Palette (Cascade: one blue family) ──
# Tier XL (bg): #f8fafc  |  Tier L (card): #eef2f7  |  Tier M (header): #d6e4f0
# Tier S (border/icon): #94a3b8  |  Tier XS (accent): #2563eb
# Accent secondary: #d97706 (amber, for tips)
C_BG = "#f8fafc"
C_CARD = "#eef2f7"
C_HEADER_FILL = "#dbeafe"
C_BORDER = "#cbd5e1"
C_ACCENT = "#2563eb"
C_ACCENT_DARK = "#1e40af"
C_ACCENT_LIGHT = "#eff6ff"
C_AMBER = "#d97706"
C_AMBER_LIGHT = "#fffbeb"
C_TEXT = "#1e293b"
C_TEXT_MUTED = "#64748b"
C_WHITE = "#ffffff"

html = f"""<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Manuel d'utilisation UnRobot V2</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;900&family=Playfair+Display:ital,wght@0,400;0,700;0,900;1,400&display=swap" rel="stylesheet">
<style>
@page {{
    size: 794px 1123px;
    margin: 0;
}}
:root {{
    --c-bg: {C_BG};
    --c-text: {C_TEXT};
    --c-accent: {C_ACCENT};
    --c-accent-dark: {C_ACCENT_DARK};
    --c-accent-light: {C_ACCENT_LIGHT};
    --c-card: {C_CARD};
    --c-header-fill: {C_HEADER_FILL};
    --c-border: {C_BORDER};
    --c-muted: {C_TEXT_MUTED};
    --c-amber: {C_AMBER};
    --c-amber-light: {C_AMBER_LIGHT};
    --c-white: {C_WHITE};
}}
*, *::before, *::after {{ box-sizing: border-box; }}
html, body {{
    margin: 0; padding: 0;
    width: 794px;
    background: var(--c-bg);
    color: var(--c-text);
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
    font-size: 15px;
    line-height: 1.65;
    -webkit-font-smoothing: antialiased;
}}
@media screen {{
    html {{ height: auto; display: flex; justify-content: center; background: #e2e8f0; }}
    body {{ margin: 20px auto; box-shadow: 0 4px 40px rgba(0,0,0,0.12); border-radius: 4px; }}
}}

/* ── Cover ── */
.cover {{
    width: 794px; height: 1123px;
    box-sizing: border-box;
    break-after: page;
    overflow: hidden;
    display: flex; flex-direction: column;
    justify-content: center; align-items: center;
    background: linear-gradient(160deg, #0f172a 0%, #1e3a5f 50%, #1e40af 100%);
    color: #ffffff;
    text-align: center;
    padding: 80px 70px;
    position: relative;
}}
.cover::before {{
    content: '';
    position: absolute; top: -120px; right: -120px;
    width: 400px; height: 400px;
    border-radius: 50%;
    background: rgba(37, 99, 235, 0.15);
    border: 1px solid rgba(255,255,255,0.08);
}}
.cover::after {{
    content: '';
    position: absolute; bottom: -80px; left: -80px;
    width: 280px; height: 280px;
    border-radius: 50%;
    background: rgba(217, 119, 6, 0.1);
    border: 1px solid rgba(255,255,255,0.06);
}}
.cover-tag {{
    display: inline-block;
    background: rgba(37, 99, 235, 0.3);
    border: 1px solid rgba(37, 99, 235, 0.5);
    color: #93c5fd;
    font-size: 11px; font-weight: 600;
    letter-spacing: 3px; text-transform: uppercase;
    padding: 6px 18px; border-radius: 20px;
    margin-bottom: 32px;
    position: relative; z-index: 1;
}}
.cover-logo {{
    font-size: 64px; font-weight: 900;
    letter-spacing: -2px; margin-bottom: 8px;
    position: relative; z-index: 1;
}}
.cover-logo span {{ color: #60a5fa; }}
.cover-title {{
    font-family: 'Playfair Display', serif;
    font-size: 38px; font-weight: 700;
    line-height: 1.25; margin-bottom: 16px;
    position: relative; z-index: 1;
}}
.cover-subtitle {{
    font-size: 16px; font-weight: 300;
    color: #94a3b8; max-width: 420px;
    line-height: 1.6; margin: 0 auto 48px;
    position: relative; z-index: 1;
}}
.cover-meta {{
    font-size: 12px; color: #64748b;
    position: relative; z-index: 1;
    letter-spacing: 1px;
}}
.cover-line {{
    width: 60px; height: 2px;
    background: linear-gradient(90deg, #2563eb, #60a5fa);
    margin: 0 auto 20px;
    position: relative; z-index: 1;
}}

/* ── Main Content ── */
.main-content {{
    padding: 60px 65px 50px 65px;
}}
.chapter-header {{
    break-after: avoid;
    break-inside: avoid;
    margin-top: 28px;
}}
.section-tag {{
    display: inline-block;
    font-size: 11px; font-weight: 700;
    letter-spacing: 2.5px; text-transform: uppercase;
    color: var(--c-accent);
    margin-bottom: 6px;
}}
.section-title {{
    font-family: 'Playfair Display', serif;
    font-size: 26px; font-weight: 700;
    color: var(--c-accent-dark);
    line-height: 1.25; margin-bottom: 4px;
}}
.divider {{
    width: 40px; height: 3px;
    background: var(--c-accent);
    border-radius: 2px;
    margin-bottom: 20px;
}}
.body-text {{
    font-size: 15px; line-height: 1.7;
    color: var(--c-text);
    margin-bottom: 14px;
    text-align: justify;
    hyphens: auto;
}}
.body-text strong {{
    font-weight: 600; color: var(--c-accent-dark);
}}
.subsection {{
    font-size: 18px; font-weight: 700;
    color: var(--c-text); margin-top: 22px;
    margin-bottom: 10px; padding-left: 12px;
    border-left: 3px solid var(--c-accent);
}}

/* ── Cards ── */
.card {{
    background: var(--c-white);
    border: 1px solid var(--c-border);
    border-radius: 8px;
    padding: 16px 18px;
    margin-bottom: 14px;
    break-inside: avoid;
}}
.card-title {{
    font-size: 14px; font-weight: 700;
    color: var(--c-accent-dark);
    margin-bottom: 6px;
}}
.card-body {{
    font-size: 14px; line-height: 1.6;
    color: var(--c-text);
}}

/* ── Tip box ── */
.tip {{
    background: var(--c-amber-light);
    border-left: 4px solid var(--c-amber);
    border-radius: 0 8px 8px 0;
    padding: 14px 18px;
    margin: 16px 0;
    break-inside: avoid;
}}
.tip-label {{
    font-size: 12px; font-weight: 700;
    color: var(--c-amber);
    text-transform: uppercase; letter-spacing: 1px;
    margin-bottom: 4px;
}}
.tip-body {{
    font-size: 14px; line-height: 1.6;
    color: var(--c-text);
}}

/* ── Info box ── */
.info {{
    background: var(--c-accent-light);
    border-left: 4px solid var(--c-accent);
    border-radius: 0 8px 8px 0;
    padding: 14px 18px;
    margin: 16px 0;
    break-inside: avoid;
}}
.info-label {{
    font-size: 12px; font-weight: 700;
    color: var(--c-accent);
    text-transform: uppercase; letter-spacing: 1px;
    margin-bottom: 4px;
}}
.info-body {{
    font-size: 14px; line-height: 1.6;
    color: var(--c-text);
}}

/* ── Lists ── */
ul.styled {{
    padding-left: 20px; margin: 10px 0 16px;
}}
ul.styled li {{
    font-size: 14.5px; line-height: 1.65;
    color: var(--c-text);
    margin-bottom: 6px;
    padding-left: 4px;
}}
ul.styled li::marker {{
    color: var(--c-accent);
}}

/* ── Table ── */
.manual-table {{
    width: 100%; border-collapse: collapse;
    margin: 14px 0 18px; font-size: 13.5px;
    break-inside: avoid;
}}
.manual-table thead th {{
    background: var(--c-header-fill);
    color: var(--c-accent-dark);
    font-weight: 600; font-size: 12.5px;
    text-transform: uppercase; letter-spacing: 0.5px;
    padding: 10px 12px; text-align: left;
    border-bottom: 2px solid var(--c-accent);
}}
.manual-table tbody td {{
    padding: 9px 12px;
    border-bottom: 1px solid var(--c-border);
    color: var(--c-text);
    vertical-align: top;
    line-height: 1.5;
}}
.manual-table tbody tr:nth-child(even) {{
    background: var(--c-card);
}}

/* ── Steps ── */
.step {{
    display: flex; align-items: flex-start;
    gap: 14px; margin-bottom: 12px;
    break-inside: avoid;
}}
.step-num {{
    flex-shrink: 0;
    width: 28px; height: 28px;
    background: var(--c-accent);
    color: var(--c-white);
    font-size: 13px; font-weight: 700;
    border-radius: 50%;
    display: flex; align-items: center; justify-content: center;
}}
.step-text {{
    font-size: 14.5px; line-height: 1.6;
    color: var(--c-text);
    padding-top: 3px;
}}

/* ── Ending ── */
.ending {{
    width: 794px; height: 1123px;
    box-sizing: border-box;
    break-before: page;
    overflow: hidden;
    display: flex; flex-direction: column;
    justify-content: center; align-items: center;
    background: linear-gradient(160deg, #0f172a 0%, #1e3a5f 50%, #1e40af 100%);
    color: #ffffff; text-align: center;
    padding: 80px 70px;
    position: relative;
}}
.ending-title {{
    font-family: 'Playfair Display', serif;
    font-size: 30px; font-weight: 700;
    margin-bottom: 16px; position: relative; z-index: 1;
}}
.ending-body {{
    font-size: 15px; color: #94a3b8;
    max-width: 400px; line-height: 1.7;
    position: relative; z-index: 1;
}}

/* ── Navigation grid ── */
.nav-grid {{
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px; margin: 14px 0;
}}
.nav-item {{
    background: var(--c-white);
    border: 1px solid var(--c-border);
    border-radius: 8px;
    padding: 14px 16px;
    break-inside: avoid;
}}
.nav-item-name {{
    font-size: 14px; font-weight: 700;
    color: var(--c-accent-dark);
    margin-bottom: 4px;
}}
.nav-item-desc {{
    font-size: 13px; color: var(--c-muted);
    line-height: 1.5;
}}
</style>
</head>
<body>

<!-- ════════════════════════════════════════════
     COVER
     ════════════════════════════════════════════ -->
<div class="cover">
    <div class="cover-tag">Guide utilisateur</div>
    <div class="cover-logo">U|<span>R</span></div>
    <div class="cover-title">Manuel d'utilisation<br>UnRobot V2</div>
    <div class="cover-line"></div>
    <div class="cover-subtitle">
        Guide complet destine aux utilisateurs novices pour la detection
        et l'humanisation de textes generes par intelligence artificielle.
    </div>
    <div class="cover-meta">Version 2.0 &middot; 100% local &middot; Navigateur</div>
</div>

<!-- ════════════════════════════════════════════
     BODY CONTENT
     ════════════════════════════════════════════ -->
<div class="main-content">

<!-- ─── Chapitre 1 ─── -->
<div class="chapter-header">
    <div class="section-tag">Chapitre 1</div>
    <div class="section-title">Decouvrir UnRobot V2</div>
    <div class="divider"></div>
</div>

<div class="body-text">
    <strong>UnRobot V2</strong> est une plateforme d'analyse linguistique avancee qui fonctionne entierement dans votre navigateur web. Contrairement aux outils en ligne classiques qui envoient vos donnees vers des serveurs distants, UnRobot traite chaque texte localement sur votre machine, garantissant une confidentialite totale. L'application a ete concue pour repondre a un besoin croissant : distinguer de maniere fiable les textes rediges par un etre humain de ceux produits par une intelligence artificielle, et offrir la possibilite d'humaniser ces derniers pour leur redonner un caractere naturel et authentique.
</div>
<div class="body-text">
    La plateforme repose sur un moteur d'analyse appele <strong>LIC (Linguistic Intelligence Core)</strong> qui regroupe 17 modules d'analyse distincts. Chaque module evalue un aspect specifique du texte : la variete du vocabulaire, la longueur des phrases, la presence de connecteurs mecaniques, l'usage de la voix passive, la distribution des mots selon la loi de Zipf, et bien d'autres indicateurs encore. L'ensemble de ces mesures est combine en un score composite qui indique la probabilite que le texte ait ete genere par une IA.
</div>
<div class="body-text">
    Au-dela de la simple detection, UnRobot V2 integre un <strong>moteur d'humanisation</strong> capable de transformer un texte genere par une IA pour qu'il ressemble davantage a une ecriture humaine. Sept modes stylistiques sont disponibles : Naturel, Academique, Professionnel, Journalistique, Creatif, SEO et Technique. Un systeme de profil d'ecrivain permet meme d'adapter l'humanisation pour qu'elle corresponde a votre propre style d'ecriture, rendant le texte humanise encore plus credible et personnel.
</div>

<div class="tip">
    <div class="tip-label">Bon a savoir</div>
    <div class="tip-body">
        UnRobot V2 ne necessite aucune connexion internet une fois charge dans votre navigateur. Tout le traitement, y compris le modele de machine learning (ONNX), s'execute localement. Vos textes ne quittent jamais votre ordinateur.
    </div>
</div>

<div class="subsection">Fonctionnalites principales</div>
<table class="manual-table">
    <thead>
        <tr><th>Fonctionnalite</th><th>Description</th></tr>
    </thead>
    <tbody>
        <tr><td><strong>Detection IA</strong></td><td>Analyse 17 metriques linguistiques pour detecter si un texte est d'origine humaine ou artificielle, avec un score de 0 a 100.</td></tr>
        <tr><td><strong>Humanisation</strong></td><td>Transforme un texte IA en texte naturel avec 7 modes stylistiques et un reglage d'intensite progressif.</td></tr>
        <tr><td><strong>Forensique</strong></td><td>Examen approfondi : timeline des phrases, simulation de detecteurs externes, heatmap de risque et detection multi-auteurs.</td></tr>
        <tr><td><strong>Export</strong></td><td>5 formats : JSON, PDF, rapport scientifique PDF, Word (DOCX) et Markdown.</td></tr>
        <tr><td><strong>Packs de connaissances</strong></td><td>Configuration complete des metriques, seuils et poids pour une analyse personnalisee.</td></tr>
    </tbody>
</table>


<!-- ─── Chapitre 2 ─── -->
<div class="chapter-header">
    <div class="section-tag">Chapitre 2</div>
    <div class="section-title">Installation et premiers pas</div>
    <div class="divider"></div>
</div>

<div class="body-text">
    UnRobot V2 est une application web construite avec les technologies modernes React, TypeScript et Vite. L'installation est simple et rapide, que vous souhaitiez utiliser la version navigateur ou la version bureau via Tauri. Ce chapitre vous guide etape par etape a travers le processus d'installation et vous aide a effectuer vos premiers pas dans l'application.
</div>

<div class="subsection">Prerequis techniques</div>
<div class="body-text">
    Avant d'installer UnRobot V2, assurez-vous que votre environnement repond aux prerequis suivants. Vous aurez besoin de <strong>Node.js</strong> version 18 ou superieure, ce qui est le runtime JavaScript necessaire pour executer l'application et ses dependances. Vous aurez egalement besoin de <strong>npm</strong> (inclus avec Node.js) ou de <strong>pnpm</strong> comme gestionnaire de paquets. Un navigateur web moderne tel que Chrome, Firefox, Edge ou Safari est requis pour l'utilisation quotidienne. Pour la version bureau, <strong>Rust</strong> et le toolkit <strong>Tauri CLI</strong> doivent egalement etre installes sur votre systeme.
</div>

<div class="subsection">Installation</div>
<div class="step">
    <div class="step-num">1</div>
    <div class="step-text"><strong>Cloner le depot :</strong> Ouvrez un terminal et executez la commande <code>git clone</code> suivi de l'URL du depot UnRobot V2. Cela telecharge l'ensemble des fichiers sources du projet sur votre machine locale.</div>
</div>
<div class="step">
    <div class="step-num">2</div>
    <div class="step-text"><strong>Installer les dependances :</strong> Naviguez dans le dossier du projet et lancez la commande <code>npm install</code> (ou <code>pnpm install</code>). Cette operation telecharge toutes les bibliotheques necessaires, y compris React, Tailwind CSS, Recharts et ONNX Runtime Web.</div>
</div>
<div class="step">
    <div class="step-num">3</div>
    <div class="step-text"><strong>Lancer le serveur de developpement :</strong> Executez <code>npm run dev</code> pour demarrer l'application en mode developpement. Un message dans le terminal vous indiquera l'adresse locale (generalement http://localhost:5173) a saisir dans votre navigateur.</div>
</div>
<div class="step">
    <div class="step-num">4</div>
    <div class="step-text"><strong>Acceder a l'application :</strong> Ouvrez votre navigateur et saisissez l'adresse fournie. L'interface d'UnRobot V2 s'affiche, prete a l'emploi. Le premier chargement peut prendre quelques secondes le temps que le modele ONNX de machine learning soit initialise.</div>
</div>

<div class="info">
    <div class="info-label">Note</div>
    <div class="info-body">
        Pour la version bureau (Tauri), utilisez la commande <code>npm run tauri dev</code> au lieu de <code>npm run dev</code>. Cette version offre un acces natif au systeme de fichiers pour l'ouverture et la sauvegarde de documents.
    </div>
</div>


<!-- ─── Chapitre 3 ─── -->
<div class="chapter-header">
    <div class="section-tag">Chapitre 3</div>
    <div class="section-title">Navigation dans l'interface</div>
    <div class="divider"></div>
</div>

<div class="body-text">
    L'interface d'UnRobot V2 est organisee autour d'une barre laterale de navigation qui vous donne acces a l'ensemble des fonctionnalites. Le design repose sur un systeme de zones visuelles : la <strong>zone Machine</strong> (bleue) pour les outils d'analyse et de detection, et la <strong>zone Humain</strong> (ambre) pour les outils de creation et d'humanisation. Cette distinction visuelle vous aide immediatement a identifier le type de fonctionnalite auquel vous accedez.
</div>

<div class="subsection">La barre laterale</div>
<div class="body-text">
    La barre laterale, situee a gauche de l'ecran, contient sept elements de navigation. Sur ordinateur de bureau, elle est toujours visible et peut etre reduite en mode compact (icônes seules) en cliquant sur le bouton "Reduire" en bas de la barre. Sur mobile, un bouton hamburger en haut a gauche de l'ecran ouvre un menu en superposition. Voici les sept pages accessibles depuis la barre laterale :
</div>

<table class="manual-table">
    <thead>
        <tr><th>Page</th><th>Icône</th><th>Zone</th><th>Description</th></tr>
    </thead>
    <tbody>
        <tr><td><strong>Dashboard</strong></td><td>Tableau de bord</td><td>Machine</td><td>Espace de travail principal avec saisie de texte et actions rapides.</td></tr>
        <tr><td><strong>Analyse</strong></td><td>Recherche</td><td>Machine</td><td>Analyse complete de detection IA avec scores detailles et export.</td></tr>
        <tr><td><strong>Intelligence</strong></td><td>Cerveau</td><td>Humain</td><td>Moteur d'humanisation avec 7 modes et profil d'ecrivain.</td></tr>
        <tr><td><strong>Forensics</strong></td><td>Empreinte</td><td>Machine</td><td>Examen forensique avance avec 6 onglets specialises.</td></tr>
        <tr><td><strong>Labs</strong></td><td>Flasque</td><td>Humain</td><td>Historique des analyses passees (50 maximum, stocke localement).</td></tr>
        <tr><td><strong>Innovation</strong></td><td>Ampoule</td><td>Machine</td><td>Centre de R&amp;D interne : notes de recherche, benchmarks, experiences.</td></tr>
        <tr><td><strong>Knowledge</strong></td><td>Parametres</td><td>Humain</td><td>Configuration avancee du LIC : metriques, seuils, poids.</td></tr>
    </tbody>
</table>

<div class="subsection">Le Dashboard</div>
<div class="body-text">
    Le Dashboard est la page d'accueil d'UnRobot V2. Il constitue votre espace de travail principal ou vous pouvez saisir ou coller un texte directement dans la zone d'edition, glisser-deposer un fichier (.txt, .md), ou utiliser l'un des textes d'exemple fournis. La barre d'actions en haut de la zone de texte propose quatre boutons principaux : <strong>Nettoyer</strong> (supprime les caracteres invisibles), <strong>Humaniser</strong> (lance le moteur d'humanisation), <strong>Analyser l'IA</strong> (lance l'analyse complete de detection) et <strong>Telecharger</strong> (sauvegarde le texte en fichier). Des cartes de navigation en bas de page vous permettent d'acceder rapidement aux sous-pages specialisees.
</div>

<div class="tip">
    <div class="tip-label">Raccourci</div>
    <div class="tip-body">
        Vous pouvez utiliser les textes d'exemple disponibles sur le Dashboard pour decouvrir rapidement les capacites d'analyse d'UnRobot V2 sans avoir a chercher vos propres textes. Cliquez simplement sur l'un des exemples proposes pour le charger dans l'editeur.
    </div>
</div>


<!-- ─── Chapitre 4 ─── -->
<div class="chapter-header">
    <div class="section-tag">Chapitre 4</div>
    <div class="section-title">Analyser un texte</div>
    <div class="divider"></div>
</div>

<div class="body-text">
    L'analyse est la fonctionnalite centrale d'UnRobot V2. Elle vous permet d'evaluer automatiquement si un texte a ete redige par un humain ou genere par une intelligence artificielle. Le processus est simple : vous saisissez ou importez un texte, vous lancez l'analyse, et vous consultez les resultats detailles. Cette section vous explique chaque etape et vous aide a interpreter les differents indicateurs presentes.
</div>

<div class="subsection">Saisir ou importer du texte</div>
<div class="body-text">
    Plusieurs methodes s'offrent a vous pour fournir un texte a analyser. La plus directe consiste a le <strong>saisir ou le coller</strong> directement dans la zone d'edition de texte du Dashboard ou de la page Analyse. Vous pouvez egalement utiliser la fonctionnalite de <strong>glisser-deposer</strong> : faites glisser un fichier .txt ou .md depuis votre explorateur de fichiers vers la zone de depot, et le contenu sera automatiquement charge dans l'editeur. Un bouton d'import de fichier est egalement disponible dans la barre d'outils pour parcourir et selectionner un fichier sur votre disque.
</div>

<div class="subsection">Lancer l'analyse</div>
<div class="body-text">
    Une fois votre texte saisi, cliquez sur le bouton <strong>"Analyser l'IA"</strong> dans la barre d'actions. L'analyse est alors executee par le moteur LIC qui deploye ses 17 modules d'analyse de maniere sequentielle. Le processus est rapide : environ 1.5 millisecondes pour un texte de 100 mots, 7 millisecondes pour 1 000 mots et environ 80 millisecondes pour un texte de 10 000 mots. Un indicateur de chargement peut s'afficher pendant que le modele de machine learning ONNX s'initialise (ceci ne se produit qu'au premier lancement de la session).
</div>

<div class="subsection">Comprendre le score global</div>
<div class="body-text">
    Le resultat principal de l'analyse est le <strong>score IA composite</strong>, un nombre compris entre 0 et 100. Ce score represente la probabilite que le texte ait ete genere par une intelligence artificielle. Plus le score est eleve, plus le texte est considere comme d'origine artificielle. Le score est calcule comme une somme ponderee des 17 metriques individuelles, chaque metrique disposant d'un poids configurable dans les Packs de connaissances.
</div>

<table class="manual-table">
    <thead>
        <tr><th>Plage de score</th><th>Interpretation</th><th>Classification</th></tr>
    </thead>
    <tbody>
        <tr><td><strong>0 - 25</strong></td><td>Le texte presente des caracteristiques fortement humaines avec une grande confiance.</td><td>Humain</td></tr>
        <tr><td><strong>26 - 50</strong></td><td>Le texte est probablement humain, mais certains indices meritent attention.</td><td>Humain</td></tr>
        <tr><td><strong>51 - 70</strong></td><td>Zone ambigu\u00eb : le texte contient des marqueurs mixtes humains/IA.</td><td>IA humanisee</td></tr>
        <tr><td><strong>71 - 100</strong></td><td>Le texte presente des caracteristiques fortement artificielles.</td><td>IA brute</td></tr>
    </tbody>
</table>

<div class="body-text">
    La classification automatique attribue l'une de quatre etiquettes au texte analyse : <strong>Humain</strong>, <strong>IA brute</strong> (texte genere sans modification), <strong>IA humanisee</strong> (texte genere puis modifie pour paraitre humain) ou <strong>IA paraphrasee</strong> (texte genere puis reformule). Cette classification prend en compte non seulement le score global mais egalement les sous-scores individuels et les patterns detectes pour affiner le diagnostic.
</div>

<div class="subsection">Les 17 metriques d'analyse</div>
<div class="body-text">
    Chaque metrique evalue un aspect linguistique specifique du texte. Voici un apercu des principales metriques et de ce qu'elles mesurent :
</div>
<ul class="styled">
    <li><strong>Burstiness</strong> : mesure la variation de longueur des phrases. L'IA a tendance a produire des phrases de longueur uniforme, tandis qu'un humain varie naturellement la longueur de ses phrases pour creer un rythme.</li>
    <li><strong>Vocabulaire (TTR)</strong> : evalue la diversite lexicale. Un vocabulaire repetitif est un signal fort de generation par IA qui tend a utiliser un ensemble restreint de termes.</li>
    <li><strong>Transition</strong> : detecte la densite de connecteurs mecaniques (en effet, cependant, par consequent) typiques des textes generes par IA.</li>
    <li><strong>Perfection</strong> : identifie un equilibre excessif et une symetrie parfaite entre les paragraphes, caracteristique frequente des sorties d'IA.</li>
    <li><strong>Voix (Voice)</strong> : mesure l'absence de marques personnelles et de la voix de l'auteur, telles que des opinions, anecdotes ou pronoms a la premiere personne.</li>
    <li><strong>Profondeur</strong> : evalue le manque de specifics et de details concrets (noms propres, chiffres, exemples precis) dans le texte.</li>
    <li><strong>Zipf</strong> : analyse si la distribution des mots suit la loi de Zipf naturelle. Les textes IA presentent souvent une deviation notable par rapport a cette loi.</li>
    <li><strong>Voix passive</strong> : detecte un usage excessif de la voix passive, frequent dans les textes academiques generes par IA.</li>
</ul>


<!-- ─── Chapitre 5 ─── -->
<div class="chapter-header">
    <div class="section-tag">Chapitre 5</div>
    <div class="section-title">Comprendre les resultats en detail</div>
    <div class="divider"></div>
</div>

<div class="body-text">
    Au-dela du score global, UnRobot V2 fournit un ensemble riche d'informations detaillees qui vous permettent de comprendre precisement pourquoi un texte a recu telle ou telle classification. Cette section decrit les differents panneaux et indicateurs disponibles apres une analyse.
</div>

<div class="subsection">Les sous-scores et barres de progression</div>
<div class="body-text">
    Apres chaque analyse, vous accedez aux scores individuels de chacune des 17 metriques sous forme de barres de progression colorees. Chaque barre indique le score de la metrique (de 0 a 100) ainsi que son seuil de detection. Si le score depasse le seuil, la barre change de couleur pour signaler une anomalie. Un clic sur une metrique affiche une description detaillee de ce qu'elle mesure et pourquoi le texte a obtenu ce score. Cette vue d'ensemble vous permet d'identifier rapidement les metriques qui contribuent le plus au score composite global.
</div>

<div class="subsection">Le systeme SUCKS</div>
<div class="body-text">
    UnRobot V2 inclut un systeme d'evaluation complementaire appele <strong>SUCKS</strong> (Specific, Unique, Clear, Simple, Keepable). Ce systeme evalue la qualite du texte sur cinq axes distincts. Un score SUCKS eleve indique que le texte est bien ecrit et pourrait etre conserve tel quel, tandis qu'un score faible suggere des ameliorations possibles. Ce systeme est particulierement utile lorsque vous utilisez la fonction d'humanisation, car il vous permet de mesurer si le texte humanise reste de bonne qualite.
</div>

<div class="subsection">L'analyse forensique</div>
<div class="body-text">
    La page Forensics offre un examen beaucoup plus approfondi du texte a travers six onglets specialises. L'onglet <strong>Corrections</strong> propose des corrections suggerees pour les problemes detectes. L'onglet <strong>Plagiat</strong> utilise un algorithme de MinHash pour comparer votre texte a des textes de reference que vous pouvez importer. La <strong>Timeline des phrases</strong> affiche un graphique chronologique du score IA pour chaque phrase, vous permettant de localiser precisement les passages suspects. La <strong>Simulation de detection</strong> estime comment six detecteurs IA externes classeraient votre texte. La <strong>Heatmap</strong> offre une vue visuelle du risque par phrase avec un code couleur, et l'onglet <strong>Multi-auteurs</strong> analyse si le texte pourrait provenir de plusieurs auteurs differents en comparant les empreintes stylistiques de chaque segment.
</div>

<div class="subsection">La detection d'humanisation</div>
<div class="body-text">
    UnRobot V2 est capable de detecter si un texte a deja ete humanise, c'est-a-dire s'il s'agit d'un texte genere par IA puis modifie pour paraitre plus naturel. Cette detection repose sur 12 sous-scores specifiques qui analysent des elements tels que la variation syntaxique, la diversite lexicale, le rythme des phrases, la variance entre paragraphes, la densite de phrases types IA, la surutilisation de connecteurs, la preservation semantique, la variation de ton, les marqueurs personnels, les nuances humaines, l'aleatoire structurel et la probabilite globale d'humanisation. Si un texte est detecte comme "IA humanisee", cela signifie qu'il presente des traces de modification post-generation qui n'ont pas completement efface les marqueurs artificiels originaux.
</div>

<div class="info">
    <div class="info-label">Hybride ML</div>
    <div class="info-body">
        Trois scores sont affiches lorsque le modele ONNX est charge : le score heuristique (base sur les regles linguistiques, ponderation 40%), le score ML (base sur le modele de machine learning, ponderation 60%) et le score combine qui fusionne les deux approches pour une detection plus robuste.
    </div>
</div>


<!-- ─── Chapitre 6 ─── -->
<div class="chapter-header">
    <div class="section-tag">Chapitre 6</div>
    <div class="section-title">Humaniser un texte</div>
    <div class="divider"></div>
</div>

<div class="body-text">
    L'humanisation est la seconde fonctionnalite majeure d'UnRobot V2. Elle permet de transformer un texte genere par une intelligence artificielle pour qu'il adopte un style plus naturel et humain. Cette section vous guide a travers les differentes options disponibles et vous explique comment obtenir les meilleurs resultats possibles en fonction de vos besoins specifiques.
</div>

<div class="subsection">Acceder au module d'humanisation</div>
<div class="body-text">
    Deux chemins s'offrent a vous pour acceder au module d'humanisation. Depuis le <strong>Dashboard</strong>, saisissez votre texte dans l'editeur puis cliquez sur le bouton <strong>"Humaniser"</strong> dans la barre d'actions. Pour un controle plus pousse, rendez-vous sur la page <strong>Intelligence</strong> (accesible depuis la barre laterale) qui offre l'ensemble des options d'humanisation avancees. Cette page se divise en plusieurs zones : le selecteur de mode, le reglage d'intensite, le profil d'ecrivain, et les panneaux de resultat incluant la comparaison avant/apres et le journal des modifications.
</div>

<div class="subsection">Choisir un mode d'humanisation</div>
<div class="body-text">
    UnRobot V2 propose <strong>sept modes stylistiques</strong> qui determinent le ton et le style de l'humanisation. Chaque mode est concu pour un contexte d'utilisation specifique, vous permettant d'adapter le texte humanise a votre public cible et a votre objectif de communication.
</div>

<table class="manual-table">
    <thead>
        <tr><th>Mode</th><th>Description</th><th>Cas d'usage</th></tr>
    </thead>
    <tbody>
        <tr><td><strong>Naturel</strong></td><td>Style detendu et fluide, proche de l'ecriture quotidienne.</td><td>E-mails, blogs, reseaux sociaux</td></tr>
        <tr><td><strong>Academique</strong></td><td>Ton formel et rigoureux adapte aux publications scientifiques.</td><td>Articles de recherche, memoires</td></tr>
        <tr><td><strong>Professionnel</strong></td><td>Style clair et structure pour le monde de l'entreprise.</td><td>Rapports, presentations, offres</td></tr>
        <tr><td><strong>Journalistique</strong></td><td>Ton informatif et accrocheur propre au journalisme.</td><td>Articles de presse, editoriaux</td></tr>
        <tr><td><strong>Creatif</strong></td><td>Style original et imaginaire qui sort des sentiers battus.</td><td>Contes, scenarios, marketing</td></tr>
        <tr><td><strong>SEO</strong></td><td>Optimise pour le referencement avec une structure claire.</td><td>Contenu web, fiches produit</td></tr>
        <tr><td><strong>Technique</strong></td><td>Precision et clarte pour le contenu specialise.</td><td>Documentation, tutoriels, guides</td></tr>
    </tbody>
</table>

<div class="subsection">Regler l'intensite</div>
<div class="body-text">
    Le <strong>curseur d'intensite progressive</strong> vous permet de controler le niveau de modification applique au texte, sur une echelle de 0 a 100. Une intensite faible (proche de 0) apporte des changements subtils : quelques reformulations mineures et l'ajout de variations de longueur de phrases. Une intensite elevee (proche de 100) applique des transformations plus profondes : restructuration de phrases, enrichissement du vocabulaire, ajout de nuances personnelles et de connecteurs plus naturels. Il est recommande de commencer par une intensite moderee (autour de 40-60) et d'ajuster en fonction du resultat obtenu et du niveau de naturalite souhaite.
</div>

<div class="tip">
    <div class="tip-label">Astuce</div>
    <div class="tip-body">
        Le mode <strong>"Jusqu'a naturel"</strong> lance automatiquement une boucle d'humanisation qui repete le processus jusqu'a ce que le score IA cible soit atteint. C'est le moyen le plus simple d'obtenir un resultat satisfaisant sans avoir a regler manuellement l'intensite.
    </div>
</div>

<div class="subsection">Le profil d'ecrivain</div>
<div class="body-text">
    Le <strong>profil d'ecrivain</strong> est une fonctionnalite avancee qui permet a UnRobot V2 d'adapter l'humanisation a votre propre style d'ecriture. Pour creer un profil, vous devez fournir un echantillon representatif de votre ecriture (au minimum 100 caracteres, mais un texte de plusieurs paragraphes donnera de meilleurs resultats). L'application analyse alors votre echantillon pour en extraire les caracteristiques stylistiques : longueur moyenne des phrases, diversite lexicale, taux d'utilisation de la premiere personne, et langue principale. Ce profil est ensuite utilise par le moteur d'humanisation pour generer un texte qui ressemble davantage a votre facon d'ecrire. Vous pouvez exporter et importer vos profils au format JSON pour les sauvegarder ou les partager entre differentes sessions.
</div>

<div class="subsection">Comparer avant et apres</div>
<div class="body-text">
    Apres humanisation, la <strong>vue de comparaison avant/apres</strong> s'affiche automatiquement. Elle presente cote a cote le texte original et le texte humanise, avec les differences surlignees en couleur pour que vous puissiez voir exactement quelles modifications ont ete appliquees. Un <strong>journal d'humanisation</strong> detaille egalement chaque modification effectuee : reformulations, ajouts de connecteurs, variations de longueur, enrichissements vocabulaires, etc. Vous pouvez a tout moment copier le texte humanise, le telecharger en fichier, ou le soumettre a une nouvelle analyse pour verifier que son score IA a effectivement diminue.
</div>


<!-- ─── Chapitre 7 ─── -->
<div class="chapter-header">
    <div class="section-tag">Chapitre 7</div>
    <div class="section-title">Les modules avances</div>
    <div class="divider"></div>
</div>

<div class="body-text">
    UnRobot V2 va bien au-dela de la simple detection et humanisation. La plateforme integre plusieurs modules avances destines aux utilisateurs qui souhaitent approfondir leur analyse ou participer au developpement de l'outil. Ces modules sont accessibles depuis les pages Forensics, Labs, Innovation et Knowledge dans la barre laterale.
</div>

<div class="subsection">Le module Forensics en detail</div>
<div class="body-text">
    La page Forensics est organisee en six onglets, chacun dedie a un type d'examen specifique. L'onglet <strong>Corrections</strong> analyse le texte et propose des suggestions d'amelioration pour les problemes detectes, classes par gravite (elevee, moyenne, faible). L'onglet <strong>Plagiat</strong> implemente un systeme de detection de similarite base sur l'algorithme MinHash : vous pouvez ajouter ou supprimer des textes de reference, importer des fichiers, et consulter les pourcentages de similarite calcules. L'onglet <strong>Timeline des phrases</strong> genere un graphique chronologique ou chaque phrase est positionnee avec son score IA individuel et son statut (propre, suspect ou signale). L'onglet <strong>Simulation de detection</strong> estime comment plusieurs detecteurs IA externes populaires classeraient votre texte, vous donnant un apercu de la robustesse de votre humanisation. La <strong>Heatmap</strong> offre une representation visuelle du risque par phrase avec un gradient de couleur allant du vert (propre) au rouge (suspect). Enfin, l'onglet <strong>Multi-auteurs</strong> segmente le texte et compare les empreintes stylistiques de chaque segment pour determiner si le texte pourrait provenir de plusieurs auteurs.
</div>

<div class="subsection">Le Laboratoire (Labs)</div>
<div class="body-text">
    La page Labs est divisee en deux onglets. L'onglet <strong>Historique</strong> conserve automatiquement les 50 dernieres analyses effectuees, stockees dans le stockage local de votre navigateur. Pour chaque entree, vous pouvez consulter un resume des resultats, restaurer le texte analyse dans l'editeur, ou le copier dans le presse-papiers. Un bouton permet de vider l'integralite de l'historique. L'onglet <strong>Experiences</strong> est un espace de recherche interne ou vous pouvez creer des hypotheses, suivre des experiences avec un cycle de statut (planifiee, en cours, terminee) et documenter les conclusions et recommandations obtenues.
</div>

<div class="subsection">Le Centre d'Innovation</div>
<div class="body-text">
    Le Centre d'Innovation (page Innovation) est un espace dedie a la recherche et au developpement interne d'UnRobot V2. Il comprend six onglets : <strong>Recherche</strong> pour creer et gerer des notes de recherche avec des statuts (brouillon, en cours, termine) et des etiquettes ; <strong>Benchmarks</strong> pour consulter l'historique des tests de performance avec les scores de separation entre textes humains et IA ; <strong>Experiences</strong> pour creer et suivre des hypotheses experimentales avec des resultats quantifies ; <strong>Feature Flags</strong> pour activer ou desactiver des fonctionnalites experimentales comme les nouveaux moteurs forensiques ou les modes d'humanisation V2 ; <strong>Knowledge</strong> pour consulter la version active du Pack de connaissances avec ses statistiques ; et <strong>Roadmap</strong> pour suivre le plan de developpement avec les items planifies, en cours et termines.
</div>


<!-- ─── Chapitre 8 ─── -->
<div class="chapter-header">
    <div class="section-tag">Chapitre 8</div>
    <div class="section-title">Exporter et partager</div>
    <div class="divider"></div>
</div>

<div class="body-text">
    UnRobot V2 offre cinq formats d'export pour vous permettre de sauvegarder, partager et archiver vos analyses. La barre d'export, accessible depuis les pages Analyse, Intelligence et Forensics via un menu deroulant, regroupe l'ensemble de ces options. Chaque format repond a un besoin specifique, du partage rapide de donnees brutes a la production de rapports professionnels.
</div>

<table class="manual-table">
    <thead>
        <tr><th>Format</th><th>Description</th><th>Usage recommande</th></tr>
    </thead>
    <tbody>
        <tr><td><strong>JSON</strong></td><td>Donnees structurees brutes contenant le texte, les scores, l'analyse et les statistiques d'humanisation.</td><td>Integration dans d'autres outils, archivage, traitement automatise.</td></tr>
        <tr><td><strong>Rapport PDF</strong></td><td>Rapport complet avec graphiques en barres et visualisation radar integres.</td><td>Partage avec des collegues, archivage formel.</td></tr>
        <tr><td><strong>Rapport Scientifique (PDF)</strong></td><td>Rapport forensique detaille avec methodologie, tous les scores, indicateurs forensiques, detection d'humanisation et empreinte stylistique.</td><td>Contexte academique, preuve formelle, documentation technique.</td></tr>
        <tr><td><strong>Word (DOCX)</strong></td><td>Document compatible Microsoft Word avec mise en forme.</td><td>Collaboration, integration dans des workflows existants.</td></tr>
        <tr><td><strong>Markdown</strong></td><td>Version Markdown du rapport scientifique.</td><td>Documentation, wikis, integration dans des systemes de gestion de contenu.</td></tr>
    </tbody>
</table>

<div class="body-text">
    Pour exporter, rendez-vous sur la page de votre choix (Analyse, Intelligence ou Forensics), effectuez votre analyse ou humanisation, puis cliquez sur le bouton d'export dans la barre d'outils. Selectionnez le format souhaite et le fichier sera automatiquement telecharge sur votre ordinateur. Les noms de fichiers sont generes automatiquement avec un horodatage pour faciliter l'organisation. Pour les textes eux-memes, un bouton "Telecharger" distinct permet de sauvegarder le texte brut ou humanise au format .txt.
</div>

<div class="tip">
    <div class="tip-label">Conseil</div>
    <div class="tip-body">
        Le rapport scientifique PDF est le format le plus complet. Il contient l'integralite des metriques, les indicateurs forensiques, l'analyse de detection d'humanisation et l'empreinte stylistique. C'est le format ideal si vous devez fournir une preuve detaillee de votre analyse.
    </div>
</div>


<!-- ─── Chapitre 9 ─── -->
<div class="chapter-header">
    <div class="section-tag">Chapitre 9</div>
    <div class="section-title">Configurer UnRobot</div>
    <div class="divider"></div>
</div>

<div class="body-text">
    La page <strong>Knowledge</strong> (accessible depuis la barre laterale) est le centre de configuration principal d'UnRobot V2. Elle vous permet de personnaliser le comportement du moteur d'analyse en modifiant les metriques, les seuils de detection, les poids et les parametres du LIC. Cette section est destinee aux utilisateurs qui souhaitent affiner la detection ou adapter l'outil a des cas d'usage specifiques.
</div>

<div class="subsection">Configurer les metriques</div>
<div class="body-text">
    L'onglet <strong>Metriques</strong> affiche l'ensemble des 17 metriques d'analyse avec leurs configurations detaillees. Pour chaque metrique, vous pouvez ajuster trois parametres cles. Le <strong>poids</strong> (compris entre 0 et 1) determine l'importance de la metrique dans le calcul du score composite. Un poids de 0 signifie que la metrique est observationnelle (elle n'influence pas le score global), tandis qu'un poids superieur a 0 en fait une metrique active. Le <strong>multiplicateur</strong> permet d'amplifier ou d'attenuer le score de la metrique avant son integration au score composite. Les <strong>seuils</strong> definissent les limites a partir desquelles une metrique est consideree comme anormale : seuil bas, seuil haut et seuil critique. En developpant chaque metrique, vous accedez egalement a ses parametres specifiques (taille de fenetre, nombre minimum de phrases, etc.).
</div>

<div class="subsection">Les Packs de connaissances</div>
<div class="body-text">
    Un <strong>Pack de connaissances</strong> est un fichier JSON qui contient l'integralite de la configuration du LIC : metriques, regles d'evidence, patterns de detection (francais et anglais), connaissance d'humanisation, profils de poids par mode, et parametres globaux. Vous pouvez exporter la configuration actuelle comme un Pack versionne (avec date et numero de version), puis l'importer sur une autre instance d'UnRobot V2. Un bouton de validation verifie automatiquement la coherence de la configuration : aucun poids negatif, somme des poids proche de 1.0, aucun seuil negatif. Un bouton de remise a zero permet de restaurer les valeurs par defaut si necessaire.
</div>

<div class="info">
    <div class="info-label">Important</div>
    <div class="info-body">
        Avant de modifier les poids des metriques, il est recommande d'exporter votre configuration actuelle comme Pack de connaissances. Cela vous permettra de revenir en arriere si les modifications n'apportent pas les resultats souhaites.
    </div>
</div>

<div class="subsection">Les Flags de fonctionnalites</div>
<div class="body-text">
    Le Centre d'Innovation (page Innovation, onglet Feature Flags) permet d'activer ou de desactiver des fonctionnalites experimentales. Trois flags sont disponibles par defaut : <strong>forensics-v2</strong> qui active les nouveaux moteurs forensiques (100% de deploiement, tous les environnements), <strong>humanization-modes</strong> qui active le selecteur de 7 modes stylistiques (50% de deploiement, environnements dev et staging), et <strong>knowledge-packs</strong> qui active le systeme de packs de connaissances versionnes (desactive par defaut, environnement dev uniquement). Le basculement d'un flag provoque un rechargement immediat de l'application pour appliquer le changement.
</div>


<!-- ─── Chapitre 10 ─── -->
<div class="chapter-header">
    <div class="section-tag">Chapitre 10</div>
    <div class="section-title">Conseils et foire aux questions</div>
    <div class="divider"></div>
</div>

<div class="subsection">Meilleures pratiques</div>
<div class="body-text">
    Pour obtenir les meilleurs resultats avec UnRobot V2, voici quelques recommandations issues de l'experience. Tout d'abord, <strong>analysez des textes d'au moins 200 mots</strong>. En dessous de cette longueur, les metriques linguistiques manquent de donnees suffisantes pour etre fiables et les resultats peuvent etre erratiques. Pour l'humanisation, commencez par une intensite moderee (40-60) et augmentez progressivement si necessaire. Une intensite trop elevee des le depart peut modifier le sens du texte ou introduire des incoherences stylistiques.
</div>
<div class="body-text">
    Utilisez le <strong>profil d'ecrivain</strong> pour des resultats d'humanisation plus credibles. Un texte humanise sans profil aura un style generique, tandis qu'un profil adapte produit un texte qui ressemble davantage a votre ecriture personnelle. N'hesitez pas a creer plusieurs profils pour differents contextes (professionnel, personnel, academique) et a basculer entre eux selon le type de texte que vous humanisez.
</div>
<div class="body-text">
    Pour l'export, privilégiez le <strong>rapport scientifique PDF</strong> lorsque vous avez besoin d'un document complet et formel, et le <strong>format JSON</strong> lorsque vous souhaitez traiter les donnees programmatiquement ou les integrer dans un autre outil. Pensez egalement a consulter regulierement l'historique dans les Labs pour suivre l'evolution de vos analyses au fil du temps et identifier les tendances dans les textes que vous traitez.
</div>

<div class="subsection">Questions frequentes</div>

<div class="card">
    <div class="card-title">Mes donnees sont-elles en securite ?</div>
    <div class="card-body">
        Oui, integralement. UnRobot V2 fonctionne a 100% dans votre navigateur. Aucune donnee n'est envoyee a un serveur distant. Le texte que vous analysez, les resultats et votre historique sont tous stockes localement sur votre machine. Meme le modele de machine learning s'execute localement via ONNX Runtime Web.
    </div>
</div>

<div class="card">
    <div class="card-title">UnRobot V2 fonctionne-t-il hors ligne ?</div>
    <div class="card-body">
        Oui, une fois l'application chargee dans votre navigateur, elle fonctionne entierement hors ligne. Le seul moment ou une connexion est necessaire est le premier chargement de l'application pour telecharger les fichiers JavaScript et le modele ONNX. Apres cela, tout s'execute localement sans connexion internet.
    </div>
</div>

<div class="card">
    <div class="card-title">Quelle est la difference entre le score heuristique et le score ML ?</div>
    <div class="card-body">
        Le score heuristique est base sur 17 regles linguistiques programmees (analyse des connecteurs, de la longueur des phrases, de la diversite lexicale, etc.). Le score ML est genere par un modele de machine learning entraine sur des corpus de textes humains et IA. Le score combine fusionne les deux approches (40% heuristique, 60% ML) pour une detection plus robuste.
    </div>
</div>

<div class="card">
    <div class="card-title">Puis-je analyser des textes en langues autres que le francais ?</div>
    <div class="card-body">
        UnRobot V2 supporte principalement le francais et l'anglais. Les patterns de detection, les connecteurs et les regles linguistiques sont optimises pour ces deux langues. L'analyse de textes dans d'autres langues est possible mais les resultats seront moins precis car les regles specifiques a ces langues ne sont pas encore implementees.
    </div>
</div>

<div class="card">
    <div class="card-title">Comment ameliorer la precision de la detection ?</div>
    <div class="card-body">
        Vous pouvez ajuster les poids des metriques dans la page Knowledge pour privilegier les indicateurs les plus discriminants pour votre type de texte. Vous pouvez egalement creer des Packs de connaissances specifiques a votre domaine (academique, journalistique, technique) avec des seuils adaptes. Consultez les Benchmarks dans le Centre d'Innovation pour identifier les configurations les plus performantes.
    </div>
</div>

<div class="tip">
    <div class="tip-label">Ressource</div>
    <div class="tip-body">
        Pour aller plus loin, consultez le fichier roadmap du projet (disponible dans le Centre d'Innovation, onglet Roadmap) pour decouvrir les fonctionnalites en cours de developpement et les ameliorations prevues. Vous pouvez egalement explorer les 14 jeux de donnees d'entrainement inclus dans le dossier public/datasets/ pour comprendre comment le modele a ete calibre.
    </div>
</div>

</div>
<!-- END main-content -->

<!-- ════════════════════════════════════════════
     ENDING PAGE
     ════════════════════════════════════════════ -->
<div class="ending">
    <div class="ending-title">Merci d'utiliser UnRobot V2</div>
    <div class="ending-body">
        Ce manuel vous a presente l'ensemble des fonctionnalites d'UnRobot V2.
        Pour toute question supplementaire ou pour contribuer au projet,
        consultez le depot GitHub ou le Centre d'Innovation integre a l'application.
    </div>
</div>

</body>
</html>
"""

with open(OUTPUT_HTML, "w", encoding="utf-8") as f:
    f.write(html)

print(f"HTML written to {OUTPUT_HTML}")
print(f"PDF will be saved to {OUTPUT_PDF}")