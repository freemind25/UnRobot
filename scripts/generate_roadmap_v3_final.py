#!/usr/bin/env python3
"""
MASTER DEVELOPMENT ROADMAP UnRobot V3 — Revised Edition
Generates a complete PDF (cover + body) using ReportLab only.
French language with proper accents.
"""
import os, hashlib, platform
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import inch, cm, mm
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_JUSTIFY, TA_RIGHT
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
    KeepTogether, PageBreak, Flowable
)
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase.pdfmetrics import registerFontFamily
from reportlab.pdfgen import canvas as pdfcanvas

# ── Output ──
OUTPUT = "/home/z/my-project/download/MASTER_DEVELOPMENT_ROADMAP_UnRobot_V3.pdf"

# ── Fonts ──
FONT_DIR = '/usr/share/fonts'
pdfmetrics.registerFont(TTFont('FreeSerif', f'{FONT_DIR}/truetype/freefont/FreeSerif.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-Bold', f'{FONT_DIR}/truetype/freefont/FreeSerifBold.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-Italic', f'{FONT_DIR}/truetype/freefont/FreeSerifItalic.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-BoldItalic', f'{FONT_DIR}/truetype/freefont/FreeSerifBoldItalic.ttf'))
registerFontFamily('FreeSerif', normal='FreeSerif', bold='FreeSerif-Bold',
                    italic='FreeSerif-Italic', boldItalic='FreeSerif-BoldItalic')

# ── Palette (Cascade V2) ──
PAGE_BG       = colors.HexColor('#f3f3f2')
SECTION_BG    = colors.HexColor('#ebeae9')
CARD_BG       = colors.HexColor('#e9e8e3')
TABLE_STRIPE  = colors.HexColor('#ecebea')
HEADER_FILL   = colors.HexColor('#726641')
COVER_BLOCK   = colors.HexColor('#63593c')
BORDER        = colors.HexColor('#d1cec3')
ACCENT        = colors.HexColor('#8a7128')
ACCENT_2      = colors.HexColor('#6c4fc1')
TEXT_PRIMARY   = colors.HexColor('#22211f')
TEXT_MUTED     = colors.HexColor('#8a8880')
SEM_SUCCESS   = colors.HexColor('#487a59')
SEM_WARNING   = colors.HexColor('#a2854c')
SEM_ERROR     = colors.HexColor('#a34a42')
SEM_INFO      = colors.HexColor('#516e8a')
WHITE         = colors.white

# ── Dimensions ──
MARGIN = 0.85 * inch
PAGE_W, PAGE_H = A4
AVAIL_W = PAGE_W - 2 * MARGIN

# ── Styles ──
def S(name, **kw):
    return ParagraphStyle(name, **kw)

h1 = S('H1', fontName='FreeSerif-Bold', fontSize=18, leading=24, textColor=TEXT_PRIMARY,
       spaceBefore=16, spaceAfter=8, alignment=TA_LEFT)
h2 = S('H2', fontName='FreeSerif-Bold', fontSize=14, leading=19, textColor=HEADER_FILL,
       spaceBefore=12, spaceAfter=6, alignment=TA_LEFT)
h3 = S('H3', fontName='FreeSerif-Bold', fontSize=11.5, leading=15, textColor=TEXT_PRIMARY,
       spaceBefore=8, spaceAfter=4, alignment=TA_LEFT)
body = S('Body', fontName='FreeSerif', fontSize=10, leading=15, textColor=TEXT_PRIMARY,
         alignment=TA_JUSTIFY, spaceAfter=5)
caption_s = S('Caption', fontName='FreeSerif-Italic', fontSize=8.5, leading=12,
              textColor=TEXT_MUTED, alignment=TA_CENTER, spaceBefore=2, spaceAfter=5)
meta_s = S('Meta', fontName='FreeSerif-Italic', fontSize=9, leading=12,
           textColor=TEXT_MUTED, alignment=TA_LEFT)
header_cell = S('HCell', fontName='FreeSerif-Bold', fontSize=9, leading=12,
                textColor=WHITE, alignment=TA_CENTER)
cell_s = S('Cell', fontName='FreeSerif', fontSize=9, leading=12,
           textColor=TEXT_PRIMARY, alignment=TA_LEFT)
cell_c = S('CellC', fontName='FreeSerif', fontSize=9, leading=12,
           textColor=TEXT_PRIMARY, alignment=TA_CENTER)
pullquote_s = S('Pull', fontName='FreeSerif-Italic', fontSize=11, leading=16,
                textColor=ACCENT, leftIndent=30, rightIndent=30, spaceBefore=8, spaceAfter=8,
                alignment=TA_CENTER, borderColor=ACCENT, borderWidth=0, borderPadding=0)

# ── Helpers ──
def P(t, s=None): return Paragraph(t, s or body)
def H1(t): return Paragraph(t, h1)
def H2(t): return Paragraph(t, h2)
def H3(t): return Paragraph(t, h3)
def SP(p=10): return Spacer(1, p)

def make_table(headers, rows, col_widths=None):
    if col_widths:
        # col_widths are proportions (sum=1.0) -> convert to absolute
        total = sum(col_widths)
        cw = [w / total * AVAIL_W for w in col_widths]
    else:
        cw = [AVAIL_W / len(headers)] * len(headers)
    data = [[Paragraph(f'<b>{h}</b>', header_cell) for h in headers]]
    for r in rows:
        data.append([Paragraph(str(c), cell_s) if i == 0 else Paragraph(str(c), cell_c)
                      for i, c in enumerate(r)])
    t = Table(data, colWidths=cw, repeatRows=1)
    style = [
        ('BACKGROUND', (0, 0), (-1, 0), HEADER_FILL),
        ('TEXTCOLOR', (0, 0), (-1, 0), WHITE),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [WHITE, TABLE_STRIPE]),
        ('GRID', (0, 0), (-1, -1), 0.4, BORDER),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('TOPPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ('LEFTPADDING', (0, 0), (-1, -1), 6),
        ('RIGHTPADDING', (0, 0), (-1, -1), 6),
    ]
    t.setStyle(TableStyle(style))
    return t

def chapter_heading(num, title):
    tbl_w = AVAIL_W - 4  # leave room for default cell padding
    return [
        Spacer(1, 6),
        Table(
            [[Paragraph(f'Chapitre {num}', S('CN', fontName='FreeSerif-Bold', fontSize=9,
                       leading=12, textColor=ACCENT))],
             [Paragraph(title, S('CT', fontName='FreeSerif-Bold', fontSize=20,
                       leading=26, textColor=TEXT_PRIMARY))]],
            colWidths=[tbl_w],
            style=[('VALIGN', (0, 0), (-1, -1), 'TOP'),
                   ('TOPPADDING', (0, 0), (-1, -1), 0),
                   ('BOTTOMPADDING', (0, 0), (-1, -1), 2),
                   ('LEFTPADDING', (0, 0), (-1, -1), 0),
                   ('RIGHTPADDING', (0, 0), (-1, -1), 0)]
        ),
        Spacer(1, 10),
    ]

def status_tag(status):
    cmap = {'termine': SEM_SUCCESS, 'en cours': SEM_WARNING, 'a venir': SEM_INFO, 'abandonne': SEM_ERROR}
    c = cmap.get(status, TEXT_MUTED)
    return f'<font color="{c.hexval()}"><b>[{status.upper()}]</b></font>'

# ═══════════════════════════════════════════════════════════════
# COVER PAGE (ReportLab Canvas)
# ═══════════════════════════════════════════════════════════════

def draw_cover(canvas_obj, doc):
    c = canvas_obj
    w, h = PAGE_W, PAGE_H
    c.saveState()

    # Background
    c.setFillColor(HEADER_FILL)
    c.rect(0, 0, w, h, fill=1, stroke=0)

    # Accent block
    c.setFillColor(COVER_BLOCK)
    c.rect(0, h * 0.35, w, h * 0.32, fill=1, stroke=0)

    # Thin accent line
    c.setStrokeColor(ACCENT)
    c.setLineWidth(2)
    c.line(w * 0.08, h * 0.35, w * 0.92, h * 0.35)
    c.line(w * 0.08, h * 0.67, w * 0.92, h * 0.67)

    # Title block
    c.setFillColor(WHITE)
    c.setFont('FreeSerif-Bold', 42)
    c.drawCentredString(w / 2, h * 0.57, 'MASTER')
    c.drawCentredString(w / 2, h * 0.51, 'DEVELOPMENT')
    c.drawCentredString(w / 2, h * 0.45, 'ROADMAP')

    # Subtitle
    c.setFont('FreeSerif', 16)
    c.setFillColor(colors.HexColor('#d4cfbf'))
    c.drawCentredString(w / 2, h * 0.39, 'UnRobot V3 — Version R\u00e9vis\u00e9e')

    # Top metadata
    c.setFont('FreeSerif-Italic', 11)
    c.setFillColor(colors.HexColor('#a09880'))
    c.drawCentredString(w / 2, h * 0.85, 'Intelligence Linguistique Hors Ligne')
    c.drawCentredString(w / 2, h * 0.82, 'LIC \u00b7 LKE \u00b7 PLI \u00b7 Explainability \u00b7 Scientific Registry')

    # Bottom block
    c.setFillColor(colors.HexColor('#a09880'))
    c.setFont('FreeSerif', 9)
    c.drawCentredString(w / 2, h * 0.18, 'Document de r\u00e9f\u00e9rence officiel — 4 vagues parall\u00e8les — 14 \u00e0 18 semaines')
    c.drawCentredString(w / 2, h * 0.15, 'F1-IA = 100% \u00b7 602 tests \u00b7 Zone ind\u00e9termin\u00e9e 58% \u2192 cible 50%')
    c.drawCentredString(w / 2, h * 0.12, '2026-07-08 \u00b7 Version 3.0 \u00b7 Post-Vague 1')

    c.restoreState()

# ═══════════════════════════════════════════════════════════════
# BODY CONTENT
# ═══════════════════════════════════════════════════════════════

story = []

# --- TOC ---
story.append(Paragraph('Table des mati\u00e8res', S('TOCT', fontName='FreeSerif-Bold', fontSize=16,
             leading=22, textColor=HEADER_FILL, spaceBefore=10, spaceAfter=12)))
toc_entries = [
    ('1', 'Vue d\'ensemble de la Roadmap V3'),
    ('2', 'Vague 1 : Stabilisation'),
    ('3', 'Vague 2 : Le Produit'),
    ('4', 'Vague 3 : Validation Scientifique'),
    ('5', 'Vague 4 : Innovation'),
    ('6', 'Observatory Roadmap'),
    ('7', 'Dimensions compar\u00e9es V2 vs V3'),
    ('8', 'Vision \u00e0 5 ans'),
]
for num, title in toc_entries:
    story.append(Paragraph(
        f'<font color="{ACCENT.hexval()}">{num}.</font>  '
        f'<font color="{TEXT_PRIMARY.hexval()}">{title}</font>',
        S('TOC', fontName='FreeSerif', fontSize=11, leading=20, leftIndent=20, textColor=TEXT_PRIMARY)
    ))
story.append(PageBreak())

# ═══════════════════════════════════════════════════════════════
# CHAPITRE 1 : VUE D'ENSEMBLE
# ═══════════════════════════════════════════════════════════════
story.extend(chapter_heading('1', 'Vue d\'ensemble de la Roadmap V3'))

story.append(H2('Contexte et motivation'))
story.append(P(
    'La version pr\u00e9c\u00e9dente de la roadmap (V2) a \u00e9t\u00e9 \u00e9valu\u00e9e par le d\u00e9veloppeur principal '
    'du projet avec un score global de 9.6 sur 10. Cette \u00e9valuation exceptionnelle confirme la maturit\u00e9 '
    'atteinte par le document initial, tout en soulignant des axes d\'am\u00e9lioration structurels qui '
    'n\u00e9cessitent une r\u00e9organisation profonde. Le retour du d\u00e9veloppeur met en lumi\u00e8re trois '
    'lacunes majeures : l\'absence de quatre roadmaps parall\u00e8les (Produit, Scientifique, Technique, '
    'Marketing), l\'ordonnancement s\u00e9quentiel des t\u00e2ches UR-001 \u00e0 UR-015 au lieu d\'une approche '
    'par vagues, et le manque d\'un chapitre enti\u00e8rement d\u00e9di\u00e9 \u00e0 la validation scientifique.'
))
story.append(P(
    'Cette version r\u00e9vis\u00e9e (V3) int\u00e8gre l\'ensemble de ces retours. La structure est d\u00e9sormais '
    'organis\u00e9e autour de quatre vagues parall\u00e8les au lieu d\'une file lin\u00e9aire de t\u00e2ches. '
    'Chaque vague poss\u00e8de un objectif strat\u00e9gique clair, des crit\u00e8res d\'acceptation mesurables, '
    'et un invariant de non-r\u00e9gression qui garantit que les m\u00e9triques existantes ne se d\u00e9gradent jamais. '
    'La Vague 1 (Stabilisation) a d\u00e9j\u00e0 \u00e9t\u00e9 ex\u00e9cut\u00e9e et ses r\u00e9sultats sont int\u00e9gr\u00e9s '
    'dans ce document.'
))

story.append(H2('M\u00e9triques cl\u00e9s du projet'))
story.append(make_table(
    ['M\u00e9trique', 'Valeur actuelle', 'Cible'],
    [
        ['F1-IA (d\u00e9tection)', '100%', '\u2265 100% (invariant)'],
        ['Tests unitaires', '602 (apr\u00e8s Vague 1)', '\u2265 600'],
        ['Zone ind\u00e9termin\u00e9e', '58%', '\u2264 50%'],
        ['Taille WASM (gzip)', '2.1 MB', '\u2264 2.0 MB'],
        ['Cles i18n actives', '649 (apr\u00e8s audit)', '\u2264 500'],
        ['Performance 100K mots', '518 ms', '< 1 000 ms'],
        ['Modules LIC', '17', '17 (stable)'],
        ['ADRs modules LIC', '17/17 (100%)', '100%'],
    ],
    [0.40, 0.30, 0.30]
))
story.append(Paragraph('M\u00e9triques cl\u00e9s du projet UnRobot V2, mise \u00e0 jour apr\u00e8s Vague 1', caption_s))
story.append(SP(8))

story.append(H2('Architecture en quatre vagues'))

vague_table = make_table(
    ['Vague', 'Th\u00e8me', 'Dur\u00e9e', 'Objectif', 'T\u00e2ches'],
    [
        ['V1', 'Stabilisation', '2 semaines', 'Z\u00e9ro dette critique', 'UR-001, UR-007, UR-008, UR-009, UR-011'],
        ['V2', 'Produit', '3-4 semaines', 'Coeur fonctionnel', 'UR-002, UR-003, UR-004, UR-005, UR-006'],
        ['V3', 'Validation scientifique', '4-6 semaines', 'Cr\u00e9dibilit\u00e9 scientifique', 'S-001 \u00e0 S-010'],
        ['V4', 'Innovation', '4-6 semaines', 'Diff\u00e9renciation', 'Knowledge Packs, Fingerprint, Style Transfer'],
    ],
    [0.06, 0.14, 0.12, 0.26, 0.42]
)
story.append(vague_table)
story.append(Paragraph('Les quatre vagues de la roadmap V3', caption_s))
story.append(SP(8))

story.append(H2('Invariant de non-r\u00e9gression'))
story.append(P(
    'Chaque vague doit pr\u00e9server les m\u00e9triques V2 comme crit\u00e8res d\'acceptation bloquants. '
    'Cela signifie que tout commit qui d\u00e9grade l\'une des m\u00e9triques du tableau ci-dessus '
    'doit \u00eatre rejet\u00e9. La taille du bundle ne peut que se r\u00e9duire (gr\u00e2ce \u00e0 UR-001), '
    'jamais augmenter. Le score F1-IA doit rester \u00e0 100%. Le nombre de tests ne peut '
    'qu\'augmenter. Ces invariants sont v\u00e9rifi\u00e9s automatiquement par le pipeline de r\u00e9gression '
    'qui trace d\u00e9sormais 17 m\u00e9triques individuelles (contre 12 pr\u00e9c\u00e9demment).'
))

story.append(PageBreak())

# ═══════════════════════════════════════════════════════════════
# CHAPITRE 2 : VAGUE 1 — STABILISATION
# ═══════════════════════════════════════════════════════════════
story.extend(chapter_heading('2', 'Vague 1 : Stabilisation'))

story.append(P(f'<b>Statut : {status_tag("termine")}</b>', meta_s))
story.append(SP(4))

story.append(H2('Objectif strat\u00e9gique'))
story.append(P(
    'La premi\u00e8re vague est d\u00e9di\u00e9e \u00e0 la suppression de toute dette technique critique. L\'objectif est '
    'd\'atteindre un \u00e9tat o\u00f9 le produit est verrouill\u00e9, stable et sans irritants techniques. Cette vague '
    'regroupe les t\u00e2ches \u00e0 faible risque et \u00e0 gain imm\u00e9diat qui renforcent la qualit\u00e9 du produit sans '
    'introduire de nouvelles fonctionnalit\u00e9s. C\'est la condition pr\u00e9alable \u00e0 toute \u00e9volution future : '
    'on ne construit pas sur des fondations instables. Les cinq t\u00e2ches de cette vague sont ind\u00e9pendantes '
    'et ont \u00e9t\u00e9 men\u00e9es en parall\u00e8le, permettant une compl\u00e9tion en deux semaines.'
))

story.append(H2('UR-001 : Exclusion des datasets du build'))
story.append(make_table(
    ['Crit\u00e8re', 'D\u00e9tail'],
    [
        ['Identifiant', 'UR-001'],
        ['Valeur m\u00e9tier', '\u2605\u2605\u2605\u2605'],
        ['Difficult\u00e9', '\u2605\u2605'],
        ['Dur\u00e9e', '2-3 jours'],
        ['Probl\u00e8me r\u00e9solu', '15 fichiers JSON (1.9 MB) copi\u00e9s dans le bundle production'],
        ['Impact', 'Bundle r\u00e9duit de 1.9 MB en production'],
        ['Solution', 'Plugin Vite closeBundle() supprimant dist/datasets/'],
        ['Statut', 'TERMIN\u00c9 — Plugin op\u00e9rationnel'],
    ],
    [0.25, 0.75]
))
story.append(P(
    'Cette t\u00e2che consistait \u00e0 exclure l\'ensemble des fichiers de dataset du processus de build '
    'de production. Les 15 fichiers JSON (V1 \u00e0 V15) situ\u00e9s dans public/datasets/ \u00e9taient copi\u00e9s '
    'tels quels dans le bundle final, gonflant inutilement la taille du livrable. Ces datasets ne '
    'sont utilis\u00e9s que pour les benchmarks internes et les tests. La solution retenue est un plugin '
    'Vite (excludeDatasetsFromBuild) qui supprime le r\u00e9pertoire dist/datasets/ apr\u00e8s chaque build '
    'de production. En mode d\u00e9veloppement, les datasets restent accessibles via public/ comme avant. '
    'Le build de production confirme l\'absence du r\u00e9pertoire datasets dans dist/.'
))
story.append(SP(6))

story.append(H2('UR-007 : Nettoyage i18n'))
story.append(make_table(
    ['Crit\u00e8re', 'D\u00e9tail'],
    [
        ['Identifiant', 'UR-007'],
        ['Valeur m\u00e9tier', '\u2605\u2605\u2605\u2605'],
        ['Difficult\u00e9', '\u2605\u2605'],
        ['Avant', '675 cl\u00e9s d\u00e9finies (FR + EN)'],
        ['Apr\u00e8s', '649 cl\u00e9s actives'],
        ['Cl\u00e9s supprim\u00e9es', '26 cl\u00e9s inutilis\u00e9es'],
        ['Bugs corrig\u00e9s', '2 cl\u00e9s manquantes (exportToolbar.requiresAnalysis, fixesPanel.suggestions)'],
        ['Outil cr\u00e9\u00e9', 'scripts/audit-i18n.ts (r\u00e9utilisable)'],
        ['Statut', 'TERMIN\u00c9 — 600 tests passent'],
    ],
    [0.25, 0.75]
))
story.append(P(
    'UnRobot disposait de 675 cl\u00e9s i18n r\u00e9parties entre les traductions fran\u00e7aises et anglaises. '
    'Un audit automatis\u00e9 (scripts/audit-i18n.ts) a r\u00e9v\u00e9l\u00e9 que 26 cl\u00e9s \u00e9taient obsol\u00e8tes, '
    'faisant r\u00e9f\u00e9rence \u00e0 des composants supprim\u00e9s lors de la refonte V2. L\'audit a \u00e9galement '
    'd\u00e9tect\u00e9 deux bugs o\u00f9 le code utilisait des cl\u00e9s i18n non d\u00e9finies, ce qui provoquait '
    'l\'affichage de la cl\u00e9 brute au lieu de la traduction attendue. Ces deux bugs ont \u00e9t\u00e9 corrig\u00e9s '
    'et l\'outil d\'audit est r\u00e9utilisable pour des v\u00e9rifications futures.'
))
story.append(SP(6))

story.append(H2('UR-008 : Couverture du pipeline de r\u00e9gression'))
story.append(make_table(
    ['Crit\u00e8re', 'D\u00e9tail'],
    [
        ['Identifiant', 'UR-008'],
        ['Tests cr\u00e9\u00e9s', '55 tests (17 modules + E2E + edge cases)'],
        ['Modules couverts', '17/17 (100%)'],
        ['METRIC_IDS', 'Compl\u00e9t\u00e9 : 12 \u2192 17 champs'],
        ['Fichier', 'regression-lic-coverage.test.ts'],
        ['Statut', 'TERMIN\u00c9 — 55 tests passent'],
    ],
    [0.25, 0.75]
))
story.append(P(
    'Le pipeline de r\u00e9gression existant ne couvrait que des sc\u00e9narios agr\u00e9g\u00e9s sans tester individuellement '
    'chacun des 17 modules du LIC. Un nouveau fichier de test (regression-lic-coverage.test.ts) a \u00e9t\u00e9 '
    'cr\u00e9\u00e9 avec 55 tests couvrant chaque module individuellement avec des \u00e9chantillons de texte significatifs, '
    'un test E2E du pipeline complet, et des cas limites (cha\u00eene vide, mot unique, 1000+ mots). '
    'Par ailleurs, le tableau METRIC_IDS du fichier regressionPipeline.ts a \u00e9t\u00e9 compl\u00e9t\u00e9 avec les '
    '5 champs manquants (paragraphBalanceScore, entropyScore, compressionRatioScore, zipfScore, '
    'passiveVoiceScore), portant la couverture de tra\u00e7age de 12 \u00e0 17 m\u00e9triques sur 17.'
))
story.append(SP(6))

story.append(H2('UR-009 : Optimisation des performances'))
story.append(make_table(
    ['Taille texte', 'Temps (ms)', 'ms / K mots', 'Objectif < 1s'],
    [
        ['1 000 mots', '29', '29.0', 'OK'],
        ['10 000 mots', '82', '8.2', 'OK'],
        ['50 000 mots', '330', '6.6', 'OK'],
        ['100 000 mots', '519', '5.2', 'OK'],
    ],
    [0.30, 0.25, 0.25, 0.20]
))
story.append(Paragraph('R\u00e9sultats du benchmark de performance (scripts/perf-benchmark.ts)', caption_s))
story.append(P(
    'L\'analyse des performances r\u00e9v\u00e8le que l\'objectif d\'analyse en moins d\'une seconde pour 100 000 mots '
    'est d\u00e9j\u00e0 atteint (519 ms). Le lazy loading des pages \u00e9tait d\u00e9j\u00e0 en place via React.lazy() + Suspense '
    'pour les 7 routes de l\'application. Le cache LRU a \u00e9t\u00e9 am\u00e9lior\u00e9 : sa capacit\u00e9 est pass\u00e9e de 10 \u00e0 '
    '50 entr\u00e9es et un syst\u00e8me de m\u00e9triques (hits, misses, hitRate) a \u00e9t\u00e9 ajout\u00e9. L\'analyse du bundle '
    'montre qu\'aucun chunk ne d\u00e9passe 200 KB gzip, le plus lourd \u00e9tant le runtime ONNX \u00e0 107 KB. '
    'La complexit\u00e9 algorithmique est sous-lin\u00e9aire : le co\u00fbt par mot d\u00e9cro\u00eet de 29 ms/K mots \u00e0 5.2 ms/K '
    'mots lorsque la taille du texte augmente, ce qui indique une bonne gestion du cache interne.'
))
story.append(SP(6))

story.append(H2('UR-011 : Documentation des modules internes'))
story.append(P(
    'Un document ADR (Architecture Decision Record) a \u00e9t\u00e9 cr\u00e9\u00e9 pour chacun des 17 modules du LIC, '
    'suivant le format \u00e9tabli dans les 10 ADR existants de la phase 0. Chaque ADR documente le contexte '
    'linguistique analys\u00e9, les d\u00e9cisions d\'impl\u00e9mentation, les param\u00e8tres cl\u00e9s, les d\u00e9pendances, '
    'les invariants et les points d\'extension. L\'analyse a r\u00e9v\u00e9l\u00e9 des insights architecturaux importants : '
    'trois modules ont un poids nul (paragraphBalance, entropy, compressionRatio) et servent uniquement '
    'd\'indicateurs observables sans impacter le score composite. Par ailleurs, plusieurs modules pr\u00e9sentent '
    'un biais francophone avec des listes de patterns cod\u00e9es en dur en fran\u00e7ais, identifi\u00e9 comme la '
    'principale lacune de configurabilit\u00e9 par rapport \u00e0 la philosophie du LIC.'
))
story.append(P(
    'Le document obtenu comprend 626 lignes, 17 ADR, et est enregistr\u00e9 dans docs/adr-lic-modules.md. '
    'Aucun code source n\'a \u00e9t\u00e9 modifi\u00e9 lors de cette t\u00e2che, conform\u00e9ment \u00e0 sa nature documentaire.'
))

story.append(H2('Bilan de la Vague 1'))
story.append(make_table(
    ['T\u00e2che', 'R\u00e9sultat principal', 'Tests'],
    [
        ['UR-001', '1.9 MB \u00e9conomis\u00e9s sur le bundle', 'V\u00e9rification build OK'],
        ['UR-007', '675 \u2192 649 cl\u00e9s, 2 bugs fix\u00e9s', '600 tests passent'],
        ['UR-008', '55 tests, 17/17 modules couverts', '55 tests passent'],
        ['UR-009', '100K mots = 519 ms, cache 50 entr\u00e9es', '2 tests cache ajout\u00e9s'],
        ['UR-011', '17 ADRs cr\u00e9\u00e9s (626 lignes)', 'Documentation seule'],
    ],
    [0.12, 0.55, 0.33]
))
story.append(Paragraph('Bilan consolid\u00e9 de la Vague 1 — toutes les t\u00e2ches termin\u00e9es', caption_s))

story.append(PageBreak())

# ═══════════════════════════════════════════════════════════════
# CHAPITRE 3 : VAGUE 2 — LE PRODUIT
# ═══════════════════════════════════════════════════════════════
story.extend(chapter_heading('3', 'Vague 2 : Le Produit'))
story.append(P(f'<b>Statut : {status_tag("a venir")}</b>', meta_s))
story.append(SP(4))

story.append(H2('Objectif strat\u00e9gique'))
story.append(P(
    'La deuxi\u00e8me vague se concentre sur les vraies fonctionnalit\u00e9s diff\u00e9renciantes d\'UnRobot. Il s\'agit '
    'du coeur du produit, les capacit\u00e9s qui font d\'UnRobot un laboratoire d\'intelligence linguistique '
    'unique plut\u00f4t qu\'un simple outil de d\u00e9tection. Ces fonctionnalit\u00e9s (UR-002 \u00e0 UR-006) correspondent '
    'aux modules LIC, LKE, PLI, Explainability et Scientific Registry, exactement le coeur que le '
    'd\u00e9veloppeur recommandait de prot\u00e9ger et de renforcer en priorit\u00e9. Contrairement \u00e0 la Vague 1 qui '
    'consistait \u00e0 nettoyer et stabiliser, la Vague 2 construit de la valeur utilisateur mesurable. '
    'Chaque t\u00e2che est accompagn\u00e9e de crit\u00e8res d\'acceptation stricts et l\'invariant de non-r\u00e9gression '
    'est particuli\u00e8rement critique : chaque nouvelle fonctionnalit\u00e9 doit maintenir ou am\u00e9liorer les '
    'performances actuelles du moteur d\'analyse.'
))

story.append(H2('UR-002 : Am\u00e9lioration du LIC'))
story.append(P(
    'Le Linguistic Intelligence Core regroupe 17 modules d\'analyse couvrant la variation de phrases, '
    'la richesse lexicale, la r\u00e9p\u00e9tition, l\'\u00e9quilibre des paragraphes, la densit\u00e9 de transition, '
    'le ratio de compression, l\'entropie, la loi de Zipf, la voix passive, la profondeur, le style, '
    'la perfection, la paraphrase, la voix personnelle et la perplexit\u00e9. Cette t\u00e2che vise \u00e0 am\u00e9liorer '
    'la pr\u00e9cision des seuils de d\u00e9tection pour chacun de ces modules, en s\'appuyant sur les donn\u00e9es '
    'empiriques collect\u00e9es via les benchmarks existants. L\'objectif est de r\u00e9duire la zone ind\u00e9termin\u00e9e '
    'de 58% \u00e0 50% ou moins, en affinant les fronti\u00e8res entre les classifications humain, ind\u00e9termin\u00e9 '
    'et IA. Les ADR cr\u00e9\u00e9s en Vague 1 serviront de r\u00e9f\u00e9rence pour chaque modification de seuil.'
))

story.append(H2('UR-003 : Renforcement du LKE'))
story.append(P(
    'Le Linguistic Knowledge Engine stocke les patterns linguistiques, les phrases sp\u00e9cifiques \u00e0 l\'IA, '
    'les connecteurs transpositionnels et les r\u00e8gles d\'analyse pour les langues support\u00e9es (FR et EN). '
    'Cette t\u00e2che \u00e9tend le LKE avec de nouveaux patterns issus de l\'analyse des corpus de la Vague 3, '
    'am\u00e9liore le syst\u00e8me de poids par mode d\'humanisation, et introduit un m\u00e9canisme de validation '
    'crois\u00e9e des patterns existants. L\'objectif est d\'augmenter la couverture de d\u00e9tection des patterns '
    'sp\u00e9cifiques \u00e0 l\'IA de 85% \u00e0 95% sur les corpus de r\u00e9f\u00e9rence. Un attention particuli\u00e8re sera '
    'port\u00e9e au biais francophone identifi\u00e9 dans les ADR : plusieurs modules utilisent des listes '
    'de patterns cod\u00e9es en dur en fran\u00e7ais sans configuration LIC, ce qui limite leur portabilit\u00e9.'
))

story.append(H2('UR-004 : Extension du PLI'))
story.append(P(
    'Le Personal Linguistic Intelligence adapte l\'analyse au profil d\'\u00e9criture individuel de l\'utilisateur. '
    'Cette t\u00e2che \u00e9tend les capacit\u00e9s de fingerprint linguistique pour inclure des m\u00e9triques plus fines '
    'sur le style personnel : rythme de ponctuation, pr\u00e9f\u00e9rence syntaxique, distribution des longueurs '
    'de phrases. L\'objectif est de permettre \u00e0 UnRobot de distinguer non seulement le texte humain du texte '
    'IA, mais aussi d\'identifier le style caract\u00e9ristique d\'un auteur sp\u00e9cifique, ce qui constitue un '
    'diff\u00e9renciateur majeur par rapport aux outils de d\u00e9tection g\u00e9n\u00e9riques du march\u00e9.'
))

story.append(H2('UR-005 : Am\u00e9lioration de l\'Explainability'))
story.append(P(
    'Le syst\u00e8me d\'explicabilit\u00e9 actuel (RuleInspector, Evidence Graph, Sentence Timeline) offre une '
    'transparence remarquable. Cette t\u00e2che pousse plus loin en ajoutant des explications causales : pour '
    'chaque d\u00e9tection, le syst\u00e8me doit non seulement montrer quelles r\u00e8gles ont d\u00e9clench\u00e9 la d\u00e9tection, '
    'mais aussi expliquer pourquoi ces r\u00e8gles sont pertinentes dans le contexte sp\u00e9cifique du texte '
    'analys\u00e9. Cela inclut la mise en contexte des scores par rapport aux distributions de r\u00e9f\u00e9rence, '
    'la comparaison avec des textes similaires du corpus, et la formulation de recommandations '
    'personnalis\u00e9es bas\u00e9es sur le profil linguistique de l\'utilisateur.'
))

story.append(H2('UR-006 : Scientific Registry'))
story.append(P(
    'Le Scientific Registry enregistre, versionne et valide l\'ensemble des m\u00e9triques scientifiques '
    'd\'UnRobot. Cette t\u00e2che consolide le registry existant en y ajoutant un pipeline de validation '
    'automatique, un syst\u00e8me d\'historisation des versions, et des tableaux de bord de suivi. L\'objectif '
    'est de rendre chaque m\u00e9trique tra\u00e7able : on doit pouvoir r\u00e9pondre \u00e0 la question "pourquoi ce seuil '
    'a-t-il \u00e9t\u00e9 choisi ?" pour chaque param\u00e8tre du syst\u00e8me, avec la r\u00e9ponse r\u00e9f\u00e9renc\u00e9e dans le '
    'Scientific Registry. Cette tra\u00e7abilit\u00e9 est essentielle pour la cr\u00e9dibilit\u00e9 scientifique du projet.'
))

story.append(PageBreak())

# ═══════════════════════════════════════════════════════════════
# CHAPITRE 4 : VAGUE 3 — VALIDATION SCIENTIFIQUE
# ═══════════════════════════════════════════════════════════════
story.extend(chapter_heading('4', 'Vague 3 : Validation Scientifique'))
story.append(P(f'<b>Statut : {status_tag("a venir")}</b>', meta_s))
story.append(SP(4))

story.append(H2('Objectif strat\u00e9gique'))
story.append(Paragraph(
    'Cette vague donnera de la cr\u00e9dibilit\u00e9 scientifique \u00e0 UnRobot. '
    'C\'est elle qui transforme l\'outil en un projet de R&D appliqu\u00e9e reconnu.',
    pullquote_s
))
story.append(P(
    'La troisi\u00e8me vague est la plus strat\u00e9gique des quatre. Elle ne construit pas de nouvelles '
    'fonctionnalit\u00e9s produit ; elle construit la preuve que les fonctionnalit\u00e9s existantes fonctionnent '
    'correctement. C\'est cette vague qui donnera \u00e0 UnRobot une l\u00e9gitimit\u00e9 scientifique qu\'aucun '
    'concurrent ne pourra facilement reproduire, car elle repose sur des corpus, des protocoles et des '
    'r\u00e9sultats accumul\u00e9s sur plusieurs mois de travail rigoureux. Le d\u00e9veloppeur a identifi\u00e9 cette '
    'vague comme le cha\u00eenon manquant de la roadmap V2 : elle r\u00e9pond \u00e0 la question "pourquoi '
    'd\u00e9veloppe-t-on cela maintenant ?" que la V2 ne traitait pas.'
))

story.append(H2('S-001 \u00e0 S-005 : Construction des corpus'))
story.append(make_table(
    ['ID', 'Corpus', 'Taille cible', 'Source', 'Objectif'],
    [
        ['S-001', 'Acad\u00e9mique', '500+ textes', 'Articles, th\u00e8ses, preprints', 'Binaire humain vs IA'],
        ['S-002', 'Journalistique', '300+ textes', 'Mondial, Le Monde, AFP', 'Styles r\u00e9dactionnels'],
        ['S-003', 'Technique', '200+ textes', 'Documentation, READMEs', 'Jargon et structures'],
        ['S-004', 'IA g\u00e9n\u00e9r\u00e9', '500+ textes', 'GPT-5, Claude, Gemini, Mistral', 'Patterns de g\u00e9n\u00e9ration'],
        ['S-005', 'Humanis\u00e9', '200+ textes', 'Textes IA + UnRobot', 'Efficacit\u00e9 humanisation'],
    ],
    [0.08, 0.14, 0.14, 0.32, 0.32]
))
story.append(Paragraph('Les cinq corpus de r\u00e9f\u00e9rence pour la validation scientifique', caption_s))
story.append(P(
    'Chaque corpus est construit suivant un protocole strict : \u00e9tiquetage binaire (humain/IA), '
    'm\u00e9tadonn\u00e9es compl\u00e8tes (source, mod\u00e8le, date, langue), et validation crois\u00e9e. '
    'Les corpus humains proviennent de sources v\u00e9rifiables (publications acad\u00e9miques, presse professionnelle). '
    'Les corpus IA sont g\u00e9n\u00e9r\u00e9s avec des prompts standardis\u00e9s pour assurer la reproductibilit\u00e9. '
    'Le corpus humanis\u00e9 (S-005) est particuli\u00e8rement important car il permet de mesurer '
    'l\'efficacit\u00e9 r\u00e9elle de l\'humanisation d\'UnRobot.'
))

story.append(H2('S-006 \u00e0 S-010 : Benchmarks comparatifs'))
story.append(make_table(
    ['ID', 'Benchmark', 'Cible', 'M\u00e9trique'],
    [
        ['S-006', 'GPT-5', '100+ textes / mod\u00e8le', 'Taux de d\u00e9tection par version'],
        ['S-007', 'Claude', '100+ textes / version', '\u00c9volution des patterns'],
        ['S-008', 'Gemini', '100+ textes / version', 'Robustesse multi-mod\u00e8le'],
        ['S-009', 'Mistral', '100+ textes / version', 'Couverture francophone'],
        ['S-010', 'Humanizers', '50+ textes / outil', 'D\u00e9tection anti-humaniseurs'],
    ],
    [0.08, 0.16, 0.28, 0.48]
))
story.append(Paragraph('Les cinq benchmarks comparatifs', caption_s))
story.append(P(
    'Ces benchmarks mesurent la capacit\u00e9 d\'UnRobot \u00e0 d\u00e9tecter les textes g\u00e9n\u00e9r\u00e9s par diff\u00e9rents '
    'mod\u00e8les d\'IA et par diff\u00e9rents outils d\'humanisation. Chaque benchmark suit le m\u00eame protocole : '
    'g\u00e9n\u00e9ration d\'un \u00e9chantillon repr\u00e9sentatif, analyse par UnRobot, et comparaison avec les r\u00e9sultats '
    'attendus. Les r\u00e9sultats sont versionn\u00e9s et historis\u00e9s dans le Scientific Registry, ce qui permet '
    'de suivre l\'\u00e9volution de la d\u00e9tection au fil des mises \u00e0 jour des mod\u00e8les d\'IA. Le benchmark S-010 '
    'est strat\u00e9giquement le plus important : il mesure la capacit\u00e9 d\'UnRobot \u00e0 d\u00e9tecter les textes '
    'qui ont \u00e9t\u00e9 sp\u00e9cifiquement con\u00e7us pour tromper les d\u00e9tecteurs.'
))

story.append(PageBreak())

# ═══════════════════════════════════════════════════════════════
# CHAPITRE 5 : VAGUE 4 — INNOVATION
# ═══════════════════════════════════════════════════════════════
story.extend(chapter_heading('5', 'Vague 4 : Innovation'))
story.append(P(f'<b>Statut : {status_tag("a venir")}</b>', meta_s))
story.append(SP(4))

story.append(H2('Objectif strat\u00e9gique'))
story.append(P(
    'La quatri\u00e8me vague ne d\u00e9marre qu\'apr\u00e8s la stabilisation compl\u00e8te des trois premi\u00e8res vagues. '
    'Leur conception et leur sp\u00e9cification d\u00e9taill\u00e9e d\u00e9pendent des r\u00e9sultats empiriques collect\u00e9s '
    'durant la Vague 3 (validation scientifique). Les fonctionnalit\u00e9s d\'innovation ne sont pas des '
    'ajouts superficiels mais des extensions naturelles du moteur stabilis\u00e9 et valid\u00e9. Le d\u00e9veloppeur '
    'a insist\u00e9 sur ce point : les Knowledge Packs ne doivent pas \u00eatre migr\u00e9s tant que le moteur n\'est '
    'pas stabilis\u00e9, car chaque changement de moteur n\u00e9cessiterait une mise \u00e0 jour co\u00fbteuse des packs.'
))

story.append(H2('Axes d\'innovation'))
story.append(P(
    '<b>Knowledge Packs avanc\u00e9s :</b> Migration du syst\u00e8me de Knowledge Packs vers une architecture '
    'modulaire bas\u00e9e sur les r\u00e9sultats de la Vague 3. Les packs seront enrichis avec les patterns d\u00e9couverts '
    'dans les corpus de r\u00e9f\u00e9rence, et un syst\u00e8me de validation automatique garantira que chaque pack '
    'maintient ou am\u00e9liore les m\u00e9triques de d\u00e9tection avant d\'\u00eatre publi\u00e9.'
))
story.append(P(
    '<b>Fingerprint linguistique avanc\u00e9 :</b> Extension des capacit\u00e9s de fingerprint pour inclure '
    'des m\u00e9triques de style personnel plus fines, permettant \u00e0 UnRobot de cr\u00e9er un profil '
    'linguistique unique pour chaque utilisateur. Ce profil pourra \u00eatre utilis\u00e9 pour adapter '
    'les recommandations d\'humanisation au style naturel de l\'utilisateur.'
))
story.append(P(
    '<b>Style Transfer :</b> Capacit\u00e9 \u00e0 transf\u00e9rer le style d\'un texte source vers un texte cible, '
    'en pr\u00e9servant le contenu s\u00e9mantique tout en adaptant la forme. Cette fonctionnalit\u00e9 est '
    'strictement locale et ne d\u00e9pend d\'aucun service cloud, conform\u00e9ment \u00e0 la philosophie '
    'offline-first d\'UnRobot.'
))

story.append(PageBreak())

# ═══════════════════════════════════════════════════════════════
# CHAPITRE 6 : OBSERVATORY ROADMAP
# ═══════════════════════════════════════════════════════════════
story.extend(chapter_heading('6', 'Observatory Roadmap'))
story.append(P(f'<b>Statut : {status_tag("a venir")}</b>', meta_s))
story.append(SP(4))

story.append(P(
    'Le d\u00e9veloppeur a identifi\u00e9 l\'Observatory comme la roadmap qui fera la diff\u00e9rence concurrentielle '
    'd\'UnRobot. L\'Observatory est un syst\u00e8me de veille continue qui surveille l\'\u00e9volution des mod\u00e8les '
    'd\'IA et mesure en permanence la capacit\u00e9 de d\u00e9tection d\'UnRobot face \u00e0 ces \u00e9volutions.'
))

story.append(make_table(
    ['Phase', 'Nom', 'Description'],
    [
        ['1', 'Datasets', 'Construction et maintenance des corpus de r\u00e9f\u00e9rence'],
        ['2', 'Benchmarks', 'Batteries de tests comparatifs par mod\u00e8le d\'IA'],
        ['3', 'Continuous Benchmark', 'Ex\u00e9cution automatique et r\u00e9guli\u00e8re des benchmarks'],
        ['4', 'Scientific Dashboard', 'Tableaux de bord de suivi en temps r\u00e9el'],
        ['5', 'Knowledge Evolution', 'Suivi de l\'\u00e9volution des connaissances linguistiques'],
        ['6', 'Automatic Regression Reports', 'Rapports de r\u00e9gression automatiques'],
    ],
    [0.08, 0.22, 0.70]
))
story.append(Paragraph('Les six phases de l\'Observatory Roadmap', caption_s))
story.append(P(
    'L\'int\u00e9r\u00eat strat\u00e9gique de l\'Observatory r\u00e9side dans sa capacit\u00e9 \u00e0 transformer UnRobot d\'un outil '
    'statique en un syst\u00e8me adaptatif. Les phases 1 et 2 sont couvertes par la Vague 3 (corpus et benchmarks). '
    'Les phases 3 \u00e0 6 repr\u00e9sentent l\'infrastructure de suivi continu qui permettra \u00e0 UnRobot de rester '
    'pertinent face \u00e0 l\'\u00e9volution rapide des mod\u00e8les de langage. Le Dashboard scientifique (Phase 4) '
    'offrira une visibilit\u00e9 en temps r\u00e9el sur les performances de d\u00e9tection, tandis que les rapports '
    'de r\u00e9gression automatiques (Phase 6) alerteront imm\u00e9diatement en cas de d\u00e9gradation.'
))

story.append(PageBreak())

# ═══════════════════════════════════════════════════════════════
# CHAPITRE 7 : COMPARATIF V2 vs V3
# ═══════════════════════════════════════════════════════════════
story.extend(chapter_heading('7', 'Dimensions compar\u00e9es V2 vs V3'))

story.append(make_table(
    ['Dimension', 'V2', 'V3'],
    [
        ['Ordonnancement', 'S\u00e9quentiel (UR-001 \u2192 UR-015)', '4 vagues parall\u00e8les'],
        ['Roadmap Scientifique', 'Absente', 'S-001 \u2192 S-010 (10 t\u00e2ches)'],
        ['Observatory', 'Non mentionn\u00e9', '6 phases d\u00e9taill\u00e9es'],
        ['Timeline', 'Non calibr\u00e9e', '14-18 semaines'],
        ['Non-r\u00e9gression', 'Implicite', 'Invariant bloquant par vague'],
        ['Documentation modules', 'Partielle (10 ADR)', 'Compl\u00e8te (27 ADR)'],
        ['Couverture tests LIC', 'Agr\u00e9g\u00e9e uniquement', 'Individuelle 17/17 + E2E'],
        ['Pipeline r\u00e9gression', '12 m\u00e9triques trac\u00e9es', '17 m\u00e9triques trac\u00e9es'],
        ['Performance', 'Non mesur\u00e9e', 'Benchmark\u00e9e (100K = 519 ms)'],
        ['i18n', 'Non auditt\u00e9', 'Auditt\u00e9 et nettoy\u00e9 (649 cl\u00e9s)'],
    ],
    [0.22, 0.39, 0.39]
))
story.append(Paragraph('Comparaison des dimensions cl\u00e9s entre les versions V2 et V3 de la roadmap', caption_s))
story.append(P(
    'L\'ensemble des t\u00e2ches UR-001 \u00e0 UR-015 de la V2 sont conserv\u00e9es dans la V3, mais r\u00e9organis\u00e9es '
    'selon la structure en 4 vagues propos\u00e9e par le d\u00e9veloppeur. Les ajouts majeurs de la V3 sont la '
    'Roadmap Scientifique (S-001 \u00e0 S-010), l\'Observatory Roadmap (6 phases), et les invariants de '
    'non-r\u00e9gression qui rendent chaque vague responsable de pr\u00e9server les acquis des vagues pr\u00e9c\u00e9dentes.'
))

# ═══════════════════════════════════════════════════════════════
# CHAPITRE 8 : VISION A 5 ANS
# ═══════════════════════════════════════════════════════════════
story.extend(chapter_heading('8', 'Vision \u00e0 5 ans'))

story.append(P(
    'Le d\u00e9veloppeur a d\u00e9clar\u00e9 ne plus consid\u00e9rer UnRobot comme un simple logiciel, mais comme un projet '
    'de R&D appliqu\u00e9e en intelligence linguistique. Cette vision \u00e0 5 ans s\'articule autour de trois piliers '
    'qui doivent avancer en parall\u00e8le : le produit (fonctionnalit\u00e9s utiles et robustes), la science (corpus, '
    'benchmarks, validation, Scientific Registry), et la preuve (tests continus, reproductibilit\u00e9, '
    'explicabilit\u00e9). Cette combinaison constitue la barri\u00e8re \u00e0 l\'entr\u00e9e la plus difficile \u00e0 reproduire '
    'par un concurrent.'
))

story.append(P(
    'Les \u00e9volutions r\u00e9alistes \u00e0 5 ans incluent : un moteur de d\u00e9tection aliment\u00e9 par des donn\u00e9es '
    'empiriques accumul\u00e9es sur des milliers de textes de r\u00e9f\u00e9rence, un syst\u00e8me d\'Observatory autonome '
    'qui alerte automatiquement en cas de nouvelle version de mod\u00e8le d\'IA, des Knowledge Packs '
    'communautaires versionn\u00e9s et valid\u00e9s, et un fingerprint linguistique suffisamment pr\u00e9cis pour '
    'distinguer le style d\'un auteur sp\u00e9cifique. Ces \u00e9volutions restent strictement dans le domaine '
    'de la Personal Linguistic Intelligence, sans d\u00e9river vers des fonctionnalit\u00e9s de chatbot, '
    'de traduction ou de g\u00e9n\u00e9ration de texte qui sont d\u00e9j\u00e0 couvertes par le march\u00e9.'
))

story.append(P(
    'Ce qui rend cette vision difficile \u00e0 reproduire par un concurrent n\'est pas une fonctionnalit\u00e9 '
    'individuelle, mais la combinaison syst\u00e9mique : un outil 100% hors ligne, avec une tra\u00e7abilit\u00e9 '
    'scientifique compl\u00e8te, des tests automatis\u00e9s couvrant 17 modules d\'analyse, et des corpus de '
    'r\u00e9f\u00e9rence accumul\u00e9s sur plusieurs mois. C\'est cette accumulation qui cr\u00e9e un avantage '
    'concurrentiel d\u00e9fensif et durable.'
))

# ═══════════════════════════════════════════════════════════════
# BUILD — Cover (canvas) + Body (SimpleDocTemplate) + Merge
# ═══════════════════════════════════════════════════════════════

import fitz as pymupdf

# 1. Generate cover PDF via canvas
cover_path = '/tmp/roadmap_v3_cover.pdf'
c = pdfcanvas.Canvas(cover_path, pagesize=A4)
draw_cover(c, None)
c.save()

# 2. Generate body PDF via SimpleDocTemplate
body_path = '/tmp/roadmap_v3_body.pdf'
body_doc = SimpleDocTemplate(
    body_path, pagesize=A4,
    leftMargin=MARGIN, rightMargin=MARGIN, topMargin=MARGIN, bottomMargin=MARGIN,
    title='MASTER DEVELOPMENT ROADMAP UnRobot V3',
    author='UnRobot Project',
    subject='Roadmap de developpement revisee - 4 vagues paralleles',
)
body_doc.build(story)

# 3. Merge cover + body
cover_pdf = pymupdf.open(cover_path)
body_pdf = pymupdf.open(body_path)

final = pymupdf.open()
final.insert_pdf(cover_pdf)
final.insert_pdf(body_pdf)

final.set_metadata({
    'title': 'MASTER DEVELOPMENT ROADMAP UnRobot V3',
    'author': 'UnRobot Project',
    'subject': 'Roadmap de developpement revisee - 4 vagues paralleles',
    'keywords': 'unrobot, roadmap, LIC, LKE, PLI, humanization, detection',
    'creator': 'Z.ai',
    'producer': 'ReportLab + PyMuPDF',
})
final.save(OUTPUT)
final.close()
cover_pdf.close()
body_pdf.close()

# Cleanup temp files
os.remove(cover_path)
os.remove(body_path)

size_kb = os.path.getsize(OUTPUT) / 1024
print(f"PDF generated: {OUTPUT}")
print(f"Size: {size_kb:.0f} KB")
print("Done.")