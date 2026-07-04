#!/usr/bin/env python3
"""
UnRobot — Scientific Validation Protocol (SVP)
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
FONT_DIR = '/usr/share/fonts'
OUTPUT_BODY = '/home/z/my-project/download/svp_body.pdf'
OUTPUT_COVER_HTML = '/home/z/my-project/download/cover_svp.html'
OUTPUT_COVER_PDF = '/home/z/my-project/download/svp_cover.pdf'
OUTPUT_FINAL = '/home/z/my-project/download/UnRobot_Scientific_Validation_Protocol.pdf'
PDF_SKILL_DIR = '/home/z/my-project/skills/pdf'

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# CASCADE PALETTE
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
PAGE_BG       = colors.HexColor('#f2f2f0')
SECTION_BG    = colors.HexColor('#f3f2f1')
CARD_BG       = colors.HexColor('#ecebe9')
TABLE_STRIPE  = colors.HexColor('#ecebe8')
HEADER_FILL   = colors.HexColor('#71684d')
COVER_BLOCK   = colors.HexColor('#7e7457')
BORDER        = colors.HexColor('#d6d3cb')
ICON          = colors.HexColor('#877644')
ACCENT        = colors.HexColor('#94761e')
ACCENT_2      = colors.HexColor('#6649ba')
TEXT_PRIMARY   = colors.HexColor('#191816')
TEXT_MUTED     = colors.HexColor('#7c7a72')
SEM_SUCCESS   = colors.HexColor('#417452')
SEM_WARNING   = colors.HexColor('#aa8844')
SEM_ERROR     = colors.HexColor('#a84a42')
SEM_INFO      = colors.HexColor('#45688b')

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

body_style = ParagraphStyle(
    name='Body', fontName='FreeSerif', fontSize=10.5, leading=17,
    alignment=TA_JUSTIFY, spaceAfter=6, textColor=TEXT_PRIMARY,
)
body_left = ParagraphStyle(
    name='BodyLeft', fontName='FreeSerif', fontSize=10.5, leading=17,
    alignment=TA_LEFT, spaceAfter=6, textColor=TEXT_PRIMARY,
)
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
caption_style = ParagraphStyle(
    name='Caption', fontName='FreeSerif-Italic', fontSize=9, leading=13,
    alignment=TA_CENTER, textColor=TEXT_MUTED, spaceBefore=3, spaceAfter=6,
)
bullet_style = ParagraphStyle(
    name='Bullet', fontName='FreeSerif', fontSize=10.5, leading=17,
    alignment=TA_LEFT, spaceAfter=4, textColor=TEXT_PRIMARY,
    leftIndent=18, bulletIndent=6,
)
callout_style = ParagraphStyle(
    name='Callout', fontName='FreeSerif-Italic', fontSize=10.5, leading=17,
    alignment=TA_LEFT, spaceAfter=6, textColor=ACCENT,
    leftIndent=24, borderPadding=6,
)
toc_level0 = ParagraphStyle(
    name='TOC0', fontName='FreeSerif-Bold', fontSize=12, leading=20,
    leftIndent=0, textColor=TEXT_PRIMARY,
)
toc_level1 = ParagraphStyle(
    name='TOC1', fontName='FreeSerif', fontSize=10.5, leading=18,
    leftIndent=20, textColor=TEXT_MUTED,
)

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# HELPERS
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

def heading(text, style, level=0):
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
    n_cols = len(headers)
    if col_ratios is None:
        col_ratios = [1.0 / n_cols] * n_cols
    col_widths = [r * AVAIL_W for r in col_ratios]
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

def add_page_number(canvas, doc):
    canvas.saveState()
    canvas.setFont('FreeSerif', 8)
    canvas.setFillColor(TEXT_MUTED)
    page_num = canvas.getPageNumber()
    if page_num > 1:
        text = f"UnRobot SVP  |  {page_num}"
        canvas.drawCentredString(PAGE_W / 2, 0.5 * inch, text)
    canvas.restoreState()


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# BUILD STORY
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

story = []

# --- TOC ---
toc = TableOfContents()
toc.levelStyles = [toc_level0, toc_level1]
story.append(toc)
story.append(PageBreak())


# ══════════════════════════════════════════════════
# CHAPTER 1: OBJET ET PORTÉE
# ══════════════════════════════════════════════════
story.append(heading('<b>1. Objet et Portee du Protocole</b>', h1_style, 0))
story.append(Spacer(1, 8))

story.append(heading('<b>1.1 Definition et objectif</b>', h2_style, 1))
story.append(para(
    "Le Scientific Validation Protocol (SVP) est le document methodologique fondateur qui etablit "
    "comment UnRobot demontre que ses analyses linguistiques sont scientifiquement fiables, reproductibles "
    "et credibles. Il ne s'agit pas d'un plan de tests logiciels : c'est un protocole de validation "
    "scientifique qui repond a la question fondamentale que tout utilisateur legitime posera : "
    "<b>Comment savez-vous que ce score est correct ?</b>"
))
story.append(para(
    "Ce protocole couvre cinq processus indissociables : la construction du corpus de reference, "
    "le labelage des textes, la definition des valeurs de reference pour chaque metrique, les criteres "
    "d'acceptation ou de rejet d'une metrique, et la gestion des ecarts entre valeurs attendues et "
    "observees. Sans ce protocole, les tests scientifiques du QAF (Quality Assurance Framework) n'ont "
    "pas de base methodologique. Avec ce protocole, chaque test scientifique peut tracer sa justification "
    "jusqu'a une decision documentee et reproductible."
))

story.append(heading('<b>1.2 Portee</b>', h2_style, 1))
story.append(para(
    "Le SVP s'applique a l'ensemble des metriques du LIC (Linguistic Intelligence Core), aux indicateurs "
    "du moteur forensique, aux sous-scores d'humanisation et aux six dimensions de l'empreinte stylistique. "
    "Il ne couvre pas les tests logiciels classiques (unites, integration, performance) qui relevent du QAF, "
    "mais il fournit les valeurs de reference que ces tests utiliseront pour verifier la coherence scientifique "
    "du moteur."
))
story.append(para(
    "Le SVP est un document vivant : il evolue avec chaque nouvelle metrique, chaque ajustement de seuil "
    "et chaque extension du corpus. Chaque modification est verisonnee et motivee. La version actuelle (1.0) "
    "couvre les 20 modules LIC existants et les six metriques du registre scientifique initial (burstiness, "
    "vocabulary, perplexity, entropy, transition, voice)."
))

story.append(heading('<b>1.3 Principes directeurs</b>', h2_style, 1))
story.append(bullet("<b>Reproductibilite absolue :</b> Meme entree, meme version, meme Knowledge Pack, meme resultat. Toujours."))
story.append(bullet("<b>Tracabilite complete :</b> Chaque valeur de reference est associee a son corpus source, sa methode de calcul et la decision qui l'a etablie."))
story.append(bullet("<b>Separation des corpus :</b> Le corpus de developpement n'est jamais utilise pour la validation scientifique finale, evitant le surapprentissage involontaire des seuils."))
story.append(bullet("<b>Tolerance explicite :</b> Chaque metrique definit une plage d'acceptation, pas une valeur exacte. La largeur de la plage reflete la variabilite naturelle de la langue."))
story.append(bullet("<b>Reject motivé :</b> Si une metrique echoue la validation, le rejet est documente avec l'analyse des causes et les actions correctives."))
story.append(Spacer(1, 18))


# ══════════════════════════════════════════════════
# CHAPTER 2: ARCHITECTURE DU CORPUS
# ══════════════════════════════════════════════════
story.append(heading('<b>2. Architecture du Corpus de Reference</b>', h1_style, 0))
story.append(Spacer(1, 8))

story.append(heading('<b>2.1 Trois niveaux de corpus</b>', h2_style, 1))
story.append(para(
    "Le corpus est organise en trois niveaux de profondeur croissante, chacun servant un objectif distinct. "
    "Cette stratification evite de rendre les tests quotidiens trop lourds tout en preservant un corpus "
    "de validation independant pour les releases et les benchmarks publies."
))

corpus_headers = ['Niveau', 'Nom', 'Taille cible', 'Usage', 'Temps d\'execution']
corpus_rows = [
    ['N1', 'Developer Corpus', '100 textes', 'Tests quotidiens, developpement iteratif, debug', '< 5 secondes'],
    ['N2', 'Scientific Corpus', '1 000 textes', 'Validation des releases, rapport de validation', '< 30 secondes'],
    ['N3', 'Research Corpus', '5 000+ textes', 'Benchmarks publies, comparaison avec l\'etat de l\'art', '< 5 minutes'],
]
story.append(Spacer(1, 6))
t = make_table(corpus_headers, corpus_rows, [0.08, 0.20, 0.15, 0.37, 0.20])
story.append(t)
story.append(Paragraph('Tableau 1 — Trois niveaux de corpus', caption_style))
story.append(Spacer(1, 12))

story.append(para(
    "<b>Regle d'isolement :</b> Le N3 n'est jamais utilise pendant le developpement. Il est exclu du "
    "versionnement quotidien et n'est consulte que lors des benchmarks officiels. Cela garantit que les "
    "seuils du LIC ne sont jamais ajustes pour correspondre au corpus de benchmark, preservant l'integrite "
    "de l'evaluation. Le N2 est versionne separement et n'est modifie que lors de releases majeures."
))

story.append(heading('<b>2.2 Structure des metadonnees</b>', h2_style, 1))
story.append(para(
    "Chaque texte du corpus possede une fiche de metadonnees normalisee. Cette fiche est obligatoire : "
    "aucun texte ne peut etre integre au corpus sans metadonnees completes. Le format est JSON, versionne "
    "dans le depot sous <i>datasets/metadata/</i>."
))

meta_headers = ['Champ', 'Type', 'Description', 'Exemple']
meta_rows = [
    ['id', 'string', 'Identifiant unique (UUID v4)', 'a3f8c2d1-...'],
    ['langue', 'enum', 'Code ISO 639-1', 'fr, en'],
    ['type', 'enum', 'human | ai | hybrid', 'human'],
    ['categorie', 'enum', 'Genre du texte', 'academic, creative, technical'],
    ['word_count', 'integer', 'Nombre de mots (tokenise)', '1 247'],
    ['source', 'string', 'Origine du texte', 'Gutenberg, GPT-4, Claude'],
    ['label', 'enum', 'Verite terrain (ground truth)', 'confirme_humain, confirme_ia'],
    ['confidence', 'float', 'Confiance du labelage (0-1)', '0.95'],
    ['date_added', 'ISO 8601', 'Date d\'ajout au corpus', '2025-07-01'],
    ['version', 'string', 'Version du SVP au moment de l\'ajout', 'SVP-1.0'],
    ['annotator', 'string', 'Identifiant de l\'annotateur', 'annotator-01, gpt4-auto'],
    ['notes', 'string', 'Observations particulieres', 'Texte traduit de l\'anglais'],
]
story.append(Spacer(1, 6))
t = make_table(meta_headers, meta_rows, [0.12, 0.10, 0.42, 0.36])
story.append(t)
story.append(Paragraph('Tableau 2 — Schema des metadonnees du corpus', caption_style))
story.append(Spacer(1, 12))

story.append(heading('<b>2.3 Repartition par categorie</b>', h2_style, 1))
story.append(para(
    "La repartition des textes par categorie doit refleter la diversite des usages reels d'UnRobot. "
    "Les proportions ci-dessous s'appliquent au N2 (Scientific Corpus). Le N1 suit les memes proportions "
    "a l'echelle reduite, et le N3 les affinne avec un echantillonnage plus large."
))

cat_headers = ['Categorie', 'N1 (100)', 'N2 (1 000)', 'Proportion', 'Sources privilegiees']
cat_rows = [
    ['Academique', '20', '200', '20%', 'theses HAL, articles arXiv, PubMed'],
    ['Creatif / Litteraire', '15', '150', '15%', 'Gutenberg, projets litteraires ouverts'],
    ['Journalistique', '15', '150', '15%', 'articles de presse libre de droits'],
    ['Technique / Documentation', '15', '150', '15%', 'docs open source, specifications techniques'],
    ['Professionnel / Entreprise', '10', '100', '10%', 'rapports publics, communications'],
    ['Medical / Scientifique', '10', '100', '10%', 'abstracts PubMed, revues Cochrane'],
    ['Juridique', '5', '50', '5%', 'decisions de justice publiques, contrats types'],
    ['SEO / Marketing', '5', '50', '5%', 'contenu web avec meta-donnees visibles'],
    ['Conversationnel', '5', '50', '5%', 'corpus dialogues (films, transcripts)'],
]
story.append(Spacer(1, 6))
t = make_table(cat_headers, cat_rows, [0.18, 0.10, 0.12, 0.12, 0.48])
story.append(t)
story.append(Paragraph('Tableau 3 — Repartition cible par categorie', caption_style))
story.append(Spacer(1, 18))


# ══════════════════════════════════════════════════
# CHAPTER 3: PROTOCOLE DE LABELAGE
# ══════════════════════════════════════════════════
story.append(heading('<b>3. Protocole de Labelage</b>', h1_style, 0))
story.append(Spacer(1, 8))

story.append(heading('<b>3.1 Problematique du labelage</b>', h2_style, 1))
story.append(para(
    "Le labelage est l'operation la plus delicate et la plus contestable du processus de validation. "
    "Attribuer un label 'humain' ou 'IA' a un texte implique une verite terrain qui n'existe pas toujours "
    "de maniere triviale. Un texte ecrit par un humain puis edite par ChatGPT est-il 'humain', 'IA' ou "
    "'hybride' ? La reponse depend du contexte d'usage d'UnRobot et doit etre explicite dans le protocole. "
    "C'est pourquoi le SVP definit trois niveaux de confiance de label, chacun adapté a un usage specifique."
))

story.append(heading('<b>3.2 Niveaux de confiance du label</b>', h2_style, 1))

label_headers = ['Niveau', 'Critere', 'Usage dans le corpus', 'Proportion cible']
label_rows = [
    ['Confirme', 'Texte dont l\'origine est verifiable (date de publication anterieure aux LLM, code source GitHub avec historique, auteur identifiable)', 'N2 et N3', '> 60%'],
    ['Probable', 'Texte dont l\'origine est fortement supposee (style coherant, pas de motifs IA, contexte credible) mais non verifiable formellement', 'N1 et N2', '25-30%'],
    ['Synthetique', 'Texte genere explicitement par un LLM connu (GPT-4, Claude, Gemini) avec le prompt conserve', 'Tous niveaux', '10-15%'],
]
story.append(Spacer(1, 6))
t = make_table(label_headers, label_rows, [0.12, 0.45, 0.22, 0.21])
story.append(t)
story.append(Paragraph('Tableau 4 — Niveaux de confiance du label', caption_style))
story.append(Spacer(1, 12))

story.append(heading('<b>3.3 Processus de labelage</b>', h2_style, 1))
story.append(para(
    "Le labelage suit un processus en quatre etapes. Premierement, la <b>selection</b> : le texte candidat "
    "est identifie et ses metadonnees brutes sont enregistrees (source, date, contexte). Deuxiemement, "
    "l'<b>evaluation</b> : au moins deux annotateurs independants examinent le texte et attribuent un "
    "label preliminary avec un niveau de confiance. Si les deux annotateurs sont en desaccord, un troisieme "
    "arbitre. Troisiemement, la <b>verification</b> : pour les labels 'confirme', une verification formelle "
    "de l'origine est effectuee (date de publication, historique Git, metadata EXIF). Quatriemement, "
    "l'<b>enregistrement</b> : le label final est consigne dans le fichier de metadonnees avec l'identifiant "
    "de l'annotateur, la date et la justification."
))
story.append(para(
    "Pour le N1 (Developer Corpus), le processus peut etre simplifie : un seul annotateur suffit si le "
    "texte a une origine verifiable. Pour le N3 (Research Corpus), le processus complet est obligatoire, "
    "et les justifications sont archives pour permettre un audit externe."
))

story.append(heading('<b>3.4 Regles d\'exclusion</b>', h2_style, 1))
story.append(para(
    "Certains textes sont exclus du corpus, independamment de leur qualite, car ils introduiraient "
    "un biais systématique dans la validation. Les textes de moins de 50 mots sont exclus car les "
    "metriques linguistiques ne sont pas statistiquement significatives en dessous de ce seuil. Les textes "
    "traduits automatiquement sont exclus sauf si la traduction est explicitement identifiee comme telle, "
    "car la traduction modifie les signatures stylistiques de maniere imprevisible. Les textes contenant "
    "plus de 30% de citations ou de passages copies-collés sont exclus car l'analyse porterait sur le "
    "style de l'auteur cite plutot que sur celui du texte. Enfin, les textes dont le label est incertain "
    "apres arbitrage par un troisieme annotateur sont exclus du N2 et N3 mais peuvent rester dans le N1 "
    "avec le label 'incertain'."
))
story.append(Spacer(1, 18))


# ══════════════════════════════════════════════════
# CHAPTER 4: DÉFINITION DES VALEURS DE RÉFÉRENCE
# ══════════════════════════════════════════════════
story.append(heading('<b>4. Definition des Valeurs de Reference</b>', h1_style, 0))
story.append(Spacer(1, 8))

story.append(heading('<b>4.1 Le probleme fondamental</b>', h2_style, 1))
story.append(para(
    "C'est le point central du SVP et le verrou scientifique d'UnRobot. Lorsqu'un module LIC calcule "
    "un score de diversite lexicale de 0.72 sur un texte, comment determiner que 0.72 est la bonne valeur ? "
    "La reponse n'est pas simple, car il n'existe pas de 'verite absolue' pour les metriques linguistiques. "
    "Ce qu'on peut faire, en revanche, c'est etablir des valeurs de reference par consensus statistique "
    "sur un corpus labelle, et definir des plages de tolerance qui refletent la variabilite naturelle "
    "de la langue."
))

story.append(heading('<b>4.2 Methode d\'etablissement des valeurs de reference</b>', h2_style, 1))
story.append(para(
    "La methode comporte cinq etapes. La premiere est le <b>calcul exhaustif</b> : chaque metrique est "
    "calculee sur l'ensemble du corpus de reference (N2) pour chaque texte, produisant une distribution "
    "de valeurs. La deuxieme est la <b>separation par label</b> : les distributions sont separees en trois "
    "groupes (humain, IA, hybride) pour identifier les ecarts significatifs entre les groupes. La troisieme "
    "est le <b>calcul des statistiques descriptives</b> : pour chaque metrique et chaque label, on calcule "
    "la moyenne, la mediane, l'ecart-type, le premier et troisieme quartile, et les valeurs extremes. "
    "La quatrieme est la <b>definition du seuil de discrimination</b> : la valeur qui separe le mieux "
    "les textes humains des textes IA, identifiee par analyse de la distribution (point d'intersection "
    "des distributions ou maximisation du F1-score). La cinquieme est la <b>documentation</b> : chaque "
    "valeur de reference est enregistree dans le registre scientifique avec la methode, le corpus utilise "
    "et la date."
))

story.append(heading('<b>4.3 Template de fiche de metrique</b>', h2_style, 1))
story.append(para(
    "Chaque metrique du LIC possede une fiche de reference dans le registre scientifique. Cette fiche "
    "est le document qui permet a quiconque de comprendre comment la valeur de reference a ete etablie "
    "et de la reproduire si necessaire."
))

fiche_headers = ['Champ', 'Description', 'Exemple']
fiche_rows = [
    ['metric_id', 'Identifiant de la metrique dans le LIC', 'vocabulary'],
    ['label', 'Nom usuel', 'Diversite lexicale (TTR)'],
    ['formula', 'Formule mathematique ou algorithme', 'unique_words / total_words'],
    ['range', 'Plage theorique', '[0, 1]'],
    ['corpus_version', 'Version du corpus utilise', 'N2-v1.0'],
    ['corpus_size', 'Nombre de textes utilises', '1 000 (520 humains, 380 IA, 100 hybrides)'],
    ['human_mean', 'Moyenne sur les textes humains', '0.68'],
    ['human_std', 'Ecart-type sur les textes humains', '0.09'],
    ['ai_mean', 'Moyenne sur les textes IA', '0.54'],
    ['ai_std', 'Ecart-type sur les textes IA', '0.07'],
    ['threshold', 'Seuil de discrimination optimal', '0.61'],
    ['tolerance', 'Plage de tolerance autour du seuil', '0.05'],
    ['f1_score', 'Performance de discrimination (F1)', '0.82'],
    ['date_established', 'Date etablissement', '2025-08-15'],
    ['method', 'Methode utilisee', 'Point d\'intersection des distributions'],
    ['status', 'Statut de la metrique', 'validated | pending | rejected'],
]
story.append(Spacer(1, 6))
t = make_table(fiche_headers, fiche_rows, [0.16, 0.38, 0.46])
story.append(t)
story.append(Paragraph('Tableau 5 — Template de fiche de metrique dans le registre scientifique', caption_style))
story.append(Spacer(1, 12))

story.append(heading('<b>4.4 Exemples concrets de valeurs de reference</b>', h2_style, 1))
story.append(para(
    "Le tableau ci-dessous presente des exemples de valeurs de reference pour les six metriques du "
    "registre scientifique initial. Ces valeurs sont des estimations initialisees qui devront etre "
    "confirmees par le protocole complet sur le corpus N2. Elles servent de point de depart pour "
    "les premiers tests scientifiques."
))

ref_headers = ['Metrique', 'Plage', 'Moy. humain', 'Ecart-type H', 'Moy. IA', 'Ecart-type IA', 'Tolerance']
ref_rows = [
    ['Burstiness', '[0, 1]', '0.55', '0.12', '0.32', '0.08', '0.06'],
    ['Vocabulary (TTR)', '[0, 1]', '0.68', '0.09', '0.54', '0.07', '0.05'],
    ['Perplexity', '> 0', '42.5', '15.3', '18.7', '5.2', '3.0'],
    ['Entropy', '> 0', '4.2', '0.8', '3.1', '0.5', '0.4'],
    ['Transition Score', '[0, 1]', '0.61', '0.11', '0.45', '0.09', '0.05'],
    ['Voice Score', '[0, 1]', '0.48', '0.14', '0.22', '0.10', '0.06'],
]
story.append(Spacer(1, 6))
t = make_table(ref_headers, ref_rows, [0.18, 0.08, 0.14, 0.14, 0.14, 0.14, 0.18])
story.append(t)
story.append(Paragraph('Tableau 6 — Exemples de valeurs de reference (estimations initiales)', caption_style))
story.append(Spacer(1, 18))


# ══════════════════════════════════════════════════
# CHAPTER 5: CRITÈRES D'ACCEPTATION ET DE REJET
# ══════════════════════════════════════════════════
story.append(heading('<b>5. Criteres d\'Acceptation et de Rejet</b>', h1_style, 0))
story.append(Spacer(1, 8))

story.append(heading('<b>5.1 Criteres par metrique</b>', h2_style, 1))
story.append(para(
    "Chaque metrique est evaluee selon quatre criteres quantitatifs qui determinent si elle est acceptee, "
    "acceptee avec reserve, ou rejetee. Ces criteres sont appliques sur le corpus N2 lors de chaque release "
    "candidate, et les resultats sont enregistres dans le rapport de validation."
))

accept_headers = ['Critere', 'Seuil d\'acceptation', 'Seuil de rejet', 'Action si echec']
accept_rows = [
    ['Discrimination (F1)', 'F1 > 0.75', 'F1 < 0.60', 'Revoir le calcul ou le corpus'],
    ['Separation des distributions', 'Chevauchement < 30%', 'Chevauchement > 50%', 'Augmenter la taille du corpus ou affiner le calcul'],
    ['Stabilite (N1 vers N2)', 'Ecart moyen < tolerance', 'Ecart moyen > 2 x tolerance', 'Verifier la representation du N1'],
    ['Reproductibilite', 'Ecart inter-execution = 0', 'Tout ecart non nul', 'Bug dans le calcul (non-determinisme)'],
]
story.append(Spacer(1, 6))
t = make_table(accept_headers, accept_rows, [0.18, 0.22, 0.22, 0.38])
story.append(t)
story.append(Paragraph('Tableau 7 — Criteres d\'acceptation et de rejet par metrique', caption_style))
story.append(Spacer(1, 12))

story.append(heading('<b>5.2 Matrice de decision</b>', h2_style, 1))
story.append(para(
    "La matrice ci-dessous definit les statuts possibles d'une metrique apres validation. Chaque statut "
    "declenche des actions specifiques. Une metrique 'rejected' ne peut pas etre incluse dans le score "
    "composite tant qu'elle n'a pas ete corrigee et revalidee."
))

status_headers = ['Statut', 'Condition', 'Action requise', 'Impact sur le score']
status_rows = [
    ['Validated', 'Tous les criteres satisfaits', 'Aucune. Integration au score composite.', 'Poids actif'],
    ['Provisional', 'Discrimination > 0.60 mais < 0.75', 'Amelioration progressive, revision a la prochaine release', 'Poids reduit de 50%'],
    ['Degraded', 'Stabilite ou reproductibilite en echec', 'Investigation immediate, fix avant toute release', 'Exclue du score composite'],
    ['Rejected', 'Discrimination < 0.60 ou separation > 50%', 'Refonte du calcul, revalidation complete', 'Exclue du score composite'],
]
story.append(Spacer(1, 6))
t = make_table(status_headers, status_rows, [0.12, 0.28, 0.35, 0.25])
story.append(t)
story.append(Paragraph('Tableau 8 — Matrice de decision des metriques', caption_style))
story.append(Spacer(1, 18))


# ══════════════════════════════════════════════════
# CHAPTER 6: GESTION DES ÉCARTS
# ══════════════════════════════════════════════════
story.append(heading('<b>6. Gestion des Ecarts et Derives</b>', h1_style, 0))
story.append(Spacer(1, 8))

story.append(heading('<b>6.1 Types d\'ecarts</b>', h2_style, 1))
story.append(para(
    "Un ecart est la difference entre la valeur observee d'une metrique sur un texte et la valeur de "
    "reference attendue pour le label de ce texte. Tous les ecarts ne sont pas egaux : certains sont "
    "attendus et acceptables, d'autres signalent un probleme reel. Le SVP distingue quatre types d'ecarts "
    "qui necessitent des traitements differents."
))

ecart_headers = ['Type d\'ecart', 'Definition', 'Gravite', 'Action']
ecart_rows = [
    ['Variation naturelle', 'Ecart inferieur a la tolerance definie pour la metrique', 'Basse', 'Aucune. C\'est le bruit statistique normal de la langue.'],
    ['Biais de corpus', 'Ecart systematique sur une categorie de texte (ex : academic)', 'Moyenne', 'Enrichir le corpus dans la categorie sous-representee.'],
    ['Derive de seuil', 'Ecart qui apparait progressivement sur plusieurs versions', 'Haute', 'Investigation : un changement de code a-t-il modifie le comportement ?'],
    ['Erreur de calcul', 'Ecart superieur a 3 fois la tolerance, incoherence interne', 'Critique', 'Arret immediat de la release. Bug dans le module.'],
]
story.append(Spacer(1, 6))
t = make_table(ecart_headers, ecart_rows, [0.16, 0.34, 0.12, 0.38])
story.append(t)
story.append(Paragraph('Tableau 9 — Typologie des ecarts', caption_style))
story.append(Spacer(1, 12))

story.append(heading('<b>6.2 Processus de gestion d\'un ecart</b>', h2_style, 1))
story.append(para(
    "Lorsqu'un ecart est detecte (par les tests de regression automatiques ou par une validation manuelle), "
    "le processus suivant est declenche. La premiere etape est la <b>classification</b> : l'ecart est "
    "categorise selon la typologie ci-dessus en comparant sa magnitude a la tolerance de la metrique et "
    "en verifiant s'il est isole ou systematique. La deuxieme etape est l'<b>investigation</b> : si l'ecart "
    "est classe 'derive de seuil' ou 'erreur de calcul', une investigation est ouverte pour identifier la "
    "cause racine (changement de code, modification d'un Knowledge Pack, evolution du corpus). La troisieme "
    "etape est la <b>resolution</b> : soit le code est corrige, soit le seuil est ajuste avec justification "
    "documentee dans le registre scientifique, soit le corpus est enrichi. La quatrieme etape est la "
    "<b>verification</b> : apres correction, la metrique est revalidee sur l'integralite du N2 pour "
    "confirmer que l'ecart est resolu sans en introduire de nouveaux."
))

story.append(heading('<b>6.3 Seuils d\'alerte pour la derive</b>', h2_style, 1))
story.append(para(
    "La derive est surveillee automatiquement par les tests de regression du QAF. Les seuils d'alerte "
    "suivants sont appliques a la moyenne des scores par metrique sur le corpus N1."
))

alerte_headers = ['Niveau d\'alerte', 'Condition', 'Action automatique', 'Delai de resolution']
alerte_rows = [
    ['Vert', 'Ecart < 1 x tolerance', 'Aucune', '—'],
    ['Jaune', 'Ecart entre 1 x et 2 x tolerance', 'Notification dans le rapport de validation', 'Prochaine release'],
    ['Orange', 'Ecart entre 2 x et 3 x tolerance', 'Blocage de la release candidate', 'Sprint en cours'],
    ['Rouge', 'Ecart > 3 x tolerance', 'Arret immediat, investigation prioritaire', '24 heures'],
]
story.append(Spacer(1, 6))
t = make_table(alerte_headers, alerte_rows, [0.14, 0.24, 0.34, 0.28])
story.append(t)
story.append(Paragraph('Tableau 10 — Seuils d\'alerte pour la derive des metriques', caption_style))
story.append(Spacer(1, 18))


# ══════════════════════════════════════════════════
# CHAPTER 7: PROCESSUS DE VALIDATION DE RELEASE
# ══════════════════════════════════════════════════
story.append(heading('<b>7. Processus de Validation de Release</b>', h1_style, 0))
story.append(Spacer(1, 8))

story.append(heading('<b>7.1 Pipeline de validation</b>', h2_style, 1))
story.append(para(
    "Chaque release candidate d'UnRobot traverse un pipeline de validation en quatre etapes avant d'etre "
    "publiee. Ce pipeline est declenche automatiquement par le systeme CI (GitHub Actions) lors de la "
    "creation d'une release candidate. L'echec a n'importe quelle etape bloque la publication."
))

pipeline_headers = ['Etape', 'Nom', 'Corpus', 'Duree cible', 'Critere de succes']
pipeline_rows = [
    ['1', 'Tests logiciels', 'N1', '< 2 min', '100% des tests passent, couverture > seuil'],
    ['2', 'Regression (snapshots)', 'N1', '< 1 min', '0 ecart hors tolerance'],
    ['3', 'Validation scientifique', 'N2', '< 30 sec', 'Toutes les metriques valides ou provisionnelles'],
    ['4', 'Benchmarks (optionnel)', 'N3', '< 5 min', 'Performance > baseline, pas de regression F1'],
]
story.append(Spacer(1, 6))
t = make_table(pipeline_headers, pipeline_rows, [0.08, 0.22, 0.12, 0.14, 0.44])
story.append(t)
story.append(Paragraph('Tableau 11 — Pipeline de validation de release', caption_style))
story.append(Spacer(1, 12))

story.append(heading('<b>7.2 Rapport de validation</b>', h2_style, 1))
story.append(para(
    "A l'issue du pipeline, un rapport de validation est genere automatiquement. Ce rapport est l'archive "
    "de la release et doit etre conserve pour chaque version publiee. Il contient le resume executif "
    "(nombre de metriques validees, provisionnelles, rejetees), les resultats detailles par metrique "
    "(moyenne, ecart-type, F1-score, statut), les ecarts detectes avec leur classification, les "
    "benchmarks de performance (temps d'execution, memoire), et le Quality Score composite. Le rapport "
    "est genere en Markdown et archive dans le depot sous <i>validation/reports/v{version}.md</i>."
))

story.append(heading('<b>7.3 Quality Score</b>', h2_style, 1))
story.append(para(
    "Le Quality Score est un indicateur composite, compris entre 0 et 100, qui resume la qualite globale "
    "d'une release. Il est calcule automatiquement et affiche dans le numero de version. Par exemple, "
    "une release pourrait etre numerotee <b>v2.8</b> avec un Quality Score de 94/100 et un Scientific "
    "Confidence de 96/100. Ce score est la moyenne ponderee de six sous-scores."
))

qs_headers = ['Sous-score', 'Poids', 'Source', 'Calcul']
qs_rows = [
    ['Coverage', '15%', 'Vitest coverage report', 'lines_covered / lines_total x 100'],
    ['Mutation Score', '15%', 'Stryker mutation report', 'mutations_killed / total_mutations x 100'],
    ['Regression', '20%', 'Snapshot comparison N1', '100 - (ecarts_hors_tolerance / total_tests x 100)'],
    ['Performance', '10%', 'Benchmark N1', '100 si < 25ms, sinon decroissance lineaire'],
    ['Scientific Validation', '25%', 'SVP validation N2', 'metriques_valides / total_metriques x 100'],
    ['Explainability', '15%', 'Test QA-9', 'scores_avec_explication / total_scores x 100'],
]
story.append(Spacer(1, 6))
t = make_table(qs_headers, qs_rows, [0.18, 0.08, 0.30, 0.44])
story.append(t)
story.append(Paragraph('Tableau 12 — Composition du Quality Score', caption_style))
story.append(Spacer(1, 12))

story.append(heading('<b>7.4 Versionning enrichi</b>', h2_style, 1))
story.append(para(
    "Le versionning d'UnRobot integre les indicateurs de qualite directement dans le numero de version "
    "lors des releases officielles. Cette pratique, inspiree des semver groups, permet a tout utilisateur "
    "d'evaluer instantanement le niveau de confiance d'une version."
))

ver_headers = ['Champ', 'Format', 'Exemple', 'Description']
ver_rows = [
    ['Version', 'vX.Y.Z', 'v2.8.0', 'Semver standard'],
    ['Quality', '0-100', '94', 'Quality Score composite'],
    ['Sci. Confidence', '0-100', '96', 'Pourcentage de metriques validees'],
    ['Regression Risk', '0-100', '2', 'Pourcentage de snapshots en echec'],
    ['Performance', '0-100', '98', 'Score de performance (100 = < 25ms)'],
]
story.append(Spacer(1, 6))
t = make_table(ver_headers, ver_rows, [0.16, 0.12, 0.12, 0.60])
story.append(t)
story.append(Paragraph('Tableau 13 — Format du versionning enrichi', caption_style))
story.append(Spacer(1, 18))


# ══════════════════════════════════════════════════
# CHAPTER 8: INTÉGRATION AVEC LE QAF
# ══════════════════════════════════════════════════
story.append(heading('<b>8. Integration avec le QAF</b>', h1_style, 0))
story.append(Spacer(1, 8))

story.append(heading('<b>8.1 Liens entre le SVP et les sprints QAF</b>', h2_style, 1))
story.append(para(
    "Le SVP n'est pas un document isole : il alimente directement les sprints du QAF. La table ci-dessous "
    "explicite les dependances entre les sections du SVP et les phases du QAF definies dans le plan d'action "
    "operationnel."
))

link_headers = ['Section SVP', 'Phase QAF', 'Nature du lien']
link_rows = [
    ['2. Architecture du corpus', 'Phase 0 (Infrastructure QA)', 'Le SVP definit la structure que le QAF implemente'],
    ['3. Protocole de labelage', 'Phase 0 (Infrastructure QA)', 'Les regles de labelage guident la creation du corpus'],
    ['4. Valeurs de reference', 'Phase 1 (Validation scientifique)', 'Les fiches de metriques alimentent les tests scientifiques'],
    ['5. Criteres d\'acceptation', 'Phase 1 (Validation scientifique)', 'Les seuils deviennent les assertions des tests'],
    ['6. Gestion des ecarts', 'Phase 2 (Tests automatiques)', 'La typologie des ecarts structure les tests de regression'],
    ['7. Validation de release', 'Phase 3 (Qualite continue)', 'Le pipeline est implemente dans le CI/CD'],
]
story.append(Spacer(1, 6))
t = make_table(link_headers, link_rows, [0.28, 0.32, 0.40])
story.append(t)
story.append(Paragraph('Tableau 14 — Dependances SVP vers QAF', caption_style))
story.append(Spacer(1, 12))

story.append(heading('<b>8.2 Commande npm run quality</b>', h2_style, 1))
story.append(para(
    "La commande <b>npm run quality</b> est le point d'entree unique du pipeline de validation. Elle execute "
    "sequenciellement les etapes definies dans le SVP et genere le rapport de validation. Si une seule "
    "etape echoue, la commande retourne un code d'erreur non nul et la release ne peut pas etre publiee. "
    "Les etapes sont : lint, TypeScript, tests unitaires, tests d'integration, tests scientifiques, "
    "benchmarks, tests de performance, regression (snapshots), explainability, fingerprint, humanization, "
    "mutation testing (si configure), coverage et rapport final."
))

story.append(heading('<b>8.3 Quatre piliers de la validation</b>', h2_style, 1))
story.append(para(
    "Le SVP et le QAF convergent vers un modele a quatre piliers de validation, chacun avec son corpus, "
    "ses metriques et ses outils. Ce modele remplace la vision historique de 'tests' par une vision de "
    "'validation', ce qui change fondamentalement la culture qualite du projet."
))

piliers_headers = ['Pilier', 'Objet', 'Outils', 'Corpus', 'Propriete verifiee']
piliers_rows = [
    ['Software Validation', 'Le code fait ce qu\'il doit faire', 'Vitest, Stryker', 'N1', 'Correctness, robustesse'],
    ['Scientific Validation', 'Les metriques sont fiables et discriminantes', 'SVP, snapshots', 'N2', 'F1, separation, stabilite'],
    ['Linguistic Validation', 'Les regles linguistiques sont pertinentes', 'Tests de regles, TPR/FPR', 'N1 + N2', 'True Positive, False Positive'],
    ['Product Validation', 'L\'experience utilisateur est bonne', 'Tests UX, Lighthouse', 'N/A', 'Temps, clics, accessibilite'],
]
story.append(Spacer(1, 6))
t = make_table(piliers_headers, piliers_rows, [0.16, 0.26, 0.20, 0.10, 0.28])
story.append(t)
story.append(Paragraph('Tableau 15 — Quatre piliers de la validation UnRobot', caption_style))
story.append(Spacer(1, 18))


# ══════════════════════════════════════════════════
# CHAPTER 9: FEUILLE DE ROUTE DU SVP
# ══════════════════════════════════════════════════
story.append(heading('<b>9. Feuille de Route du SVP</b>', h1_style, 0))
story.append(Spacer(1, 8))

story.append(para(
    "Le SVP lui-meme doit etre construit progressivement. Le tableau ci-dessous definit les etapes de "
    "construction du protocole, en parallele avec les phases du QAF. Chaque etape produit un livrable "
    "concret qui peut etre utilise immediatement par l'equipe de developpement."
))

roadmap_headers = ['Etape', 'Livrable', 'Effort', 'Dependance', 'Jalon']
roadmap_rows = [
    ['SVP-1', 'Schema de metadonnees et structure des 3 niveaux de corpus', '2 pts', '—', 'Fin semaine 1'],
    ['SVP-2', 'Corpus N1 initial (100 textes) avec metadonnees completes', '5 pts', 'SVP-1', 'Fin semaine 2'],
    ['SVP-3', 'Premieres fiches de metriques (6 metriques du registre)', '4 pts', 'SVP-2', 'Fin semaine 3'],
    ['SVP-4', 'Script de calcul automatique des valeurs de reference', '5 pts', 'SVP-2', 'Fin semaine 4'],
    ['SVP-5', 'Corpus N2 (1 000 textes) avec labelage complet', '15 pts', 'SVP-1', 'Fin semaine 8'],
    ['SVP-6', 'Validation complete de toutes les metriques LIC sur N2', '8 pts', 'SVP-3, SVP-5', 'Fin semaine 10'],
    ['SVP-7', 'Rapport de validation v1.0 et Quality Score initial', '3 pts', 'SVP-6', 'Fin semaine 11'],
    ['SVP-8', 'Corpus N3 (5 000+ textes) pour benchmarks', '10 pts', 'SVP-5', 'Fin semaine 16'],
]
story.append(Spacer(1, 6))
t = make_table(roadmap_headers, roadmap_rows, [0.10, 0.38, 0.10, 0.14, 0.28])
story.append(t)
story.append(Paragraph('Tableau 16 — Feuille de route de construction du SVP', caption_style))
story.append(Spacer(1, 12))

story.append(para(
    "L'effort total pour la construction du SVP est estime a <b>52 points</b>, soit environ 6,5 semaines "
    "de travail. Les etapes SVP-1 a SVP-4 (semaines 1-4) constituent le minimum viable et permettent de "
    "demarrer les tests scientifiques sur le N1. Les etapes SVP-5 a SVP-8 (semaines 5-16) etendent la "
    "validation au corpus scientifique complet et aux benchmarks de recherche. Cette sequenciation permet "
    "d'obtenir un retour qualite des la quatrieme semaine, sans attendre la constitution complete du N2."
))

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# BUILD
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

doc = TocDocTemplate(
    OUTPUT_BODY,
    pagesize=A4,
    leftMargin=MARGIN_L, rightMargin=MARGIN_R,
    topMargin=MARGIN_T, bottomMargin=MARGIN_B,
    title="UnRobot - Scientific Validation Protocol",
    author='Z.ai',
    subject='SVP - Protocole de Validation Scientifique pour UnRobot',
    creator='Z.ai',
)

doc.multiBuild(story, onLaterPages=add_page_number, onFirstPage=add_page_number)
print(f"Body PDF generated: {OUTPUT_BODY}")