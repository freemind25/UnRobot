#!/usr/bin/env python3
"""
UnRobot Rapport Produit - PDF Generator
========================================
Generates a comprehensive French-language PDF report for UnRobot,
a 100% client-side AI text detection platform.

Workflow:
  1. Generate cover HTML (Template 01 - HUD Data Terminal)
  2. Render cover via html2poster.js -> cover.pdf
  3. Build body via ReportLab TocDocTemplate + multiBuild -> body.pdf
  4. Merge cover + body via pypdf -> final PDF
  5. Run pdf_qa.py preflight
"""

import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import traceback

# ─── Paths ───────────────────────────────────────────────────────────────────
PDF_SKILL_DIR = '/home/z/my-project/skills/pdf'
FONT_DIR = '/usr/share/fonts'
OUTPUT_DIR = '/home/z/my-project/download'
OUTPUT_PATH = os.path.join(OUTPUT_DIR, 'UnRobot_Rapport_Produit.pdf')
COVER_HTML = os.path.join(OUTPUT_DIR, 'cover_unrobot_product.html')
COVER_PDF = os.path.join(OUTPUT_DIR, 'cover_unrobot_product.pdf')
BODY_PDF = os.path.join(OUTPUT_DIR, 'body_unrobot_product.pdf')

# ─── Imports ─────────────────────────────────────────────────────────────────
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm, cm
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_RIGHT, TA_JUSTIFY
from reportlab.platypus import (
    Paragraph, Spacer, Table, TableStyle, PageBreak,
    KeepTogether, HRFlowable
)
from reportlab.platypus.tableofcontents import TableOfContents
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase.pdfmetrics import registerFontFamily
from reportlab.platypus import SimpleDocTemplate

PAGE_W, PAGE_H = A4
MARGIN_L = 54
MARGIN_R = 54
MARGIN_T = 54
MARGIN_B = 54
CONTENT_W = PAGE_W - MARGIN_L - MARGIN_R

# ─── Fonts ───────────────────────────────────────────────────────────────────
pdfmetrics.registerFont(TTFont('NotoSerifSC', f'{FONT_DIR}/truetype/noto-serif-sc/NotoSerifSC-Regular.ttf'))
pdfmetrics.registerFont(TTFont('NotoSerifSC-Bold', f'{FONT_DIR}/truetype/noto-serif-sc/NotoSerifSC-Bold.ttf'))
# NotoSansSC variable font not compatible with ReportLab TTFont; use NotoSerifSC for headings
# Tinos font files are corrupted; using Carlito as body font (clean metric-compatible Calibri substitute)
pdfmetrics.registerFont(TTFont('Carlito', f'{FONT_DIR}/truetype/english/Carlito-Regular.ttf'))
pdfmetrics.registerFont(TTFont('Carlito-Bold', f'{FONT_DIR}/truetype/english/Carlito-Bold.ttf'))
pdfmetrics.registerFont(TTFont('Carlito-Italic', f'{FONT_DIR}/truetype/english/Carlito-Italic.ttf'))
pdfmetrics.registerFont(TTFont('Carlito-BoldItalic', f'{FONT_DIR}/truetype/english/Carlito-BoldItalic.ttf'))
registerFontFamily('NotoSerifSC', normal='NotoSerifSC', bold='NotoSerifSC-Bold')
registerFontFamily('Carlito', normal='Carlito', bold='Carlito-Bold', italic='Carlito-Italic', boldItalic='Carlito-BoldItalic')
# NotoSansSC family skipped (variable font)

# ─── Palette (provided exact colors) ────────────────────────────────────────
PAGE_BG       = colors.HexColor('#f6f6f5')
SECTION_BG    = colors.HexColor('#eae9e7')
CARD_BG       = colors.HexColor('#e9e8e6')
TABLE_STRIPE  = colors.HexColor('#f3f3f1')
HEADER_FILL   = colors.HexColor('#655d44')
COVER_BLOCK   = colors.HexColor('#867c5e')
BORDER        = colors.HexColor('#cac2a9')
ICON          = colors.HexColor('#b3994b')
ACCENT        = colors.HexColor('#866f2c')
ACCENT_2      = colors.HexColor('#39a8cd')
TEXT_PRIMARY   = colors.HexColor('#151413')
TEXT_MUTED     = colors.HexColor('#7f7c75')
SEM_SUCCESS   = colors.HexColor('#4b9062')
SEM_WARNING   = colors.HexColor('#9a804b')
SEM_ERROR     = colors.HexColor('#974e47')
SEM_INFO      = colors.HexColor('#487199')

# ─── Styles ──────────────────────────────────────────────────────────────────
styles = getSampleStyleSheet()

sPartNum = ParagraphStyle('PartNum', fontName='NotoSerifSC-Bold', fontSize=13,
                           leading=18, textColor=ACCENT, spaceBefore=4, spaceAfter=0,
                           letterSpacing=2)
sH1 = ParagraphStyle('H1', fontName='NotoSerifSC-Bold', fontSize=22, leading=28,
                      textColor=TEXT_PRIMARY, spaceAfter=10, spaceBefore=20)
sH2 = ParagraphStyle('H2', fontName='NotoSerifSC-Bold', fontSize=15, leading=20,
                      textColor=HEADER_FILL, spaceAfter=8, spaceBefore=16)
sH3 = ParagraphStyle('H3', fontName='NotoSerifSC-Bold', fontSize=12.5, leading=17,
                      textColor=ACCENT, spaceAfter=6, spaceBefore=12)
sBody = ParagraphStyle('Body', fontName='Carlito', fontSize=10.5, leading=17,
                        textColor=TEXT_PRIMARY, alignment=TA_JUSTIFY,
                        spaceAfter=7, wordWrap='CJK')
sBodyLeft = ParagraphStyle('BodyLeft', fontName='Carlito', fontSize=10.5, leading=17,
                            textColor=TEXT_PRIMARY, alignment=TA_LEFT,
                            spaceAfter=7, wordWrap='CJK')
sBodyMuted = ParagraphStyle('BodyMuted', parent=sBody, textColor=TEXT_MUTED,
                             fontSize=10)
sBullet = ParagraphStyle('Bullet', parent=sBody, leftIndent=20,
                          bulletIndent=8, spaceBefore=2, spaceAfter=3)
sCaption = ParagraphStyle('Caption', fontName='Carlito-Italic', fontSize=9,
                           leading=13, textColor=TEXT_MUTED, spaceAfter=8,
                           spaceBefore=4)
sCallout = ParagraphStyle('Callout', fontName='Carlito-Italic', fontSize=11,
                           leading=17, textColor=ACCENT, leftIndent=18,
                           borderColor=ACCENT, borderWidth=0, borderPadding=4,
                           spaceBefore=8, spaceAfter=8)

# TOC styles
sTOC0 = ParagraphStyle('TOC0', fontName='NotoSerifSC-Bold', fontSize=12, leading=22,
                         textColor=HEADER_FILL, leftIndent=0, spaceBefore=6)
sTOC1 = ParagraphStyle('TOC1', fontName='Carlito', fontSize=10.5, leading=18,
                         textColor=TEXT_PRIMARY, leftIndent=20)

# Table cell styles
cell_style = ParagraphStyle('Cell', fontName='Carlito', fontSize=9, leading=13,
                             textColor=TEXT_PRIMARY, wordWrap='CJK')
cell_header = ParagraphStyle('CellH', fontName='NotoSerifSC-Bold', fontSize=9,
                              leading=13, textColor=colors.white, wordWrap='CJK')
cell_bold = ParagraphStyle('CellBd', fontName='Carlito-Bold', fontSize=9, leading=13,
                            textColor=TEXT_PRIMARY, wordWrap='CJK')

# ─── Helper functions ────────────────────────────────────────────────────────
def P(text, style=sBody):
    return Paragraph(text, style)

def PH(text):
    return Paragraph(text, cell_header)

def PC(text):
    return Paragraph(text, cell_style)

def PCB(text):
    return Paragraph(text, cell_bold)

def SP(h=6):
    return Spacer(1, h)

def HR():
    return HRFlowable(width='100%', thickness=0.5, color=BORDER,
                       spaceAfter=8, spaceBefore=8)

def make_table(data, col_widths=None, extra_cmds=None):
    if col_widths is None:
        n = len(data[0])
        col_widths = [CONTENT_W / n] * n
    t = Table(data, colWidths=col_widths, repeatRows=1)
    cmds = [
        ('BACKGROUND', (0, 0), (-1, 0), HEADER_FILL),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('TOPPADDING', (0, 0), (-1, -1), 5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
        ('LEFTPADDING', (0, 0), (-1, -1), 6),
        ('RIGHTPADDING', (0, 0), (-1, -1), 6),
        ('GRID', (0, 0), (-1, -1), 0.4, BORDER),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, TABLE_STRIPE]),
    ]
    if extra_cmds:
        cmds.extend(extra_cmds)
    t.setStyle(TableStyle(cmds))
    return t

def add_heading(text, style, level=0):
    key = f'h_{hashlib.md5(text.encode()).hexdigest()[:8]}'
    p = Paragraph(f'<a name="{key}"/>{text}', style)
    p.bookmark_name = key
    p.bookmark_level = level
    p.bookmark_text = text
    p.bookmark_key = key
    return p

def add_part(num, title, level=0):
    """Add a Part heading (Partie I, II, III)."""
    label = f'Partie {num} : {title}'
    return add_heading(label, sH1, level=level)

def add_section(title, level=1):
    return add_heading(title, sH2, level=level)

def add_subsection(title, level=2):
    return add_heading(title, sH3, level=level)

# ─── TocDocTemplate ─────────────────────────────────────────────────────────
class TocDocTemplate(SimpleDocTemplate):
    def afterFlowable(self, flowable):
        if hasattr(flowable, 'bookmark_name'):
            level = getattr(flowable, 'bookmark_level', 0)
            text = getattr(flowable, 'bookmark_text', '')
            key = getattr(flowable, 'bookmark_key', '')
            self.notify('TOCEntry', (level, text, self.page, key))

# ─── Page templates ─────────────────────────────────────────────────────────
def page_bg(canvas, doc):
    """Draw background, footer, and page number on each body page."""
    canvas.saveState()
    canvas.setFillColor(PAGE_BG)
    canvas.rect(0, 0, PAGE_W, PAGE_H, fill=1, stroke=0)
    # Footer line
    canvas.setStrokeColor(BORDER)
    canvas.setLineWidth(0.4)
    canvas.line(MARGIN_L, MARGIN_B - 12, PAGE_W - MARGIN_R, MARGIN_B - 12)
    # Page number
    canvas.setFont('Carlito', 8)
    canvas.setFillColor(TEXT_MUTED)
    canvas.drawCentredString(PAGE_W / 2, MARGIN_B - 24,
                              f'UnRobot -- Rapport Produit  |  Page {doc.page}')
    # Header subtle line
    canvas.line(MARGIN_L, PAGE_H - MARGIN_T + 8, PAGE_W - MARGIN_R, PAGE_H - MARGIN_T + 8)
    canvas.restoreState()


# ═══════════════════════════════════════════════════════════════════════════════
# COVER HTML GENERATION (Template 01 - HUD Data Terminal)
# ═══════════════════════════════════════════════════════════════════════════════

def generate_cover_html():
    """Generate Template 01 (HUD Data Terminal) cover HTML."""
    W = 794
    H = 1123
    U = round(W * 0.05)  # ~40px

    html = f'''<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>UnRobot - Rapport Produit</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;600;700;900&display=swap" rel="stylesheet">
<style>
@page {{ size: {W}px {H}px; margin: 0; }}
*, *::before, *::after {{ box-sizing: border-box; margin: 0; padding: 0; }}
html, body {{ width: {W}px; height: {H}px; background: #f6f6f5; font-family: 'Inter', sans-serif; }}

.cover-page {{
  position: relative;
  width: {W}px;
  height: {H}px;
  background: #f6f6f5;
  border: none;
  outline: none;
  box-shadow: none;
}}

/* Layer 1 - Background */
.cover-layer-1 {{
  position: absolute;
  inset: 0;
  overflow: hidden;
  z-index: 1;
}}

.grid-bg {{
  width: 100%;
  height: 100%;
  background-image:
    linear-gradient(rgba(101,93,68,0.04) 1px, transparent 1px),
    linear-gradient(90deg, rgba(101,93,68,0.04) 1px, transparent 1px);
  background-size: 50px 50px;
}}

/* Layer 2 - Structure */
.cover-layer-2 {{
  position: absolute;
  inset: 0;
  z-index: 2;
}}

.anchor-line {{
  position: absolute;
  left: {round(W * 0.12)}px;
  top: {round(H * 0.10)}px;
  width: 6px;
  height: {round(H * 0.80)}px;
  background: #655d44;
}}

.horiz-line-top {{
  position: absolute;
  left: {round(W * 0.12) + 30}px;
  top: {round(H * 0.10) - 10}px;
  width: {round(W * 0.50)}px;
  height: 1px;
  background: rgba(202,194,169,0.4);
}}

.horiz-line-bottom {{
  position: absolute;
  left: {round(W * 0.12) + 30}px;
  bottom: {round(H * 0.10) - 10}px;
  width: {round(W * 0.50)}px;
  height: 1px;
  background: rgba(202,194,169,0.4);
}}

/* Layer 3 - Content */
.cover-layer-3 {{
  position: absolute;
  inset: 0;
  z-index: 3;
}}

.kicker {{
  position: absolute;
  left: {round(W * 0.12) + 30}px;
  top: {round(H * 0.15)}px;
  font-size: 14px;
  font-weight: 400;
  letter-spacing: 3px;
  text-transform: uppercase;
  color: rgba(127,124,117,0.60);
}}

.hero-title {{
  position: absolute;
  left: {round(W * 0.12) + 30}px;
  top: {round(H * 0.28)}px;
  max-width: {round(W * 0.72)}px;
  font-size: 52pt;
  font-weight: 900;
  line-height: 1.15;
  color: #151413;
}}

.hero-title .accent {{
  color: #866f2c;
}}

.summary-block {{
  position: absolute;
  left: {round(W * 0.12) + 30}px;
  top: {round(H * 0.52)}px;
  max-width: {round(W * 0.58)}px;
  font-size: 15px;
  font-weight: 400;
  line-height: 1.65;
  color: rgba(21,20,19,0.70);
}}

.meta-block {{
  position: absolute;
  left: {round(W * 0.12) + 30}px;
  top: {round(H * 0.75)}px;
  font-size: 13px;
  font-weight: 400;
  color: rgba(127,124,117,0.80);
  line-height: 1.8;
}}

.meta-block .label {{
  color: #151413;
  font-weight: 600;
}}

.kpi-row {{
  position: absolute;
  left: {round(W * 0.12) + 30}px;
  top: {round(H * 0.83)}px;
  display: flex;
  gap: 36px;
}}

.kpi-item {{
  display: flex;
  flex-direction: column;
}}

.kpi-value {{
  font-size: 26pt;
  font-weight: 700;
  color: #866f2c;
  line-height: 1.1;
}}

.kpi-label {{
  font-size: 10px;
  font-weight: 400;
  color: rgba(127,124,117,0.80);
  text-transform: uppercase;
  letter-spacing: 1px;
  margin-top: 3px;
}}

.footer-text {{
  position: absolute;
  left: {round(W * 0.12) + 30}px;
  bottom: 36px;
  font-size: 11px;
  font-weight: 400;
  letter-spacing: 2px;
  text-transform: uppercase;
  color: rgba(127,124,117,0.40);
}}

.version-badge {{
  position: absolute;
  right: 40px;
  bottom: 36px;
  font-size: 10px;
  font-weight: 600;
  color: #f6f6f5;
  background: #655d44;
  padding: 4px 12px;
  border-radius: 3px;
  letter-spacing: 1px;
  text-transform: uppercase;
}}
</style>
</head>
<body>
<div class="cover-page">
  <!-- Layer 1: Background -->
  <div class="cover-layer-1">
    <div class="grid-bg"></div>
  </div>

  <!-- Layer 2: Structure -->
  <div class="cover-layer-2">
    <div class="anchor-line"></div>
    <div class="horiz-line-top"></div>
    <div class="horiz-line-bottom"></div>
  </div>

  <!-- Layer 3: Content -->
  <div class="cover-layer-3">
    <div class="kicker">Rapport produit et notice d'utilisation</div>

    <div class="hero-title">
      <span class="accent">UnRobot</span><br>
      Detection IA<br>
      100% Locale
    </div>

    <div class="summary-block">
      Plateforme d'analyse linguistique 100% cote client. Detection de texte IA,
      humanisation, analyse forensique et intelligence d'ecriture personnelle.
      Architecture Next.js, ONNX Runtime Web, XGBoost v3. Zero telemetrie,
      zero donnees transmises.
    </div>

    <div class="meta-block">
      <span class="label">Architecture :</span> Next.js + ONNX Runtime Web + XGBoost v3<br>
      <span class="label">Modele ML :</span> 38 dimensions, F1 = 0.9978 (FR)<br>
      <span class="label">Licence :</span> Open Source (self-hosted)
    </div>

    <div class="kpi-row">
      <div class="kpi-item">
        <div class="kpi-value">28</div>
        <div class="kpi-label">Modules</div>
      </div>
      <div class="kpi-item">
        <div class="kpi-value">178K</div>
        <div class="kpi-label">Mots/sec</div>
      </div>
      <div class="kpi-item">
        <div class="kpi-value">4</div>
        <div class="kpi-label">Langues</div>
      </div>
      <div class="kpi-item">
        <div class="kpi-value">0</div>
        <div class="kpi-label">Telemetrie</div>
      </div>
    </div>

    <div class="footer-text">UnRobot Intelligence Linguistique</div>
    <div class="version-badge">V3.0</div>
  </div>
</div>
</body>
</html>'''
    with open(COVER_HTML, 'w', encoding='utf-8') as f:
        f.write(html)
    print(f'  Cover HTML written to {COVER_HTML}')


# ═══════════════════════════════════════════════════════════════════════════════
# BODY CONTENT BUILDER
# ═══════════════════════════════════════════════════════════════════════════════

def build_story():
    """Build the complete ReportLab story for the body PDF."""
    story = []

    # ── Table of Contents ────────────────────────────────────────────────
    toc = TableOfContents()
    toc.levelStyles = [sTOC0, sTOC1]
    story.append(Spacer(1, 10))
    toc_title = ParagraphStyle('TOCTitle', fontName='NotoSerifSC-Bold', fontSize=20,
                                leading=28, textColor=TEXT_PRIMARY, spaceAfter=16)
    story.append(Paragraph('Table des matieres', toc_title))
    story.append(toc)
    story.append(PageBreak())

    # ══════════════════════════════════════════════════════════════════════
    # PARTIE I : PRESENTATION DU PRODUIT
    # ══════════════════════════════════════════════════════════════════════
    story.append(add_part('I', 'Presentation du Produit', level=0))
    story.append(SP(8))

    # 1.1 Vision et philosophie
    story.append(add_section('1.1 Vision et philosophie'))
    story.append(P(
        "UnRobot est ne d'une conviction simple mais fondamentale : la detection de texte "
        "genere par intelligence artificielle ne devrait jamais necessiter l'envoi de donnees "
        "personnelles ou confidentielles vers un serveur distant. Dans un contexte ou les outils "
        "de detection existants comme GPTZero, Originality.ai, Copyleaks et Turnitin fonctionnent "
        "exclusivement dans le cloud, chaque analyse de texte represente un risque de fuite de donnees. "
        "UnRobot inverse ce paradigme en executant l'integralite de son pipeline d'analyse directement "
        "dans le navigateur de l'utilisateur, grace a la technologie WebAssembly et au runtime ONNX."
    ))
    story.append(P(
        "La philosophie du projet repose sur trois piliers indissociables. Premierement, le respect "
        "absolu de la vie privee : zero telemetrie, zero cookies de suivi, zero appel reseau vers un "
        "serveur d'analyse. Le texte de l'utilisateur ne quitte jamais sa machine. Deuxiemement, la "
        "transparence algorithmique : chaque score, chaque module, chaque poids est explicite et "
        "inspectable. L'utilisateur comprend exactement pourquoi un texte est classe comme humain ou "
        "artificiel. Troisiemement, l'accessibilite : UnRobot est entierement gratuit, open source et "
        "self-hosted, eliminant toute barriere financiere a l'entree."
    ))
    story.append(P(
        "Cette approche confere a UnRobot un avantage structurel unique sur le marche. Les solutions "
        "concurentes facturent des abonnements mensuels (de 9,99 a plus de 15 dollars par mois) pour "
        "un service cloud dont les algorithmes restent opaques. UnRobot, en executant tout localement, "
        "offre non seulement une meilleure confidentialite mais aussi des performances superieures en "
        "termes de latence, puisque aucune latence reseau n'est introduite dans le pipeline d'analyse. "
        "Le produit s'inscrit dans une logique de souverainete numerique, ou l'utilisateur reprend le "
        "controle total de ses outils d'analyse linguistique."
    ))
    story.append(SP(6))

    # 1.2 Architecture technique
    story.append(add_section('1.2 Architecture technique'))
    story.append(P(
        "L'architecture d'UnRobot repose sur une stack moderne concue pour la performance et "
        "l'independance. Le framework frontal est Next.js avec React 19, TypeScript et Tailwind CSS 4, "
        "deploye sur Vercel. La couche d'intelligence artificielle utilise ONNX Runtime Web, qui permet "
        "d'executer des modeles de machine learning compiles en WebAssembly directement dans le navigateur, "
        "sans aucune dependence serveur. Le modele de classification principal est XGBoost v3, entraine "
        "sur un vecteur de 38 dimensions extraites du texte analyse."
    ))
    story.append(P(
        "Le pipeline de detection suit un processus en plusieurs etapes. D'abord, le texte brut est "
        "nettoye des caracteres invisibles et de formatage. Ensuite, 18 modules ponderes calculent "
        "des metriques linguistiques specifiques (burstiness, vocabulaire, entropie, perplexite, etc.) "
        "qui alimentent le vecteur de 38 dimensions. Ce vecteur est passe au modele XGBoost v3 ONNX "
        "pour obtenir un score de probabilite entre 0 et 100. En parallele, 10 modules d'observation "
        "fournissent des indications qualitatives sans influencer directement le score final."
    ))
    story.append(P(
        "Le systeme integre egalement un pipeline inspire de GPTZero comprenant six modules specialises : "
        "un classifieur de confiance a cinq niveaux, un classifieur mixte (HUMAN/MIXED/AI), un lisseur "
        "HMM base sur l'algorithme de Viterbi, une ponderation documentaire (variance, asymetrie, "
        "kurtosis), un pre-classifieur ESL (natif vs non-natif) et un bouclier anti-paraphrase. "
        "Cette architecture hybride combine l'approche par caracteristiques linguistiques avec des "
        "methodes statistiques avancees, offrant une robustesse superieure face aux tentatives "
        "d'eviction et de paraphrase automatique."
    ))
    story.append(SP(6))

    # 1.3 Modules d'analyse
    story.append(add_section('1.3 Modules d\'analyse'))
    story.append(P(
        "Le coeur d'UnRobot repose sur 28 modules d'analyse linguistique, repartis en deux categories "
        "distinctes. Les 18 modules ponderes contribuent directement au score de detection final a travers "
        "le vecteur de 38 dimensions alimentant le modele XGBoost. Les 10 modules d'observation fournissent "
        "des informations qualitatives complementaires qui aident l'utilisateur a comprendre les patterns "
        "linguistiques detectes sans affecter le score numerique principal."
    ))
    story.append(SP(4))

    # Table of 18 weighted modules
    weighted_data = [
        [PH('Module'), PH('Ponderation'), PH('Description')],
        [PCB('burstiness'), PC('Elevee'), PC('Variation de la longueur des phrases, indicateur cle de naturalite humaine')],
        [PCB('vocabulary'), PC('Elevee'), PC('Richesse et diversite du vocabulaire utilise dans le texte')],
        [PCB('transition'), PC('Elevee'), PC('Densite et qualite des mots de transition entre les phrases')],
        [PCB('entropy'), PC('Elevee'), PC('Entropie de Shannon mesuree sur la distribution des mots')],
        [PCB('compressionRatio'), PC('Moyenne'), PC('Ratio de compression LZW, indicateur de redondance textuelle')],
        [PCB('zipf'), PC('Moyenne'), PC('Conformite a la loi de Zipf sur la frequence des mots')],
        [PCB('passiveVoice'), PC('Moyenne'), PC('Proportion de phrases a la voix passive dans le texte')],
        [PCB('perfection'), PC('Moyenne'), PC('Taux de perfection orthographique et grammaticale')],
        [PCB('voice'), PC('Moyenne'), PC('Analyse de la voix et du ton generaux du texte')],
        [PCB('perplexity'), PC('Elevee'), PC('Perplexite du texte, mesure de la predicabilite des mots')],
        [PCB('depth'), PC('Moyenne'), PC('Profondeur syntaxique et complexite des structures')],
        [PCB('structure'), PC('Moyenne'), PC('Analyse structurelle globale du document')],
        [PCB('personalization'), PC('Elevee'), PC('Degré de personnalisation et de marqueurs individuels')],
        [PCB('paraphrase'), PC('Moyenne'), PC('Detection de traces de paraphrase automatique')],
        [PCB('style'), PC('Elevee'), PC('Analyse du style litteraire et des patterns recurrents')],
        [PCB('paragraphBalance'), PC('Faible'), PC('Equilibre de la longueur des paragraphes')],
        [PCB('questionAvoidance'), PC('Faible'), PC('Tendance a eviter les phrases interrogatives')],
        [PCB('orthographicPerfection'), PC('Moyenne'), PC('Mesure de la perfection orthographique absolue')],
    ]
    cw = [CONTENT_W * 0.22, CONTENT_W * 0.14, CONTENT_W * 0.64]
    story.append(make_table(weighted_data, cw))
    story.append(P("18 modules ponderes alimentant le vecteur de 38 dimensions", sCaption))
    story.append(SP(4))

    # 10 observation modules
    story.append(P(
        "Les 10 modules d'observation apportent un eclairage qualitatif sans influencer le score : "
        "styleStability (stabilite du style au fil du texte), identityConfidence (niveau de confiance "
        "dans l'identite de l'auteur), styleDrift (derive stylistique), structuralRichness (richesse "
        "structurelle), structuralUniformity (uniformite structurelle), degeneration (signes de "
        "degeneration textuelle), retrievalComposition (composition par recuperation), punctuationRhythm "
        "(rythme de la ponctuation), syntaxPreference (preferences syntaxiques) et clauseStructure "
        "(structure des propositions). Ensemble, ces 28 modules offrent une analyse linguistique "
        "comparable a ce que l'on trouve dans les laboratoires de recherche en linguistique computationnelle, "
        "mais accessible directement dans le navigateur sans aucune installation ou configuration."
    ))

    # Table of 10 observation modules
    obs_data = [
        [PH('Module'), PH('Description')],
        [PCB('styleStability'), PC('Mesure la coherence du style d\'ecriture tout au long du document, detectant les variations anormales qui pourraient indiquer des sources multiples')],
        [PCB('identityConfidence'), PC('Evalue le niveau de confiance dans l\'identification de l\'auteur a partir de marqueurs stylistiques recurrents et de patterns linguistiques')],
        [PCB('styleDrift'), PC('Quantifie la derive progressive du style entre le debut et la fin du texte, indicateur d\'evolution ou de contribution externe')],
        [PCB('structuralRichness'), PC('Analyse la diversite des structures syntaxiques employees, des phrases simples aux constructions complexes imbriquees')],
        [PCB('structuralUniformity'), PC('Mesure l\'uniformite des structures de phrases, les textes IA tendant vers une plus grande regularite structurelle')],
        [PCB('degeneration'), PC('Detecte les signes de degeneration textuelle, tels que la repetition excessive ou la perte de coherence semantique')],
        [PCB('retrievalComposition'), PC('Analyse la composition du texte en termes de blocs recuperes, indicateur de generation par retrieval augmente')],
        [PCB('punctuationRhythm'), PC('Etudie le rythme de la ponctuation, les textes humains montrant des patterns plus irreguliers que les textes IA')],
        [PCB('syntaxPreference'), PC('Identifie les preferences syntaxiques de l\'auteur, comme la tendance a utiliser des phrases actives ou passives')],
        [PCB('clauseStructure'), PC('Analyse la structure des propositions subordonnees et principales, revelant des patterns d\'ecriture distinctifs')],
    ]
    cw_obs = [CONTENT_W * 0.22, CONTENT_W * 0.78]
    story.append(SP(4))
    story.append(make_table(obs_data, cw_obs))
    story.append(P("10 modules d'observation fournissant un eclairage qualitatif complementaire", sCaption))
    story.append(P(
        "La separation entre modules ponderes et modules d'observation reflete une conception "
        "rigoureuse de l'architecture d'analyse. Les modules ponderes ont ete selectionnes et calibres "
        "statistiquement pour maximiser la performance du modele XGBoost, tandis que les modules "
        "d'observation fournissent des informations contextuelles qui aident l'utilisateur a interpreter "
        "les resultats. Cette dualite permet d'allier la precision mathematique a la comprehensibilite "
        "humaine, un equilibre rare dans les outils de detection automatiques."
    ))
    story.append(SP(6))

    # 1.4 Pipeline GPTZero
    story.append(add_section('1.4 Pipeline GPTZero'))
    story.append(P(
        "UnRobot integre un pipeline complet inspire de l'architecture GPTZero, compose de six modules "
        "specialises qui renforcent la detection au-dela du simple score XGBoost. Ce pipeline hybride "
        "permet de detecter des cas limites que le modele de classification seul pourrait manquer, "
        "notamment les textes partiellement generes par IA ou les textes humains paraphrases par IA."
    ))
    story.append(P(
        "Le premier module, confidenceCategories, classe le texte en cinq niveaux de confiance "
        "(tres faible, faible, modere, eleve, tres eleve) en fonction de la distance entre le score "
        "et les seuils de decision. Le deuxieme, mixedClassifier, determine si le texte est entierement "
        "humain, partiellement melange ou entierement genere par IA. Le troisieme, hmmSmoother, applique "
        "un lisseur base sur un modele de Markov cache (HMM) avec l'algorithme de Viterbi pour lisser "
        "les variations de score phrase par phrase. Le quatrieme, documentWeighting, calcule la variance, "
        "l'asymetrie (skewness) et le kurtosis des scores de phrases pour ponderer le score global. "
        "Le cinquieme, eslPreClassifier, distingue les textes de locuteurs natifs de ceux de locuteurs "
        "non-natifs (ESL), ajustant les seuils de detection en consequence. Le sixieme, paraphraseShield, "
        "detecte specifiquement les tentatives de paraphrase automatique qui viseraient a contourner "
        "la detection. Ce module analyse les patterns de remplacement de synonymes, les restructurations "
        "syntaxiques automatiques et les insertions de connecteurs artificiels qui sont les signatures "
        "des outils de paraphrase. En combinant ces six modules, le pipeline GPTZero offre une robustesse "
        "superieure face aux techniques d'evasion avancees comme le mixing, le polishing et le cloaking."
    ))
    story.append(SP(6))

    # 1.5 Detection d'humanisation
    story.append(add_section('1.5 Detection d\'humanisation'))
    story.append(P(
        "UnRobot pioneer la detection d'humanisation avec un systeme a 12 sous-scores et une classification "
        "a quatre classes. Cette fonctionnalite est unique sur le marche : aucun concurrent n'offre une "
        "detection aussi fine des tentatives d'humanisation de texte genere par IA. Les 12 sous-scores, "
        "indexes 39 a 50 dans le registre des modules, couvrent l'ensemble des dimensions linguistiques "
        "affectees par les outils d'humanisation automatique."
    ))
    story.append(P(
        "Ces sous-scores analysent la variation syntaxique (syntacticVariation), la diversite lexicale "
        "(lexicalDiversity), le rythme des phrases (sentenceRhythm), la variance des paragraphes "
        "(paragraphVariance), la densite de phrases types IA (aiPhraseDensity), la surutilisation de "
        "connecteurs (connectorOveruse), la preservation semantique (semanticPreservation), la variation "
        "de ton (toneVariation), les marqueurs personnels (personalMarker), les nuances humaines "
        "(humanNuance), l'aleatoire structurel (structureRandomness) et la probabilite d'humanisation "
        "(humanizationLikelihood). Chaque sous-score est compris entre 0 et 100, et leur moyenne ponderee "
        "constitue le score global d'humanisation."
    ))
    story.append(P(
        "La classification a quatre classes distingue quatre categories de textes : humain (texte ecrit "
        "naturellement par un humain), ai (texte genere directement par une IA sans modification), "
        "humanized_ai (texte IA qui a ete paraphrase ou humanise par un outil) et ai_paraphrased "
        "(texte humain qui a ete paraphrase par une IA). Cette classification fine permet aux utilisateurs "
        "de comprendre non seulement si un texte est d'origine artificielle, mais aussi s'il a ete "
        "modifie apres generation, une information cruciale dans les contextes academiques et juridiques."
    ))

    # Table of 12 humanization sub-scores
    human_data = [
        [PH('Sous-score'), PH('Description')],
        [PCB('syntacticVariation'), PC('Variation des structures syntaxiques, les textes humanises artificiellement tendent a sur-corriger ce parametre')],
        [PCB('lexicalDiversity'), PC("Diversite du vocabulaire employe, les outils d'humanisation ajoutent souvent des synonymes de maniere mecanique")],
        [PCB('sentenceRhythm'), PC('Rythme des phrases mesure par la variation de longueur et de structure entre phrases consecutives')],
        [PCB('paragraphVariance'), PC('Variance de la longueur des paragraphes, les textes IA humaines montrent une variance plus naturelle')],
        [PCB('aiPhraseDensity'), PC('Densite de phrases types IA, detecte les expressions stereotypiques frequemment generees par les LLM')],
        [PCB('connectorOveruse'), PC("Surutilisation de connecteurs logiques, signature typique des outils d'humanisation automatique")],
        [PCB('semanticPreservation'), PC('Preservation du sens original, une humanisation trop agressive peut alterer la signification du texte')],
        [PCB('toneVariation'), PC('Variation du ton et du registre, les textes humains naturels montrent des fluctuations tonales')],
        [PCB('personalMarker'), PC('Presence de marqueurs personnels (anecdotes, opinions, references personnelles) absents des textes IA')],
        [PCB('humanNuance'), PC("Detections de nuances humaines subtiles comme l'ironie, le sous-entendu et l'humour")],
        [PCB('structureRandomness'), PC("Degré d'aleatoire dans la structure du texte, les textes humains sont structurellement moins predictibles")],
        [PCB('humanizationLikelihood'), PC("Probabilite globale d'humanisation, synthese des 11 sous-scores precedents en un indicateur unique")],
    ]
    cw_hum = [CONTENT_W * 0.22, CONTENT_W * 0.78]
    story.append(SP(4))
    story.append(make_table(human_data, cw_hum))
    story.append(P("12 sous-scores de detection d'humanisation (modules 39 a 50)", sCaption))
    story.append(SP(6))

    # 1.6 Score SUCKS
    story.append(add_section('1.6 Score SUCKS'))
    story.append(P(
        "Le score SUCKS (Specific, Unique, Clear, Simple, Sticky) est une metrique originale developpee "
        "par UnRobot pour evaluer la qualite redactionnelle d'un texte sur cinq dimensions. Contrairement "
        "aux indicateurs de lisibilite classiques (Flesch-Kincaid, Gunning Fog), le score SUCKS est "
        "concu pour capturer les qualites qui distinguent l'ecriture humaine authentique de la generation "
        "automatique."
    ))
    story.append(SP(4))

    sucks_data = [
        [PH('Dimension'), PH('Description'), PH('Plage')],
        [PCB('Specific'), PC('Precision et specificite du contenu, evite les generalites vagues'), PC('0 - 100')],
        [PCB('Unique'), PC('Originalite du texte, mesure de la non-repetitivite et de la singularite'), PC('0 - 100')],
        [PCB('Clear'), PC('Clarte de l\'expression, facilite de comprehension pour le lecteur cible'), PC('0 - 100')],
        [PCB('Simple'), PC('Simplicite de la formulation, absence de complexite artificielle'), PC('0 - 100')],
        [PCB('Sticky'), PC('Capacite du texte a rester en memoire, impact et memorabilite'), PC('0 - 100')],
    ]
    cw_sucks = [CONTENT_W * 0.15, CONTENT_W * 0.65, CONTENT_W * 0.20]
    story.append(make_table(sucks_data, cw_sucks))
    story.append(P("Cinq dimensions du score SUCKS, la moyenne constitue le score global", sCaption))
    story.append(P(
        "Le score final SUCKS est la moyenne arithmetique des cinq dimensions. Un texte humain de qualite "
        "obtient generalement un score superieur a 60, tandis que les textes generes par IA tendent a "
        "scorer entre 30 et 50 en raison de leur tendance a la generalite et a la repetition. Cette metrique "
        "est particulierement utile pour les redacteurs qui souhaitent ameliorer la qualite de leurs textes "
        "en identifiant les dimensions a renforcer."
    ))
    story.append(SP(6))

    # 1.7 Analyse forensique
    story.append(add_section('1.7 Analyse forensique'))
    story.append(P(
        "L'analyse forensique d'UnRobot repose sur huit indicateurs specialises qui examinent les "
        "signatures linguistiques a un niveau de granularite superieur a celui des modules de detection "
        "classiques. Ces indicateurs sont concus pour detecter des patterns subtils qui echappent aux "
        "methodes de detection conventionnelles, notamment dans les textes longs ou partiellement modifies."
    ))
    story.append(P(
        "Les huit indicateurs couvrent l'uniformite de la ponctuation (punctuation uniformity), la "
        "diversite des debuts de phrase (sentence start diversity), la variance de la longueur des mots "
        "(word length variance), l'uniformite des ouvertures de paragraphe (paragraph opening uniformity), "
        "la densite de conjonctions (conjunction density), les traces de connecteurs d'humaniseur "
        "(humanizer connector traces), le regroupement des longueurs de phrases (phrase length clustering) "
        "et le ratio abstrait/concret (abstract vs concrete ratio). Chaque indicateur est presente sous "
        "forme d'onglet dedie dans la page Forensique de l'interface, avec des visualisations detaillees "
        "et des explications contextuelles."
    ))
    story.append(P(
        "L'onglet Consistency Lab permet de comparer la coherence linguistique entre differentes sections "
        "d'un document, detectant les changements brusques de style qui pourraient indiquer des "
        "contributions de differents auteurs ou l'intervention d'outils d'IA. L'onglet Signature Drift "
        "suit l'evolution de l'empreinte stylistique au fil du temps, permettant de detecter une "
        "degradation progressive ou une amelioration de la coherence stylistique dans les productions "
        "d'un meme auteur."
    ))

    # Table of 8 forensic indicators
    forensic_data = [
        [PH('Indicateur'), PH('Description')],
        [PCB('punctuation uniformity'), PC('Uniformite de la ponctuation : les textes IA montrent une repartition plus reguliere des signes')],
        [PCB('sentence start diversity'), PC('Diversite des mots de debut de phrase : les IA tendent a utiliser les memes structures d\\'ouverture')],
        [PCB('word length variance'), PC('Variance de la longueur des mots : un vocabulaire plus uniforme est un indicateur de generation')],
        [PCB('paragraph opening'), PC('Uniformite des ouvertures de paragraphe : les textes IA demarrent souvent de maniere similaire')],
        [PCB('conjunction density'), PC('Densite de conjonctions : surutilisation de connecteurs logiques typique des LLM')],
        [PCB('humanizer traces'), PC('Traces de connecteurs d\\'humaniseur : detection de patterns specifiques aux outils de paraphrase')],
        [PCB('phrase length clustering'), PC('Regroupement des longueurs de phrases : clusters de longueurs similaires chez les textes IA')],
        [PCB('abstract vs concrete'), PC('Ratio abstrait/concret : les textes IA tendent a etre plus abstraits et moins concrets')],
    ]
    cw_for = [CONTENT_W * 0.22, CONTENT_W * 0.78]
    story.append(SP(4))
    story.append(make_table(forensic_data, cw_for))
    story.append(P("Huit indicateurs de l'analyse forensique", sCaption))
    story.append(SP(6))

    # 1.8 Intelligence linguistique
    story.append(add_section('1.8 Intelligence linguistique (PLI)'))
    story.append(P(
        "Le systeme d'Intelligence Linguistique Personnelle (PLI) represente la couche la plus avancee "
        "d'UnRobot. Au coeur de ce systeme se trouve l'empreinte V4, un vecteur de 30 dimensions "
        "organisees en cinq categories : basiques (longueur moyenne, type-token ratio, frequences), "
        "syntaxiques (profondeur des phrases, complexite des clauses, structures preferes), rythmiques "
        "(variation de longueur, ponctuation, flux), lexicaux (diversite, preferences de vocabulaire, "
        "domaine) et stylistiques (ton, voix, marqueurs personnels). Cette empreinte constitue une "
        "signature numerique unique du style d'ecriture de chaque auteur."
    ))
    story.append(P(
        "Le moteur d'evolution suit les changements de l'empreinte au fil du temps, identifiant les "
        "tendances d'amelioration ou de degradation. Le systeme de transfert de style permet de "
        "mesurer la distance entre deux empreintes, facilitant la detection de multi-auteurs via "
        "l'algorithme K-means. Le Writing Coach analyse l'empreinte par rapport a six categories "
        "(clarte, concision, engagement, originalite, structure, ton) et fournit des recommandations "
        "personnalisees. Enfin, cinq profils d'objectif (academique, professionnel, creatif, technique, "
        "casuel) permettent d'adapter les recommandations au contexte de redaction de l'utilisateur."
    ))

    # PLI Fingerprint categories table
    pli_data = [
        [PH('Categorie'), PH('Dimensions'), PH('Exemples de metriques')],
        [PCB('Basiques'), PC('6 dimensions'), PC('Longueur moyenne des phrases, type-token ratio, frequences de n-grammes, longueur moyenne des mots')],
        [PCB('Syntaxiques'), PC('6 dimensions'), PC('Profondeur des phrases, complexite des clauses, structures preferes, taux d\\'imbrication')],
        [PCB('Rythmiques'), PC('6 dimensions'), PC('Variation de longueur, ponctuation, flux syllabique, pattern de respiration textuelle')],
        [PCB('Lexicales'), PC('6 dimensions'), PC('Diversite lexicale, preferences de vocabulaire, domaine de specialite, richesse semantique')],
        [PCB('Stylistiques'), PC('6 dimensions'), PC('Ton, voix, marqueurs personnels, niveau de formalite, registre linguistique')],
    ]
    cw_pli = [CONTENT_W * 0.15, CONTENT_W * 0.15, CONTENT_W * 0.70]
    story.append(SP(4))
    story.append(make_table(pli_data, cw_pli))
    story.append(P("Cinq categories de l'empreinte V4 (30 dimensions au total)", sCaption))
    story.append(SP(6))

    # 1.9 Conformite et nettoyage
    story.append(add_section('1.9 Conformite et nettoyage de texte'))
    story.append(P(
        "Avant toute analyse, UnRobot applique un pipeline de nettoyage rigoureux qui elimine les "
        "caracteres invisibles susceptibles de fausser les resultats. Ce nettoyage cible les espaces "
        "zero-largeur (U+200B), les separateurs de ligne invisibles (U+2028, U+2029), les caracteres "
        "de controle (U+200C, U+200D), les caracteres d'usage prive (U+E000-U+F8FF) et les selecteurs "
        "de variation (U+FE00-U+FE0F). Ces caracteres sont parfois inseres par les outils de traitement "
        "de texte ou par des outils d'humanisation malveillants pour echapper a la detection."
    ))
    story.append(P(
        "Le module de nettoyage affiche des statistiques detaillees apres chaque operation : nombre "
        "de caracteres supprimes par categorie, taille du texte avant et apres nettoyage, et pourcentage "
        "de reduction. Cette transparence permet a l'utilisateur de comprendre l'impact du nettoyage sur "
        "le texte analyse et de verifier qu'aucune modification substantielle n'a ete appliquee. Le "
        "nettoyage est systematiquement applique avant chaque analyse, garantissant la fiabilite et "
        "la reproductibilite des resultats."
    ))
    story.append(SP(6))

    # 1.10 Ecosysteme
    story.append(add_section('1.10 Ecosysteme'))
    story.append(P(
        "UnRobot ne se limite pas a une application web. L'ecosysteme comprend quatre interfaces "
        "complementaires qui couvrent l'ensemble des cas d'usage. L'interface CLI (Command Line Interface) "
        "permet d'analyser des fichiers directement depuis le terminal avec cinq options : analyse "
        "standard, humanisation, score uniquement, forensique et format de sortie. L'API REST, "
        "disponible sur le port 3456, expose six endpoints pour l'analyse, l'humanisation, la detection "
        "d'humanisation, l'humanisation ciblee, l'application de propositions de reecriture et le "
        "controle de sante du service."
    ))
    story.append(P(
        "L'extension VS Code integre la detection directement dans l'editeur de code, supportant 12 "
        "langages de programmation. Elle permet aux developpeurs de verifier si des commentaires, "
        "de la documentation ou du texte genere par copilote est d'origine humaine ou artificielle. "
        "Enfin, l'application de bureau Tauri offre une experience native performante avec acces "
        "complet a toutes les fonctionnalites, y compris l'analyse hors-ligne. Cette diversite "
        "d'interfaces garantit qu'UnRobot s'adapte a chaque workflow, du developpeur en ligne de "
        "commande au redacteur dans son navigateur."
    ))
    story.append(SP(10))

    # ══════════════════════════════════════════════════════════════════════
    # PARTIE II : BENCHMARK UNROBOT VS CONCURRENTS
    # ══════════════════════════════════════════════════════════════════════
    story.append(add_part('II', 'Benchmark UnRobot vs Concurrents', level=0))
    story.append(SP(8))

    # 2.1 Methodologie
    story.append(add_section('2.1 Methodologie de benchmark'))
    story.append(P(
        "Le benchmark d'UnRobot a ete conduit selon un protocole scientifique rigoureux. Le corpus "
        "d'entrainement et de test comprend plus de 2 400 echantillons en anglais, 2 880 en francais "
        "et 149 en arabe, couvrant une diversite de genres textuels (academique, journalistique, "
        "litteraire, technique, conversationnel). Chaque echantillon est etiquete humain/IA avec "
        "verification croisee. Les modeles sont evalues selon six metriques : F1-score, precision, "
        "rappel, exactitude, taille d'effet de Cohen (d) et temps de traitement."
    ))
    story.append(P(
        "Les performances sont mesurees sur des texts de longueurs variables, de 1 000 a 97 000 mots, "
        "afin d'evaluer la scalabilite du pipeline. Le modele XGBoost v3 est compare a sa version "
        "precedente (v2), au modele RoBERTa (512 dimensions) et au modele de secours integre de 2 Ko. "
        "La calibration par langue est effectuee separement pour chaque langue supportee, garantissant "
        "des performances optimales quel que soit le langage du texte analyse. Les resultats sont "
        "reproductibles et le systeme de benchmarking continu permet de detecter toute regression "
        "de performance."
    ))
    story.append(SP(6))

    # 2.2 Performance ML
    story.append(add_section('2.2 Performance du modele ML'))
    story.append(P(
        "Le modele XGBoost v3 atteint des performances exceptionnelles sur les trois langues "
        "testees. Le tableau ci-dessous resume les metriques principales pour chaque langue, "
        "demontrant la superiorite de l'approche par vecteur de 38 dimensions combinee a la "
        "calibration par langue."
    ))
    story.append(SP(4))

    ml_data = [
        [PH('Langue'), PH('Echantillons'), PH('F1'), PH('Precision'), PH('Rappel'), PH('Exactitude'), PH('Cohen d')],
        [PCB('Anglais (EN)'), PC('2 409'), PCB('0.9916'), PC('0.9916'), PC('0.9916'), PC('0.9917'), PC('9.48')],
        [PCB('Francais (FR)'), PC('2 881'), PCB('0.9978'), PC('0.9978'), PC('0.9978'), PC('0.9979'), PC('16.18')],
        [PCB('Arabe (AR)'), PC('149'), PCB('0.9667'), PC('0.9063'), PC('1.0000'), PC('0.9732'), PC('3.52')],
    ]
    cw_ml = [CONTENT_W*0.16, CONTENT_W*0.15, CONTENT_W*0.10, CONTENT_W*0.13,
             CONTENT_W*0.12, CONTENT_W*0.14, CONTENT_W*0.20]
    story.append(make_table(ml_data, cw_ml))
    story.append(P("Performances du modele XGBoost v3 par langue", sCaption))

    story.append(P(
        "Le francais obtient le F1-score le plus eleve (0.9978) avec un effet de Cohen de 16.18, "
        "indiquant une separation quasi-parfaite entre les textes humains et les textes IA. "
        "L'anglais suit avec un F1 de 0.9916 et un effet de Cohen de 9.48, egalement excellent. "
        "L'arabe, malgre un corpus plus restreint (149 echantillons), atteint un F1 de 0.9667 avec "
        "un rappel parfait de 1.0000, signifiant que tous les textes IA ont ete correctement "
        "identifies. La calibration par langue est un avantage determinant qu'aucun concurrent ne "
        "propose, car les patterns linguistiques varient significativement d'une langue a l'autre."
    ))
    story.append(SP(6))

    # 2.3 Performance brute
    story.append(add_section('2.3 Performance brute'))
    story.append(P(
        "En termes de debit brut, UnRobot traite entre 150 000 et 245 000 mots par seconde, "
        "avec un temps de traitement inferieur a 6 millisecondes pour un texte de 1 000 mots. "
        "Ces performances sont rendues possibles par l'execution directe dans le navigateur via "
        "WebAssembly, eliminant toute latence reseau. Le tableau ci-dessous detaille les "
        "performances pour differentes tailles de texte."
    ))
    story.append(SP(4))

    perf_data = [
        [PH('Nombre de mots'), PH('Temps moyen'), PH('Mots/seconde')],
        [PC('~1 000'), PCB('5.65 ms'), PCB('178 549')],
        [PC('~10 000'), PCB('47.4 ms'), PCB('205 844')],
        [PC('~97 000'), PCB('651 ms'), PCB('149 473')],
    ]
    cw_perf = [CONTENT_W * 0.35, CONTENT_W * 0.30, CONTENT_W * 0.35]
    story.append(make_table(perf_data, cw_perf))
    story.append(P("Debit de traitement par taille de texte", sCaption))

    story.append(P(
        "Le bundle total d'UnRobot pese 27.1 MB, dont 26.2 MB pour le modele ONNX WASM et 719 KB "
        "pour le chunk principal. Ce poids est comparable a celui d'une page web moderne et ne "
        "constitue pas un obstacle a l'utilisation, d'autant plus que le chargement est unique et "
        "le modele reste en cache pour les analyses subsequentes. La performance reste stable "
        "meme pour les documents tres longs grace a un traitement chunked qui evite les blocages "
        "de l'interface utilisateur."
    ))
    story.append(SP(6))

    # 2.4 Tableau comparatif
    story.append(add_section('2.4 Tableau comparatif'))
    story.append(P(
        "Le tableau suivant compare UnRobot avec ses cinq principaux concurrents sur plus de "
        "vingt criteres. Cette comparaison met en evidence les avantages uniques d'UnRobot, "
        "notamment en matiere de confidentialite, de transparence et de fonctionnalites avancees "
        "comme la detection d'humanisation et l'intelligence linguistique personnelle."
    ))
    story.append(SP(4))

    # Build comparison table - split into two for readability
    comp_data = [
        [PH('Critere'), PH('UnRobot'), PH('GPTZero'), PH('Originality.ai'), PH('Copyleaks'), PH('Turnitin'), PH('ZeroGPT')],
        [PCB('100% cote client'), PC('Oui'), PC('Non'), PC('Non'), PC('Non'), PC('Non'), PC('Non')],
        [PCB('Zero telemetrie'), PC('Oui'), PC('Non'), PC('Non'), PC('Non'), PC('Non'), PC('Non')],
        [PCB('Scores explicites'), PC('Oui'), PC('Partiel'), PC('Non'), PC('Non'), PC('Non'), PC('Non')],
        [PCB('Vecteur 38 dim.'), PC('Oui'), PC('7 couches'), PC('?'), PC('?'), PC('?'), PC('?')],
        [PCB('ML local ONNX'), PC('Oui'), PC('Cloud'), PC('Cloud'), PC('Cloud'), PC('Cloud'), PC('Cloud')],
        [PCB('Calibration/langue'), PC('Oui'), PC('Non'), PC('Non'), PC('Non'), PC('Non'), PC('Non')],
        [PCB('Pipeline GPTZero'), PC('Oui'), PC('Natif'), PC('Non'), PC('Non'), PC('Non'), PC('Non')],
        [PCB('Score SUCKS'), PC('Oui'), PC('Non'), PC('Non'), PC('Non'), PC('Non'), PC('Non')],
        [PCB('Detection humanis.'), PC('4 classes, 12 scores'), PC('Partiel'), PC('Non'), PC('Non'), PC('Non'), PC('Non')],
        [PCB('Writing Coach'), PC('Oui'), PC('Non'), PC('Non'), PC('Non'), PC('Non'), PC('Non')],
        [PCB('Empreinte 30D'), PC('Oui'), PC('Non'), PC('Non'), PC('Non'), PC('Non'), PC('Non')],
        [PCB('Humanisation texte'), PC('7 modes x 5 niveaux'), PC('Non'), PC('Non'), PC('Non'), PC('Non'), PC('Non')],
        [PCB('Detection plagiat'), PC('MinHash'), PC('Non'), PC('Oui'), PC('Oui'), PC('Oui'), PC('Non')],
        [PCB('Labo forensique'), PC('8 indicateurs'), PC('Non'), PC('Non'), PC('Non'), PC('Partiel'), PC('Non')],
        [PCB('Benchmark continu'), PC('CI-ready'), PC('Non'), PC('Non'), PC('Non'), PC('Non'), PC('Non')],
        [PCB('Cout'), PC('Gratuit (self-hosted)'), PC('15+ USD/mois'), PC('12.95+ USD/mois'), PC('Enterprise'), PC('Institutionnel'), PC('9.99 USD/mois')],
    ]
    cw_comp = [CONTENT_W*0.18, CONTENT_W*0.18, CONTENT_W*0.13, CONTENT_W*0.14,
               CONTENT_W*0.12, CONTENT_W*0.13, CONTENT_W*0.12]
    story.append(make_table(comp_data, cw_comp))
    story.append(P("Comparaison multi-criteres UnRobot vs cinq concurrents principaux", sCaption))
    story.append(SP(6))

    # 2.5 Avantages competitifs
    story.append(add_section('2.5 Avantages competitifs uniques'))
    story.append(P(
        "UnRobot possede plusieurs avantages competitifs qui le distinguent fondamentalement de "
        "tous ses concurrents. Le premier est l'execution 100% cote client : aucune donnee ne quitte "
        "la machine de l'utilisateur. Ce n'est pas simplement une fonctionnalite, c'est un choix "
        "architectural qui transforme la relation de confiance entre l'utilisateur et l'outil de "
        "detection. Dans un contexte reglementaire de plus en plus strict (RGPD, CCPA), cette "
        "approche elimine les risques de non-conformite lies au transfert de donnees personnelles."
    ))
    story.append(P(
        "Le deuxieme avantage est la transparence algorithmique totale. Chaque score est accompagné "
        "d'une explication detaillee, chaque module est inspectable, et les poids du modele sont "
        "documentes. L'utilisateur n'a pas a faire confiance aveuglement a un boite noire : il peut "
        "verifier et comprendre chaque decision du systeme. Cette transparence est essentielle dans "
        "les contextes academiques ou les decisions de detection ont des consequences reelles sur "
        "la carriere des etudiants."
    ))
    story.append(P(
        "Le troisieme avantage est l'ecosysteme complet et gratuit. UnRobot ne se contente pas "
        "d'etre un detecteur : c'est une plateforme d'intelligence linguistique qui inclut la "
        "detection, l'humanisation, l'analyse forensique, l'empreinte stylistique, le coaching "
        "d'ecriture et le benchmarking continu. Cet ensemble de fonctionnalites, propose gratuitement "
        "et en open source, represente une proposition de valeur sans equivalent sur le marche, "
        "ou chaque concurrent facture des abonnements mensuels pour un sous-ensemble de ces capacites."
    ))
    story.append(SP(10))

    # ══════════════════════════════════════════════════════════════════════
    # PARTIE III : NOTICE D'UTILISATION
    # ══════════════════════════════════════════════════════════════════════
    story.append(add_part('III', 'Notice d\'Utilisation', level=0))
    story.append(SP(8))

    # 3.1 Installation
    story.append(add_section('3.1 Installation et demarrage'))
    story.append(P(
        "UnRobot est accessible de plusieurs manieres. La methode la plus simple consiste a se "
        "rendre sur l'application web deployee sur Vercel, sans aucune installation requise. "
        "L'application se charge dans le navigateur, telecharge le modele ONNX (environ 26 MB) "
        "et est immediatement fonctionnelle. Pour un usage hors-ligne ou en environnement restreint, "
        "UnRobot peut etre clone depuis le depot Git et lance localement avec les commandes "
        "habituelles de Node.js (npm install puis npm run dev)."
    ))
    story.append(P(
        "L'application de bureau Tauri offre une alternative native pour les utilisateurs qui "
        "preferent ne pas dependre d'un navigateur. Elle necessite l'installation de Rust et des "
        "dependances systeme, puis se compile avec cargo tauri build. L'extension VS Code s'installe "
        "directement depuis le marketplace de Visual Studio Code ou via le fichier .vsix disponible "
        "en telechargement. Enfin, l'interface CLI s'utilise directement avec npx tsx src/cli/index.ts "
        "suivi du chemin du fichier a analyser, sans installation supplementaire."
    ))
    story.append(P(
        "Quel que soit le mode d'acces choisi, la premiere utilisation declenche le chargement du "
        "modele ONNX en WebAssembly. Ce chargement est unique : le modele reste en cache pour les "
        "sessions subsequentes, offrant des temps de demarrage quasi-instantanes. La configuration "
        "avancee est accessible via un fichier LIC (Linguistic Intelligence Configuration) qui "
        "permet de personnaliser les seuils de detection, les poids des modules et les parametres "
        "de calibration par langue."
    ))
    story.append(SP(6))

    # 3.2 Tableau de bord
    story.append(add_section('3.2 Page Tableau de bord (Dashboard)'))
    story.append(P(
        "Le tableau de bord constitue le point d'entree principal de l'application. L'interface "
        "d'UnRobot est organisee autour de six pages principales, chacune dediee a un aspect "
        "specifique de l'analyse linguistique. Le tableau ci-dessous presente la structure "
        "de navigation de l'application avec les routes et les fonctionnalites principales."
    ))
    story.append(SP(4))

    pages_data = [
        [PH('Page'), PH('Route'), PH('Fonctionnalites principales')],
        [PCB('Tableau de bord'), PC('/'), PC('Saisie de texte, depot de fichiers, textes d\\'exemple, analyse rapide, score resume')],
        [PCB('Analyse'), PC('/analyse'), PC('Editeur de texte, analyse IA complete, radar, pipeline GPTZero, inspecteur de regles')],
        [PCB('Intelligence'), PC('/intelligence'), PC('Humanisation V2, 7 modes, intensite progressive, diff avant/apres, writing coach')],
        [PCB('Forensique'), PC('/forensics'), PC('8 onglets d\\'analyse forensique, plagiat MinHash, timeline, heatmap, drift')],
        [PCB('Labs'), PC('/labs'), PC('KPIs, historique 50 analyses, experiences, profil empreinte V4, tags')],
        [PCB('Innovation'), PC('/innovation'), PC('Notes de recherche, benchmarks, experiments, knowledge packs, feature flags')],
    ]
    cw_pages = [CONTENT_W * 0.16, CONTENT_W * 0.14, CONTENT_W * 0.70]
    story.append(make_table(pages_data, cw_pages))
    story.append(P("Six pages de l'interface UnRobot avec leurs routes et fonctionnalites", sCaption))
    story.append(P(
        "La zone principale du tableau de bord comprend un champ de saisie de texte avec une zone "
        "de depot pour les fichiers. L'utilisateur peut saisir ou coller du texte directement, deposer un fichier .txt, .md ou "
        ".pdf, ou selectionner un texte d'exemple parmi une bibliotheque predefinie."
    ))
    story.append(P(
        "Deux boutons d'action principaux sont disponibles : Analyser et Humaniser. Le bouton "
        "Analyser lance le pipeline de detection complet et redirige vers la page d'analyse avec "
        "les resultats. Le bouton Humaniser envoie le texte vers la page d'intelligence pour une "
        "humanisation progressive. Un resume du score IA s'affiche directement sur le tableau de "
        "bord des la premiere analyse, avec un indicateur visuel allant du vert (texte humain) au "
        "rouge (texte IA). Des raccourcis vers les pages Analyse, Intelligence, Forensique et Labs "
        "sont accessibles depuis la barre de navigation laterale."
    ))
    story.append(SP(6))

    # 3.3 Page Analyse
    story.append(add_section('3.3 Page Analyse'))
    story.append(P(
        "La page Analyse est l'espace de travail principal pour la detection de texte IA. Elle se "
        "divise en trois zones principales : l'editeur de texte a gauche, la barre d'action en haut "
        "et le panneau d'analyse IA a droite. L'editeur de texte supporte la saisie, le copier-coller "
        "et le depot de fichiers. La barre d'action contient les controles de recherche (mode "
        "recherche activable pour le transfer learning), les options d'analyse et les boutons "
        "d'exportation des resultats."
    ))
    story.append(P(
        "Le panneau d'analyse affiche les resultats sous plusieurs formes. Le score principal (0-100) "
        "est presente en gros avec un code couleur. Un graphique radar visualise les scores des "
        "modules principaux sur plusieurs axes. Un graphique en barres montre les scores par phrase, "
        "permettant d'identifier les sections suspectes. Les panneaux du pipeline GPTZero affichent "
        "les resultats de chaque module : categories de confiance, classification mixte, lissage HMM, "
        "ponderation documentaire, pre-classification ESL et bouclier anti-paraphrase."
    ))
    story.append(P(
        "L'inspecteur de regles permet d'examiner chaque regle linguistique appliquee au texte, "
        "avec les seuils et les valeurs observees. Les statistiques de nettoyage affichent le nombre "
        "de caracteres invisibles supprimes, categorises par type. Le mode recherche, lorsqu'il est "
        "active, enregistre les resultats des analyses dans le systeme de transfer learning, permettant "
        "d'ameliorer continuellement les seuils de detection en fonction des retours de l'utilisateur."
    ))
    story.append(SP(6))

    # 3.4 Page Intelligence
    story.append(add_section('3.4 Page Intelligence'))
    story.append(P(
        "La page Intelligence est le centre de l'humanisation de texte. Elle offre un systeme "
        "d'humanisation V2 complet avec sept modes de transformation, une intensite progressive "
        "de 0 a 100, et un profil de redacteur configurable. Les sept modes couvrent les differentes "
        "strategies d'humanisation : variation syntaxique, enrichissement lexical, modulation du rythme, "
        "ajout de nuances personnelles, variation structurelle, insertion de connecteurs naturels et "
        "adjustement du ton."
    ))

    # Humanization modes table
    modes_data = [
        [PH('Mode'), PH('Strategie'), PH('Intensite recommandee')],
        [PCB('F1 - Variation syntaxique'), PC('Restructure les phrases pour varier les constructions syntaxiques'), PC('20 - 60')],
        [PCB('F2 - Enrichissement lexical'), PC('Remplace les mots generiques par des synonymes plus precis et varies'), PC('30 - 70')],
        [PCB('F3 - Modulation du rythme'), PC('Ajuste la longueur et le rythme des phrases pour un flux plus naturel'), PC('20 - 50')],
        [PCB('F4 - Nuances personnelles'), PC('Ajoute des marqueurs personnels, anecdotes et references individuelles'), PC('40 - 80')],
        [PCB('F5 - Variation structurelle'), PC('Modifie la structure des paragraphes et sections pour plus de diversite'), PC('30 - 60')],
        [PCB('F6 - Connecteurs naturels'), PC('Remplace les connecteurs mecaniques par des transitions plus organiques'), PC('20 - 50')],
        [PCB('F7 - Ajustement du ton'), PC('Adapte le ton et le registre pour plus d\\'authenticite contextuelle'), PC('30 - 70')],
    ]
    cw_modes = [CONTENT_W * 0.25, CONTENT_W * 0.50, CONTENT_W * 0.25]
    story.append(SP(4))
    story.append(make_table(modes_data, cw_modes))
    story.append(P("Sept modes d'humanisation avec intensites recommandees", sCaption))
    story.append(P(
        "Le curseur d'intensite progressive (0-100) permet de controler finement le degre "
        "d'humanisation applique. A basse intensite, seules des modifications minimes sont effectuees "
        "pour preserver au maximum le sens original. A haute intensite, des transformations plus "
        "profondes sont appliquees pour maximiser le score d'humanite. Le systeme effectue "
        "automatiquement des passes successives jusqu'a atteindre le score cible defini par "
        "l'utilisateur, avec un nombre maximal de passes configurable."
    ))
    story.append(P(
        "La vue avant/apres (diff) affiche cote a cote le texte original et le texte humanise, "
        "avec les modifications surlignees en couleur. Le replay de transformation permet de revenir "
        "a n'importe quelle etape du processus d'humanisation. Le Writing Coach analyse le texte "
        "humanise et fournit des recommandations d'amelioration par categorie. Le gestionnaire "
        "d'empreintes permet de sauvegarder et comparer des empreintes stylistiques. Le panneau "
        "d'evolution suit les changements de l'empreinte au fil du temps. Enfin, l'onglet Marketplace "
        "donne acces aux Knowledge Packs, des packs de connaissances telechargeables qui etendent les "
        "capacites d'analyse a des domaines specialises."
    ))
    story.append(SP(6))

    # 3.5 Page Forensique
    story.append(add_section('3.5 Page Forensique'))
    story.append(P(
        "La page Forensique offre huit onglets d'analyse specialisee, chacun dedie a un indicateur "
        "forensique specifique. L'onglet Corrections identifie les corrections automatiques potentielles "
        "dans le texte. L'onglet Plagiat utilise l'algorithme MinHash combine a TF-IDF pour detecter "
        "les similitudes avec d'autres textes. L'onglet Chronologie des phrases presente un graphique "
        "temporel des scores de detection phrase par phrase, revelant les patterns de variation."
    ))
    story.append(P(
        "L'onglet Simulation de detection permet de previsualiser comment differentes versions du "
        "texte seraient scorees par le systeme. L'onglet Carte de chaleur d'humanisation visualise "
        "les zones du texte les plus susceptibles d'avoir ete humanisees. L'onglet Distance de style "
        "mesure la similarite stylistique entre differentes sections du texte. L'onglet Laboratoire "
        "de coherence compare la consistence linguistique entre les parties du document. Enfin, "
        "l'onglet Derive de signature suit l'evolution de l'empreinte stylistique dans le temps, "
        "detectant les changements progressifs ou abrupts qui pourraient indiquer l'intervention "
        "d'outils d'IA ou de differents auteurs."
    ))
    story.append(SP(6))

    # 3.6 Page Labs
    story.append(add_section('3.6 Page Labs'))
    story.append(P(
        "La page Labs est le centre de recherche et d'analyse de l'utilisateur. Le tableau de bord "
        "KPIs affiche les metriques cles : nombre total d'analyses, distribution des scores, "
        "langues analysees et tendance d'evolution. L'historique conserve les 50 dernieres analyses "
        "avec leurs resultats detailles, permettant de suivre l'evolution de la qualite des textes "
        "au fil du temps. Chaque entree de l'historique est cliquable et recharge l'analyse complete."
    ))
    story.append(P(
        "L'onglet Experiences permet de creer et gerer des experiments de benchmark personnalises. "
        "L'utilisateur peut definir des corpus de test, configurer des seuils et comparer les "
        "performances de differentes configurations. L'onglet Profil affiche le tableau detaille de "
        "l'empreinte stylistique V4 avec les 30 dimensions organisees en cinq categories, ainsi que "
        "les tags descriptifs associes. Cette page est particulierement utile pour les chercheurs "
        "et les professionnels qui souhaitent suivre metodiquement l'evolution de leur style d'ecriture "
        "ou mener des experiments de linguistique computationnelle."
    ))
    story.append(SP(6))

    # 3.7 CLI et API REST
    story.append(add_section('3.7 CLI et API REST'))
    story.append(P(
        "L'interface en ligne de commande (CLI) permet d'integrer UnRobot dans des scripts et des "
        "pipelines d'automatisation. Elle est invoquee via npx tsx src/cli/index.ts avec le chemin "
        "du fichier a analyser. Cinq options sont disponibles pour controler le comportement de "
        "l'analyse."
    ))
    story.append(SP(4))

    cli_data = [
        [PH('Commande'), PH('Description')],
        [PC('npx tsx src/cli/index.ts &lt;fichier&gt;'), PC('Analyse complete du fichier avec tous les modules')],
        [PC('--humanize &lt;fichier&gt;'), PC('Analyse suivie d\'une humanisation automatique du texte')],
        [PC('--score-only &lt;fichier&gt;'), PC('Affiche uniquement le score global de 0 a 100')],
        [PC('--forensics &lt;fichier&gt;'), PC('Inclus les huit indicateurs d\'analyse forensique')],
        [PC('--format=text'), PC('Format de sortie lisible par un humain (par defaut)')],
    ]
    cw_cli = [CONTENT_W * 0.40, CONTENT_W * 0.60]
    story.append(make_table(cli_data, cw_cli))
    story.append(P("Commandes CLI disponibles", sCaption))
    story.append(SP(4))

    story.append(P(
        "L'API REST ecoute sur le port 3456 et expose six endpoints. Le endpoint POST /api/analyse "
        "effectue une analyse complete et retourne le score, les modules, le pipeline GPTZero et les "
        "metriques forensiques. Le endpoint POST /api/humanize prend en parametres l'intensite (0-100), "
        "le mode d'humanisation, le score cible et le nombre maximal de passes. Le endpoint POST "
        "/api/detect-humanization retourne les 12 sous-scores AWPA de detection d'humanisation. "
        "Le endpoint POST /api/targeted-humanize permet une humanisation au niveau de la phrase avec "
        "les modes F4 a F7. Le endpoint POST /api/targeted-humanize/apply applique une proposition "
        "de reecriture specifique. Enfin, le endpoint GET /api/health retourne le statut de sante "
        "du service."
    ))

    # API endpoints table
    api_data = [
        [PH('Endpoint'), PH('Methode'), PH('Parametres cles'), PH('Reponse')],
        [PC('/api/analyse'), PCB('POST'), PC('text, language'), PC('Score, modules, pipeline GPTZero, metriques')],
        [PC('/api/humanize'), PCB('POST'), PC('text, intensity, mode, targetScore, maxPasses'), PC('Texte humanise, score avant/apres')],
        [PC('/api/detect-humanization'), PCB('POST'), PC('text'), PC('12 sous-scores AWPA, classification 4 classes')],
        [PC('/api/targeted-humanize'), PCB('POST'), PC('text, sentenceIndex, mode (F4-F7)'), PC('Propositions de reecriture par phrase')],
        [PC('/api/targeted-humanize/apply'), PCB('POST'), PC('text, proposalId'), PC('Texte avec reecriture appliquee')],
        [PC('/api/health'), PCB('GET'), PC('Aucun'), PC('Statut du service, version, modeles charges')],
    ]
    cw_api = [CONTENT_W * 0.24, CONTENT_W * 0.10, CONTENT_W * 0.36, CONTENT_W * 0.30]
    story.append(SP(4))
    story.append(make_table(api_data, cw_api))
    story.append(P("Six endpoints de l'API REST UnRobot (port 3456)", sCaption))
    story.append(SP(6))

    # 3.8 Knowledge Packs et Marketplace
    story.append(add_section('3.8 Knowledge Packs et Marketplace'))
    story.append(P(
        "Les Knowledge Packs sont des packs de connaissances specialises qui etendent les capacites "
        "d'UnRobot a des domaines specifiques. Chaque pack contient des regles linguistiques, des "
        "seuils de detection optimises, des patterns de vocabulaire et des profils de style propres "
        "a un domaine. Le Marketplace permet de parcourir, telecharger et installer ces packs "
        "directement depuis l'interface. Les packs peuvent etre crees par la communaute et partages "
        "sous licence open source, creant un ecosysteme vivant de connaissances linguistiques."
    ))
    story.append(P(
        "Le systeme de packs repose sur une architecture de registre modulaire (LIC) qui separe "
        "les connaissances du code de l'application. Cette separation permet de mettre a jour les "
        "packs independamment du logiciel, de creer des packs personnalises pour des organisations "
        "specifiques, et de partager des configurations optimisees entre les utilisateurs. Le moteur "
        "d'evolution des connaissances (LKE) suit l'evolution des packs au fil du temps et notifie "
        "l'utilisateur des mises a jour disponibles."
    ))
    story.append(SP(6))

    # 3.9 Configuration avancee
    story.append(add_section('3.9 Configuration avancee'))
    story.append(P(
        "UnRobot offre un niveau de configuration avancee qui permet aux utilisateurs experts "
        "d'adapter le comportement de la detection a leurs besoins specifiques. Le fichier LIC "
        "(Linguistic Intelligence Configuration) est le point d'entree principal pour cette "
        "personnalisation. Il permet de modifier les seuils de detection par langue, d'ajuster "
        "les poids des modules d'analyse, de configurer les parametres du pipeline GPTZero et "
        "de definir des regles personnalisees pour le mode recherche."
    ))
    story.append(P(
        "Les feature flags permettent d'activer ou de desactiver des fonctionnalites experimentales "
        "sans modifier le code source. Le mode recherche, lorsqu'il est active, enregistre les "
        "resultats des analyses dans un systeme de transfer learning qui ameliore progressivement "
        "les seuils de detection. Les utilisateurs peuvent egalement configurer les parametres "
        "d'humanisation par defaut (mode, intensite, score cible, nombre maximal de passes) et les "
        "parametres de l'empreinte stylistique (nombre de dimensions, categories actives, frequence "
        "de mise a jour). Toute la configuration est stockee localement et n'est jamais transmise "
        "a un serveur externe."
    ))
    story.append(SP(6))

    # 3.10 Depannage et FAQ
    story.append(add_section('3.10 Depannage et FAQ'))
    story.append(P(
        "Cette section repond aux questions les plus frequentes et aux problemes courants rencontres "
        "par les utilisateurs d'UnRobot. Si vous rencontrez un probleme non couvert ici, consultez "
        "le depot GitHub ou ouvrez une issue pour obtenir de l'aide de la communaute."
    ))
    story.append(SP(4))

    faq_items = [
        ("Le modele ONNX ne se charge pas.",
         "Verifiez votre connexion Internet lors de la premiere utilisation. Le modele de 26 MB "
         "doit etre telecharge une fois. Si le probleme persiste, videz le cache du navigateur et "
         "rechargez l'application. L'erreur la plus courante est un bloqueur de contenu qui empeche "
         "le telechargement des fichiers .wasm."),

        ("Les scores semblent incorrects pour ma langue.",
         "Assurez-vous que la langue est correctement detectee. UnRobot supporte le francais, "
         "l'anglais et l'arabe avec des calibrations specifiques. Pour les autres langues, le "
         "systeme utilise les seuils par defaut qui peuvent etre moins precis. Vous pouvez forcer "
         "la langue dans les parametres avances si la detection automatique est incorrecte."),

        ("L'humanisation modifie trop le sens de mon texte.",
         "Reduisez l'intensite d'humanisation (curseur a 20-30 au lieu de 80-100). Utilisez le "
         "mode variation syntaxique plutot que le mode enrichissement lexical. Verifiez egalement "
         "la vue avant/apres (diff) pour identifier les modifications problematiques et utilisez "
         "le replay de transformation pour revenir a une etape anterieure."),

        ("L'API REST ne repond pas.",
         "Verifiez que le port 3456 n'est pas utilise par un autre service. Lancez le serveur avec "
         "la commande appropriee et consultez le endpoint GET /api/health pour verifier le statut. "
         "Si vous utilisez un proxy ou un pare-feu, assurez-vous que le port est autorise."),

        ("Puis-je utiliser UnRobot hors ligne ?",
         "Oui, apres le premier chargement du modele ONNX, UnRobot fonctionne entierement hors ligne. "
         "Toutes les analyses sont effectuees localement dans le navigateur. Seule la premiere visite "
         "necessite une connexion pour telecharger les fichiers WASM. L'application de bureau Tauri "
         "est particulierement adaptee a un usage hors ligne permanent."),
    ]

    for q, a in faq_items:
        story.append(KeepTogether([
            P(f'<b>{q}</b>', sBodyLeft),
            P(a),
            SP(4),
        ]))

    story.append(P(
        "Pour toute question supplementaire, le depot GitHub d'UnRobot contient une documentation "
        "technique complete, des guides de contribution et un systeme de suivi des issues. La "
        "communaute est active et repond generalement aux questions en moins de 24 heures. Les "
        "rapports de bugs detailles (avec le texte d'entree et le resultat obtenu) sont particulierement "
        "apprecies et aident a ameliorer le produit pour l'ensemble des utilisateurs."
    ))

    return story


# ═══════════════════════════════════════════════════════════════════════════════
# MAIN EXECUTION
# ═══════════════════════════════════════════════════════════════════════════════

def main():
    print('=== UnRobot Rapport Produit - Generation PDF ===\n')

    # Step 1: Generate cover HTML
    print('[1/5] Generating cover HTML (Template 01 - HUD Data Terminal)...')
    generate_cover_html()

    # Step 2: Validate cover HTML
    print('[2/5] Validating cover HTML...')
    result = subprocess.run(
        [sys.executable, os.path.join(PDF_SKILL_DIR, 'scripts', 'poster_validate.py'),
         'check-html', COVER_HTML],
        capture_output=True, text=True
    )
    print(f'  Validate exit code: {result.returncode}')
    if result.stdout:
        print(f'  {result.stdout.strip()[:300]}')

    # Step 3: Render cover to PDF
    print('[3/5] Rendering cover PDF via html2poster.js...')
    h2p_cjs = '/home/z/my-project/scripts/html2poster.cjs'
    if os.path.exists(h2p_cjs):
        h2p = h2p_cjs
    else:
        h2p = os.path.join(PDF_SKILL_DIR, 'scripts', 'html2poster.js')
    result = subprocess.run(
        ['node', h2p, COVER_HTML, '--width', '794px', '--output', COVER_PDF],
        capture_output=True, text=True, timeout=120
    )
    print(f'  html2poster exit code: {result.returncode}')
    if result.stdout:
        for line in result.stdout.strip().split('\n'):
            print(f'  {line}')
    if result.returncode != 0 and result.stderr:
        print(f'  STDERR: {result.stderr[:500]}')

    if not os.path.exists(COVER_PDF):
        print(f'  ERROR: Cover PDF not generated at {COVER_PDF}')
        # Create a blank cover as fallback
        from reportlab.pdfgen import canvas as cv
        c = cv.Canvas(COVER_PDF, pagesize=(PAGE_W, PAGE_H))
        c.setFillColor(PAGE_BG)
        c.rect(0, 0, PAGE_W, PAGE_H, fill=1, stroke=0)
        c.setFillColor(HEADER_FILL)
        c.setFont('NotoSerifSC-Bold', 48)
        c.drawString(54, PAGE_H - 300, 'UnRobot')
        c.setFont('NotoSerifSC-Bold', 16)
        c.drawString(54, PAGE_H - 340, 'Detection IA 100% Locale')
        c.setFillColor(TEXT_MUTED)
        c.setFont('Carlito', 12)
        c.drawString(54, PAGE_H - 380, 'Rapport Produit et Notice d\'Utilisation')
        c.save()
        print('  Fallback: blank cover created')

    # Step 4: Build body PDF
    print('[4/5] Building body PDF with ReportLab...')
    story = build_story()

    doc = TocDocTemplate(
        BODY_PDF,
        pagesize=A4,
        leftMargin=MARGIN_L,
        rightMargin=MARGIN_R,
        topMargin=MARGIN_T,
        bottomMargin=MARGIN_B,
        title='UnRobot - Rapport Produit',
        author='UnRobot',
        subject='Detection de texte IA - Plateforme 100% cote client',
    )
    doc.multiBuild(story, onLaterPages=page_bg, onFirstPage=page_bg)
    print(f'  Body PDF written to {BODY_PDF}')

    # Step 5: Merge cover + body with metadata and page size fix
    print('[5/5] Merging cover + body...')
    try:
        from pypdf import PdfReader, PdfWriter, Transformation
        reader_cover = PdfReader(COVER_PDF)
        reader_body = PdfReader(BODY_PDF)
        writer = PdfWriter()

        # Add cover page scaled to exact A4
        cover_page = reader_cover.pages[0]
        cover_w = float(cover_page.mediabox.width)
        cover_h = float(cover_page.mediabox.height)
        # Scale cover to match body A4
        sx = PAGE_W / cover_w
        sy = PAGE_H / cover_h
        cover_page.scale(sx, sy)
        cover_page.mediabox.upper_right = (PAGE_W, PAGE_H)
        cover_page.mediabox.lower_left = (0, 0)
        writer.add_page(cover_page)

        for page in reader_body.pages:
            writer.add_page(page)

        # Set metadata
        writer.add_metadata({
            '/Title': 'UnRobot - Rapport Produit',
            '/Author': 'UnRobot',
            '/Creator': 'UnRobot PDF Generator (ReportLab + html2poster)',
            '/Subject': 'Detection de texte IA - Plateforme 100% cote client',
        })

        with open(OUTPUT_PATH, 'wb') as f:
            writer.write(f)

        total_pages = 1 + len(reader_body.pages)
        print(f'  Merged PDF: {OUTPUT_PATH} ({total_pages} pages)')

    except ImportError:
        # Fallback: use PyPDF2
        try:
            from PyPDF2 import PdfReader, PdfWriter
            reader_cover = PdfReader(COVER_PDF)
            reader_body = PdfReader(BODY_PDF)
            writer = PdfWriter()

            for page in reader_cover.pages:
                writer.add_page(page)
            for page in reader_body.pages:
                writer.add_page(page)

            with open(OUTPUT_PATH, 'wb') as f:
                writer.write(f)

            total_pages = len(reader_cover.pages) + len(reader_body.pages)
            print(f'  Merged PDF (PyPDF2): {OUTPUT_PATH} ({total_pages} pages)')
        except ImportError:
            print('  WARNING: pypdf not available, copying body as final')
            shutil.copy2(BODY_PDF, OUTPUT_PATH)
            total_pages = '?'

    print(f'\n=== DONE: {OUTPUT_PATH} ({total_pages} pages) ===')
    return OUTPUT_PATH


if __name__ == '__main__':
    main()