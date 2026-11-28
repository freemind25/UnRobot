#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Benchmark Concurrentiel UnRobot - PDF Report Generator
"""
import os, sys, hashlib, platform

# === PATHS ===
PDF_SKILL_DIR = "/home/z/my-project/skills/pdf"
SCRIPTS_DIR = os.path.join(PDF_SKILL_DIR, "scripts")
OUTPUT_DIR = "/home/z/my-project/download"
os.makedirs(OUTPUT_DIR, exist_ok=True)

sys.path.insert(0, SCRIPTS_DIR)
from pdf import install_font_fallback

from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm, cm
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_JUSTIFY, TA_RIGHT
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
    PageBreak, KeepTogether, HRFlowable, Image
)
from reportlab.platypus.tableofcontents import TableOfContents
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase.pdfmetrics import registerFontFamily
from reportlab.lib.colors import HexColor
import pypdf

# === FONT SETUP ===
_IS_MAC = platform.system() == 'Darwin'
FONT_DIR = os.path.expanduser('~/.openclaw/workspace/fonts') if _IS_MAC else '/usr/share/fonts'

pdfmetrics.registerFont(TTFont('NotoSerifSC', f'{FONT_DIR}/truetype/noto-serif-sc/NotoSerifSC-Regular.ttf'))
pdfmetrics.registerFont(TTFont('NotoSerifSC-Bold', f'{FONT_DIR}/truetype/noto-serif-sc/NotoSerifSC-Bold.ttf'))
pdfmetrics.registerFont(TTFont('Noto Sans SC', f'{FONT_DIR}/truetype/chinese/LiberationSans-Regular.ttf'))
pdfmetrics.registerFont(TTFont('Noto Sans SC Bold', f'{FONT_DIR}/truetype/chinese/SarasaMonoSC-Bold.ttf'))
pdfmetrics.registerFont(TTFont('SarasaMonoSC', f'{FONT_DIR}/truetype/chinese/SarasaMonoSC-Regular.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif', f'{FONT_DIR}/truetype/freefont/FreeSerif.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-Bold', f'{FONT_DIR}/truetype/freefont/FreeSerifBold.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-Italic', f'{FONT_DIR}/truetype/freefont/FreeSerifItalic.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-BoldItalic', f'{FONT_DIR}/truetype/freefont/FreeSerifBoldItalic.ttf'))
pdfmetrics.registerFont(TTFont('DejaVuSans', f'{FONT_DIR}/truetype/dejavu/DejaVuSansMono.ttf'))

registerFontFamily('NotoSerifSC', normal='NotoSerifSC', bold='NotoSerifSC-Bold')
registerFontFamily('Noto Sans SC', normal='Noto Sans SC', bold='Noto Sans SC Bold')
registerFontFamily('FreeSerif', normal='FreeSerif', bold='FreeSerif-Bold', italic='FreeSerif-Italic', boldItalic='FreeSerif-BoldItalic')
registerFontFamily('DejaVuSans', normal='DejaVuSans', bold='DejaVuSans')

install_font_fallback()

# === CASCADE PALETTE ===
PAGE_BG       = colors.HexColor('#f1f1ef')
SECTION_BG    = colors.HexColor('#efefed')
CARD_BG       = colors.HexColor('#f0f0ee')
TABLE_STRIPE  = colors.HexColor('#f3f3f1')
HEADER_FILL   = colors.HexColor('#716644')
COVER_BLOCK   = colors.HexColor('#6a6041')
BORDER        = colors.HexColor('#cac6bb')
ICON          = colors.HexColor('#a69254')
ACCENT        = colors.HexColor('#87702b')
ACCENT_2      = colors.HexColor('#60a7bf')
TEXT_PRIMARY   = colors.HexColor('#161514')
TEXT_MUTED     = colors.HexColor('#898780')
SEM_SUCCESS   = colors.HexColor('#4d835f')
SEM_WARNING   = colors.HexColor('#b08d47')
SEM_ERROR     = colors.HexColor('#93544f')
SEM_INFO      = colors.HexColor('#4877a5')

# === STYLES ===
W, H = A4

def make_styles():
    s = {}
    s['h1'] = ParagraphStyle(
        name='H1', fontName='FreeSerif-Bold', fontSize=22, leading=28,
        textColor=HEADER_FILL, spaceBefore=18, spaceAfter=10, alignment=TA_LEFT
    )
    s['h2'] = ParagraphStyle(
        name='H2', fontName='FreeSerif-Bold', fontSize=16, leading=22,
        textColor=ACCENT, spaceBefore=14, spaceAfter=8, alignment=TA_LEFT
    )
    s['h3'] = ParagraphStyle(
        name='H3', fontName='FreeSerif-Bold', fontSize=13, leading=18,
        textColor=TEXT_PRIMARY, spaceBefore=10, spaceAfter=6, alignment=TA_LEFT
    )
    s['body'] = ParagraphStyle(
        name='Body', fontName='FreeSerif', fontSize=10.5, leading=17,
        textColor=TEXT_PRIMARY, spaceBefore=3, spaceAfter=6, alignment=TA_JUSTIFY,
        firstLineIndent=0
    )
    s['body_indent'] = ParagraphStyle(
        name='BodyIndent', fontName='FreeSerif', fontSize=10.5, leading=17,
        textColor=TEXT_PRIMARY, spaceBefore=3, spaceAfter=6, alignment=TA_JUSTIFY,
        leftIndent=18
    )
    s['bullet'] = ParagraphStyle(
        name='Bullet', fontName='FreeSerif', fontSize=10.5, leading=17,
        textColor=TEXT_PRIMARY, spaceBefore=2, spaceAfter=3, alignment=TA_LEFT,
        leftIndent=24, bulletIndent=12, bulletFontName='FreeSerif-Bold'
    )
    s['caption'] = ParagraphStyle(
        name='Caption', fontName='FreeSerif-Italic', fontSize=9, leading=13,
        textColor=TEXT_MUTED, spaceBefore=4, spaceAfter=8, alignment=TA_LEFT
    )
    s['table_header'] = ParagraphStyle(
        name='TH', fontName='FreeSerif-Bold', fontSize=9.5, leading=13,
        textColor=colors.white, alignment=TA_CENTER
    )
    s['table_cell'] = ParagraphStyle(
        name='TC', fontName='FreeSerif', fontSize=9, leading=13,
        textColor=TEXT_PRIMARY, alignment=TA_LEFT
    )
    s['table_cell_center'] = ParagraphStyle(
        name='TCC', fontName='FreeSerif', fontSize=9, leading=13,
        textColor=TEXT_PRIMARY, alignment=TA_CENTER
    )
    s['callout'] = ParagraphStyle(
        name='Callout', fontName='FreeSerif', fontSize=10.5, leading=17,
        textColor=ACCENT, spaceBefore=8, spaceAfter=8, alignment=TA_LEFT,
        leftIndent=18, borderWidth=0, borderPadding=0
    )
    s['kicker'] = ParagraphStyle(
        name='Kicker', fontName='FreeSerif', fontSize=10, leading=14,
        textColor=TEXT_MUTED, spaceBefore=2, spaceAfter=2, alignment=TA_LEFT
    )
    s['toc_h0'] = ParagraphStyle(
        name='TOCH0', fontName='FreeSerif-Bold', fontSize=13, leading=20,
        leftIndent=0, textColor=HEADER_FILL
    )
    s['toc_h1'] = ParagraphStyle(
        name='TOCH1', fontName='FreeSerif', fontSize=11, leading=18,
        leftIndent=20, textColor=TEXT_PRIMARY
    )
    return s

ST = make_styles()

# === TOC TEMPLATE ===
class TocDocTemplate(SimpleDocTemplate):
    def afterFlowable(self, flowable):
        if hasattr(flowable, 'bookmark_name'):
            level = getattr(flowable, 'bookmark_level', 0)
            text = getattr(flowable, 'bookmark_text', '')
            key = getattr(flowable, 'bookmark_key', '')
            self.notify('TOCEntry', (level, text, self.page, key))

def add_heading(text, style, level=0):
    key = f'h_{hashlib.md5(text.encode()).hexdigest()[:8]}'
    p = Paragraph(f'<a name="{key}"/>{text}', style)
    p.bookmark_name = key
    p.bookmark_level = level
    p.bookmark_text = text
    p.bookmark_key = key
    return p

def make_table(headers, rows, col_widths=None):
    """Create a styled table."""
    avail = W - 60*mm
    if col_widths is None:
        n = len(headers)
        col_widths = [avail / n] * n
    else:
        col_widths = [w * avail for w in col_widths]

    header_row = [Paragraph(h, ST['table_header']) for h in headers]
    data = [header_row]
    for row in rows:
        data.append([Paragraph(str(c), ST['table_cell']) if not isinstance(c, Paragraph) else c for c in row])

    t = Table(data, colWidths=col_widths, repeatRows=1)
    style_cmds = [
        ('BACKGROUND', (0, 0), (-1, 0), HEADER_FILL),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('FONTNAME', (0, 0), (-1, 0), 'FreeSerif-Bold'),
        ('FONTSIZE', (0, 0), (-1, 0), 9.5),
        ('BOTTOMPADDING', (0, 0), (-1, 0), 8),
        ('TOPPADDING', (0, 0), (-1, 0), 8),
        ('GRID', (0, 0), (-1, -1), 0.5, BORDER),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('LEFTPADDING', (0, 0), (-1, -1), 6),
        ('RIGHTPADDING', (0, 0), (-1, -1), 6),
        ('TOPPADDING', (0, 1), (-1, -1), 5),
        ('BOTTOMPADDING', (0, 1), (-1, -1), 5),
    ]
    for i in range(1, len(data)):
        if i % 2 == 0:
            style_cmds.append(('BACKGROUND', (0, i), (-1, i), TABLE_STRIPE))
        else:
            style_cmds.append(('BACKGROUND', (0, i), (-1, i), colors.white))
    t.setStyle(TableStyle(style_cmds))
    return t

def hr():
    return HRFlowable(width="100%", thickness=0.5, color=BORDER, spaceBefore=6, spaceAfter=6)

def sp(pts=8):
    return Spacer(1, pts)

# =====================================================
# CONTENT
# =====================================================

def build_content():
    story = []

    # ---- CHAPTER 1 ----
    story.append(add_heading('<b>1. Introduction et methodologie</b>', ST['h1'], level=0))
    story.append(sp(6))

    story.append(Paragraph(
        "Le marche des outils de detection et d2019humanisation de textes generes par intelligence artificielle "
        "a connu une croissance exponentielle depuis le lancement de ChatGPT fin 2022. Face a cette proliferation, "
        "un nombre croissant de solutions commerciales et academiques se positionnent sur deux segments distincts "
        "mais complementaires : la detection de contenu IA (identifier si un texte a ete produit par un modele "
        "de langage) et l’humanisation de texte (transformer un texte genere par IA pour qu2019il resesemble davantage "
        "a une ecriture humaine naturelle). Ce benchmark a pour objectif d’etablir une comparaison exhaustive entre "
        "UnRobot et les principaux acteurs du marche, tant du cote des detecteurs que des humanisateurs.",
        ST['body']
    ))

    story.append(Paragraph(
        "UnRobot se distingue fondamentalement de la quasi-totalite de ses concurrents par son architecture "
        "entierement client-side, fonctionnant a 100 % hors ligne, sans aucun appel API externe. Cette approche "
        "garantit une confidentialite absolue des donnees traitees, un temps de reponse quasi-instantane et "
        "une independance totale vis-a-vis des serveurs distants. Le systeme integre deux moteurs complementaires : "
        "l’AI Writing Pattern Analyzer (AWPA), un analyseur en 10 modules couvrant la perplexite, la burstiness, "
        "la structure, les connecteurs, le vocabulaire generique, la repetition semantique, la personnalisation, "
        "la detection de paraphrase, l’empreinte stylistique et le rapport explicable ; et le Humanization Engine, "
        "dotE de plus de 80 regles de transformation regex reparties en 5 modes et 3 niveaux d’intensite.",
        ST['body']
    ))

    story.append(add_heading('<b>1.1 Methodologie de comparaison</b>', ST['h2'], level=1))

    story.append(Paragraph(
        "Ce benchmark s’appuie sur une analyse multi-criteres structuree autour de huit dimensions cles : "
        "la precision de detection, le modele economique (gratuit/payant), le respect de la vie privee "
        "(traitement local vs cloud), l’etendue fonctionnelle (nombre de modules d2019analyse, capacites "
        "d2019humanisation), la couverture linguistique (langues supportees), l’integrabilite technique "
        "(API, plugins, LMS), l’experience utilisateur (interface, rapport de sortie) et la transparence "
        "du systeme (explicabilite des resultats, scores detailles). Les donnees ont ete collectees "
        "via des recherches web approfondies, l2019analyse des documentations officielles de chaque outil, "
        "des evaluations independantes publiees par des institutions academiques et des retours utilisateurs "
        "sur les plateformes d’avis. Chaque outil a ete evalue sur la base de ses fonctionnalites declarees, "
        "de ses performances publiees et de ses limites reconnues.",
        ST['body']
    ))

    story.append(Paragraph(
        "Les concurrents analyses ont ete repartis en deux categories distinctes. La premiere regroupe "
        "les outils de detection pure (Turnitin, GPTZero, Copyleaks, Winston AI, Originality.ai, Compilatio "
        "Magister+, ZeroGPT, Pangram) qui se concentrent sur l’identification du contenu genere par IA. "
        "La seconde categorie rassemble les outils d2019humanisation (StealthWriter, Undetectable AI, QuillBot "
        "Humanizer, BypassGPT, Humbot, WriteHuman) qui transforment les textes IA pour echapper aux detecteurs. "
        "Cette distinction est essentielle car la plupart des concurrents ne couvrent qu’un seul de ces deux "
        "segments, tandis qu’UnRobot propose les deux de maniere integree et entierement locale.",
        ST['body']
    ))

    # ---- CHAPTER 2 ----
    story.append(sp(10))
    story.append(add_heading('<b>2. UnRobot : presentation fonctionnelle</b>', ST['h1'], level=0))
    story.append(sp(6))

    story.append(Paragraph(
        "UnRobot est un moteur d2019analyse et d2019humanisation de texte deconcentre, deploye sous forme "
        "d’application web Next.js hebergee sur Vercel. Son architecture technique repose sur un traitement "
        "100 % client-side dans le navigateur de l2019utilisateur, ce qui signifie qu2019aucune donnee textuelle "
        "n2019est jamais transmise a un serveur externe. Cette caracteristique constitue un avantage competitif "
        "majeur dans un contexte ou les preoccupations de confidentialite et de protection des donnees "
        "personnelles sont au coeur des debats sur l’utilisation de l’IA generative dans les milieux "
        "academiques et professionnels.",
        ST['body']
    ))

    story.append(add_heading('<b>2.1 AWPA : les 10 modules d2019analyse</b>', ST['h2'], level=1))

    story.append(Paragraph(
        "Le moteur AWPA (AI Writing Pattern Analyzer) constitue le coeur analytique d’UnRobot. Il deploie "
        "dix modules independants mais complementaires qui analysent le texte sous differents angles pour "
        "produire un score probabiliste de generation IA. Le Module 1 (Perplexite) mesure la previsibilite "
        "linguistique du texte en calculant la probabilite moyenne des sequences, la diversite des choix "
        "lexicaux et la frequence des formulations communes via le Type-Token Ratio et l2019analyse de n-grammes. "
        "Le Module 2 (Burstiness) evalue les variations naturelles du style humain en mesurant l’ecart-type "
        "des longueurs de phrases et de paragraphes, un rythme uniforme etant caracteristique de l’IA.",
        ST['body']
    ))

    story.append(Paragraph(
        "Le Module 3 (Structure) identifie les schemas trop reguliers tels que les plans rigides en trois "
        "parties (Introduction/Developpement/Conclusion), les transitions artificielles (Premierement/Deuxiemement/"
        "Enfin) et la symetrie excessive. Le Module 4 (Connecteurs) detecte une densite anormale de connecteurs "
        "logiques pondEres a l’aide d2019une base de 18 entrEes bilingues (FR+EN). Le Module 5 (Vocabulaire "
        "generique) repere les expressions passe-partout typiques de l’IA au moyen d2019un dictionnaire de 36 "
        "phrases ponderees de 1 a 3 selon leur niveau de risque. Le Module 6 (Repetition semantique) detecte "
        "les phrases qui repetent la meme idee en utilisant le chevauchement de bigrammes comme proxy local. "
        "Le Module 7 (Personnalisation) mesure l2019absence de marqueurs personnels et de contexte concret. "
        "Le Module 8 (Paraphrase IA) identifie les reformulations artificielles et l’inflation verbale. "
        "Le Module 9 (Style Fingerprint) cree une empreinte stylistique multidimensionnelle en 6 dimensions. "
        "Enfin, le Module 10 (Rapport explicable) produit un rapport detaille avec des explications par "
        "section, des niveaux de gravite et des recommandations d’amelioration.",
        ST['body']
    ))

    story.append(add_heading('<b>2.2 Humanization Engine</b>', ST['h2'], level=1))

    story.append(Paragraph(
        "Le moteur d2019humanisation d’UnRobot utilise plus de 80 regles de transformation regex pour modifier "
        "les textes identEes comme artificiels. Il propose cinq modes de rEecriture (naturel, professionnel, "
        "academique, expert, personnel) et trois niveaux d’intensite (light, moderate, aggressive), permettant "
        "a l2019utilisateur de controler finement le degre de transformation applique. Contrairement aux humanisateurs "
        "cloud qui reposent sur des appels API a des modeles de langage (generant ainsi des couts recurrents et "
        "une dependance reseau), le moteur d’UnRobot opere entierement en local par substitutions pattern-basees, "
        "garantissant une vitesse d’execution quasi-instantanee et une reproductibilite deterministe des resultats.",
        ST['body']
    ))

    story.append(add_heading('<b>2.3 Architecture et contraintes techniques</b>', ST['h2'], level=1))

    story.append(make_table(
        ['Contrainte', 'Statut', 'Detail'],
        [
            ['Fonctionner offline', 'ImplementE', '100 % client-side, aucun appel rEseau'],
            ['ModularitE', 'ImplementE', 'Modules sEparEs dans src/lib/'],
            ['Remplacement du modEle NLP', 'ImplementE', 'ML model swappable via ONNX'],
            ['API interne simple', 'ImplementE', 'analyzeText() + humanizeText()'],
            ['REsultats reproductibles', 'ImplementE', 'DEterministe, pas de randomisation'],
            ['Multi-langue (FR+EN)', 'ImplementE', 'Patterns et phrases bilingues'],
        ],
        col_widths=[0.30, 0.15, 0.55]
    ))
    story.append(Paragraph("Tableau 1 : Contraintes techniques d’UnRobot et statut d’implEmEntation", ST['caption']))

    # ---- CHAPTER 3 ----
    story.append(sp(10))
    story.append(add_heading('<b>3. Analyse des detecteurs IA</b>', ST['h1'], level=0))
    story.append(sp(6))

    story.append(Paragraph(
        "Cette section presente une analyse detaillee de huit outils de detection de contenu IA parmi les plus "
        "utilises sur le marche. Chaque outil est Evalue selon ses fonctionnalites de detection, son modele "
        "economique, ses performances declarees et ses limitations identifiEes par des evaluations independantes.",
        ST['body']
    ))

    # --- Turnitin ---
    story.append(add_heading('<b>3.1 Turnitin</b>', ST['h2'], level=1))
    story.append(Paragraph(
        "Turnitin est l2019acteur historique et dominant du marche de la dEtection de plagiat dans l’enseignement "
        "supErieur, avec un module de dEtection IA ajoutE en 2023. Sa force principale rEside dans son intEgration "
        "profonde avec les environnements numEriques de travail (Moodle, Canvas, Blackboard) et sa base de donnEes "
        "massive de travaux Etudiants. Turnitin prEtend une prEcision de 98 % en dEtection IA avec un taux de faux "
        "positifs infErieur a 1 %, mais ce chiffre est contestE par des Etudes indEpendantes qui rapportent des taux "
        "de faux positifs pouvant atteindre 15 a 23 points de pourcentage au-dessus des chiffres officiel. "
        "Le systeme est exclusivement rEservE aux Etablissements d’enseignement via des contrats annuels, avec des "
        "coUts variant de 3 a 5 dollars par Etudiant et par an pour le module IA, en plus de l’abonnement principal "
        "de plagiat pouvant dEpasser 10 000 dollars par an pour les grandes universitEs.",
        ST['body']
    ))
    story.append(Paragraph(
        "Les limitations majeures de Turnitin incluent l2019absence totale de fonctionnalitE d2019humanisation, "
        "l’impossibilitE pour les particuliers d’y accEder directement, un traitement intEgralement cloud qui "
        "requiert l’envoi des documents sur des serveurs distants, et une opacitE relative sur les critEres "
        "exacts utilisEs pour le scoring IA. De plus, le systEme ne produit qu’un pourcentage global de "
        "probabilitE IA sans explication dEtaillEe par section, ce qui limite l’utilitE pEdagogique du rapport.",
        ST['body']
    ))

    # --- GPTZero ---
    story.append(add_heading('<b>3.2 GPTZero</b>', ST['h2'], level=1))
    story.append(Paragraph(
        "GPTZero s2019est imposE comme la rEfErence grand public pour la dEtection de texte IA. DEveloppE initialement "
        "par un Etudiant de Princeton, il est aujourd’hui utilisE par des milliers d2019Etablissements Educatifs et "
        "revendique un taux de prEcision de 99 % validE par des laboratoires universitaires. Le systEme propose "
        "une analyse multi-couches (perplexitE, burstiness, cohErence) et un mode de scan avancE qui fournit "
        "des rEsultats par page pour les documents longs. GPTZero offre un plan gratuit limitE a 10 000 mots par "
        "mois, tandis que les plans payants s’Etendent de 10 a 46 dollars par mois selon les fonctionnalitEs.",
        ST['body']
    ))
    story.append(Paragraph(
        "MalgrE ses qualitEs, GPTZero prEsente plusieurs limitations. Son modEle repose entiErement sur un "
        "traitement cloud nEcessitant une connexion internet permanente. Les rEsultats du plan gratuit sont "
        "souvent limitEs et ne permettent pas un usage intensif. L’outil ne propose aucune capacitE d2019humanisation "
        "intEgrEe. Enfin, des evaluations indEpendantes ont montrE que sa prEcision rEelle varie considEablement "
        "selon le modEle de langage dEtectE (90 % pour GPT-3.5 mais seulement 70 % pour GPT-4) et les langues "
        "autres que l’anglais sont moins bien supportEes.",
        ST['body']
    ))

    # --- Compilatio Magister+ ---
    story.append(add_heading('<b>3.3 Compilatio Magister+</b>', ST['h2'], level=1))
    story.append(Paragraph(
        "Compilatio Magister+ est une solution franco-europEenne spEcialisEe dans la dEtection de plagiat "
        "et de contenu IA, principalement destinEe au marchE de l’enseignement supErieur francophone. Le module "
        "Magister+ ajoute a la dEtection classique de similaritEs une couche de dEtection IA avec des performances "
        "dEclarEes de 94 a 99 % de fiabilitE sur les contenus acadEmiques. Compilatio se distingue par son "
        "programme pEdagogique complet incluant des ressources de prEvention du plagiat, un support institutionnel "
        "et des intEgrations avec les plateformes LMS courantes (Moodle, etc.). Les langues supportEes comprennent "
        "le francais, l’anglais et l’espagnol, avec une attention particuliEre portEe aux spEcificitEs "
        "linguistiques francophones, un atout majeur sur le marchE europEen.",
        ST['body']
    ))
    story.append(Paragraph(
        "Les points faibles de Compilatio incluent un modEle Economique rEservE aux Etablissements avec une "
        "tarification sur devis qui peut s’Elever a plusieurs milliers d’euros par an, l2019absence de fonctionnalitE "
        "d2019humanisation, un traitement cloud qui ne garantit pas une confidentialitE totale, et un pErimEtre "
        "d2019analyse limitE a la dEtection (pas de rapport dEtaillE par module comme le propose AWPA). "
        "Par ailleurs, des retours d2019Etudiants sur les forums signalent des cas de faux positifs, notamment "
        "sur des textes acadEmiques rEdigEs dans un style formel.",
        ST['body']
    ))

    # --- Copyleaks ---
    story.append(add_heading('<b>3.4 Copyleaks</b>', ST['h2'], level=1))
    story.append(Paragraph(
        "Copyleaks est reconnu comme l2019un des outils les plus polyvalents du marchE, combinant dEtection de "
        "plagiat et dEtection de contenu IA avec une prEcision revendiquEe de plus de 99 %. Son atout principal "
        "rEside dans sa capacitE a dEtecter le contenu IA mEme lorsqu2019il est mElE avec du texte humain, une "
        "fonctionnalitE que peu de concurrents offrent de maniEre fiable. Copyleaks intEgre des fonctionnalitEs "
        "de vErification de code source (dEtection de code gEnErE par des outils comme GitHub Copilot) et propose "
        "une API REST pour l’intEgration dans des workflows automatisEs. Les tarifs dEbuent a 13,99 dollars par "
        "mois pour le plan personnel et peuvent atteindre des montants significatifs pour les licences institutionnelles.",
        ST['body']
    ))
    story.append(Paragraph(
        "Les limitations de Copyleaks incluent un fonctionnement 100 % cloud sans option offline, l2019absence "
        "de capacitE d2019humanisation, et des rEsultats qui, selon une Etude de ZDNET publiEe en 2025, montrent "
        "une prEcision rEelle plus proche de 80 % que des 99 % revendiquEs. L’outil propose 5 crEdits gratuits "
        "a l’essai, ce qui reste insuffisant pour un usage rEgulier. Sa force principale, la dEtection de "
        "contenu mixte (IA + humain), est contrebalancEe par un coUt eleve pour les Etablissements nEcessitant "
        "des volumes importants d2019analyse.",
        ST['body']
    ))

    # --- Winston AI ---
    story.append(add_heading('<b>3.5 Winston AI</b>', ST['h2'], level=1))
    story.append(Paragraph(
        "Winston AI se positionne comme l2019outil de rEfErence pour la dEtection de contenu IA dans les milieux "
        "professionnels et acadEmiques, avec une prEcision revendiquEe de 99,98 %. Il se distingue par une "
        "interface utilisateur particuliErement soignEe et des rapports dEtaillEs avec mise en Evidence "
        "des phrases suspectes. Winston AI prend en charge plusieurs langues et offre une fonctionnalitE de "
        "dEtection de plagiat intEgrEe. Le tarif dEbutE a 10 dollars par mois pour le plan Essentiel et "
        "s’Etend a 24 dollars pour le plan AvancE. L’outil propose Egalement une API pour les dEveloppeurs "
        "et une intEgration directe dans certains environnements de travail.",
        ST['body']
    ))
    story.append(Paragraph(
        "Cependant, Winston AI partage les limitations communes a la plupart des outils cloud : dEpendance "
        "rEseau obligatoire, aucune capacitE d2019humanisation, et une transparence limitEe sur les mEthodes "
        "exactes de dEtection. Le plan gratuit est quasiment inexistant (quelques scans d’essai uniquement), "
        "ce qui rend l’Evaluation approfondie difficile pour les utilisateurs potentiels. Comme ses concurrents, "
        "Winston AI ne fournit pas d2019analyse modulaire dEtaillEe comparable au systEme AWPA d’UnRobot.",
        ST['body']
    ))

    # --- Originality.ai ---
    story.append(add_heading('<b>3.6 Originality.ai</b>', ST['h2'], level=1))
    story.append(Paragraph(
        "Originality.ai se spEcialise dans la dEtection de contenu IA gEnErE par ChatGPT, Claude et Gemini, "
        "avec un accent particulier sur les besoins des crEateurs de contenu et des Equipes SEO. L’outil "
        "propose une dEtection de plagiat intEgrEe et un systeme de scan par lot pour traiter de grands "
        "volumes de contenu. Son modEle Economique est base sur un systEme de crEdits (30 dollars pour "
        "3 000 crEdits de scan), ce qui permet un paiement a l’usage sans engagement mensuel. Originality.ai "
        "revendique une prEcision EleveE, mais les Evaluations indEpendantes de Pangram et d2019autres observateurs "
        "montrent des rEsultats variables selon le modEle de langage et la longueur du texte.",
        ST['body']
    ))

    # --- Others ---
    story.append(add_heading('<b>3.7 ZeroGPT et Pangram</b>', ST['h2'], level=1))
    story.append(Paragraph(
        "ZeroGPT est un dEtecteur IA gratuit qui attire les utilisateurs par son accessibilitE financiEre, "
        "mais sa fiabilitE est sErieusement remise en question. L’UniversitE de Chicago le qualifie de "
        "outil profondEmEnt problEmatique en raison de ses taux ElevEs de faux positifs et de ses rEsultats "
        "incohErents. Son interface est simple mais le manque de transparence sur les mEthodes utilisEes "
        "et l2019absence de rapport dEtaillE en font un outil peu fiable pour un usage sErieux.",
        ST['body']
    ))
    story.append(Paragraph(
        "Pangram, quant a lui, se distingue par sa dEmarche d2019Evaluation indEpendante. La plateforme a testE "
        "30 outils de dEtection IA et publie rEguliErement des comparatifs dEtaillEs sur la prEcision, la "
        "vitesse et les taux de faux positifs. Pangram offre Egalement son propre moteur de dEtection, "
        "mais son positionnement principal reste celui d2019un observateur critique du marchE plutOt que d2019un "
        "outil de production grand public. Ses analyses constituent une source prEcieuse pourEvaluer "
        "objectivement les performances des diffErents acteurs du secteur.",
        ST['body']
    ))

    # ---- CHAPTER 4 ----
    story.append(sp(10))
    story.append(add_heading('<b>4. Analyse des humanisateurs IA</b>', ST['h1'], level=0))
    story.append(sp(6))

    story.append(Paragraph(
        "Les outils d2019humanisation representent un segment en pleine expansion qui rEpond a une demande "
        "croissante d2019utilisateurs cherchant a transformer leurs textes gEnErEs par IA en contenus "
        "apparemment rEdigEs par des humains. Contrairement aux dEtecteurs qui analysent le texte, les "
        "humanisateurs modifient activement le contenu en rEEcrivant des passages, en variant la syntaxe, "
        "en remplaEant le vocabulaire et en ajustant le style. Ce segment est particulierrement controversE "
        "car il pose des questions Ethiques fondamentales sur l’intEgritE acadEmique et la transparence.",
        ST['body']
    ))

    # --- StealthWriter ---
    story.append(add_heading('<b>4.1 StealthWriter et StealthGPT</b>', ST['h2'], level=1))
    story.append(Paragraph(
        "StealthWriter propose de transformer le contenu IA en texte naturel qui semble Ecrit par un humain, "
        "avec un plan gratuit sans carte de crEdit requise. L’outil utilise des techniques de rEEcriture "
        "avancEes qui modifient la structure des phrases, le vocabulaire et le style pour Echapper aux "
        "dEtecteurs IA les plus courants. Son modEle freemium permet aux utilisateurs de tester le service "
        "avant de s’engager dans un abonnement payant. StealthGPT, un produit apparentE, adopte une approche "
        "similaire en se concentrant sur la suppression des modEles d2019Ecriture dEcelables et la gEnEration "
        "de contenu humanisE de maniEre instantanEe.",
        ST['body']
    ))
    story.append(Paragraph(
        "Les deux outils partagent les mEmes limitations structurelles : dEpendance totale a des API cloud "
        "(gEnEralement GPT-4 ou Claude) pour la rEEcriture, coUts rEcurrents liEs aux appels de modEle, "
        "aucune capacitE de dEtection intEgrEe (l2019utilisateur doit utiliser un outil sEparE pour vErifier "
        "si le texte rEEcrit passe les dEtecteurs), et une opacitE sur les mEthodes exactes de transformation. "
        "De plus, la qualitE de la rEEcriture varie considErablement selon la complexitE du texte source "
        "et le domaine technique concernE, avec des pertes de sens frEquentes sur les contenus spEcialisEs.",
        ST['body']
    ))

    # --- Undetectable AI ---
    story.append(add_heading('<b>4.2 Undetectable AI</b>', ST['h2'], level=1))
    story.append(Paragraph(
        "Undetectable AI est l2019un des outils d2019humanisation les plus connus du marchE, proposant un systEme "
        "de rEEcriture qui vise a rendre le contenu IA indEtectable par les principaux dEtecteurs du marchE. "
        "L’outil combine une interface de dEtection avec des capacitEs de rEEcriture, permettant aux "
        "utilisateurs de vErifier en temps rEel si le texte transformE passe les tests. Le modEle Economique "
        "est attractive avec des prix dEbUtant a 5 dollars pour 10 000 mots, ce qui en fait l2019une des "
        "options les plus abordables du segment. Undetectable AI cible principalement les rEdacteurs web, "
        "les blogueurs et les Etudiants cherchant a adapter du contenu gEnErE par IA.",
        ST['body']
    ))

    # --- QuillBot ---
    story.append(add_heading('<b>4.3 QuillBot Humanizer</b>', ST['h2'], level=1))
    story.append(Paragraph(
        "QuillBot, dEja bien Etabli comme outil de paraphrase, a EtEndu son offre avec un module de "
        "humanisation IA. Sa force rEside dans l’EcOsystEme existant de QuillBot qui inclut un correcteur "
        "grammatical, un summarizer et un paraphraseur, offrant ainsi une suite complEte d2019outils de rEEcriture. "
        "Le module d2019humanisation est conEu pour rendre le contenu gEnErE par ChatGPT, Claude et Gemini plus "
        "naturel et engageant. QuillBot bEnEficie d2019une base d2019utilisateurs massive et d2019une interface "
        " utilisateur polie qui facilite l’adoption par les non-techniciens.",
        ST['body']
    ))
    story.append(Paragraph(
        "Cependant, le module d2019humanisation de QuillBot partage les limitations inhErentes au traitement "
        "cloud : dEpendance rEseau, coUts d’abonnement pour les fonctionnalitEs avancEes, et une qualitE "
        "de rEEcriture qui reste tributaire des modEles de langage sous-jacents. Les evaluations d2019utilisateurs "
        "montrent que le texte humanisE atteint gEnEralement 80 a 85 % de score humain, laissant une marge "
        "de dEtection non nEgligeable pour les outils les plus performants comme GPTZero ou Winston AI.",
        ST['body']
    ))

    # --- BypassGPT, Humbot, WriteHuman ---
    story.append(add_heading('<b>4.4 BypassGPT, Humbot et WriteHuman</b>', ST['h2'], level=1))
    story.append(Paragraph(
        "BypassGPT se positionne comme un outil spEcialisE dans le contournement des dEtecteurs IA les plus "
        "avancEs du marchE. Son approche repose sur des algorithmes de rEEcriture sophistiquEs qui modifient "
        "la structure syntaxique et le vocabulaire tout en prEservant le sens original. L’outil propose un "
        "dEtecteur IA gratuit intEgrE et des capacitEs de rEEcriture payantes, crEant un EcosystEme complet "
        "dEtection-humanisation en une seule interface. Cependant, comme tous les outils cloud-based, il "
        "nEcessite une connexion internet permanente et ne garantit pas la confidentialitE des donnEes.",
        ST['body']
    ))
    story.append(Paragraph(
        "Humbot adopte une approche diffErente en se prEsentant comme un assistant d’Etude et d2019Ecriture "
        "tout-en-un, intEgrant des capacitEs d2019humanisation dans une suite plus large d2019outils pEdagogiques. "
        "WriteHuman, quant a lui, se concentre exclusivement sur l’humanisation de texte IA en ciblant "
        "spEcifiquement les dEtecteurs Copyleaks, ZeroGPT et GPTZero. Ces trois outils partagent les mEmes "
        "contraintes fondamentales : dEpendance API, absence de transparence sur les mEthodes, coUts rEcurrents "
        "et aucune analyse modulaire du texte source comparable au systEme AWPA.",
        ST['body']
    ))

    # ---- CHAPTER 5 ----
    story.append(sp(10))
    story.append(add_heading('<b>5. Tableau comparatif synthEtique</b>', ST['h1'], level=0))
    story.append(sp(6))

    story.append(Paragraph(
        "Le tableau ci-dessous prEsente une vue d’ensemble comparative des principales fonctionnalitEs "
        "offertes par chaque outil. Les critEres retenus couvrent les dimensions les plus discriminantes "
        "pour un utilisateur cherchant a Evaluer les alternatives disponibles sur le marchE. Cette synthEse "
        "permet d’identifier rapidement les forces et faiblesses de chaque solution par rapport aux besoins "
        "spEcifiques de dEtection et d2019humanisation.",
        ST['body']
    ))

    comp_headers = ['CritEre', 'UnRobot', 'Turnitin', 'GPTZero', 'Compilatio', 'Copyleaks', 'Winston AI']

    def cell_check(val):
        color = '#4d835f' if val else '#93544f'
        label = 'Oui' if val else 'Non'
        return Paragraph(f'<font color="{color}"><b>{label}</b></font>', ST['table_cell_center'])

    comp_rows = [
        ['Detection IA', cell_check(True), cell_check(True), cell_check(True), cell_check(True), cell_check(True), cell_check(True)],
        ['Humanisation', cell_check(True), cell_check(False), cell_check(False), cell_check(False), cell_check(False), cell_check(False)],
        ['100 % offline', cell_check(True), cell_check(False), cell_check(False), cell_check(False), cell_check(False), cell_check(False)],
        ['Gratuit', cell_check(True), cell_check(False), 'Partiel', cell_check(False), '5 crEdits', cell_check(False)],
        ['Open source', cell_check(True), cell_check(False), cell_check(False), cell_check(False), cell_check(False), cell_check(False)],
        ['Multi-langue FR+EN', cell_check(True), 'EN principal', 'EN + FR', 'FR + EN + ES', 'Multi', 'Multi'],
        ['Rapport explicatif', cell_check(True), 'Basique', 'DEtaillE', 'Basique', 'DEtaillE', 'DEtaillE'],
        ['Analyse modulaire (10+)', cell_check(True), cell_check(False), cell_check(False), cell_check(False), cell_check(False), cell_check(False)],
        ['Sans appel API', cell_check(True), cell_check(False), cell_check(False), cell_check(False), cell_check(False), cell_check(False)],
        ['ConfidentialitE totale', cell_check(True), cell_check(False), cell_check(False), cell_check(False), cell_check(False), cell_check(False)],
        ['Modes de rEecriture', '5 modes', '-', '-', '-', '-', '-'],
        ['Niveaux intensitE', '3 niveaux', '-', '-', '-', '-', '-'],
    ]

    story.append(make_table(comp_headers, comp_rows, col_widths=[0.20, 0.14, 0.14, 0.14, 0.14, 0.12, 0.12]))
    story.append(Paragraph("Tableau 2 : Comparaison fonctionnelle des principaux outils de dEtection et humanisation IA", ST['caption']))

    story.append(sp(12))
    story.append(Paragraph(
        "Ce tableau met en Evidence un avantage structurel majeur d’UnRobot : la seule solution du marchE "
        "a proposer simultanEment la dEtection et l’humanisation dans un environnement 100 % offline, "
        "open source et gratuit. Aucun des concurrents listEs ne combine ces quatre attributs. Turnitin, "
        "GPTZero, Compilatio, Copyleaks et Winston AI ne proposent que la dEtection, en mode cloud et "
        "souvent payant. Les humanisateurs (StealthWriter, Undetectable AI, QuillBot, BypassGPT, Humbot, "
        "WriteHuman) ne proposent que la rEEcriture, Egalement en mode cloud et payant.",
        ST['body']
    ))

    # ---- CHAPTER 6 ----
    story.append(sp(10))
    story.append(add_heading('<b>6. Positionnement diffErentiel d’UnRobot</b>', ST['h1'], level=0))
    story.append(sp(6))

    story.append(add_heading('<b>6.1 Avantages concurrentiels uniques</b>', ST['h2'], level=1))

    story.append(Paragraph(
        "L’analyse comparative rEvEle quatre avantages concurrentiels fondamentaux d’UnRobot qui ne sont "
        "retrouvEs chez aucun concurrent individuel sur le marchE actuel. Le premier est l’intEgration "
        "complEte dEtection + humanisation. Alors que le marchE est divisE entre outils de dEtection d2019un "
        "cOtE et outils d2019humanisation de l’autre, UnRobot offre les deux fonctionnalitEs dans une interface "
        "unifiEe. Cette intEgration permet un workflow continu : analyser, identifier les problEmes, "
        "humaniser le texte, puis revErifier. Aucun concurrent ne propose ce cycle complet en une seule "
        "application, obligeant les utilisateurs a combiner manuellement plusieurs outils avec des transferts "
        "de donnEes entre plateformes.",
        ST['body']
    ))

    story.append(Paragraph(
        "Le deuxiEme avantage est la confidentialitE absolue garantie par le traitement 100 % client-side. "
        "Dans un contexte rEglementaire de plus en plus strict (RGPD en Europe, FERPA aux Etats-Unis), "
        "l’envoi de documents sensibles (mEmoires de fin d’Etudes, documents d’entreprise, contenus "
        "confidentiels) sur des serveurs cloud distants constitue un risque juridique et Ethique significatif. "
        "UnRobot Elimine totalement ce risque en traitant toutes les donnEes localement dans le navigateur, "
        "sans qu2019aucun octet ne quitte la machine de l2019utilisateur. Cette caractEristique est particuliErement "
        "prEcieuse pour les Etablissements d’enseignement soumis au RGPD et les entreprises traitant des "
        "donnEes sensibles.",
        ST['body']
    ))

    story.append(Paragraph(
        "Le troisiEme avantage est la transparence et l’explicabilitE du systEme AWPA. Contrairement aux "
        "boEtes noires algorithmiques utilisEes par la plupart des concurrents, UnRobot dEcompose son analyse "
        "en dix modules indEpendants, chacun produisant un score spEcifique avec des explications dEtaillEes, "
        "des exemples concrets et des recommandations d2019AmElioration. L’utilisateur ne reEoit pas seulement "
        "un score opaque mais comprend exactement pourquoi chaque partie du texte a EtE flaggEe. Cette approche "
        "pEdagogique est en phase avec les recommandations actuelles du monde acadEmique, qui insiste sur la "
        "nEcessitE de fournir des retours constructifs plutOt que des verdicts binaires.",
        ST['body']
    ))

    story.append(Paragraph(
        "Le quatriEme avantage est le coUt et l’accessibilitE. UnRobot est entiErement gratuit et open source, "
        "Eliminant toute barriEre financiEre a l’utilisation. A titre de comparaison, un Etablissement utilisant "
        "Turnitin avec le module IA paie entre 3 et 5 dollars par Etudiant et par an, GPTZero coUte jusqu2019a "
        "46 dollars par mois en version premium, et les humanisateurs comme Undetectable AI facturent 5 dollars "
        "pour 10 000 mots. Sur un usage intensif, ces coUts peuvent rapidement devenir prohibitifs, "
        "particuliErement pour les petits Etablissements et les utilisateurs individuels.",
        ST['body']
    ))

    story.append(add_heading('<b>6.2 Domaines d2019AmElioration identifiEs</b>', ST['h2'], level=1))

    story.append(Paragraph(
        "MalgrE ses avantages uniques, UnRobot prEsente des axes d2019AmElioration qui mEritent d’etre adressEs "
        "pour renforcer sa position concurrentielle. Le premier point concerne la validation empirique "
        "de la prEcision. Tandis que GPTZero et Turnitin publient des Etudes de benchmark avec des chiffres "
        "de prEcision, UnRobot ne dispose pas encore d2019Evaluations indEpendantes publiques sur de larges "
        "corpus. La mise en place d2019un protocole de test rigoureux, idEalement validE par des chercheurs "
        "universitaires, renforcerait considErablement la crEdibilitE du systEme auprEs des dEcideurs "
        "institutionnels.",
        ST['body']
    ))
    story.append(Paragraph(
        "Le deuxiEme point est l’intEgration LMS. Les concurrents comme Turnitin et Compilatio bEnEficient "
        "d’intEgrations profondes avec Moodle, Canvas et Blackboard, ce qui facilite leur adoption par les "
        "Etablissements d’enseignement. Le dEveloppement de plugins LMS ou d2019une API REST permettrait "
        "a UnRobot de penetrer ce marchE institutionnel. Le troisiEme point concerne la couverture linguistique. "
        "Bien que le systeme supporte dEja le francais et l’anglais, l’ajout de langues supplEmentaires "
        "(espagnol, allemand, arabe, chinois) Elargirait considErablement le marchE potentiel. Enfin, "
        "l2019absence de base de donnEes de comparaison (comme la base de documents Etudiants de Turnitin) "
        "limite la capacitE de dEtection de plagiat, une fonctionnalitE demandEe par de nombreux utilisateurs "
        "academiques.",
        ST['body']
    ))

    # ---- CHAPTER 7 ----
    story.append(sp(10))
    story.append(add_heading('<b>7. Conclusions et recommandations stratEgiques</b>', ST['h1'], level=0))
    story.append(sp(6))

    story.append(Paragraph(
        "Ce benchmark Exhaustif a mis en Evidence un fait fondamental : le marchE des outils de dEtection et "
        "d2019humanisation de texte IA est profondEment fragmentE entre dEtecteurs cloud payants d2019un cOtE et "
        "humanisateurs cloud payants de l’autre. Aucun acteur majeur ne propose actuellement une solution "
        "intEgrEe, offline, gratuite et open source. UnRobot occupe donc une position unique sur le marchE, "
        "avec un positionnement qui rEpond a des prEoccupations croissantes en matiEre de confidentialitE, "
        "de coUt et de transparence algorithmique. Le tableau comparatif a dEmontrE qu2019aucun concurrent "
        "ne combine les quatre attributs diffErenciants d’UnRobot (dEtection + humanisation, 100 % offline, "
        "gratuit/open source, rapport explicatif modulaire).",
        ST['body']
    ))

    story.append(Paragraph(
        "Pour consolider et Etendre cet avantage concurrentiel, plusieurs recommandations stratEgiques "
        "peuvent Etre formulEes. PremiErement, il est essentiel de conduire une campagne de validation "
        "scientifique du moteur AWPA en collaboration avec des laboratoires de recherche universitaires, "
        "en publiant des rEsultats de prEcision comparables a ceux de GPTZero et Turnitin. Deuxiemement, "
        "le dEveloppement d’intEgrations LMS (Moodle, Canvas) et d2019une API REST ouvrira le marchE "
        "institutionnel, actuellement dominE par Turnitin et Compilatio. TroisiEmement, l2019Elargissement "
        "de la couverture linguistique au-dela du binOme FR/EN est nEcessaire pour viser le marchE mondial. "
        "QuatriEmement, l’ajout d2019un module de dEtection de plagiat par comparaison de textes (sans base "
        "de donnEes externe, par hachage local) complEterait utilement l’offre. CinquiEmement, la mise "
        "en place d2019une extension navigateur (Chrome/Firefox) permettrait un usage plus fluide et une "
        "intEgration directe dans les workflows de rEdaction en ligne.",
        ST['body']
    ))

    story.append(Paragraph(
        "En conclusion, UnRobot dispose d2019un avantage structurel unique sur le marchE actuel. Sa proposition "
        "de valeur, fondEe sur la confidentialitE, la gratuitE, l’intEgration dEtection-humanisation et la "
        "transparence algorithmique, rEpond a des besoins rEels et croissants. Les concurrents EtudiEs, "
        "bien que plus Etablis et mieux financEs, souffrent de limitations fondamentales (cloud-only, "
        "coUts Eleves, opacitE, segmentation dEtection/humanisation) qui ouvrent un espace de diffErenciation "
        "significatif pour UnRobot. La clE du succEs rEside maintenant dans la validation empirique, "
        "l’intEgration institutionnelle et l2019Elargissement de la couverture linguistique pour transformer "
        "cet avantage technique en adoption de masse.",
        ST['body']
    ))

    return story


# === PAGE TEMPLATE ===
def page_template(canvas, doc):
    canvas.saveState()
    # Header line
    canvas.setStrokeColor(HEADER_FILL)
    canvas.setLineWidth(1.5)
    canvas.line(25*mm, H - 18*mm, W - 25*mm, H - 18*mm)
    # Footer
    canvas.setFont('FreeSerif', 8)
    canvas.setFillColor(TEXT_MUTED)
    canvas.drawString(25*mm, 12*mm, "Benchmark Concurrentiel UnRobot - Juillet 2025")
    canvas.drawRightString(W - 25*mm, 12*mm, f"Page {doc.page}")
    # Footer line
    canvas.setStrokeColor(BORDER)
    canvas.setLineWidth(0.5)
    canvas.line(25*mm, 16*mm, W - 25*mm, 16*mm)
    canvas.restoreState()

def cover_page_template(canvas, doc):
    pass  # No header/footer on cover


# === BUILD ===
def build():
    output_body = os.path.join(OUTPUT_DIR, "benchmark_unrobot_body.pdf")
    output_cover = os.path.join(OUTPUT_DIR, "benchmark_unrobot_cover.pdf")
    output_final = os.path.join(OUTPUT_DIR, "Benchmark_Concurrentiel_UnRobot.pdf")

    # --- BODY (with TOC) ---
    doc = TocDocTemplate(
        output_body, pagesize=A4,
        leftMargin=25*mm, rightMargin=25*mm,
        topMargin=25*mm, bottomMargin=22*mm
    )
    from reportlab.platypus.frames import Frame
    from reportlab.platypus.doctemplate import PageTemplate

    frame = Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id='body_frame')
    body_template = PageTemplate(id='body', frames=[frame], onPage=page_template)
    doc.addPageTemplates([body_template])

    story = []

    # TOC
    toc = TableOfContents()
    toc.levelStyles = [ST['toc_h0'], ST['toc_h1']]
    story.append(Paragraph('<b>Table des matiEres</b>', ST['h1']))
    story.append(sp(8))
    story.append(toc)
    story.append(PageBreak())

    # Content
    story.extend(build_content())

    doc.multiBuild(story)
    print(f"Body PDF generated: {output_body}")

    # --- COVER (HTML + Playwright) ---
    cover_html = os.path.join(OUTPUT_DIR, "benchmark_unrobot_cover.html")
    W_px, H_px = 793, 1122
    U = W_px * 0.05

    cover_content = f'''<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;900&family=Playfair+Display:ital,wght@0,400;0,700;0,900;1,400&display=swap" rel="stylesheet">
<style>
  @page {{ size: {W_px}px {H_px}px; margin: 0; }}
  * {{ margin: 0; padding: 0; box-sizing: border-box; }}
  html, body {{ width: {W_px}px; height: {H_px}px; background: #f1f1ef; }}
  .cover-page {{
    position: relative;
    width: {W_px}px;
    height: {H_px}px;
    overflow: hidden;
    border: none;
    outline: none;
  }}
  .cover-bg-layer {{
    position: absolute; inset: 0; overflow: hidden; z-index: 1;
  }}
  .cover-layer-2 {{
    position: absolute; inset: 0; z-index: 2;
  }}
  .cover-layer-3 {{
    position: absolute; inset: 0; z-index: 3;
    padding-left: {W_px * 0.12 + 48}px;
    padding-right: 40px;
  }}
  .grid {{
    position: absolute; inset: 0;
    background-image:
      linear-gradient(rgba(113,102,68,0.03) 1px, transparent 1px),
      linear-gradient(90deg, rgba(113,102,68,0.03) 1px, transparent 1px);
    background-size: 50px 50px;
  }}
  .anchor-line {{
    position: absolute;
    left: {W_px * 0.12}px;
    top: {H_px * 0.10}px;
    width: 6px;
    height: {H_px * 0.80}px;
    background: #716644;
    border-radius: 3px;
  }}
  .kicker {{
    position: absolute;
    top: {H_px * 0.15}px;
    left: {W_px * 0.12 + 48}px;
    font-family: 'Inter', sans-serif;
    font-size: 13px;
    font-weight: 400;
    letter-spacing: 3px;
    text-transform: uppercase;
    color: rgba(22,21,20,0.5);
  }}
  .hero-title {{
    position: absolute;
    top: {H_px * 0.30}px;
    left: {W_px * 0.12 + 48}px;
    right: 40px;
    font-family: 'Inter', sans-serif;
    font-size: 44px;
    font-weight: 900;
    line-height: 1.15;
    color: #161514;
  }}
  .summary {{
    position: absolute;
    top: {H_px * 0.52}px;
    left: {W_px * 0.12 + 48}px;
    right: 40px;
    font-family: 'Inter', sans-serif;
    font-size: 16px;
    font-weight: 400;
    line-height: 1.6;
    color: rgba(22,21,20,0.7);
    max-width: {W_px * 0.6}px;
  }}
  .meta {{
    position: absolute;
    top: {H_px * 0.75}px;
    left: {W_px * 0.12 + 48}px;
    font-family: 'Inter', sans-serif;
    font-size: 16px;
    font-weight: 400;
    color: rgba(22,21,20,0.6);
  }}
  .footer-line {{
    position: absolute;
    bottom: {H_px * 0.08}px;
    left: {W_px * 0.12 + 48}px;
    font-family: 'Inter', sans-serif;
    font-size: 11px;
    font-weight: 400;
    letter-spacing: 2px;
    text-transform: uppercase;
    color: rgba(22,21,20,0.35);
  }}
  .accent-block {{
    position: absolute;
    right: 0;
    top: {H_px * 0.35}px;
    width: {W_px * 0.15}px;
    height: 120px;
    background: #6a6041;
    border-radius: 4px 0 0 4px;
    opacity: 0.15;
  }}
  @media screen {{
    .cover-page {{ transform-origin: top left; }}
  }}
</style>
</head>
<body>
<div class="cover-page">
  <div class="cover-bg-layer">
    <div class="grid"></div>
    <div class="accent-block"></div>
  </div>
  <div class="cover-layer-2">
    <div class="anchor-line"></div>
  </div>
  <div class="cover-layer-3">
    <div class="kicker">Analyse Concurrentielle</div>
    <div class="hero-title">Benchmark<br>UnRobot vs<br>Marche IA</div>
    <div class="summary">
      Analyse comparative exhaustive d’UnRobot face aux principaux outils de detection et d2019humanisation de texte genere par intelligence artificielle. 14 outils evalues sur 8 dimensions cles.
    </div>
    <div class="meta">Juillet 2025</div>
    <div class="footer-line">Detection IA &middot; Humanisation &middot; Confidentialite</div>
  </div>
</div>
</body>
</html>'''

    with open(cover_html, 'w', encoding='utf-8') as f:
        f.write(cover_content)
    print(f"Cover HTML generated: {cover_html}")

    # Validate and render cover
    os.system(f'python3 "{PDF_SKILL_DIR}/scripts/poster_validate.py" check-html "{cover_html}"')
    os.system(f'node "{PDF_SKILL_DIR}/scripts/cover_validate.js" "{cover_html}"')
    os.system(f'node "{PDF_SKILL_DIR}/scripts/html2poster.js" "{cover_html}" --output "{output_cover}" --width {W_px}px')
    print(f"Cover PDF generated: {output_cover}")

    # Merge cover + body
    merger = pypdf.PdfWriter()
    merger.append(pypdf.PdfReader(output_cover))
    merger.append(pypdf.PdfReader(output_body))
    with open(output_final, 'wb') as f:
        merger.write(f)
    print(f"Final PDF generated: {output_final}")

    # Brand metadata
    os.system(f'python3 "{PDF_SKILL_DIR}/scripts/pdf.py" meta.brand "{output_final}"')

    # QA
    os.system(f'python3 "{PDF_SKILL_DIR}/scripts/pdf_qa.py" "{output_final}"')

    # Cleanup temp files
    for f in [output_body, output_cover, cover_html]:
        if os.path.exists(f):
            os.remove(f)

    return output_final


if __name__ == '__main__':
    result = build()
    print(f"\nDONE: {result}")