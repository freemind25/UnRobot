#!/usr/bin/env python3
"""
UnRobot — Plan d'Action Opérationnel
PDF Report via ReportLab + Playwright cover
"""

import os, sys, hashlib, subprocess
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import inch, mm, cm
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_JUSTIFY, TA_RIGHT
from reportlab.platypus import (
    Paragraph, Spacer, Table, TableStyle, PageBreak,
    KeepTogether, Image, HRFlowable
)
from reportlab.platypus.tableofcontents import TableOfContents
from reportlab.platypus import SimpleDocTemplate
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase.pdfmetrics import registerFontFamily
from pypdf import PdfReader, PdfWriter

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# PATHS
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
FONT_DIR = '/usr/share/fonts'
OUTPUT_BODY = '/home/z/my-project/download/unrobot_plan_action_body.pdf'
OUTPUT_COVER_HTML = '/home/z/my-project/download/cover_action_plan.html'
OUTPUT_COVER_PDF = '/home/z/my-project/download/unrobot_plan_action_cover.pdf'
OUTPUT_FINAL = '/home/z/my-project/download/UnRobot_Plan_Action_Operationnel.pdf'
PDF_SKILL_DIR = '/home/z/my-project/skills/pdf'

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# CASCADE PALETTE (auto-generated)
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
PAGE_BG       = colors.HexColor('#f5f5f4')
SECTION_BG    = colors.HexColor('#f2f1f0')
CARD_BG       = colors.HexColor('#ebeae8')
TABLE_STRIPE  = colors.HexColor('#ededeb')
HEADER_FILL   = colors.HexColor('#4e4732')
COVER_BLOCK   = colors.HexColor('#746c56')
BORDER        = colors.HexColor('#c5bfac')
ICON          = colors.HexColor('#a48e4b')
ACCENT        = colors.HexColor('#92761f')
ACCENT_2      = colors.HexColor('#3aa0c2')
TEXT_PRIMARY   = colors.HexColor('#151513')
TEXT_MUTED     = colors.HexColor('#7e7c74')
SEM_SUCCESS   = colors.HexColor('#529067')
SEM_WARNING   = colors.HexColor('#8c7443')
SEM_ERROR     = colors.HexColor('#a25b54')
SEM_INFO      = colors.HexColor('#507aa4')

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# FONT REGISTRATION
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
pdfmetrics.registerFont(TTFont('NotoSerifSC', f'{FONT_DIR}/truetype/noto-serif-sc/NotoSerifSC-Regular.ttf'))
pdfmetrics.registerFont(TTFont('NotoSerifSC-Bold', f'{FONT_DIR}/truetype/noto-serif-sc/NotoSerifSC-Bold.ttf'))
pdfmetrics.registerFont(TTFont('Noto Sans SC', f'{FONT_DIR}/truetype/noto-serif-sc/NotoSerifSC-Regular.ttf'))
pdfmetrics.registerFont(TTFont('Noto Sans SC Bold', f'{FONT_DIR}/truetype/noto-serif-sc/NotoSerifSC-Bold.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif', f'{FONT_DIR}/truetype/freefont/FreeSerif.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-Bold', f'{FONT_DIR}/truetype/freefont/FreeSerifBold.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-Italic', f'{FONT_DIR}/truetype/freefont/FreeSerifItalic.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-BoldItalic', f'{FONT_DIR}/truetype/freefont/FreeSerifBoldItalic.ttf'))
pdfmetrics.registerFont(TTFont('DejaVuSans', f'{FONT_DIR}/truetype/dejavu/DejaVuSansMono.ttf'))
pdfmetrics.registerFont(TTFont('DejaVuSansBold', f'{FONT_DIR}/truetype/dejavu/DejaVuSansMono-Bold.ttf'))
registerFontFamily('NotoSerifSC', normal='NotoSerifSC', bold='NotoSerifSC-Bold')
registerFontFamily('Noto Sans SC', normal='Noto Sans SC', bold='Noto Sans SC Bold')
registerFontFamily('FreeSerif', normal='FreeSerif', bold='FreeSerif-Bold', italic='FreeSerif-Italic', boldItalic='FreeSerif-BoldItalic')
registerFontFamily('DejaVuSans', normal='DejaVuSans', bold='DejaVuSans')

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# STYLES
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
PAGE_W, PAGE_H = A4
MARGIN_L = 1.0 * inch
MARGIN_R = 1.0 * inch
MARGIN_T = 0.9 * inch
MARGIN_B = 0.9 * inch
AVAIL_W = PAGE_W - MARGIN_L - MARGIN_R

# Body style
body_style = ParagraphStyle(
    name='Body', fontName='FreeSerif', fontSize=10.5, leading=17,
    alignment=TA_JUSTIFY, spaceAfter=6, textColor=TEXT_PRIMARY,
)
body_left = ParagraphStyle(
    name='BodyLeft', fontName='FreeSerif', fontSize=10.5, leading=17,
    alignment=TA_LEFT, spaceAfter=6, textColor=TEXT_PRIMARY,
)

# Heading styles
h1_style = ParagraphStyle(
    name='H1', fontName='FreeSerif-Bold', fontSize=20, leading=28,
    spaceBefore=18, spaceAfter=10, textColor=TEXT_PRIMARY,
)
h2_style = ParagraphStyle(
    name='H2', fontName='FreeSerif-Bold', fontSize=14, leading=20,
    spaceBefore=14, spaceAfter=8, textColor=TEXT_PRIMARY,
)
h3_style = ParagraphStyle(
    name='H3', fontName='FreeSerif-Bold', fontSize=11.5, leading=16,
    spaceBefore=10, spaceAfter=6, textColor=TEXT_PRIMARY,
)

# Table styles
tbl_header_style = ParagraphStyle(
    name='TblHeader', fontName='FreeSerif-Bold', fontSize=9.5, leading=13,
    alignment=TA_CENTER, textColor=colors.white,
)
tbl_cell_style = ParagraphStyle(
    name='TblCell', fontName='FreeSerif', fontSize=9, leading=13,
    alignment=TA_LEFT, textColor=TEXT_PRIMARY,
)
tbl_cell_center = ParagraphStyle(
    name='TblCellCenter', fontName='FreeSerif', fontSize=9, leading=13,
    alignment=TA_CENTER, textColor=TEXT_PRIMARY,
)

# Caption
caption_style = ParagraphStyle(
    name='Caption', fontName='FreeSerif-Italic', fontSize=9, leading=13,
    alignment=TA_CENTER, textColor=TEXT_MUTED, spaceBefore=3, spaceAfter=6,
)

# Bullet
bullet_style = ParagraphStyle(
    name='Bullet', fontName='FreeSerif', fontSize=10.5, leading=17,
    alignment=TA_LEFT, spaceAfter=4, textColor=TEXT_PRIMARY,
    leftIndent=18, bulletIndent=6,
)

# Callout
callout_style = ParagraphStyle(
    name='Callout', fontName='FreeSerif-Italic', fontSize=10.5, leading=17,
    alignment=TA_LEFT, spaceAfter=6, textColor=ACCENT,
    leftIndent=24, borderPadding=6,
)

# TOC styles
toc_level0 = ParagraphStyle(
    name='TOC0', fontName='FreeSerif-Bold', fontSize=12, leading=20,
    leftIndent=0, textColor=TEXT_PRIMARY,
)
toc_level1 = ParagraphStyle(
    name='TOC1', fontName='FreeSerif', fontSize=10.5, leading=18,
    leftIndent=20, textColor=TEXT_MUTED,
)

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# HELPER FUNCTIONS
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

def heading(text, style, level=0):
    """Create heading with TOC bookmark."""
    key = f'h_{hashlib.md5(text.encode()).hexdigest()[:8]}'
    p = Paragraph(f'<a name="{key}"/>{text}', style)
    p.bookmark_name = key
    p.bookmark_level = level
    p.bookmark_text = text
    p.bookmark_key = key
    return p

def para(text):
    return Paragraph(text, body_style)

def para_left(text):
    return Paragraph(text, body_left)

def bullet(text):
    return Paragraph(f'<bullet>&bull;</bullet> {text}', bullet_style)

def make_table(headers, rows, col_ratios=None):
    """Build a centered table with palette colors."""
    n_cols = len(headers)
    if col_ratios is None:
        col_ratios = [1.0 / n_cols] * n_cols
    col_widths = [r * AVAIL_W for r in col_ratios]

    # Ensure total doesn't exceed available width
    total = sum(col_widths)
    if total > AVAIL_W:
        scale = AVAIL_W * 0.98 / total
        col_widths = [w * scale for w in col_widths]

    data = [[Paragraph(f'<b>{h}</b>', tbl_header_style) for h in headers]]
    for row in rows:
        data.append([Paragraph(str(c), tbl_cell_style) if not isinstance(c, Paragraph) else c for c in row])

    table = Table(data, colWidths=col_widths, hAlign='CENTER')

    style_cmds = [
        ('BACKGROUND', (0, 0), (-1, 0), HEADER_FILL),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('LEFTPADDING', (0, 0), (-1, -1), 8),
        ('RIGHTPADDING', (0, 0), (-1, -1), 8),
        ('TOPPADDING', (0, 0), (-1, -1), 6),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
        ('GRID', (0, 0), (-1, -1), 0.5, BORDER),
    ]
    for i in range(1, len(data)):
        bg = colors.white if i % 2 == 1 else TABLE_STRIPE
        style_cmds.append(('BACKGROUND', (0, i), (-1, i), bg))

    table.setStyle(TableStyle(style_cmds))
    return table

def safe_keep(elements):
    """Keep elements together if total height is reasonable."""
    total_h = 0
    for el in elements:
        try:
            w, h = el.wrap(AVAIL_W, PAGE_H)
            total_h += h
        except:
            pass
    max_h = PAGE_H * 0.4
    if total_h <= max_h:
        return [KeepTogether(elements)]
    elif len(elements) >= 2:
        return [KeepTogether(elements[:2])] + list(elements[2:])
    return list(elements)


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# TOC DOC TEMPLATE
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

class TocDocTemplate(SimpleDocTemplate):
    def afterFlowable(self, flowable):
        if hasattr(flowable, 'bookmark_name'):
            level = getattr(flowable, 'bookmark_level', 0)
            text = getattr(flowable, 'bookmark_text', '')
            key = getattr(flowable, 'bookmark_key', '')
            self.notify('TOCEntry', (level, text, self.page, key))

    def handle_pageEnd(self):
        super().handle_pageEnd()


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# PAGE NUMBER FOOTER
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

def add_page_number(canvas, doc):
    canvas.saveState()
    canvas.setFont('FreeSerif', 8)
    canvas.setFillColor(TEXT_MUTED)
    page_num = canvas.getPageNumber()
    if page_num > 1:
        text = f"UnRobot — Plan d'Action Opérationnel  |  {page_num}"
        canvas.drawCentredString(PAGE_W / 2, 0.5 * inch, text)
    canvas.restoreState()


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# BUILD DOCUMENT BODY
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

story = []

# --- TOC ---
toc = TableOfContents()
toc.levelStyles = [toc_level0, toc_level1]
story.append(toc)
story.append(PageBreak())

# ══════════════════════════════════════════════
# CHAPTER 1: CONTEXTE ET OBJECTIFS STRATÉGIQUES
# ══════════════════════════════════════════════
story.append(heading('<b>1. Contexte et Objectifs Stratégiques</b>', h1_style, 0))
story.append(Spacer(1, 8))

story.append(heading('<b>1.1 État actuel du projet</b>', h2_style, 1))
story.append(para(
    "UnRobot est une plateforme d'intelligence linguistique personnelle (PLI) développée "
    "entièrement en local, sans aucune dépendance cloud. Après dix sprints de développement intensif, "
    "le projet dispose d'un moteur d'analyse linguistique à 20 modules (LIC), d'un système de connaissances "
    "modulaires (LKE) avec des Knowledge Packs importables et exportables, et d'un moteur forensique complet "
    "capable de détecter le plagiat via l'algorithme MinHash, d'analyser les dérives stylistiques et de suivre "
    "l'évolution temporelle de l'écriture d'un auteur. L'interface utilisateur compte cinq pages principales, "
    "dix fonctionnalités avancées et un benchmark de performance inférieur à 25 millisecondes par analyse complète."
))
story.append(para(
    "La phase de stabilisation et de documentation qui vient de s'achever a produit le dossier engineering "
    "complet : spécification des exigences (SSRS avec 25 exigences fonctionnelles), architecture technique "
    "(ARCHITECTURE.md avec dix sections), feuille de route (ROADMAP.md), quatre décisions architecturales "
    "(ADR), un registre scientifique initial avec six métriques formalisées (burstiness, vocabulaire, "
    "perplexité, entropie, transition, voix) et une stratégie de validation. Cette fondation documentaire "
    "est désormais le référentiel unique pour toutes les décisions de conception et de développement."
))

story.append(heading("<b>1.2 Vision du plan d'action</b>", h2_style, 1))
story.append(para(
    "Le présent plan d'action opérationnel traduit la roadmap en tâches concrètes, chiffrées et priorisées. "
    "Il couvre quatre phases de développement progressif, de la livraison de fonctionnalités d'export à court terme "
    "jusqu'à l'industrialisation complète de la plateforme à long terme. Chaque phase est décomposée en lots de "
    "travail avec des identifiants uniques, des dépendances explicites, des estimations d'effort et des critères "
    "de validation mesurables. L'objectif est de fournir une boussole exécutable qui permet à tout contributeur "
    "de comprendre immédiatement ce qui doit être fait, dans quel ordre, et comment vérifier que c'est bien fait."
))
story.append(para(
    "Ce document s'adresse à l'équipe de développement et aux parties prenantes du projet. Il doit être "
    "consulté comme référence unique pour la planification des sprints, l'allocation des ressources et le suivi "
    "des jalons. Les priorités sont établies sur la base de la valeur utilisateur, de la faisabilité technique "
    "et de la dépendance entre les lots. Les estimations d'effort sont exprimées en points de complexité "
    "(1 point = environ une demi-journée de travail concentré pour un développeur familier avec le codebase)."
))

story.append(Spacer(1, 12))

# Summary metrics table
story.append(heading('<b>1.3 Bilan chiffré</b>', h2_style, 1))
story.append(Spacer(1, 6))

metrics_headers = ['Indicateur', 'Valeur actuelle', 'Cible QAF', 'Cible Phase 3']
metrics_rows = [
    ['Modules LIC', '20', '20', '25+'],
    ['Benchmark (ms)', '< 25', '< 25', '< 20'],
    ['Couverture de tests', 'En progression', '80%', '> 85%'],
    ['Entrees registre scientifique', '6', '20+', '25+'],
    ['Corpus N1 (textes)', '0', '100', '100'],
    ['Corpus N2 (textes)', '0', '1 000', '1 000'],
    ['Knowledge Packs', '1 (defaut)', '1', '5+'],
    ['Pages UI', '5', '5', '6+'],
    ['Formats d\'export', '0', '0', 'PDF + Markdown'],
]
t = make_table(metrics_headers, metrics_rows, [0.30, 0.22, 0.24, 0.24])
story.append(t)
story.append(Paragraph('Tableau 1 — Bilan chiffré et cibles par phase', caption_style))
story.append(Spacer(1, 18))


# ══════════════════════════════════════════════
# CHAPTER 2: PHASE QAF — QUALITY ASSURANCE FRAMEWORK
# ══════════════════════════════════════════════
story.append(heading('<b>2. Phase QAF — Quality Assurance Framework (Priorite Absolue)</b>', h1_style, 0))
story.append(Spacer(1, 8))

story.append(para(
    "Le QAF est la priorite absolue du plan d'action. Avant d'ajouter la moindre fonctionnalite, "
    "il faut etablir un filet de qualite qui garantisse que chaque evolution est validee automatiquement. "
    "Ce chapitre integre les contributions de la critique QAF (16 sprints initiaux restructures en 4 phases) "
    "et le Scientific Validation Protocol (SVP) qui en constitue le socle methodologique. Le QAF repose "
    "sur quatre piliers de validation : Software, Scientific, Linguistic et Product."
))

story.append(heading('<b>2.1 Lot QAF-0 : Fondations (Infrastructure QA + Corpus + Reproductibilite)</b>', h2_style, 1))
story.append(para(
    "Cette phase pose les fondations sans lesquelles rien d'autre n'est credible. Elle produit "
    "l'infrastructure de tests, le corpus de developpement (N1), la garantie de reproductibilite "
    "et la commande <b>npm run quality</b> qui devient la porte de qualite unique du projet. "
    "Le SVP (document separe, reference : engineering/SVP.md) fournit le protocole scientifique "
    "de reference pour la construction du corpus et l'etablissement des valeurs de reference."
))

qaf0_headers = ['ID Tache', 'Description', 'Dependance', 'Effort', 'Critere de validation']
qaf0_rows = [
    ['QAF-0-A', 'Structurer /tests en 7 dossiers (unit, integration, regression, performance, scientific, datasets, fixtures/snapshots/reports)',
     '—', '2 pts', 'Structure conforme au SVP, scripts de bootstrapping operationnels'],
    ['QAF-0-B', 'Construire le corpus N1 (100 textes) avec metadonnees completes selon le SVP',
     'QAF-0-A', '5 pts', '100 textes avec schema JSON valide, 9 categories couvertes'],
    ['QAF-0-C', 'Implementer la commande npm run quality (lint + TS + tests + benchmarks + rapport)',
     'QAF-0-A', '4 pts', 'Commande executable, rapport genere en Markdown, code erreur si echec'],
    ['QAF-0-D', 'Garantir la reproductibilite : meme entree, meme version, meme resultat (SVP-15)',
     'QAF-0-B', '3 pts', '10 executions sur N1 = resultats identiques a la precision flottante pres'],
    ['QAF-0-E', 'Ecrire le SVP (Scientific Validation Protocol) v1.0',
     '—', '3 pts', 'Document complet avec 9 sections, 8 etapes de construction'],
    ['QAF-0-F', 'Calculer les premieres valeurs de reference (6 metriques du registre) sur N1',
     'QAF-0-B, QAF-0-E', '4 pts', 'Fiches de metriques remplies pour les 6 metriques initiales'],
]
story.append(Spacer(1, 6))
t = make_table(qaf0_headers, qaf0_rows, [0.10, 0.35, 0.12, 0.10, 0.33])
story.append(t)
story.append(Paragraph('Tableau 2a — Decomposition du lot QAF-0 (Fondations)', caption_style))
story.append(Spacer(1, 12))

story.append(heading('<b>2.2 Lot QAF-1 : Validation du moteur (Tests unitaires, integration, scientifiques, regression, explainabilite)</b>', h2_style, 1))
story.append(para(
    "Cette phase est le coeur du QAF. Elle valide l'ensemble du moteur LIC avec des tests unitaires "
    "individuels pour chaque module, des tests d'integration du pipeline complet, des tests scientifiques "
    "bases sur les valeurs de reference du SVP, des tests de regression par snapshot et des tests "
    "d'explicabilite qui garantissent qu'aucun score n'est orphelin d'explication."
))

qaf1_headers = ['ID Tache', 'Description', 'Dependance', 'Effort', 'Critere de validation']
qaf1_rows = [
    ['QAF-1-A', 'Tests unitaires des 20 modules LIC (entrees valides, invalides, limites, vide, long, Unicode)',
     'QAF-0-A', '8 pts', 'Couverture > 80% sur chaque module LIC'],
    ['QAF-1-B', 'Tests d\'integration du pipeline complet (saisie, analyse, evidence, recommendations, export)',
     'QAF-1-A', '5 pts', 'Pipeline complet teste de bout en bout, 3 scenarios'],
    ['QAF-1-C', 'Tests scientifiques : valeur attendue + tolerance pour chaque metrique (selon SVP)',
     'QAF-0-F', '6 pts', 'Toutes les metriques valides ou provisionnelles sur N1'],
    ['QAF-1-D', 'Tests de regression (snapshots) : comparaison automatique des resultats version N vs N+1',
     'QAF-0-D', '4 pts', '0 ecart hors tolerance sur le corpus N1'],
    ['QAF-1-E', 'Tests d\'explicabilite : chaque score possede une preuve, explication, recommandation et confiance',
     'QAF-1-A', '3 pts', '0 score orphelin sur un echantillon de 50 textes'],
    ['QAF-1-F', 'Configuration Stryker pour le mutation testing (detecte les seuils modifies sans impact)',
     'QAF-1-A', '4 pts', 'Mutation score > 70% sur les modules a seuils'],
    ['QAF-1-G', 'Configuration fast-check pour le property-based testing (invariants : score dans [0,1], etc.)',
     'QAF-1-A', '3 pts', '100 000 textes generes, 0 violation d\'invariant'],
]
story.append(Spacer(1, 6))
t = make_table(qaf1_headers, qaf1_rows, [0.10, 0.35, 0.12, 0.10, 0.33])
story.append(t)
story.append(Paragraph('Tableau 2b — Decomposition du lot QAF-1 (Validation du moteur)', caption_style))
story.append(Spacer(1, 12))

story.append(heading('<b>2.3 Lot QAF-2 : Validation avancee (Performance, Fingerprint, Humanization, KPs, Dashboard)</b>', h2_style, 1))
story.append(para(
    "Cette phase etend la validation aux composants avances d'UnRobot : performance sous charge, "
    "coherence des empreintes stylistiques, qualite de l'humanisation, integrite des Knowledge Packs "
    "et creation du dashboard qualite interne. Elle inclut egalement les tests de robustesse "
    "(texte vide, 1 mot, 100 000 mots, emoji, OCR, texte bruite) et les tests UX."
))

qaf2_headers = ['ID Tache', 'Description', 'Effort', 'Critere de validation']
qaf2_rows = [
    ['QAF-2-A', 'Tests de performance : 100 000 mots en < 1s, memoire < 500 MB, temps/module mesure',
     '4 pts', 'Benchmark automatise dans CI, seuils respectes'],
    ['QAF-2-B', 'Tests Fingerprint : meme auteur = meme empreinte, autre auteur = empreinte differente, apres humanisation = preservee',
     '3 pts', '10 profils testes, 0 faux positif sur la stabilite'],
    ['QAF-2-C', 'Tests Humanization : mesure lexique, lisibilite, variete, repetitions avant/apres',
     '3 pts', '8 dimensions mesurees, amelioration coherente apres humanisation'],
    ['QAF-2-D', 'Tests Knowledge Packs : import, validation, migration, rollback, checksum, compatibilite',
     '3 pts', 'Cycle de vie complet teste sur 3 packs'],
    ['QAF-2-E', 'Tests de robustesse : vide, 1 mot, 100K mots, emoji, Unicode, Markdown, HTML, OCR, PDF, texte bruite',
     '3 pts', '0 crash, comportement defini pour chaque cas'],
    ['QAF-2-F', 'Dashboard qualite interne (coverage, performance, regression, scientific, explainability)',
     '3 pts', 'Dashboard accessible, 6 indicateurs visuels mis a jour par CI'],
]
story.append(Spacer(1, 6))
t = make_table(qaf2_headers, qaf2_rows, [0.10, 0.40, 0.10, 0.40])
story.append(t)
story.append(Paragraph('Tableau 2c — Decomposition du lot QAF-2 (Validation avancee)', caption_style))
story.append(Spacer(1, 12))

story.append(heading('<b>2.4 Lot QAF-3 : Validation scientifique (SVP complet, corpus N2, benchmarks)</b>', h2_style, 1))
story.append(para(
    "Cette phase finale du QAF deploie le protocole scientifique complet. Elle construit le corpus "
    "scientifique N2 (1 000 textes), valide toutes les metriques LIC sur ce corpus, produit les "
    "rapports de validation officiels et active le Quality Score composite. C'est cette phase qui "
    "transforme UnRobot d'un produit techniquement bien teste en un produit scientifiquement credible."
))

qaf3_headers = ['ID Tache', 'Description', 'Dependance', 'Effort', 'Critere de validation']
qaf3_rows = [
    ['QAF-3-A', 'Construire le corpus N2 (1 000 textes) avec labelage complet selon le SVP',
     'QAF-0-B', '15 pts', '1 000 textes, labelage triple (confirme/probable/synthetique)'],
    ['QAF-3-B', 'Valider toutes les metriques LIC sur N2 : F1 > 0.75, separation > 70%, tolerance respectee',
     'QAF-3-A, QAF-0-F', '8 pts', 'Rapport de validation v1.0 genere automatiquement'],
    ['QAF-3-C', 'Activer le Quality Score composite (coverage + mutation + regression + perf + sci + explain)',
     'QAF-3-B', '3 pts', 'Score calcule et affiche dans chaque rapport de release'],
    ['QAF-3-D', 'Enrichir le versionning : v2.8 Quality 94 Scientific 96 Regression 2 Performance 98',
     'QAF-3-C', '2 pts', 'Versionning enrichi automatique dans le CI'],
    ['QAF-3-E', 'Construire le corpus N3 (5 000+ textes) pour benchmarks de recherche',
     'QAF-3-A', '10 pts', 'Corpus versionne, utilise uniquement pour benchmarks officiels'],
]
story.append(Spacer(1, 6))
t = make_table(qaf3_headers, qaf3_rows, [0.10, 0.35, 0.12, 0.10, 0.33])
story.append(t)
story.append(Paragraph('Tableau 2d — Decomposition du lot QAF-3 (Validation scientifique)', caption_style))
story.append(Spacer(1, 12))

story.append(heading('<b>2.5 Objectifs de couverture progressifs</b>', h2_style, 1))
story.append(para(
    "La couverture de tests suit un objectif progressif adapte a la maturite du projet. Le seuil "
    "de 90% est un objectif d'excellence a long terme, pas une exigence immediatement applicable. "
    "Chaque niveau est associe a un jalon du projet."
))

cov_headers = ['Niveau', 'Objectif couverture', 'Jalon associe', 'Condition d\'acces']
cov_rows = [
    ['MVP', '70%', 'Apres QAF-1', 'Tous les modules LIC ont des tests unitaires de base'],
    ['Stable', '80%', 'Apres QAF-2', 'Tests d\'integration et de regression operationnels'],
    ['Production', '85%', 'Apres Phase 3.1 complete', 'Export et heatmap integres aux tests'],
    ['Excellence', '90%+', 'Apres Phase 4', 'Tous les lots valides, mutation score > 80%'],
]
story.append(Spacer(1, 6))
t = make_table(cov_headers, cov_rows, [0.12, 0.20, 0.30, 0.38])
story.append(t)
story.append(Paragraph('Tableau 2e — Objectifs de couverture progressifs', caption_style))
story.append(Spacer(1, 18))


# ══════════════════════════════════════════════
# CHAPTER 3: PHASE 3.1 — EXPORT & RAPPORTS
# ══════════════════════════════════════════════
story.append(heading('<b>3. Phase 3.1 — Export et Rapports (Court Terme)</b>', h1_style, 0))
story.append(Spacer(1, 8))

story.append(para(
    "La première phase d'évolution vise à doter UnRobot de capacités d'export professionnelles et à parfaire "
    "la qualité de l'interface utilisateur. Cette phase est priorisée car elle répond à un besoin utilisateur "
    "immédiat : pouvoir conserver, partager et archiver les résultats d'analyse sous un format lisible et "
    "structuré. Sans cette capacité, les analyses restent prisonnières de l'interface navigateur, ce qui limite "
    "considérablement l'utilité pratique de la plateforme dans un contexte académique ou professionnel."
))

story.append(heading('<b>3.1 Lot EXP-01 : Export PDF</b>', h2_style, 1))
story.append(para(
    "Ce lot couvre la conception et l'implémentation d'un moteur de génération de rapports PDF complets. "
    "Le rapport doit inclure un résumé exécutif avec le score composite, un détail par module d'analyse, "
    "les preuves textuelles identifiées, les recommandations du Writing Coach et, le cas échéant, les résultats "
    "de détection d'humanisation et d'analyse forensique. L'export doit être déclenchable en un clic depuis "
    "l'interface, avec un temps de génération inférieur à deux secondes pour un texte de 5 000 mots."
))

exp_headers = ['ID Tâche', 'Description', 'Dépendance', 'Effort', 'Critère de validation']
exp_rows = [
    ['EXP-01-A', 'Concevoir le template PDF avec en-tête, pied de page, palette UnRobot et mise en page responsive',
     '—', '3 pts', 'Template validé visuellement sur 3 cas de figure (court, moyen, long texte)'],
    ['EXP-01-B', 'Implémenter le moteur de rendu PDF côté client (jsPDF ou pdfmake)',
     'EXP-01-A', '5 pts', 'Génération < 2s pour 5 000 mots, tous graphiques inclus'],
    ['EXP-01-C', 'Intégrer les graphiques radar, barres et timeline dans le PDF',
     'EXP-01-B', '4 pts', 'Graphiques lisibles à l\'impression, légendes et axes corrects'],
    ['EXP-01-D', 'Ajouter le bouton d\'export dans l\'interface avec options (résumé seul ou complet)',
     'EXP-01-B', '2 pts', 'Bouton fonctionnel avec feedback visuel pendant la génération'],
    ['EXP-01-E', 'Tests unitaires et intégration du pipeline d\'export',
     'EXP-01-C, EXP-01-D', '2 pts', 'Couverture > 80% sur le module d\'export'],
]
story.append(Spacer(1, 6))
t = make_table(exp_headers, exp_rows, [0.10, 0.35, 0.12, 0.10, 0.33])
story.append(t)
story.append(Paragraph('Tableau 2 — Décomposition du lot EXP-01 (Export PDF)', caption_style))
story.append(Spacer(1, 12))

story.append(heading('<b>3.2 Lot EXP-02 : Export Markdown</b>', h2_style, 1))
story.append(para(
    "L'export Markdown vise un public technique et des flux de travail basés sur le texte brut. Le format "
    "Markdown est particulièrement adapté à l'intégration dans des systèmes de gestion de versions, des "
    "plateformes de documentation (Notion, Obsidian, GitLab) et des pipelines de revue par les pairs. Le lot "
    "inclut la sérialisation structurée des résultats d'analyse en Markdown avec des sections hiérarchisées, "
    "des tableaux de métriques et des blocs de code pour les données brutes."
))

exp2_headers = ['ID Tâche', 'Description', 'Dépendance', 'Effort', 'Critère de validation']
exp2_rows = [
    ['EXP-02-A', 'Définir le schéma Markdown (sections, niveaux de titre, tableaux)',
     '—', '2 pts', 'Schéma documenté et validé par un review'],
    ['EXP-02-B', 'Implémenter le sérialiseur Markdown avec formatage des scores et preuves',
     'EXP-02-A', '3 pts', 'Rendu correct dans 3 lecteurs Markdown (VS Code, GitHub, Obsidian)'],
    ['EXP-02-C', 'Ajouter le bouton d\'export Markdown et la copie presse-papiers',
     'EXP-02-B', '1 pt', 'Un clic copie le Markdown dans le presse-papiers avec notification'],
]
story.append(Spacer(1, 6))
t = make_table(exp2_headers, exp2_rows, [0.10, 0.35, 0.12, 0.10, 0.33])
story.append(t)
story.append(Paragraph('Tableau 3 — Décomposition du lot EXP-02 (Export Markdown)', caption_style))
story.append(Spacer(1, 12))

story.append(heading("<b>2.3 Lot EXP-03 : Carte de chaleur d'humanisation</b>", h2_style, 1))
story.append(para(
    "La carte de chaleur (heatmap) d'humanisation est une visualisation innovante qui segmente le texte "
    "analysé et attribue à chaque segment un code couleur reflétant son degré de suspicion d'origine "
    "artificielle. Cette fonctionnalité répond à l'exigence FR-024 et permet à l'utilisateur d'identifier "
    "visuellement et immédiatement les zones problématiques d'un texte sans avoir à lire l'ensemble des "
    "métriques chiffrées. L'implémentation repose sur la segmentation en phrases, le calcul d'un score "
    "d'humanisation par segment et le rendu en gradient de couleur."
))

exp3_headers = ['ID Tâche', 'Description', 'Dépendance', 'Effort', 'Critère de validation']
exp3_rows = [
    ['EXP-03-A', 'Définir l\'algorithme de scoring par segment (phrase ou paragraphe)',
     '—', '3 pts', 'Algorithme documenté avec formule mathématique dans le registre scientifique'],
    ['EXP-03-B', 'Implémenter le composant React de rendu heatmap avec tooltip interactif',
     'EXP-03-A', '4 pts', 'Rendu fluide (< 100ms) pour un texte de 3 000 mots'],
    ['EXP-03-C', 'Intégrer la heatmap dans l\'onglet Analyse existant',
     'EXP-03-B', '2 pts', 'Navigation transparente, pas de régression sur les onglets existants'],
]
story.append(Spacer(1, 6))
t = make_table(exp3_headers, exp3_rows, [0.10, 0.35, 0.12, 0.10, 0.33])
story.append(t)
story.append(Paragraph('Tableau 4 — Décomposition du lot EXP-03 (Heatmap d\'humanisation)', caption_style))
story.append(Spacer(1, 12))

story.append(heading('<b>3.4 Lot EXP-04 : Polish UI et accessibilité</b>', h2_style, 1))
story.append(para(
    "Ce lot consolide la qualité de l'interface utilisateur en adressant trois axes : le responsive design "
    "pour les tablettes et les petits écrans, la conformité WCAG 2.1 AA pour l'accessibilité (navigation au "
    "clavier, contraste minimal, labels ARIA) et les animations de transition pour une expérience utilisateur "
    "plus fluide. Le responsive est particulièrement important car beaucoup d'utilisateurs académiques travaillent "
    "sur des écrans de taille variable. L'accessibilité est un impératif éthique et, dans certains contextes "
    "institutionnels, une obligation réglementaire."
))

exp4_headers = ['ID Tâche', 'Description', 'Effort', 'Critère de validation']
exp4_rows = [
    ['EXP-04-A', 'Audit responsive : identifier et corriger les cassures layout sur tablette et mobile',
     '3 pts', '0 régression visuelle sur les breakpoints 768px et 1024px'],
    ['EXP-04-B', 'Audit accessibilité WCAG 2.1 AA : contraste, focus, labels ARIA, navigation clavier',
     '4 pts', 'Score Lighthouse accessibility > 90%'],
    ['EXP-04-C', 'Ajouter des animations de transition (page, onglet, carte) avec respect prefers-reduced-motion',
     '2 pts', 'Transitions fluides < 300ms, désactivées si l\'utilisateur le demande'],
]
story.append(Spacer(1, 6))
t = make_table(exp4_headers, exp4_rows, [0.10, 0.40, 0.10, 0.40])
story.append(t)
story.append(Paragraph('Tableau 5 — Décomposition du lot EXP-04 (Polish UI)', caption_style))
story.append(Spacer(1, 18))


# ══════════════════════════════════════════════
# CHAPTER 3: PHASE 3.2 — MATURITÉ LKE
# ══════════════════════════════════════════════
story.append(heading('<b>4. Phase 3.2 — Maturité du LKE (Moyen Terme)</b>', h1_style, 0))
story.append(Spacer(1, 8))

story.append(para(
    "Le Linguistic Knowledge Engine (LKE) est le système de connaissances modulaires d'UnRobot. Il permet "
    "de charger des packs de règles, de seuils et de patterns linguistiques indépendamment du code source. "
    "La phase 3.2 vise à faire passer le LKE d'un système fonctionnel mais embryonnaire à un écosystème mature "
    "et collaboratif. Cela passe par la création d'une marketplace de Knowledge Packs, l'élargissement du support "
    "multilingue au-delà du français, et l'amélioration significative des tests unitaires sur les modules LIC."
))

story.append(heading('<b>4.1 Lot LKE-01 : Marketplace de Knowledge Packs</b>', h2_style, 1))
story.append(para(
    "La marketplace est une interface intégrée dans l'InnovationCenter qui permet aux utilisateurs de parcourir, "
    "installer, noter et partager des Knowledge Packs. Chaque pack est une collection de configurations "
    "linguistiques (seuils, poids, motifs, règles) adaptée à un contexte spécifique : académique, journalistique, "
    "littéraire, technique, etc. La marketplace transforme UnRobot d'un outil figé en une plateforme extensible "
    "par la communauté, augmentant considérablement sa valeur et sa pérennité."
))

lke1_headers = ['ID Tâche', 'Description', 'Dépendance', 'Effort', 'Critère de validation']
lke1_rows = [
    ['LKE-01-A', 'Concevoir le schéma de métadonnées d\'un pack (nom, auteur, version, description, tags, compatibilité)',
     '—', '2 pts', 'Schéma JSON validé avec exemples pour 3 packs types'],
    ['LKE-01-B', 'Implémenter le registre local de packs installés (IndexedDB)',
     'LKE-01-A', '3 pts', 'Installation, désinstallation et listing fonctionnels'],
    ['LKE-01-C', 'Créer l\'interface de browse avec filtres (langue, mode, note moyenne)',
     'LKE-01-B', '4 pts', 'Recherche et filtrage < 200ms sur 50+ packs'],
    ['LKE-01-D', 'Implémenter le système de notation (1-5 étoiles) et d\'avis',
     'LKE-01-C', '2 pts', 'Note persistée localement, affichage de la moyenne'],
    ['LKE-01-E', 'Créer 3 packs communautaires de référence (académique, créatif, technique)',
     'LKE-01-A', '3 pts', 'Packs testés et documentés dans le registre scientifique'],
]
story.append(Spacer(1, 6))
t = make_table(lke1_headers, lke1_rows, [0.10, 0.35, 0.12, 0.10, 0.33])
story.append(t)
story.append(Paragraph('Tableau 6 — Décomposition du lot LKE-01 (Marketplace)', caption_style))
story.append(Spacer(1, 12))

story.append(heading('<b>4.2 Lot LKE-02 : Éditeur avancé de Knowledge Packs</b>', h2_style, 1))
story.append(para(
    "L'éditeur avancé permet aux utilisateurs de créer et modifier des Knowledge Packs directement depuis "
    "l'interface, sans manipuler manuellement des fichiers JSON. Il propose une interface visuelle avec des "
    "formulaires structurés pour chaque type de configuration (métriques, seuils, poids, motifs regex), "
    "une prévisualisation en temps réel de l'impact des modifications sur un texte de test, et des contrôles "
    "de validation qui empêchent les configurations incohérentes (poids négatifs, seuils hors plage, regex "
    "invalides). Ce lot est un prérequis pour l'adoption communautaire du système de packs."
))

lke2_headers = ['ID Tâche', 'Description', 'Effort', 'Critère de validation']
lke2_rows = [
    ['LKE-02-A', 'Concevoir l\'interface de l\'éditeur avec onglets (métriques, seuils, poids, patterns)',
     '4 pts', 'Maquettes validées, navigation intuitive entre onglets'],
    ['LKE-02-B', 'Implémenter les formulaires de saisie avec validation en temps réel',
     '5 pts', 'Messages d\'erreur clairs pour chaque type d\'incohérence'],
    ['LKE-02-C', 'Ajouter la prévisualisation live : appliquer le pack modifié sur un texte de test',
     '4 pts', 'Résultat mis à jour en < 500ms après chaque modification'],
    ['LKE-02-D', 'Implémenter l\'export du pack créé en JSON téléchargeable',
     '2 pts', 'JSON conforme au schéma, importable par un autre utilisateur'],
]
story.append(Spacer(1, 6))
t = make_table(lke2_headers, lke2_rows, [0.10, 0.40, 0.10, 0.40])
story.append(t)
story.append(Paragraph('Tableau 7 — Décomposition du lot LKE-02 (Éditeur de Packs)', caption_style))
story.append(Spacer(1, 12))

story.append(heading('<b>4.3 Lot LKE-03 : Support multilingue</b>', h2_style, 1))
story.append(para(
    "L'extension au-delà du français est une étape stratégique pour l'adoption internationale d'UnRobot. "
    "Ce lot cible initialement l'anglais, qui représente la majorité des textes analysés dans un contexte "
    "académique et professionnel. L'implémentation nécessite l'adaptation de cinq composants : les patterns "
    "de détection IA (déjà amorcés avec patterns-en.ts), les listes de connecteurs pondérés, les marqueurs "
    "personnels (pronoms, contractions), les seuils de métriques (burstiness et longueur de phrases diffèrent "
    "entre le français et l'anglais) et les messages de l'interface."
))

lke3_headers = ['ID Tâche', 'Description', 'Effort', 'Critère de validation']
lke3_rows = [
    ['LKE-03-A', 'Compléter les patterns de détection IA anglais (50+ motifs)',
     '3 pts', 'Patterns validés sur un corpus de 20 textes IA anglais'],
    ['LKE-03-B', 'Créer les listes de connecteurs et marqueurs anglais',
     '2 pts', 'Listes exhaustives, pondérées par fréquence dans un corpus de référence'],
    ['LKE-03-C', 'Ajuster les seuils de métriques pour l\'anglais (burstiness, longueur, vocabulaire)',
     '3 pts', 'Taux de faux positifs < 15% sur un corpus test anglais'],
    ['LKE-03-D', 'Implémenter la détection automatique de la langue du texte analysé',
     '2 pts', 'Détection correcte > 95% sur les textes > 100 mots'],
    ['LKE-03-E', 'Internationaliser les messages UI (i18n avec react-i18next)',
     '4 pts', 'Interface complète en français et anglais, switch de langue en un clic'],
]
story.append(Spacer(1, 6))
t = make_table(lke3_headers, lke3_rows, [0.10, 0.40, 0.10, 0.40])
story.append(t)
story.append(Paragraph('Tableau 8 — Décomposition du lot LKE-03 (Support multilingue)', caption_style))
story.append(Spacer(1, 18))


# ══════════════════════════════════════════════
# CHAPTER 4: PHASE 3.3 — PLI AVANCÉ
# ══════════════════════════════════════════════
story.append(heading('<b>5. Phase 3.3 — PLI Avancé (Moyen Terme)</b>', h1_style, 0))
story.append(Spacer(1, 8))

story.append(para(
    "La phase 3.3 représente le saut qualitatif qui distingue UnRobot des simples détecteurs d'IA. "
    "Elle introduit des fonctionnalités avancées de Personal Linguistic Intelligence : la comparaison "
    "multi-auteurs, la prédiction d'évolution stylistique, l'humanisation adaptative et une API locale de "
    "vérification d'auteur. Ces fonctionnalités exploitent pleinement le système d'empreintes stylistiques "
    "6D et le moteur d'évolution temporel déjà en place, en les étendant vers des cas d'usage professionnels "
    "et académiques de haut niveau."
))

story.append(heading('<b>5.1 Lot PLI-01 : Comparaison multi-auteurs</b>', h2_style, 1))
story.append(para(
    "La comparaison multi-auteurs permet d'aligner et de comparer les signatures linguistiques de plusieurs "
    "auteurs sur un ensemble de dimensions normalisées. Cette fonctionnalité est essentielle dans les contextes "
    "académiques (attribution d'auteur, détection de ghostwriting) et éditoriaux (cohérence d'écriture "
    "collaborative). L'implémentation repose sur le calcul de la similarité cosinus entre empreintes 6D, "
    "complété par une analyse des divergences dimension par dimension et une visualisation en radar superposé."
))

pli1_headers = ['ID Tâche', 'Description', 'Dépendance', 'Effort', 'Critère de validation']
pli1_rows = [
    ['PLI-01-A', 'Concevoir l\'algorithme d\'alignement multi-empreintes (matrice de distances)',
     '—', '3 pts', 'Algorithme documenté avec complexité O(n<super>2</super>) pour n auteurs'],
    ['PLI-01-B', 'Implémenter le composant de sélection multi-auteurs dans l\'interface',
     'PLI-01-A', '3 pts', 'Sélection de 2 à 10 auteurs avec drag-and-drop'],
    ['PLI-01-C', 'Créer la visualisation radar superposé avec légende interactive',
     'PLI-01-B', '4 pts', 'Rendu lisible jusqu\'à 5 auteurs simultanés'],
    ['PLI-01-D', 'Ajouter le tableau de distances par paire avec coloration sémantique',
     'PLI-01-A', '2 pts', 'Tableau triable, exportable en CSV'],
]
story.append(Spacer(1, 6))
t = make_table(pli1_headers, pli1_rows, [0.10, 0.35, 0.12, 0.10, 0.33])
story.append(t)
story.append(Paragraph('Tableau 9 — Décomposition du lot PLI-01 (Comparaison multi-auteurs)', caption_style))
story.append(Spacer(1, 12))

story.append(heading("<b>4.2 Lot PLI-02 : Prédiction d'évolution stylistique</b>", h2_style, 1))
story.append(para(
    "Ce lot étend le moteur d'évolution temporel existant en ajoutant des capacités de prédiction. Au lieu "
    "de se contenter d'observer les tendances passées, UnRobot sera capable de projeter la trajectoire "
    "d'écriture d'un auteur sur la base de ses textes antérieurs. L'approche repose sur une régression "
    "linéaire pondérée sur les empreintes stockées en IndexedDB, avec des intervalles de confiance et des "
    "alertes lorsque la trajectoire prédite s'écarte significativement du profil de référence."
))

pli2_headers = ['ID Tâche', 'Description', 'Effort', 'Critère de validation']
pli2_rows = [
    ['PLI-02-A', 'Implémenter l\'algorithme de régression linéaire pondérée sur les 6 dimensions',
     '4 pts', 'Prédiction cohérente sur un historique de 10+ textes'],
    ['PLI-02-B', 'Créer la visualisation de trajectoire (graphique en ligne avec zone de confiance)',
     '3 pts', 'Graphique interactif avec zoom sur la période prédite'],
    ['PLI-02-C', 'Ajouter les alertes de dérive prédite (notification quand l\'écart dépasse un seuil)',
     '2 pts', 'Alertes configurables, affichées dans le tableau de bord Evolution'],
    ['PLI-02-D', 'Documenter le modèle prédictif dans le registre scientifique',
     '2 pts', 'Formules, hypothèses et limites explicitées'],
]
story.append(Spacer(1, 6))
t = make_table(pli2_headers, pli2_rows, [0.10, 0.40, 0.10, 0.40])
story.append(t)
story.append(Paragraph('Tableau 10 — Décomposition du lot PLI-02 (Prédiction d\'évolution)', caption_style))
story.append(Spacer(1, 12))

story.append(heading('<b>5.3 Lot PLI-03 : Humanisation adaptative</b>', h2_style, 1))
story.append(para(
    "L'humanisation adaptative est la convergence du moteur d'humanisation et du système d'empreintes "
    "stylistiques. Au lieu de proposer des recommandations génériques, UnRobot ajuste ses suggestions en "
    "fonction du profil linguistique stocké de l'auteur. Si l'auteur préfère les phrases longues et un "
    "vocabulaire riche, les recommandations d'humanisation tiendront compte de cette signature plutôt que "
    "de proposer une humanisation standard qui pourrait dénaturer le style de l'auteur."
))

pli3_headers = ['ID Tâche', 'Description', 'Effort', 'Critère de validation']
pli3_rows = [
    ['PLI-03-A', 'Implémenter le calcul de similarité entre le texte à humaniser et l\'empreinte de l\'auteur',
     '3 pts', 'Score de similarité cohérent avec les distances du Style Distance Panel'],
    ['PLI-03-B', 'Ajuster le moteur d\'humanisation pour pondérer les recommandations par la proximité au profil',
     '4 pts', 'Recommandations personnalisées validées par 3 utilisateurs test'],
    ['PLI-03-C', 'Ajouter le mode d\'humanisation adaptative dans l\'interface avec toggle',
     '2 pts', 'Toggle visible, état persisté dans localStorage'],
]
story.append(Spacer(1, 6))
t = make_table(pli3_headers, pli3_rows, [0.10, 0.40, 0.10, 0.40])
story.append(t)
story.append(Paragraph('Tableau 11 — Décomposition du lot PLI-03 (Humanisation adaptative)', caption_style))
story.append(Spacer(1, 12))

story.append(heading("<b>4.4 Lot PLI-04 : API locale de vérification d'auteur</b>", h2_style, 1))
story.append(para(
    "Ce lot expose un endpoint local permettant à des outils tiers (éditeurs de texte, extensions de "
    "navigateur, scripts d'automatisation) de vérifier si un texte donné est compatible avec un profil "
    "d'auteur stocké dans UnRobot. L'API repose sur un service worker ou un endpoint HTTP local (port 0 "
    "pour éviter les conflits) et renvoie un score de compatibilité avec les détails dimension par dimension. "
    "Cette fonctionnalité ouvre la voie à des intégrations dans des workflows de production éditoriale."
))

pli4_headers = ['ID Tâche', 'Description', 'Effort', 'Critère de validation']
pli4_rows = [
    ['PLI-04-A', 'Concevoir le contrat API (endpoint, paramètres, format de réponse)',
     '2 pts', 'Spécification OpenAPI 3.0 documentée'],
    ['PLI-04-B', 'Implémenter le serveur HTTP local avec le endpoint /verify',
     '4 pts', 'Réponse < 50ms, format JSON structuré'],
    ['PLI-04-C', 'Ajouter l\'authentification par token local (sécurité basique)',
     '2 pts', 'Requêtes sans token rejetées avec erreur 401'],
    ['PLI-04-D', 'Écrire la documentation d\'intégration avec exemples curl et JavaScript',
     '1 pt', 'Documentation complète avec 3 cas d\'usage illustrés'],
]
story.append(Spacer(1, 6))
t = make_table(pli4_headers, pli4_rows, [0.10, 0.40, 0.10, 0.40])
story.append(t)
story.append(Paragraph('Tableau 12 — Décomposition du lot PLI-04 (API de vérification)', caption_style))
story.append(Spacer(1, 18))


# ══════════════════════════════════════════════
# CHAPTER 5: PHASE 4 — INDUSTRIALISATION
# ══════════════════════════════════════════════
story.append(heading('<b>6. Phase 4 — Industrialisation (Long Terme)</b>', h1_style, 0))
story.append(Spacer(1, 8))

story.append(para(
    "La phase d'industrialisation transforme UnRobot d'une application web monopage en une plateforme "
    "multi-formats capable de traiter des corpus volumineux, de s'intégrer dans des pipelines industriels "
    "et d'être étendue par des plugins tiers. Cette phase est le passage à l'échelle qui permet à UnRobot "
    "de quitter le statut d'outil de bureau pour devenir un composant infrastructurel de l'analyse linguistique."
))

story.append(heading('<b>6.1 Lot IND-01 : Application desktop (Tauri)</b>', h2_style, 1))
story.append(para(
    "L'application desktop via Tauri offre plusieurs avantages majeurs par rapport à la version navigateur : "
    "un accès direct au système de fichiers pour traiter des corpus entiers sans limitation de taille, "
    "une isolation complète du réseau (garantie Offline First absolue), des performances natives pour le "
    "traitement lourd, et une distribution simplifiée via les stores d'applications (Windows, macOS, Linux). "
    "Tauri est préféré à Electron pour sa taille d'exécutable réduite (environ 10 Mo contre 150 Mo pour "
    "Electron) et sa surface d'attaque plus restreinte."
))

ind1_headers = ['ID Tâche', 'Description', 'Dépendance', 'Effort', 'Critère de validation']
ind1_rows = [
    ['IND-01-A', 'Initialiser le projet Tauri et configurer le build multi-plateforme',
     '—', '3 pts', 'Build fonctionnel sur macOS et Linux'],
    ['IND-01-B', 'Intégrer le SPA React dans le shell Tauri (webview)',
     'IND-01-A', '3 pts', 'Rendu identique à la version navigateur'],
    ['IND-01-C', 'Implémenter l\'accès fichiers natif (ouvrir, glisser-déposer des corpus)',
     'IND-01-B', '4 pts', 'Traitement d\'un dossier de 100 fichiers < 10 secondes'],
    ['IND-01-D', 'Ajouter le traitement par lot (batch) avec barre de progression',
     'IND-01-C', '3 pts', 'Progression affichée, résultats agrégés exportables'],
    ['IND-01-E', 'Créer les installateurs (DMG, DEB, MSI) et la procédure de mise à jour auto',
     'IND-01-D', '4 pts', 'Installation et mise à jour fonctionnelles sur 3 OS'],
]
story.append(Spacer(1, 6))
t = make_table(ind1_headers, ind1_rows, [0.10, 0.35, 0.12, 0.10, 0.33])
story.append(t)
story.append(Paragraph('Tableau 13 — Décomposition du lot IND-01 (Application desktop)', caption_style))
story.append(Spacer(1, 12))

story.append(heading('<b>6.2 Lot IND-02 : Version CLI</b>', h2_style, 1))
story.append(para(
    "La version en ligne de commande (CLI) est un complément essentiel pour l'intégration dans des pipelines "
    "d'automatisation : intégration continue, scripts de pré-commit, analyse systématique de soumissions "
    "étudiantes, ou traitement nocturne de corpus. Le CLI réutilise le moteur LIC via un point d'entrée "
    "Node.js qui accepte un fichier ou un flux stdin en entrée et produit un rapport JSON structuré en sortie. "
    "Les options permettent de sélectionner le mode d'analyse, le Knowledge Pack à utiliser et le format "
    "de sortie (JSON, texte, Markdown)."
))

ind2_headers = ['ID Tâche', 'Description', 'Effort', 'Critère de validation']
ind2_rows = [
    ['IND-02-A', 'Créer le point d\'entrée CLI avec parseur d\'arguments (commander.js ou yargs)',
     '3 pts', 'Aide en ligne complète, options documentées'],
    ['IND-02-B', 'Implémenter le pipeline d\'analyse CLI (lecture fichier, exécution LIC, sortie JSON)',
     '4 pts', 'Résultat identique à l\'analyse UI à la précision flottante près'],
    ['IND-02-C', 'Ajouter le support stdin/pipe pour l\'intégration dans des chaînes de commandes',
     '2 pts', 'Cat fichier | unrobot-analyse fonctionne correctement'],
    ['IND-02-D', 'Écrire les tests d\'intégration CLI et la documentation d\'utilisation',
     '2 pts', 'Tests couvrant les 3 formats de sortie et les cas d\'erreur'],
]
story.append(Spacer(1, 6))
t = make_table(ind2_headers, ind2_rows, [0.10, 0.40, 0.10, 0.40])
story.append(t)
story.append(Paragraph('Tableau 14 — Décomposition du lot IND-02 (CLI)', caption_style))
story.append(Spacer(1, 12))

story.append(heading('<b>6.3 Lot IND-03 : Système de plugins</b>', h2_style, 1))
story.append(para(
    "Le système de plugins permet à la communauté d'étendre UnRobot avec des modules d'analyse personnalisés "
    "sans modifier le code source. L'architecture repose sur un registre de plugins dynamique, une API "
    "d'extension bien définie (interface AnalysisModule étendue avec des hooks de cycle de vie), et un "
    "mécanisme de chargement à chaud (hot reload) pendant le développement. Chaque plugin est un module "
    "JavaScript encapsulé qui déclare ses dépendances, ses entrées et ses sorties."
))

ind3_headers = ['ID Tâche', 'Description', 'Effort', 'Critère de validation']
ind3_rows = [
    ['IND-03-A', 'Définir l\'interface Plugin (hooks, cycle de vie, API d\'accès au LIC)',
     '3 pts', 'Interface documentée avec TypeScript types stricts'],
    ['IND-03-B', 'Implémenter le registre de plugins dynamique avec chargement à chaud',
     '4 pts', 'Un plugin peut être ajouté/supprimé sans redémarrage'],
    ['IND-03-C', 'Créer un plugin de démonstration (ex : détecteur de jargon technique)',
     '2 pts', 'Plugin fonctionnel, installable depuis l\'interface'],
    ['IND-03-D', 'Ajouter la sandbox d\'exécution des plugins (isolation mémoire et erreurs)',
     '3 pts', 'Un plugin en erreur ne crashe pas l\'application'],
]
story.append(Spacer(1, 6))
t = make_table(ind3_headers, ind3_rows, [0.10, 0.40, 0.10, 0.40])
story.append(t)
story.append(Paragraph('Tableau 15 — Décomposition du lot IND-03 (Système de plugins)', caption_style))
story.append(Spacer(1, 12))

story.append(heading('<b>6.4 Lot IND-04 : API REST</b>', h2_style, 1))
story.append(para(
    "L'API REST expose l'ensemble des fonctionnalités d'analyse via des endpoints HTTP structurés. "
    "Contrairement à l'API locale de vérification d'auteur (lot PLI-04), l'API REST est une interface "
    "complète qui couvre l'analyse de texte, la gestion des empreintes, l'administration des Knowledge Packs "
    "et les résultats forensiques. Elle est destinée à l'intégration dans des outils tiers, des plateformes "
    "LMS (Learning Management Systems) ou des environnements de développement. La sécurité repose sur un "
    "mode strictement local (aucun port exposé sur le réseau) avec authentification par token."
))

ind4_headers = ['ID Tâche', 'Description', 'Effort', 'Critère de validation']
ind4_rows = [
    ['IND-04-A', 'Concevoir l\'architecture REST (routes, contrôleurs, middleware)',
     '2 pts', 'Spécification OpenAPI 3.0 complète'],
    ['IND-04-B', 'Implémenter les endpoints d\'analyse (/analyze, /fingerprint, /forensics)',
     '5 pts', 'Réponses < 100ms, format JSON structuré et documenté'],
    ['IND-04-C', 'Implémenter les endpoints de gestion (/packs, /profiles, /history)',
     '3 pts', 'CRUD complet sur les ressources, persistance IndexedDB'],
    ['IND-04-D', 'Ajouter le middleware de sécurité (rate limiting, validation, CORS local)',
     '2 pts', 'Requêtes malformées rejetées, pas d\'exposition réseau'],
]
story.append(Spacer(1, 6))
t = make_table(ind4_headers, ind4_rows, [0.10, 0.40, 0.10, 0.40])
story.append(t)
story.append(Paragraph('Tableau 16 — Décomposition du lot IND-04 (API REST)', caption_style))
story.append(Spacer(1, 18))


# ══════════════════════════════════════════════
# CHAPTER 6: GOUVERNANCE, RISQUES ET SUIVI
# ══════════════════════════════════════════════
story.append(heading('<b>7. Gouvernance, Risques et Suivi</b>', h1_style, 0))
story.append(Spacer(1, 8))

story.append(heading("<b>7.1 Synthèse de l'effort par phase</b>", h2_style, 1))
story.append(para(
    "Le tableau ci-dessous consolide l'effort total estimé par phase et par lot. Les points de complexité "
    "correspondent à des demi-journées de travail concentré. Ces estimations sont basées sur la complexité "
    "algorithmique, le volume d'implémentation, la quantité de tests requis et l'incertitude technique. "
    "Une marge de 20% est recommandée pour absorber les imprévus et les itérations de design."
))

effort_headers = ['Phase', 'Lot', 'Effort (pts)', 'Durée estimée', 'Priorité']
effort_rows = [
    ['QAF', 'QAF-0 Fondations', '21', '2,5 semaines', 'Critique'],
    ['QAF', 'QAF-1 Validation moteur', '33', '4 semaines', 'Critique'],
    ['QAF', 'QAF-2 Validation avancee', '19', '2,5 semaines', 'Haute'],
    ['QAF', 'QAF-3 Validation scientifique', '38', '5 semaines', 'Haute'],
    ['3.1', 'EXP-01 Export PDF', '16', '2 semaines', 'Haute'],
    ['3.1', 'EXP-02 Export Markdown', '6', '3-4 jours', 'Haute'],
    ['3.1', 'EXP-03 Heatmap', '9', '1 semaine', 'Haute'],
    ['3.1', 'EXP-04 Polish UI', '9', '1 semaine', 'Moyenne'],
    ['3.2', 'LKE-01 Marketplace', '14', '2 semaines', 'Haute'],
    ['3.2', 'LKE-02 Éditeur Packs', '15', '2 semaines', 'Moyenne'],
    ['3.2', 'LKE-03 Multilingue', '14', '2 semaines', 'Haute'],
    ['3.3', 'PLI-01 Multi-auteurs', '12', '1,5 semaine', 'Moyenne'],
    ['3.3', 'PLI-02 Prédiction', '11', '1,5 semaine', 'Moyenne'],
    ['3.3', 'PLI-03 Humanisation adapt.', '9', '1 semaine', 'Moyenne'],
    ['3.3', 'PLI-04 API vérification', '9', '1 semaine', 'Basse'],
    ['4', 'IND-01 Desktop Tauri', '17', '2-3 semaines', 'Basse'],
    ['4', 'IND-02 CLI', '11', '1,5 semaine', 'Moyenne'],
    ['4', 'IND-03 Plugins', '12', '1,5 semaine', 'Basse'],
    ['4', 'IND-04 API REST', '12', '1,5 semaine', 'Moyenne'],
]
story.append(Spacer(1, 6))
t = make_table(effort_headers, effort_rows, [0.10, 0.25, 0.15, 0.20, 0.30])
story.append(t)
story.append(Paragraph('Tableau 17 — Synthèse de l\'effort par lot', caption_style))
story.append(Spacer(1, 12))

# Total
story.append(para(
    "<b>Effort total estimé : 287 points</b> (dont 111 pour le QAF, soit 39% de l'effort total), "
    "soit environ 36 semaines de travail plein temps (en comptant 8 points par semaine). "
    "Le QAF absorbe la moitie de la premiere moitie du plan, ce qui est coherent avec l'exigence de "
    "qualite avant fonctionnalite. Avec une marge de 20%, prevoir environ 43 semaines soit 10-11 mois."
))

story.append(Spacer(1, 12))
story.append(heading('<b>7.2 Matrice des risques</b>', h2_style, 1))
story.append(para(
    "Chaque phase comporte des risques techniques et organisationnels qui doivent être anticipés et "
    "monitorés. La matrice ci-dessous identifie les risques principaux, leur probabilité d'occurrence, "
    "leur impact potentiel et les stratégies d'atténuation recommandées. Cette matrice doit être revue "
    "à chaque début de sprint et mise à jour en fonction des événements constatés."
))

risk_headers = ['Risque', 'Probabilité', 'Impact', 'Stratégie d\'atténuation']
risk_rows = [
    ['Régression performance lors de l\'ajout de modules LIC', 'Moyenne', 'Élevé',
     'Benchmark automatisé dans le CI, seuil d\'alerte à 30ms'],
    ['Complexité de l\'éditeur de Knowledge Packs (UX)', 'Élevée', 'Moyen',
     'Prototypage rapide avec des utilisateurs test, itérations incrémentales'],
    ['Faux positifs élevés sur le corpus anglais', 'Moyenne', 'Élevé',
     'Corpus de validation dédié, ajustement itératif des seuils'],
    ['Problèmes de compatibilité multi-OS pour Tauri', 'Moyenne', 'Moyen',
     'CI multi-plateforme dès le premier sprint de la phase 4'],
    ['Surexploitation de la complexité du système de plugins', 'Faible', 'Élevé',
     'Interface Plugin minimale (v1), documentation exhaustive, sandbox stricte'],
    ['Dérive du périmètre (scope creep) entre les phases', 'Élevée', 'Moyen',
     'Revue de périmètre stricte à chaque sprint, backlog priorisé et gelé'],
]
story.append(Spacer(1, 6))
t = make_table(risk_headers, risk_rows, [0.30, 0.12, 0.10, 0.48])
story.append(t)
story.append(Paragraph('Tableau 18 — Matrice des risques', caption_style))
story.append(Spacer(1, 12))

story.append(heading('<b>7.3 Cadre de gouvernance</b>', h2_style, 1))
story.append(para(
    "La gouvernance du projet repose sur quatre piliers. Premièrement, le <b>dossier engineering</b> "
    "(déjà en place) sert de source de vérité pour toutes les décisions architecturales. Tout écart par "
    "rapport aux ADR doit être documenté et justifié. Deuxièmement, le <b>registre scientifique</b> "
    "doit être mis à jour à chaque modification d'algorithme, de seuil ou de métrique, garantissant la "
    "traçabilité complète des choix techniques. Troisièmement, les <b>tests automatisés</b> doivent "
    "couvrir au minimum 60% du code à la fin de la phase 3.1 et 80% à la fin de la phase 4, avec une "
    "intégration continue qui bloque toute PR sous ce seuil. Quatrièmement, les <b>revues de sprint</b> "
    "doivent inclure une vérification explicite de l'alignement avec ce plan d'action, en comparant les "
    "tâches réalisées avec les lots définis et les critères de validation associés."
))
story.append(para(
    "En cas de retard significatif sur un lot (> 30% de l'estimation initiale), une revue d'urgence doit "
    "être déclenchée pour évaluer si le périmètre doit être réduit, si les dépendances bloquantes doivent "
    "être levées, ou si les ressources doivent être réallouées. L'objectif n'est pas de respecter le planning "
    "à tout prix, mais de maintenir la cohérence globale et la qualité du produit à chaque étape."
))

story.append(Spacer(1, 12))
story.append(heading('<b>7.4 Jalons de livraison</b>', h2_style, 1))
story.append(para(
    "Les jalons suivants marquent les points de contrôle majeurs du plan d'action. Chaque jalon "
    "correspond à un ensemble de lots dont tous les critères de validation doivent être satisfaits "
    "avant de considérer le jalon comme atteint. Ces jalons servent de base pour la communication "
    "avec les parties prenantes et pour la prise de décision sur les priorités futures."
))

milestone_headers = ['Jalon', 'Lots inclus', 'Date cible indicative', 'Livrable clé']
milestone_rows = [
    ['J0 — QAF Fondations', 'QAF-0, QAF-1', 'Mois 3', 'npm run quality + 80% coverage + tests scientifiques N1'],
    ['J1 — QAF avance', 'QAF-2, QAF-3', 'Mois 7', 'Corpus N2 + Quality Score + SVP complet'],
    ['J2 — Export complet', 'EXP-01, EXP-02, EXP-03', 'Mois 8', 'Export PDF + Markdown + Heatmap operationnels'],
    ['J3 — UI professionnelle', 'EXP-04', 'Mois 9', 'Responsive + WCAG 2.1 AA valide'],
    ['J4 — LKE mature', 'LKE-01, LKE-02, LKE-03', 'Mois 12', 'Marketplace + Editeur + Anglais'],
    ['J5 — PLI avance', 'PLI-01, PLI-02, PLI-03, PLI-04', 'Mois 14', 'Multi-auteurs + Prediction + API verification'],
    ['J6 — Industrialisation', 'IND-01, IND-02, IND-03, IND-04', 'Mois 18', 'Desktop + CLI + Plugins + API REST'],
]
story.append(Spacer(1, 6))
t = make_table(milestone_headers, milestone_rows, [0.18, 0.28, 0.18, 0.36])
story.append(t)
story.append(Paragraph('Tableau 19 — Jalons de livraison', caption_style))


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# BUILD
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
doc = TocDocTemplate(
    OUTPUT_BODY,
    pagesize=A4,
    leftMargin=MARGIN_L, rightMargin=MARGIN_R,
    topMargin=MARGIN_T, bottomMargin=MARGIN_B,
    title="UnRobot — Plan d'Action Opérationnel",
    author='Z.ai',
    subject='Plan d action operationnel pour le projet UnRobot',
    creator='Z.ai',
)

doc.multiBuild(story, onLaterPages=add_page_number, onFirstPage=add_page_number)
print(f"Body PDF generated: {OUTPUT_BODY}")