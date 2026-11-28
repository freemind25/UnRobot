#!/usr/bin/env python3
"""UnRobot Product Report - Body PDF generation via ReportLab."""

import sys, os, hashlib
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm, cm
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_JUSTIFY, TA_RIGHT
from reportlab.platypus import (SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
                                 PageBreak, KeepTogether, Image, Flowable)
from reportlab.platypus.tableofcontents import TableOfContents
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase.pdfmetrics import registerFontFamily
from reportlab.lib.colors import HexColor

# ── Fonts ────────────────────────────────────────────────────────────
FONT_DIR = '/usr/share/fonts'
pdfmetrics.registerFont(TTFont('NotoSerifSC', f'{FONT_DIR}/truetype/noto-serif-sc/NotoSerifSC-Regular.ttf'))
pdfmetrics.registerFont(TTFont('NotoSerifSC-Bold', f'{FONT_DIR}/truetype/noto-serif-sc/NotoSerifSC-Bold.ttf'))
pdfmetrics.registerFont(TTFont('NotoSansSC', f'{FONT_DIR}/truetype/chinese/LiberationSans-Regular.ttf'))
pdfmetrics.registerFont(TTFont('NotoSansSC-Bold', f'{FONT_DIR}/truetype/english/Carlito-Bold.ttf'))
pdfmetrics.registerFont(TTFont('Tinos', f'{FONT_DIR}/truetype/english/Carlito-Regular.ttf'))
pdfmetrics.registerFont(TTFont('Tinos-Bold', f'{FONT_DIR}/truetype/english/Carlito-Bold.ttf'))
pdfmetrics.registerFont(TTFont('Tinos-Italic', f'{FONT_DIR}/truetype/english/Carlito-Italic.ttf'))
pdfmetrics.registerFont(TTFont('Tinos-BoldItalic', f'{FONT_DIR}/truetype/english/Carlito-BoldItalic.ttf'))
registerFontFamily('NotoSerifSC', normal='NotoSerifSC', bold='NotoSerifSC-Bold')
registerFontFamily('NotoSansSC', normal='NotoSansSC', bold='NotoSansSC-Bold')
registerFontFamily('Tinos', normal='Tinos', bold='Tinos-Bold', italic='Tinos-Italic', boldItalic='Tinos-BoldItalic')

# ── Palette ──────────────────────────────────────────────────────────
PAGE_BG       = HexColor('#f6f6f5')
SECTION_BG    = HexColor('#eae9e7')
CARD_BG       = HexColor('#e9e8e6')
TABLE_STRIPE  = HexColor('#f3f3f1')
HEADER_FILL   = HexColor('#655d44')
COVER_BLOCK   = HexColor('#867c5e')
BORDER        = HexColor('#cac2a9')
ICON          = HexColor('#b3994b')
ACCENT        = HexColor('#866f2c')
ACCENT_2      = HexColor('#39a8cd')
TEXT_PRIMARY   = HexColor('#151413')
TEXT_MUTED     = HexColor('#7f7c75')
SEM_SUCCESS   = HexColor('#4b9062')
SEM_WARNING   = HexColor('#9a804b')
SEM_ERROR     = HexColor('#974e47')
SEM_INFO      = HexColor('#487199')

# ── Styles ───────────────────────────────────────────────────────────
W = A4[0] - 50*mm  # usable width

styles = getSampleStyleSheet()

sPart = ParagraphStyle('Part', fontName='NotoSansSC-Bold', fontSize=18, leading=24,
    spaceBefore=20*mm, spaceAfter=6*mm, textColor=HEADER_FILL, borderWidth=0)
sH1 = ParagraphStyle('H1', fontName='NotoSansSC-Bold', fontSize=14, leading=18,
    spaceBefore=8*mm, spaceAfter=4*mm, textColor=TEXT_PRIMARY)
sH2 = ParagraphStyle('H2', fontName='NotoSansSC-Bold', fontSize=11, leading=15,
    spaceBefore=5*mm, spaceAfter=3*mm, textColor=ACCENT)
sBody = ParagraphStyle('Body', fontName='Tinos', fontSize=9.5, leading=14,
    spaceBefore=1*mm, spaceAfter=2*mm, textColor=TEXT_PRIMARY, alignment=TA_JUSTIFY)
sBodyBold = ParagraphStyle('BodyBold', parent=sBody, fontName='Tinos-Bold')
sSmall = ParagraphStyle('Small', fontName='Tinos', fontSize=8, leading=11,
    textColor=TEXT_MUTED, spaceBefore=0.5*mm, spaceAfter=1*mm)
sBullet = ParagraphStyle('Bullet', parent=sBody, leftIndent=12, bulletIndent=0,
    spaceBefore=0.5*mm, spaceAfter=0.5*mm)

# TOC styles
toc_h0 = ParagraphStyle('TOC0', fontName='NotoSansSC-Bold', fontSize=11, leading=18,
    leftIndent=0, textColor=HEADER_FILL)
toc_h1 = ParagraphStyle('TOC1', fontName='Tinos', fontSize=9.5, leading=16,
    leftIndent=20, textColor=TEXT_PRIMARY)

# ── TOC Template ─────────────────────────────────────────────────────
class TocDocTemplate(SimpleDocTemplate):
    def afterFlowable(self, flowable):
        if hasattr(flowable, 'bookmark_name'):
            level = getattr(flowable, 'bookmark_level', 0)
            text = getattr(flowable, 'bookmark_text', '')
            key = getattr(flowable, 'bookmark_key', '')
            self.notify('TOCEntry', (level, text, self.page, key))

# ── Helpers ──────────────────────────────────────────────────────────
def heading(text, style, level=0):
    key = f'h_{hashlib.md5(text.encode()).hexdigest()[:8]}'
    p = Paragraph(f'<a name="{key}"/>{text}', style)
    p.bookmark_name = key
    p.bookmark_level = level
    p.bookmark_text = text
    p.bookmark_key = key
    return p

def body(text):
    return Paragraph(text, sBody)

def bullet(text):
    return Paragraph(f'<bullet>&bull;</bullet> {text}', sBullet)

def spacer(h=3):
    return Spacer(1, h*mm)

def make_table(headers, rows, col_widths=None):
    """Create a styled table with Paragraph cells."""
    hdr = [Paragraph(f'<b>{h}</b>', ParagraphStyle('th', fontName='Tinos-Bold',
        fontSize=8, leading=10, textColor=colors.white, alignment=TA_CENTER)) for h in headers]
    data = [hdr]
    cs = ParagraphStyle('tc', fontName='Tinos', fontSize=8, leading=10, textColor=TEXT_PRIMARY)
    for row in rows:
        data.append([Paragraph(str(c), cs) for c in row])
    if not col_widths:
        col_widths = [W / len(headers)] * len(headers)
    t = Table(data, colWidths=col_widths, repeatRows=1)
    style_cmds = [
        ('BACKGROUND', (0, 0), (-1, 0), HEADER_FILL),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('FONTSIZE', (0, 0), (-1, -1), 8),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('GRID', (0, 0), (-1, -1), 0.4, BORDER),
        ('TOPPADDING', (0, 0), (-1, -1), 3),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
        ('LEFTPADDING', (0, 0), (-1, -1), 4),
        ('RIGHTPADDING', (0, 0), (-1, -1), 4),
    ]
    for i in range(2, len(data), 2):
        style_cmds.append(('BACKGROUND', (0, i), (-1, i), TABLE_STRIPE))
    t.setStyle(TableStyle(style_cmds))
    return t

# ── Build Story ──────────────────────────────────────────────────────
story = []

# TOC
toc = TableOfContents()
toc.levelStyles = [toc_h0, toc_h1]
story.append(toc)
story.append(PageBreak())

# ════════════════════════════════════════════════════════════════════
# PART I: PRESENTATION DU PRODUIT
# ════════════════════════════════════════════════════════════════════
story.append(heading('Partie I : Presentation du Produit', sPart, 0))

# 1.1
story.append(heading('1.1 Vision et philosophie', sH1, 1))
story.append(body(
    "UnRobot est une plateforme de detection de texte genere par intelligence artificielle, "
    "concue avec une philosophie radicale : <b>aucune donnee ne quitte le navigateur</b>. "
    "Contrairement a GPTZero, Originality.ai, Copyleaks ou Turnitin qui envoient le texte "
    "vers des serveurs distants pour analyse, UnRobot execute l'integralite de son pipeline "
    "d'analyse directement dans le navigateur de l'utilisateur, grace a ONNX Runtime Web "
    "(WASM avec optimisation SIMD). Cette architecture garantit une confidentialite absolue : "
    "zero cookie, zero telemetrie, zero envoi de donnees. Le texte analyse reste entierement "
    "sur la machine de l'utilisateur."
))
story.append(body(
    "La plateforme repose sur un vecteur de caracteristiques a 38 dimensions, extrait "
    "localement a partir du texte, puis injecte dans un modele XGBoost v3 compile en ONNX "
    "pour obtenir une prediction de probabilite IA. Ce modele est combine avec 28 modules "
    "heuristiques bases sur des regles linguistiques configurables via le systeme LIC "
    "(Linguistic Intelligence Core), produisant au total plus de 75 metriques distinctes. "
    "L'ensemble du systeme est extensible via des Knowledge Packs importables, un plugin "
    "system, et un marche local de packs de connaissances."
))
story.append(body(
    "UnRobot n'est pas un simple detecteur : c'est une plateforme d'intelligence linguistique "
    "complete (PLI - Personal Linguistic Intelligence) qui inclut la detection, l'humanisation "
    "en 7 modes avec intensite progressive, l'analyse forensique en 8 indicateurs, la detection "
    "d'humanisation en 12 sous-scores avec classification 4 classes, un coach d'ecriture local, "
    "et un systeme d'empreinte stylistique a 30 dimensions pour le suivi longitudinal de l'evolution "
    "du style d'ecriture d'un auteur. L'application fonctionne egalement hors ligne en tant que "
    "PWA, et dispose d'extensions pour VS Code, d'un CLI et d'une API REST."
))

# 1.2
story.append(heading('1.2 Architecture technique', sH1, 1))
story.append(body(
    "L'architecture d'UnRobot repose sur quatre piliers fondamentaux qui cooperent pour "
    "produire un score de detection fiable et explicable. Le premier pilier est le pipeline "
    "heuristique compose de 28 modules d'analyse linguistique, chacun mesurant un signal "
    "specifique (burstiness, diversite lexicale, transitions mecaniques, perfection, voix "
    "generique, perplexite, profondeur, structure, personnalisation, paraphrase, style, "
    "equilibre des paragraphes, entropie, ratio de compression, loi de Zipf, voix passive, "
    "evitement des questions, perfection orthographique, stabilite de style, confiance "
    "identitaire, derive de style, richesse et uniformite structurelles, degenerescence "
    "neurale, composition retrieval, rythme de ponctuation, preferences syntaxiques et "
    "structure des propositions). Chaque module produit un score de 0 a 100, pondere par "
    "le LIC pour contribuer au score composite final."
))
story.append(body(
    "Le deuxieme pilier est le modele ML local via ONNX Runtime Web. Un extracteur de "
    "caracteristiques construit un vecteur a 38 dimensions a partir des scores heuristiques "
    "et de statistiques textuelles (longueur moyenne des phrases, TTR, densite de connecteurs, "
    "taux de repetition, etc.). Ce vecteur est injecte dans un modele XGBoost v3 compile en "
    "ONNX qui produit une probabilite IA. Un systeme de cascade de modeles garantit la "
    "disponibilite : v3 (F1=0.97) se charge en premier, puis v2 (F1=0.91) en cas d'echec, "
    "puis un modele RoBERTa heritage (512 dimensions), et enfin un modele de secours "
    "logistique de 2 Ko toujours disponible. Les resultats heuristiques et ML sont combines "
    "via une analyse hybride ponderee."
))
story.append(body(
    "Le troisieme pilier est le pipeline GPTZero inspire, compose de 6 sous-modules : "
    "les categories de confiance (5 niveaux), le classificateur mixte (HUMAN/MIXED/AI), "
    "le lisseur HMM (algorithme de Viterbi a 2 etats caches), la ponderation document-level "
    "(variance, skewness, kurtosis), le pre-classificateur ESL (reduction des faux positifs "
    "pour les non-natifs), et le bouclier anti-paraphrase (detection des tentatives de "
    "contournement). Ces modules produisent un score final ajuste qui devient le score "
    "principal affiche dans l'interface."
))
story.append(body(
    "Le quatrieme pilier est le systeme LIC (Linguistic Intelligence Core), un registre "
    "centralise contenant tous les poids, seuils, patterns, phrases AI, connecteurs et "
    "regles de l'application. Aucune valeur metier n'est codée en dur dans les algorithmes : "
    "tout est externalisé dans des Knowledge Packs versionnés (format v2026.MM) importables "
    "et exportables. Le systeme supporte 4 modes de poids (default, academic, creative, "
    "journalistic, technical) et un mode de recherche academique avec repondération "
    "specifique des modules."
))

# 1.3
story.append(heading('1.3 Modules d\'analyse', sH1, 1))
story.append(body(
    "Le coeur d'UnRobot est constitue de 28 modules d'analyse linguistique registrés dans "
    "l'Analysis Registry. Parmi eux, 18 modules sont pondérés et contribuent au score "
    "composite de detection IA, tandis que 10 modules d'observation ne font qu'observer "
    "et rapporter sans impacter le score. Chaque module reçoit le texte et un contexte "
    "d'analyse (phrases, mots, longueurs, fréquences) et retourne un score de 0 a 100 "
    "accompagne de détails explicatifs. Voici la liste complète des modules pondérés."
))

mod_rows = [
    ['burstiness', 'Variation des phrases', 'Regularite anormale des longueurs'],
    ['vocabulary', 'Diversite lexicale', 'Pauvrete du vocabulaire (TTR)'],
    ['transition', 'Transitions mecaniques', 'Surutilisation de connecteurs logiques'],
    ['entropy', 'Entropie lexicale', 'Distribution de mots trop previsible'],
    ['compressionRatio', 'Ratio de compression', 'Compressibilite inhabituelle'],
    ['zipf', 'Loi de Zipf', 'Ecart par rapport a la loi naturelle'],
    ['passiveVoice', 'Voix passive', 'Usage excessif de la voix passive'],
    ['perfection', 'Perfection', 'Symetrie et equilibre excessifs'],
    ['voice', 'Voix generique', 'Absence de marqueurs personnels'],
    ['perplexity', 'Perplexite', 'Profil de complexite atypique'],
    ['depth', 'Profondeur', 'Manque de details concrets'],
    ['structure', 'Structure IA', 'Structure paragraphique trop reguliere'],
    ['personalization', 'Personnalisation', 'Manque d\'elements personnels'],
    ['paraphrase', 'Paraphrase IA', 'Tours paraphrases typiques de l\'IA'],
    ['style', 'Style', 'Style d\'ecriture generique'],
    ['paragraphBalance', 'Equilibre paragraphes', 'Equilibre trop parfait'],
    ['questionAvoidance', 'Evitement des questions', 'Absence totale de questions'],
    ['orthographicPerfection', 'Perfection orthographique', 'Perfection absolue sans imperfections'],
]
story.append(make_table(['ID', 'Label', 'Ce qu\'il detecte'], mod_rows,
    [W*0.2, W*0.3, W*0.5]))
story.append(spacer(2))

story.append(body(
    "Les 10 modules d'observation (poids 0) rapportent des informations supplementaires "
    "sans influencer le score : stabilite de style, confiance identitaire, derive de style, "
    "richesse et uniformite structurelles, degenerescence neurale, composition retrieval "
    "vs composition, rythme de ponctuation, preferences syntaxiques et structure des "
    "propositions. Ces modules sont particulierement utiles dans le laboratoire forensique "
    "et pour l'analyse multi-auteurs."
))

# 1.4
story.append(heading('1.4 Pipeline GPTZero', sH1, 1))
story.append(body(
    "Le pipeline GPTZero inspire est une chaine de 6 sous-modules qui enrichit le resultat "
    "de l'analyse principale. Il est concu pour reproduire les techniques pionnieres de "
    "GPTZero tout en les adaptant au contexte 100% local d'UnRobot. Le pipeline est "
    "orchestre par la fonction enhanceAnalysis() qui prend le texte et le score composite "
    "en entree, et retourne un objet GPTZeroEnhancement contenant le score final ajuste "
    "et toutes les metriques intermediaires."
))

gz_rows = [
    ['Confidence', '5 niveaux de confiance (very_likely_human a very_likely_ai) avec erreur estimee'],
    ['Mixed Classifier', 'Classification ternaire HUMAN/MIXED/AI avec scores par phrase'],
    ['HMM Smoother', 'Lissage Viterbi a 2 etats caches (H/A) pour reduire les faux positifs isoles'],
    ['Document Weighting', 'Ajustement par variance, skewness et kurtosis des scores par phrase'],
    ['ESL Pre-Classifier', 'Pre-classification natif vs non-natif pour reduire les faux positifs'],
    ['Paraphrase Shield', 'Detection des tentatives de contournement (boost du score si detecte)'],
]
story.append(make_table(['Module', 'Description'], gz_rows, [W*0.25, W*0.75]))
story.append(spacer(2))
story.append(body(
    "Le score final ajuste (finalAdjustedScore) est calcule en appliquant sequentiellement "
    "l'ajustement ESL, puis l'ajustement par distribution (document weighting), puis le "
    "boost paraphrase si un contournement est detecte. Ce score remplace le score brut "
    "comme affichage principal dans l'interface utilisateur, avec un indicateur visuel "
    "de la difference entre le score brut et le score ajuste."
))

# 1.5
story.append(heading('1.5 Detection d\'humanisation', sH1, 1))
story.append(body(
    "UnRobot est capable de detecter non seulement si un texte est genere par IA, mais "
    "aussi s'il a ete humanise par des outils comme QuillBot ou Undetectable.AI. Cette "
    "detection repose sur 12 sous-scores (modules 39 a 50) qui analysent des signaux "
    "specifiques de l'humanisation artificielle : variation syntaxique anormale (les "
    "humanisateurs sur-diversifient), diversite lexicale artificiellement gonflee par "
    "injection de synonymes, rythme des phrases trop regulier, variance des paragraphes "
    "egalisee, densite residuelle de phrases types IA, surutilisation compensatoire de "
    "connecteurs, preservation semantique trop parfaite, variation de ton forcee, "
    "marqueurs personnels ajoutes artificiellement avec distribution trop reguliere, "
    "absence de nuances humaines (hesitations, digressions, parenthèses), et randomisation "
    "de structure par reordonnancement de phrases."
))
story.append(body(
    "Le systeme produit une classification en 4 classes : <b>human</b> (texte humain "
    "genuin), <b>ai</b> (texte clairement genere par IA), <b>humanized_ai</b> (texte "
    "IA qui a ete humanise, detecte), et <b>ai_paraphrased</b> (texte IA paraphrase). "
    "Chaque classification est accompagnee d'une probabilite d'humanisation et d'une "
    "vraisemblance (likelihood). Les regles de classification sont entierement configurees "
    "via le LIC et peuvent etre adaptees par Knowledge Packs."
))

# 1.6
story.append(heading('1.6 Score SUCKS', sH1, 1))
story.append(body(
    "Le score SUCKS (Specific, Unique, Clear, Simple, Sticky) est une metrique "
    "complementaire qui mesure la qualite de l'ecriture du point de vue de la memorabilite "
    "et de l'impact, plutot que la detection IA. Un score SUCKS eleve indique un texte "
    "qui est Specifique (concret, avec des chiffres et noms propres), Unique (original, "
    "pas cliché), Clair (sans ambiguïté, bien structure), Simple (accessible, direct), "
    "et Sticky (rythmique, ancre emotionnel). Le score final est la moyenne des 5 "
    "dimensions, chacune clampée entre 0 et 100. Ce score alimente la checklist "
    "pre-envoi : un texte de qualite devrait avoir un SUCKS superieur a 70."
))

sucks_rows = [
    ['Specific', 'Detailler concretement les idees, inclure chiffres et noms propres', 'depth', 0.6],
    ['Unique', 'Eviter le langage vague et les cliches', 'voice', 0.7],
    ['Clear', 'Phrases courtes, structure logique, pas d\'ambiguite', 'transition', 0.5],
    ['Simple', 'Vocabulaire accessible, phrasé direct', 'vocabulary', 0.4],
    ['Sticky', 'Rythme, repetition intentionnelle, ancrage emotionnel', 'perfection', 0.5],
]
story.append(make_table(['Dimension', 'Objectif', 'Module principal', 'Poids'],
    sucks_rows, [W*0.15, W*0.45, W*0.2, W*0.2]))

# 1.7
story.append(heading('1.7 Analyse forensique', sH1, 1))
story.append(body(
    "Le laboratoire forensique d'UnRobot comprend 8 indicateurs specialises qui analysent "
    "des signatures linguistiques fines, souvent invisibles aux detecteurs classiques. "
    "L'uniformite de la ponctuation detecte un usage anormalement regulier des virgules, "
    "caracteristique des LLM. La diversite des debuts de phrases mesure la tendance des "
    "LLM a commencer trop de phrases avec le meme mot. La variance de la longueur des "
    "mots revele que les humains utilisent des longueurs plus variees que les LLM. "
    "L'uniformite des ouvertures de paragraphes detecte des structures syntaxiques "
    "similaires en debut de paragraphe. La densite de conjonctions mesure la surutilisation "
    "de connecteurs logiques. Les traces de connecteurs d'humaniseurs identifient les "
    "connecteurs typiques des outils comme QuillBot. Le clustering des longueurs de phrases "
    "detecte des longueurs qui se regroupent autour de valeurs similaires. Enfin, le ratio "
    "abstrait/concret mesure l'exces de termes abstraits par rapport aux exemples concrets."
))

# 1.8
story.append(heading('1.8 Intelligence linguistique (PLI)', sH1, 1))
story.append(body(
    "Le systeme PLI (Personal Linguistic Intelligence) est ce qui distingue fondamentalement "
    "UnRobot de tous ses concurrents. Il s'agit d'un ensemble de fonctionnalites centrees "
    "sur le profilage stylistique et le suivi longitudinal de l'evolution de l'ecriture. "
    "L'empreinte V4 est un vecteur a 30 dimensions reparties en 5 categories : basique "
    "(6 metrics : longueur de phrases, densite lexicale, taux de connecteurs, taux de "
    "repetition, complexite, marqueurs personnels), syntaxique (6 metrics : taux de sujet "
    "en premier, adverbe en premier, debut prepositionnel, subordonnees, interrogatives, "
    "imperatives), rythmique (5 metrics : coefficient de variation des longueurs, ponctuation "
    "pour 100 mots, clause moyenne, taux de phrases courtes/longues), lexical (5 metrics : "
    "taux d'hapax legomena, mots fonctionnels, mots abstraits, longueur moyenne des mots, "
    "ratio type-token) et stylistique (5 metrics : premiere personne, voix passive, "
    "nominalisation, etc.)."
))
story.append(body(
    "L'engine d'evolution suit les tendances de ces dimensions a travers les empreintes "
    "stockees en IndexedDB, avec des sparklines et des classifications de tendance "
    "(hausse, stable, baisse). Le systeme de derive de signature compare deux empreintes "
    "et genere des explications en langage naturel par dimension. Le transfer de style "
    "analyse les differences entre deux profils et propose un plan de transformation "
    "categorise (syntaxe, rythme, lexical, stylistique) avec un score de faisabilite. "
    "Le coach d'ecriture fournit des suggestions locales basees sur des regles linguistiques "
    "en 6 categories : repetition, diversite, rythme, voix, structure et connecteurs, "
    "avec comparaison optionnelle a une empreinte de reference. Les profils cibles "
    "(journaliste, academique, blogueur, etc.) permettent de comparer le style du texte "
    "a un objectif predéfini. Enfin, la detection multi-auteurs utilise le clustering "
    "K-means sur les empreintes par segment pour identifier des voix auteurielles "
    "distinctes au sein d'un meme document."
))

# 1.9
story.append(heading('1.9 Nettoyage de texte', sH1, 1))
story.append(body(
    "Avant toute analyse, UnRobot peut nettoyer le texte des caracteres invisibles et "
    "problematiques qui pourraient fausser les resultats. Le nettoyeur supprime les espaces "
    "insécables (NBSP U+00A0, NNBSP U+202F), les caracteres de largeur nulle (U+200B, "
    "U+200C, U+200D), le BOM (U+FEFF), les marques directionnelles bidi (U+200E, U+200F, "
    "U+061C), et d'autres caracteres invisibles (tiret mou U+00AD, joncteur de mot "
    "U+2060). Les statistiques de nettoyage sont affichees dans l'interface avec le nombre "
    "de caracteres supprimes par type."
))

# 1.10
story.append(heading('1.10 Ecosysteme', sH1, 1))
story.append(body(
    "UnRobot est disponible sous plusieurs formes pour s'adapter a tous les usages. "
    "L'application web Next.js est le frontend principal, fonctionnant comme PWA avec "
    "support hors ligne. Un CLI TypeScript permet l'analyse en ligne de commande avec "
    "les options --humanize, --score-only, --forensics et --format. Une API REST "
    "fonctionne sur le port 3456 avec 6 endpoints (analyze, humanize, detect-humanization, "
    "targeted-humanize, targeted-humanize/apply, health). Une extension VS Code "
    "detecte les commentaires IA dans 12 langages de programmation. Enfin, une application "
    "de bureau Tauri offre une experience native."
))

# ════════════════════════════════════════════════════════════════════
# PART II: BENCHMARK
# ════════════════════════════════════════════════════════════════════
story.append(PageBreak())
story.append(heading('Partie II : Benchmark UnRobot vs Concurrents', sPart, 0))

# 2.1
story.append(heading('2.1 Methodologie', sH1, 1))
story.append(body(
    "Les performances d'UnRobot sont evaluees selon trois axes complementaires. Le premier "
    "axe est la precision du modele ML, mesuree par la F-mesure (F1), la precision, le "
    "rappel et l'exactitude sur des corpus canonicalises (S-001 a S-008) couvrant les "
    "textes academiques, journalistiques et techniques en francais, anglais et arabe. "
    "Le deuxieme axe est la performance brute, mesuree en mots par seconde sur des textes "
    "de 1 000 a 97 000 mots. Le troisieme axe est la comparaison fonctionnelle avec les "
    "principaux concurrents du marche. Un systeme d'observatoire scientifique avec "
    "benchmarking continu, detection de regression et rapports de validation est integre "
    "directement dans la plateforme (5 benchmarks S-006 a S-010 avec seuils de F1 et "
    "deltas de regression configures)."
))

# 2.2
story.append(heading('2.2 Performance ML par langue', sH1, 1))
story.append(body(
    "Le modele XGBoost v3 (38 dimensions, enrichi et aligne pour l'arabe) est calibre "
    "separement pour chaque langue. Les resultats ci-dessous montrent des performances "
    "excellentes, particulierement en francais avec un F1 de 0.9978 et un Cohen's d de "
    "16.18 indiquant une separation quasi-parfaite entre les distributions humaines et IA."
))

ml_rows = [
    ['FR', '2 881', '1 378', '1 503', '0.9978', '0.9978', '0.9978', '0.9979', '16.18'],
    ['EN', '2 409', '1 187', '1 222', '0.9916', '0.9916', '0.9916', '0.9917', '9.48'],
    ['AR', '149', '30', '119', '0.9667', '0.9063', '1.0000', '0.9732', '3.52'],
]
story.append(make_table(
    ['Lang.', 'Echant.', 'IA', 'Humain', 'F1', 'Precision', 'Rappel', 'Exact.', 'Cohen d'],
    ml_rows, [W*0.07, W*0.1, W*0.08, W*0.09, W*0.1, W*0.12, W*0.1, W*0.1, W*0.12]))

# 2.3
story.append(heading('2.2.1 Performance brute (debit)', sH2, 1))
story.append(body(
    "L'analyse d'un texte de 1 000 mots prend moins de 6 millisecondes, ce qui correspond "
    "a un debit de 150 000 a 245 000 mots par seconde. Meme pour un texte de 97 000 mots "
    "(environ 400 pages), l'analyse complete prend moins de 700 ms. Le test de fuite "
    "memoire sur 20 iterations montre une croissance negative de -8.79%, confirmant l'absence "
    "de fuite. La taille totale du bundle est de 27.1 Mo, dont 26.2 Mo pour le runtime "
    "ONNX WASM SIMD-threaded."
))

perf_rows = [
    ['~1 000', '5.65 ms', '178 549', '+33.0'],
    ['~10 000', '47.4 ms', '205 844', '-38.0'],
    ['~49 000', '337.7 ms', '144 131', '+10.7'],
    ['~97 000', '651.0 ms', '149 473', '-8.9'],
]
story.append(make_table(['Mots', 'Temps moyen', 'Mots/sec', 'Delta memoire (Mo)'],
    perf_rows, [W*0.25, W*0.25, W*0.25, W*0.25]))

# 2.4
story.append(heading('2.3 Tableau comparatif avec les concurrents', sH1, 1))
story.append(body(
    "Le tableau ci-dessous compare UnRobot aux principaux outils de detection IA du marche "
    "sur plus de 20 criteres. Les differences les plus marquantes concernent la confidentialite "
    "(100% cote client), la transparence des scores (chaque score est traçable a une formule "
    "mathematique), la richesse des metriques (75+ vs 7 couches pour GPTZero), et la "
    "gratuite totale (self-hosted sans abonnement)."
))

comp_rows = [
    ['100% cote client', 'Oui', 'Non', 'Non', 'Non', 'Non', 'Non'],
    ['Confidentialite / Zero telemetrie', 'Oui', 'Non', 'Non', 'Non', 'Non', 'Non'],
    ['Scores ouverts et explicables', 'Oui', 'Partiel', 'Non', 'Non', 'Non', 'Non'],
    ['Vecteur 38 dimensions', 'Oui', '7 couches', 'Inconnu', 'Inconnu', 'Inconnu', 'Inconnu'],
    ['ML local (ONNX)', 'Oui', 'Cloud', 'Cloud', 'Cloud', 'Cloud', 'Cloud'],
    ['Calibration par langue', 'Oui', 'Non', 'Non', 'Non', 'Non', 'Non'],
    ['Pipeline GPTZero (6 modules)', 'Oui', 'Natif', 'Non', 'Non', 'Non', 'Non'],
    ['Score SUCKS (qualite)', 'Oui', 'Non', 'Non', 'Non', 'Non', 'Non'],
    ['Detection humanisation', '4 classes, 12 scores', 'Partiel', 'Non', 'Non', 'Non', 'Non'],
    ['Coach d\'ecriture', 'Oui', 'Non', 'Non', 'Non', 'Non', 'Non'],
    ['Empreinte stylistique (30D)', 'Oui', 'Non', 'Non', 'Non', 'Non', 'Non'],
    ['Humanisation texte (7 modes)', 'Oui', 'Non', 'Non', 'Non', 'Non', 'Non'],
    ['Detection plagiat (MinHash)', 'Oui', 'Non', 'Oui', 'Oui', 'Oui', 'Non'],
    ['Labo forensique (8 indicateurs)', 'Oui', 'Non', 'Non', 'Non', 'Partiel', 'Non'],
    ['Benchmarking continu (CI)', 'Oui', 'Non', 'Non', 'Non', 'Non', 'Non'],
    ['Langues analyse', 'FR/EN/AR', '30+', 'Multi', '30+', 'Multi', 'Multi'],
    ['Cout', 'Gratuit', '15$/mois', '12.95$/mois', 'Enterprise', 'Institution', '9.99$/mois'],
]
story.append(make_table(
    ['Fonctionnalite', 'UnRobot', 'GPTZero', 'Originality', 'Copyleaks', 'Turnitin', 'ZeroGPT'],
    comp_rows, [W*0.3, W*0.12, W*0.12, W*0.12, W*0.12, W*0.12, W*0.12]))

# 2.5
story.append(heading('2.4 Avantages competitifs uniques', sH1, 1))
story.append(body(
    "UnRobot possede plusieurs avantages qui n'existent dans aucun autre outil du marche. "
    "Premierement, le systeme PLI avec empreinte V4 a 30 dimensions et suivi longitudinal "
    "de l'evolution du style est unique. Aucun concurrent n'offre de suivi de derive de "
    "signature ni de comparaison de distance de style entre deux textes. Deuxiemement, "
    "le systeme de Knowledge Packs permet de personnaliser entierement le comportement de "
    "detection sans modifier le code : seuils, poids, patterns et recommandations sont "
    "tous externalises dans des packs importables. Troisiemement, le pipeline GPTZero "
    "inspire avec HMM, ponderation document-level et pre-classificateur ESL apporte une "
    "sophistication d'analyse comparable a GPTZero mais sans dependance cloud. Quatriemement, "
    "l'integration complete detection + humanisation + coach d'ecriture + forensique dans "
    "une seule interface 100% locale n'a pas d'equivalent sur le marche."
))

# ════════════════════════════════════════════════════════════════════
# PART III: NOTICE D'UTILISATION
# ════════════════════════════════════════════════════════════════════
story.append(PageBreak())
story.append(heading('Partie III : Notice d\'Utilisation', sPart, 0))

# 3.1
story.append(heading('3.1 Installation et demarrage', sH1, 1))
story.append(body(
    "UnRobot est une application Next.js qui peut etre lancee de plusieurs manieres. "
    "Pour le developpement, clonez le depot, installez les dependances avec npm install, "
    "puis lancez npm run dev. L'application sera disponible sur http://localhost:3000. "
    "Pour la production, npm run build genere les assets statiques dans le dossier dist/, "
    "et npm start lance le serveur de production. Un script d'installation et lancement "
    "en un clic (Install and Launch) est disponible dans l'interface. L'application "
    "fonctionne egalement comme PWA (Service Worker dans public/sw.js) pour un usage "
    "hors ligne apres le premier chargement."
))

# 3.2
story.append(heading('3.2 Tableau de bord (/)', sH1, 1))
story.append(body(
    "La page d'accueil est l'espace de travail principal. Elle contient une zone de saisie "
    "de texte avec un editeur complet (compteur de mots et de caracteres), une zone de "
    "depot de fichiers (drag-and-drop pour les fichiers .txt et .md), des boutons d'action "
    "en un clic (Analyser et Humaniser), des exemples de textes pre-charges pour tester "
    "rapidement la detection, et un resume inline du score IA. Des cartes de navigation "
    "permettent d'acceder directement aux vues Analyse, Intelligence, Forensique et Labs. "
    "La barre laterale est repliable et s'adapte aux ecrans mobiles en mode tiroir."
))

# 3.3
story.append(heading('3.3 Page Analyse (/analyse)', sH1, 1))
story.append(body(
    "La page Analyse est l'interface principale de detection. L'editeur de texte occupe "
    "la partie superieure avec une barre d'action (Nettoyer, Humaniser, Telecharger, "
    "Copier, Annuler). Les resultats de l'analyse s'affichent dans le panneau inferieur "
    "avec le score IA ajuste GPTZero (score principal), la barre de progression coloree, "
    "et le badge de classification (Humain, IA probable, IA humanisee, IA paraphrasee). "
    "Les 4 cartes GPTZero affichent la confiance (5 niveaux), la classification mixte, "
    "la nativite (ESL) et l'anti-bypass (Paraphrase Shield). Les metriques de ponderation "
    "document (variance, skewness, kurtosis) et le panneau HMM avec surlignage par phrase "
    "sont disponibles en developpant les sections. Les 18 scores ponderes sont affiches "
    "sous forme de barres de progression colorees. La checklist pre-envoi et les problemes "
    "detectes (EvidenceCards) completent l'affichage."
))
story.append(body(
    "Le mode Recherche (Research Mode) repondere les modules pour l'analyse academique "
    "en privilegiant la profondeur, le vocabulaire, la structure et la perplexite. "
    "L'inspecteur de regles permet de forer dans les regles LIC declenchees avec des "
    "explications detaillees. Les statistiques de nettoyage affichent le nombre de "
    "caracteres invisibles supprimes par type. Le panneau de Transfer Learning permet "
    "d'importer des donnees etiquetees pour entrainer un modele personnalise. Le statut "
    "du modele ML (ONNX) est affiche avec un indicateur de chargement."
))

# 3.4
story.append(heading('3.4 Page Intelligence (/intelligence)', sH1, 1))
story.append(body(
    "La page Intelligence est l'espace de travail pour l'humanisation du texte. Le "
    "selecteur de mode V2 propose 7 styles d'ecriture : naturel, academique, professionnel, "
    "journalistique, creatif, SEO et technique. Le curseur d'intensite progressive (0 a 100) "
    "permet un controle fin de la force d'humanisation. Le panneau de profil d'ecrivain "
    "permet de configurer la formalite et l'expertise attendues. La vue avant/apres (Before "
    "After Diff) montre les differences mot par mot entre l'original et le texte humanise. "
    "Le journal d'humanisation (Humanize Log) detaille chaque passe de transformation "
    "avec les scores avant et apres."
))
story.append(body(
    "Le lecteur de rejeu (Transformation Replay) permet de rejouer chaque transformation "
    "etape par etape. Le coach d'ecriture fournit des suggestions locales en 6 categories "
    "(repetition, diversite, rythme, voix, structure, connecteurs). Le gestionnaire "
    "d'empreintes permet de sauvegarder, charger et comparer des empreintes stylistiques "
    "en IndexedDB. Le panneau d'evolution suit les tendances de style au fil du temps "
    "avec des sparklines. Le marche de connaissances (Marketplace) permet d'installer "
    "et de gerer des Knowledge Packs. L'humaniseur cible propose des reecrites phrase "
    "par phrase avec 3 variantes (A/B/C), une verification automatique et un historique "
    "de versions. L'humaniseur LLM (optionnel via OmniRoute) envoie les phrases "
    "suspectes a un modele LLM pour des reecritures de haute qualite."
))

# 3.5
story.append(heading('3.5 Page Forensique (/forensics)', sH1, 1))
story.append(body(
    "Le laboratoire forensique propose 8 onglets specialises. L'onglet Corrections "
    "affiche les corrections suggerees par l'analyse. L'onglet Plagiat integre la "
    "detection par MinHash et TF-IDF avec possibilite d'importer des references, "
    "d'ajouter/retirer des documents de reference et de consulter les correspondances. "
    "L'onglet Timeline des phrases affiche les scores par phrase sur une chronologie "
    "cliquable pour inspecter chaque phrase en detail. L'onglet Simulation de detection "
    "simule comment les detecteurs externes classeraient le texte. L'onglet Carte "
    "thermique d'humanisation affiche les besoins d'humanisation par phrase avec un "
    "codage couleur. L'onglet Distance de style compare deux empreintes stylistiques. "
    "L'onglet Laboratoire de coherence analyse la coherence stylistique entre segments. "
    "Enfin, l'onglet Derive de signature suit l'evolution de la signature stylistique."
))

# 3.6
story.append(heading('3.6 Page Labs (/labs)', sH1, 1))
story.append(body(
    "La page Labs est le tableau de bord d'apprentissage. L'onglet Dashboard affiche "
    "des KPIs (indicateurs cles de performance), la progression de l'utilisateur, "
    "des tendances et des anomalies detectees. L'onglet Historique conserve les 50 "
    "dernieres analyses avec leurs scores et classifications. L'onglet Experiences "
    "est un espace pour des tests et prototypages. L'onglet Profil affiche la table "
    "des empreintes stylistiques sauvegardees avec leurs tags et metadonnees."
))

# 3.7
story.append(heading('3.7 CLI et API REST', sH1, 1))
story.append(body(
    "L'interface en ligne de commande (CLI) s'utilise avec npx tsx src/cli/index.ts "
    "suivi du chemin du fichier a analyser. Les options disponibles sont : --humanize "
    "pour analyser et humaniser, --score-only pour obtenir uniquement le score (0-100), "
    "--forensics pour inclure les donnees forensiques, et --format=text pour un "
    "affichage lisible. L'entree peut aussi se faire via stdin avec un pipe."
))
story.append(body(
    "L'API REST fonctionne sur le port 3456 avec CORS active. Le endpoint POST /api/analyze "
    "effectue une analyse complete a partir d'un texte en JSON. Le endpoint POST /api/humanize "
    "humanise le texte avec configuration de l'intensite, du mode, du score cible et du "
    "nombre maximum de passes. Le endpoint POST /api/detect-humanization effectue la "
    "detection d'humanisation avec les 12 scores AWPA. Les endpoints POST /api/targeted-humanize "
    "et /api/targeted-humanize/apply gerent l'humanisation ciblee phrase par phrase "
    "(propositions F4-F7). Enfin, GET /api/health retourne le statut de sante du serveur."
))

# 3.8
story.append(heading('3.8 Knowledge Packs et Marketplace', sH1, 1))
story.append(body(
    "Le systeme de Knowledge Packs est le mecanisme d'extensibilite principal d'UnRobot. "
    "Un Knowledge Pack est un bundle versionne (format v2026.MM) contenant des metriques, "
    "seuils, regles, detecteurs, jeux de donnees, articles et recommandations. Les packs "
    "sont valides a l'import avec verification de la structure et du checksum SHA256. "
    "Le marche local (localStorage) permet de parcourir, installer et desinstaller des "
    "packs communautaires. Des packs pre-bundles sont disponibles, comme le pack "
    "Academique Francais. L'editeur de regles visuel permet de modifier les regles LIC "
    "directement dans l'interface. Le moteur de connaissances supporte les migrations "
    "pas-a-pas entre les versions de packs."
))

# 3.9
story.append(heading('3.9 Configuration avancee', sH1, 1))
story.append(body(
    "Le LIC (Linguistic Intelligence Core) est le registre centralise de toute la "
    "configuration. Il expose des fonctions pour acceder aux metriques, poids, seuils, "
    "parametres, regles de details, checklist et configuration globale. Le mode de "
    "recherche academique est un toggle qui repondere les modules : profondeur et "
    "vocabulaire sont priorises (0.15 et 0.10), tandis que personnalisation et voix "
    "sont depriorises (0.02 chacun). Les feature flags sont des commutateurs d'execution "
    "stockes dans localStorage qui permettent d'activer ou desactiver des fonctionnalites "
    "experimentales. Le moteur d'evolution et le dashboard scientifique completent "
    "l'infrastructure de configuration."
))

# 3.10
story.append(heading('3.10 Depannage et FAQ', sH1, 1))
story.append(body(
    "<b>Le modele ONNX ne se charge pas :</b> Verifiez que le fichier .onnx est present "
    "dans le dossier public/models/. Si le modele est absent, le systeme utilise automatiquement "
    "le modele de secours de 2 Ko. Un indicateur ML Status dans l'interface affiche l'etat "
    "de chargement du modele."
))
story.append(body(
    "<b>Les scores semblent incorrects pour un texte non natif :</b> Le pre-classificateur "
    "ESL ajuste automatiquement le score pour les locuteurs non natifs afin de reduire "
    "les faux positifs. Si l'ajustement semble insuffisant, vous pouvez ajuster les "
    "seuils via un Knowledge Pack personnalise."
))
story.append(body(
    "<b>Le texte est trop court pour l'analyse :</b> La longueur minimale d'analyse est "
    "definie dans le LIC (generalement 200 caracteres). Les textes plus courts retournent "
    "un score de 0 avec le message 'Texte trop court pour l'analyse'."
))
story.append(body(
    "<b>Comment ajouter un nouveau pattern AI :</b> Les patterns sont definis dans le LIC "
    "et organises par langue (FR, EN, AR). Vous pouvez ajouter des patterns via un "
    "Knowledge Pack sans modifier le code source, ou utiliser le Pattern Engine pour "
    "tester de nouveaux patterns avant de les integrer."
))
story.append(body(
    "<b>L'humaniseur LLM ne fonctionne pas :</b> L'humaniseur LLM est optionnel et "
    "necessite une passerelle OmniRoute configuree. Si OmniRoute n'est pas disponible, "
    "le systeme bascule automatiquement vers le moteur d'humanisation regex local. "
    "Pour activer la passerelle, configurez les variables d'environnement OMNIROUTE_API_KEY "
    "et OMNIROUTE_BASE_URL."
))

# ── Build ────────────────────────────────────────────────────────────
OUTPUT = '/home/z/my-project/scripts/body_unrobot.pdf'
doc = TocDocTemplate(OUTPUT, pagesize=A4,
    leftMargin=25*mm, rightMargin=25*mm,
    topMargin=20*mm, bottomMargin=20*mm,
    title='UnRobot - Rapport de Presentation du Produit',
    author='UnRobot',
    subject='Detection IA, Benchmark, Notice d\'utilisation')

from reportlab.lib.colors import CMYKColor
def add_page_number(canvas, doc):
    page_num = canvas.getPageNumber()
    text = f"{page_num}"
    canvas.saveState()
    canvas.setFont('Tinos', 8)
    canvas.setFillColor(TEXT_MUTED)
    canvas.drawCentredString(A4[0]/2, 12*mm, text)
    # thin line
    canvas.setStrokeColor(BORDER)
    canvas.setLineWidth(0.3)
    canvas.line(25*mm, 16*mm, A4[0]-25*mm, 16*mm)
    canvas.restoreState()

doc.multiBuild(story, onLaterPages=add_page_number, onFirstPage=lambda c,d: None)
print(f'Body PDF generated: {OUTPUT}')