# -*- coding: utf-8 -*-
"""
UnRobot V3 - Master Development Roadmap (Revised)
Body PDF generation via ReportLab
"""
import sys, os, hashlib

PDF_SKILL_DIR = "/home/z/my-project/skills/pdf"
_scripts = os.path.join(PDF_SKILL_DIR, "scripts")
if _scripts not in sys.path:
    sys.path.insert(0, _scripts)

from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm, cm
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_JUSTIFY
from reportlab.lib import colors
from reportlab.platypus import (
    Paragraph, Spacer, Table, TableStyle, PageBreak,
    KeepTogether, HRFlowable
)
from reportlab.platypus.tableofcontents import TableOfContents
from reportlab.platypus import SimpleDocTemplate
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase.pdfmetrics import registerFontFamily
import platform

# ============================================================
# FONT REGISTRATION
# ============================================================
_IS_MAC = platform.system() == 'Darwin'
if _IS_MAC:
    FONT_DIR = os.path.expanduser('~/.openclaw/workspace/fonts')
else:
    FONT_DIR = '/usr/share/fonts'

pdfmetrics.registerFont(TTFont('NotoSerifSC', f'{FONT_DIR}/truetype/noto-serif-sc/NotoSerifSC-Regular.ttf'))
pdfmetrics.registerFont(TTFont('NotoSerifSC-Bold', f'{FONT_DIR}/truetype/noto-serif-sc/NotoSerifSC-Bold.ttf'))
# NotoSansSC is variable font, use Liberation Sans as fallback instead
pdfmetrics.registerFont(TTFont('Noto Sans SC', f'{FONT_DIR}/truetype/chinese/LiberationSans-Regular.ttf'))
pdfmetrics.registerFont(TTFont('Noto Sans SC Bold', f'{FONT_DIR}/truetype/chinese/LiberationSans-Regular.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif', f'{FONT_DIR}/truetype/freefont/FreeSerif.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-Bold', f'{FONT_DIR}/truetype/freefont/FreeSerifBold.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-Italic', f'{FONT_DIR}/truetype/freefont/FreeSerifItalic.ttf'))
pdfmetrics.registerFont(TTFont('DejaVuSans', f'{FONT_DIR}/truetype/dejavu/DejaVuSans.ttf'))

registerFontFamily('FreeSerif', normal='FreeSerif', bold='FreeSerif-Bold', italic='FreeSerif-Italic')
registerFontFamily('NotoSerifSC', normal='NotoSerifSC', bold='NotoSerifSC-Bold')

# Install fallback for mixed text
try:
    from pdf import install_font_fallback
    install_font_fallback()
except:
    pass

# ============================================================
# PALETTE (cascade, seed 42)
# ============================================================
PAGE_BG       = colors.HexColor('#f5f5f4')
SECTION_BG    = colors.HexColor('#f2f1f0')
CARD_BG       = colors.HexColor('#ebeae8')
TABLE_STRIPE  = colors.HexColor('#ededeb')
HEADER_FILL   = colors.HexColor('#4e4732')
COVER_BLOCK   = colors.HexColor('#746c56')
BORDER_C      = colors.HexColor('#c5bfac')
ICON_C        = colors.HexColor('#a48e4b')
ACCENT        = colors.HexColor('#92761f')
ACCENT_2      = colors.HexColor('#3aa0c2')
TEXT_PRIMARY   = colors.HexColor('#151513')
TEXT_MUTED     = colors.HexColor('#7e7c74')
SEM_SUCCESS   = colors.HexColor('#529067')
SEM_WARNING   = colors.HexColor('#8c7443')
SEM_ERROR     = colors.HexColor('#a25b54')

# ============================================================
# STYLES
# ============================================================
PAGE_W, PAGE_H = A4
LEFT_M = 50
RIGHT_M = 50
TOP_M = 50
BOTTOM_M = 50
CONTENT_W = PAGE_W - LEFT_M - RIGHT_M

# TOC styles
toc_h1_style = ParagraphStyle(
    name='TOCH1', fontName='FreeSerif-Bold', fontSize=12,
    leading=20, leftIndent=0, textColor=TEXT_PRIMARY,
    spaceBefore=6, spaceAfter=2
)
toc_h2_style = ParagraphStyle(
    name='TOCH2', fontName='FreeSerif', fontSize=10.5,
    leading=18, leftIndent=20, textColor=TEXT_MUTED,
    spaceBefore=2, spaceAfter=2
)

# Chapter heading
ch_style = ParagraphStyle(
    name='Chapter', fontName='FreeSerif-Bold', fontSize=22,
    leading=28, textColor=TEXT_PRIMARY, spaceBefore=20, spaceAfter=10,
    borderPadding=(0, 0, 4, 0), borderColor=ACCENT, borderWidth=0,
)
ch_num_style = ParagraphStyle(
    name='ChapterNum', fontName='FreeSerif-Italic', fontSize=11,
    leading=14, textColor=TEXT_MUTED, spaceBefore=4, spaceAfter=0,
    letterSpacing=2,
)
h2_style = ParagraphStyle(
    name='H2', fontName='FreeSerif-Bold', fontSize=14,
    leading=20, textColor=HEADER_FILL, spaceBefore=14, spaceAfter=6,
)
h3_style = ParagraphStyle(
    name='H3', fontName='FreeSerif-Bold', fontSize=11.5,
    leading=16, textColor=ACCENT, spaceBefore=10, spaceAfter=4,
)
body_style = ParagraphStyle(
    name='Body', fontName='FreeSerif', fontSize=10.5,
    leading=17, textColor=TEXT_PRIMARY, alignment=TA_JUSTIFY,
    spaceBefore=3, spaceAfter=4,
)
body_left = ParagraphStyle(
    name='BodyLeft', fontName='FreeSerif', fontSize=10.5,
    leading=17, textColor=TEXT_PRIMARY, alignment=TA_LEFT,
    spaceBefore=3, spaceAfter=4,
)
bullet_style = ParagraphStyle(
    name='Bullet', fontName='FreeSerif', fontSize=10.5,
    leading=17, textColor=TEXT_PRIMARY, alignment=TA_LEFT,
    leftIndent=18, bulletIndent=6, spaceBefore=2, spaceAfter=2,
    bulletFontName='FreeSerif', bulletFontSize=10.5,
)
caption_style = ParagraphStyle(
    name='Caption', fontName='FreeSerif-Italic', fontSize=9,
    leading=13, textColor=TEXT_MUTED, alignment=TA_LEFT,
    spaceBefore=2, spaceAfter=6,
)
meta_style = ParagraphStyle(
    name='Meta', fontName='FreeSerif-Italic', fontSize=9.5,
    leading=14, textColor=TEXT_MUTED, alignment=TA_LEFT,
    spaceBefore=2, spaceAfter=4,
)
pullquote_style = ParagraphStyle(
    name='PullQuote', fontName='FreeSerif-Italic', fontSize=11.5,
    leading=18, textColor=ACCENT, alignment=TA_LEFT,
    leftIndent=24, borderPadding=(0, 0, 0, 12),
    borderColor=ACCENT, borderWidth=2, borderLeft=2,
    spaceBefore=10, spaceAfter=10,
)

# ============================================================
# HELPER FUNCTIONS
# ============================================================
def heading_chapter(num, title, level=0):
    key = f'h_{hashlib.md5(f"{num}{title}".encode()).hexdigest()[:8]}'
    elements = []
    if num:
        elements.append(Paragraph(f'Chapitre {num}', ch_num_style))
    p = Paragraph(f'<a name="{key}"/>{title}', ch_style)
    p.bookmark_name = key
    p.bookmark_level = level
    p.bookmark_text = title
    p.bookmark_key = key
    elements.append(p)
    elements.append(HRFlowable(width='30%', thickness=1.5, color=ACCENT, spaceAfter=10, spaceBefore=2, hAlign='LEFT'))
    return elements

def heading_h2(title, level=1):
    key = f'h_{hashlib.md5(title.encode()).hexdigest()[:8]}'
    p = Paragraph(f'<a name="{key}"/>{title}', h2_style)
    p.bookmark_name = key
    p.bookmark_level = level
    p.bookmark_text = title
    p.bookmark_key = key
    return p

def heading_h3(title):
    return Paragraph(title, h3_style)

def body(text):
    return Paragraph(text, body_style)

def bullet(text):
    return Paragraph(f'<bullet>•</bullet> {text}', bullet_style)

def meta(text):
    return Paragraph(text, meta_style)

def pullquote(text):
    return Paragraph(text, pullquote_style)

def make_table(headers, rows, col_widths=None):
    avail = CONTENT_W
    if col_widths is None:
        n = len(headers)
        col_widths = [avail / n] * n
    else:
        total = sum(col_widths)
        col_widths = [w / total * avail for w in col_widths]

    header_row = [Paragraph(f'<b>{h}</b>', ParagraphStyle(
        name='TH', fontName='FreeSerif-Bold', fontSize=9.5,
        leading=13, textColor=colors.white, alignment=TA_CENTER
    )) for h in headers]

    data = [header_row]
    for row in rows:
        data.append([Paragraph(str(c), ParagraphStyle(
            name='TD', fontName='FreeSerif', fontSize=9,
            leading=13, textColor=TEXT_PRIMARY, alignment=TA_CENTER
        )) for c in row])

    t = Table(data, colWidths=col_widths, repeatRows=1)
    style_cmds = [
        ('BACKGROUND', (0, 0), (-1, 0), HEADER_FILL),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('FONTNAME', (0, 0), (-1, 0), 'FreeSerif-Bold'),
        ('FONTSIZE', (0, 0), (-1, 0), 9.5),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('GRID', (0, 0), (-1, -1), 0.5, BORDER_C),
        ('TOPPADDING', (0, 0), (-1, -1), 5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
        ('LEFTPADDING', (0, 0), (-1, -1), 6),
        ('RIGHTPADDING', (0, 0), (-1, -1), 6),
    ]
    for i in range(1, len(data)):
        if i % 2 == 0:
            style_cmds.append(('BACKGROUND', (0, i), (-1, i), TABLE_STRIPE))
        else:
            style_cmds.append(('BACKGROUND', (0, i), (-1, i), colors.white))
    t.setStyle(TableStyle(style_cmds))
    return t

# ============================================================
# TocDocTemplate
# ============================================================
class TocDocTemplate(SimpleDocTemplate):
    def afterFlowable(self, flowable):
        if hasattr(flowable, 'bookmark_name'):
            level = getattr(flowable, 'bookmark_level', 0)
            text = getattr(flowable, 'bookmark_text', '')
            key = getattr(flowable, 'bookmark_key', '')
            self.notify('TOCEntry', (level, text, self.page, key))

def page_title(canvas, doc):
    canvas.saveState()
    if doc.page > 2:
        canvas.setFont('FreeSerif-Italic', 8)
        canvas.setFillColor(TEXT_MUTED)
        canvas.drawString(LEFT_M, PAGE_H - 30, 'MASTER DEVELOPMENT ROADMAP UNROBOT V3')
        canvas.drawRightString(PAGE_W - RIGHT_M, PAGE_H - 30, f'Page {doc.page - 1}')
    canvas.restoreState()

# ============================================================
# BUILD STORY
# ============================================================
OUTPUT_PATH = '/home/z/my-project/scripts/unrobot_v3_body.pdf'

doc = TocDocTemplate(
    OUTPUT_PATH,
    pagesize=A4,
    leftMargin=LEFT_M, rightMargin=RIGHT_M,
    topMargin=TOP_M, bottomMargin=BOTTOM_M,
    title='MASTER DEVELOPMENT ROADMAP UNROBOT V3',
    author='UnRobot',
    subject='Roadmap de developpement revisee UnRobot V3 - 4 Vagues, Observatory, Scientifique',
)

story = []

# ---- TABLE OF CONTENTS ----
toc = TableOfContents()
toc.levelStyles = [toc_h1_style, toc_h2_style]
story.append(Paragraph('Table des matieres', ParagraphStyle(
    name='TOCTitle', fontName='FreeSerif-Bold', fontSize=20,
    leading=26, textColor=TEXT_PRIMARY, spaceBefore=10, spaceAfter=16,
)))
story.append(toc)
story.append(PageBreak())

# ================================================================
# CHAPITRE 1 : VUE D'ENSEMBLE
# ================================================================
story.extend(heading_chapter('1', 'Vue d\'ensemble de la Roadmap V3'))

story.append(heading_h2('Contexte et motivation'))
story.append(body(
    'La version precedente de la roadmap (V2) a ete evaluee par le developpeur principal du projet '
    'avec un score global de 9.6 sur 10. Cette evaluation exceptionnelle confirme la maturite atteinte '
    'par le document initial, tout en soulignant des axes d\'amelioration structurels qui necessitent '
    'une reorganisation profonde. Le retour du developpeur met en lumiere trois lacunes majeures : '
    'l\'absence de parallelisme entre les dimensions produit, scientifique et technique ; le manque '
    'd\'une roadmap scientifique dediee ; et l\'ordonnancement sequentiel qui ne reflete pas la realite '
    'd\'un projet de R&D appliquee en intelligence linguistique.'
))
story.append(body(
    'La V3 que nous presentons ici integre l\'ensemble de ces retours. Elle restructure le travail '
    'autour de quatre vagues paralleles au lieu d\'une file lineaire de taches UR-001 a UR-015. '
    'Elle introduit une roadmap scientifique formelle (S-001 a S-010) couvrant la construction '
    'de corpus academiques, journalistiques, techniques et specifiques a l\'IA, ainsi que des '
    'benchmarks systematiques contre les principaux modeles de langage (GPT-5, Claude, Gemini, '
    'Mistral). Enfin, elle ajoute l\'Observatory Roadmap, un pipeline continu de validation '
    'scientifique qui transforme UnRobot d\'un simple outil en un laboratoire de reference '
    'mesurable et reproductible.'
))

story.append(heading_h2('Principes directeurs revises'))
story.append(body(
    'Les principes fondateurs d\'UnRobot restent inchanges : aucun score sans preuve, aucune '
    'recommandation sans justification, aucune transformation sans explication, aucune metrique '
    'non scientifiquement demontrable. La V3 ajoute un principe fondamental : la science et la '
    'preuve doivent avancer en parallele du produit. Cela signifie que chaque vague de '
    'developpement inclut des objectifs a la fois techniques et scientifiques, et qu\'aucune '
    'fonctionnalite ne peut etre consideree comme terminee sans validation empirique.'
))

story.append(heading_h2('Architecture des quatre vagues'))

wave_table = make_table(
    ['Vague', 'Nom', 'Duree', 'Objectif', 'Taches'],
    [
        ['V1', 'Stabilisation', '2 semaines', 'Zero dette critique', 'UR-001, UR-007, UR-008, UR-009, UR-011'],
        ['V2', 'Produit', '3-4 semaines', 'Coeur fonctionnel', 'UR-002, UR-003, UR-004, UR-005, UR-006'],
        ['V3', 'Validation', '3-4 semaines', 'Credibilite scientifique', 'Scientific Registry, Corpus, Benchmarks'],
        ['V4', 'Innovation', '2-3 semaines', 'Differentiation avancee', 'Knowledge Packs, Fingerprint, Style Transfer'],
    ],
    col_widths=[0.08, 0.14, 0.14, 0.28, 0.36]
)
story.append(Spacer(1, 12))
story.append(wave_table)
story.append(Paragraph('Architecture des quatre vagues de la roadmap V3', caption_style))
story.append(Spacer(1, 12))

story.append(body(
    'Cette organisation permet de travailler sur quatre dimensions en parallele une fois la Vague 1 '
    'terminee. La Vague 1 (Stabilisation) est un prealable obligatoire : elle elimine la dette technique '
    'critique et pose des fondations solides pour les vagues suivantes. Les Vagues 2, 3 et 4 peuvent '
    'ensuite progresser de maniere concurrente, chacune avec ses propres sprints et livrables. Un invariant '
    'traverse toutes les vagues : aucune regression sur les metriques V2 existantes (F1-IA = 100%, '
    '545 tests, zone indeterminee 58%, WASM 2.1MB) ne sera toleree.'
))

# ================================================================
# CHAPITRE 2 : VAGUE 1 - STABILISATION
# ================================================================
story.extend(heading_chapter('2', 'Vague 1 : Stabilisation'))

story.append(heading_h2('Objectif strategique'))
story.append(body(
    'La premiere vague est dediee a la suppression de toute dette technique critique. L\'objectif est '
    'd\'atteindre un etat ou le produit est verrouille, stable et sans irritants techniques. Cette vague '
    'regroupe les taches a faible risque et a gain immediat qui renforcent la qualite du produit sans '
    'introduire de nouvelles fonctionnalites. C\'est la condition prealable a toute evolution future : '
    'on ne construit pas sur des fondations instables.'
))
story.append(body(
    'Le developpeur a identifie cinq taches prioritaires pour cette vague : UR-001 (exclusion des datasets '
    'du build), UR-007 (nettoyage i18n), UR-008 (couverture complete du pipeline de regression), '
    'UR-009 (optimisation des performances), et UR-011 (documentation des modules internes). Ces taches '
    'partagent une caracteristique commune : elles sont independantes les unes des autres et peuvent etre '
    'menees en parallele, ce qui permet de terminer cette vague en deux semaines au maximum.'
))

story.append(heading_h2('UR-001 : Exclusion des datasets du build'))

task_table_1 = make_table(
    ['Critere', 'Detail'],
    [
        ['Identifiant', 'UR-001'],
        ['Nom', 'Exclusion des datasets du build'],
        ['Valeur metier', '4 etoiles sur 5'],
        ['Difficulte', '2 etoiles sur 5'],
        ['Duree estimee', '2-3 jours'],
        ['Probleme resolu', 'Les datasets JSON (15 fichiers, 250+ echantillons) sont inclus dans le bundle de production, gonflant inutilement la taille du WASM'],
        ['Impact', 'WASM : 2.1 MB vers 1.8 MB estime'],
        ['Tests', 'Verifier que le bundle ne contient aucun dataset JSON'],
    ],
    col_widths=[0.3, 0.7]
)
story.append(Spacer(1, 8))
story.append(task_table_1)
story.append(Paragraph('Fiche de tache UR-001', caption_style))
story.append(Spacer(1, 8))

story.append(body(
    'Cette tache consiste a exclure l\'ensemble des fichiers de dataset (V1 a V15) du processus de build '
    'de production. Actuellement, les 15 fichiers JSON situes dans public/datasets/ sont copies tels quels '
    'dans le bundle final. Bien que le WASM soit deja passe de 39 MB a 2.1 MB grace aux compressions Brotli '
    'et Gzip, ces datasets representent un poids inutile en production puisqu\'ils ne sont utilises que pour '
    'les benchmarks internes et les tests. La strategie consiste a les deplacer dans un repertoire '
    'dedie (par exemple benchmarks/datasets/) et a les exclure via la configuration Vite.'
))

story.append(heading_h2('UR-007 : Nettoyage i18n'))
story.append(body(
    'UnRobot dispose de 658 cles i18n reparties entre les traductions francaises et anglaises. Un audit '
    'revele qu\'une proportion significative de ces cles sont soit obsoletes (referencant des composants '
    'supprimes lors de la refonte V2), soit dupliques (meme contenu sous des cles differentes), soit '
    'non utilisees (definies mais jamais referencees dans le code). Cette tache vise a reduire le volume '
    'de cles a un minimum strictement necessaire, ce qui ameliore la maintenabilite, reduit la surface '
    'de traduction, et elimine la confusion entre cles actives et legacy.'
))
story.append(body(
    'La methode consiste a scanner l\'ensemble du code source (composants React, hooks, librairies) pour '
    'identifier les cles effectivement utilisees via la fonction t(). Les cles non referencees seront '
    'archivees dans un fichier legacy-i18n.json avant suppression. L\'objectif est de passer de 658 cles '
    'a environ 400-450 cles actives, soit une reduction de 30 a 40%.'
))

story.append(heading_h2('UR-008 : Couverture du pipeline de regression'))
story.append(body(
    'Le pipeline de regression automatique existant couvre les scenarios de base mais ne teste pas '
    'systematiquement tous les modules d\'analyse. Avec 17 modules dans le LIC (Linguistic Intelligence '
    'Core), il est essentiel que chaque module soit represente dans le corpus de regression avec des cas '
    'nominaux, limites et adversariaux. Cette tache complete la couverture existante pour atteindre 100% '
    'des modules testes dans le pipeline de regression, garantissant qu\'aucune modification future ne '
    'puisse introduire une regression non detectee.'
))

story.append(heading_h2('UR-009 : Optimisation des performances'))
story.append(body(
    'Les benchmarks existants montrent des temps d\'analyse acceptables pour des textes jusqu\'a 50K mots, '
    'mais des goulots d\'etranglement subsistent pour les textes de 100K mots et au-dela. Cette tache '
    'cible trois axes d\'optimisation : le lazy loading des modules lourds (Forensics, Plagiarism, '
    'Transfer Learning) qui sont charges meme quand l\'utilisateur n\'utilise pas ces fonctionnalites ; '
    'l\'amelioration du cache LRU pour les resultats d\'analyse ; et l\'optimisation du worker de '
    'traitement de texte pour reduire la latence de premier passage. L\'objectif est d\'atteindre un '
    'temps d\'analyse inferieur a 1 seconde pour 100K mots.'
))

story.append(heading_h2('UR-011 : Documentation des modules internes'))
story.append(body(
    'La documentation technique existante couvre l\'architecture generale et les principes de conception, '
    'mais manque de documentation au niveau des modules individuels. Chaque module du LIC devrait '
    'disposer d\'un ADR (Architecture Decision Record) qui documente ses decisions de conception, ses '
    'dependances, ses invariants, et ses points d\'extension. Cette tache cree les ADR manquants pour '
    'les modules qui n\'en ont pas encore, en suivant le format etabli dans les 10 ADR existants de la '
    'phase 0. L\'objectif est d\'atteindre une couverture de documentation de 100% des modules critiques.'
))

# ================================================================
# CHAPITRE 3 : VAGUE 2 - LE PRODUIT
# ================================================================
story.extend(heading_chapter('3', 'Vague 2 : Le Produit'))

story.append(heading_h2('Objectif strategique'))
story.append(body(
    'La deuxieme vague se concentre sur les vraies fonctionnalites differentiantes d\'UnRobot. Il s\'agit '
    'du coeur du produit, les capacites qui font d\'UnRobot un laboratoire d\'intelligence linguistique '
    'unique plutot qu\'un simple outil de detection. Ces fonctionnalites (UR-002 a UR-006) correspondent '
    'aux modules LIC, LKE, PLI, Explainability et Scientific Registry, exactement le coeur que le '
    'developpeur recommandait de proteger et de renforcer en priorite.'
))
story.append(body(
    'Contrairement a la Vague 1 qui consistait a nettoyer et stabiliser, la Vague 2 construit de la '
    'valeur utilisateur mesurable. Chaque tache est accompagnee de criteres d\'acceptation stricts, '
    'de tests dedies, et d\'un suivi d\'impact sur les metriques existantes. L\'invariant de non-regression '
    'est ici particulierement critique : chaque nouvelle fonctionnalite doit maintenir ou ameliorer les '
    'performances actuelles du moteur d\'analyse.'
))

story.append(heading_h2('UR-002 : Amelioration du LIC'))
story.append(body(
    'Le Linguistic Intelligence Core est le moteur central d\'UnRobot. Il regroupe 17 modules d\'analyse '
    'couvrant la variation de phrases, la richesse lexicale, la repetition, l\'equilibre des paragraphes, '
    'la densite de transition, le ratio de compression, l\'entropie, la burstiness, la loi de Zipf, '
    'la voix passive, la profondeur, le style, la perfection, la paraphrase, la voix personnelle et '
    'la perplexite. Cette tache vise a ameliorer la precision des seuils de detection pour chacun de '
    'ces modules, en s\'appuyant sur les donnees empiriques collectees via les benchmarks existants. '
    'L\'objectif est de reduire la zone indeterminee de 58% a 50% ou moins, en affinant les frontieres '
    'entre les classifications humain, indetermine et IA.'
))

story.append(heading_h2('UR-003 : Renforcement du LKE'))
story.append(body(
    'Le Linguistic Knowledge Engine est le systeme de connaissances qui alimente les recommandations '
    'd\'UnRobot. Il stocke les patterns linguistiques, les phrases AI specifiques, les connecteurs '
    'transpositionnels et les regles d\'analyse pour les langues supportees (FR et EN). Cette tache '
    'etend le LKE avec de nouveaux patterns issus de l\'analyse des corpus de la Vague 3, ameliore '
    'le systeme de poids par mode d\'humanisation, et introduit un mecanisme de validation croisee '
    'des patterns existants. L\'objectif est d\'augmenter la couverture de detection des patterns '
    'specifiques a l\'IA de 85% a 95% sur les corpus de reference.'
))

story.append(heading_h2('UR-004 : Extension du PLI'))
story.append(body(
    'Le Personal Linguistic Intelligence est le module qui adapte l\'analyse au profil d\'ecriture '
    'individuel de l\'utilisateur. Cette tache etend les capacites de fingerprint linguistique pour '
    'inclure des metriques plus fines sur le style personnel (rythme de ponctuation, preference '
    'syntaxique, distribution des longueurs de phrases). L\'objectif est de permettre a UnRobot de '
    'distinguer non seulement le texte humain du texte IA, mais aussi d\'identifier le style '
    'caracteristique d\'un auteur specifique, ce qui constitue un differenciateur majeur par rapport '
    'aux outils de detection generiques.'
))

story.append(heading_h2('UR-005 : Amelioration de l\'Explainability'))
story.append(body(
    'Le systeme d\'explicabilite actuel (RuleInspector, Evidence Graph, Sentence Timeline) offre deja '
    'une transparence remarquable. Cette tache pousse plus loin en ajoutant des explications causales : '
    'pour chaque detection, le systeme doit non seulement montrer quelles regles ont declenche la '
    'detection, mais aussi expliquer pourquoi ces regles sont pertinentes dans le contexte specifique '
    'du texte analyse. Cela inclut la mise en contexte des scores par rapport aux distributions de '
    'reference, la comparaison avec des textes similaires du corpus, et la formulation de '
    'recommandations personnalisees basees sur le profil linguistique de l\'utilisateur.'
))

story.append(heading_h2('UR-006 : Scientific Registry'))
story.append(body(
    'Le Scientific Registry est le systeme qui enregistre, versionne et valide l\'ensemble des metriques '
    'scientifiques d\'UnRobot. Cette tache consolide le registry existant en y ajoutant un pipeline de '
    'validation automatique, un systeme d\'historisation des versions, et des tableaux de bord de suivi. '
    'L\'objectif est de rendre chaque metrique tracable : on doit pouvoir repondre a la question "pourquoi '
    'ce seuil a-t-il ete choisi ?" pour chaque parametre du systeme, avec la reponse referencee dans le '
    'Scientific Registry. Cette tracabilite est essentielle pour la credibilite scientifique du projet.'
))

# ================================================================
# CHAPITRE 4 : VAGUE 3 - VALIDATION SCIENTIFIQUE
# ================================================================
story.extend(heading_chapter('4', 'Vague 3 : Validation Scientifique'))

story.append(heading_h2('Objectif strategique'))
story.append(pullquote(
    'Cette vague donnera de la credibilite scientifique a UnRobot. C\'est elle qui transforme '
    'l\'outil en un projet de R&D appliquee reconnu.'
))
story.append(body(
    'La troisieme vague est la plus strategique des quatre. Elle ne construit pas de nouvelles '
    'fonctionnalites produit ; elle construit la preuve que les fonctionnalites existantes fonctionnent '
    'correctement. C\'est cette vague qui donnera a UnRobot une legitimite scientifique que aucun '
    'concurrent ne pourra facilement reproduire, car elle repose sur des corpus, des protocoles et des '
    'resultats accumules sur plusieurs mois de travail rigoureux.'
))
story.append(body(
    'Le developpeur a identifie cette vague comme le chaînon manquant de la roadmap V2. La V2 se '
    'concentrait sur "que developpe-t-on" mais ne repondait pas a "pourquoi le developpe-t-on maintenant". '
    'La Vague 3 repond a cette question en construisant l\'infrastructure de preuve qui justifie chaque '
    'decision technique et chaque seuil de detection.'
))

story.append(heading_h2('Construction des corpus de reference'))
story.append(body(
    'Le premier pilier de la validation scientifique est la construction de corpus canoniques. Un corpus '
    'est un ensemble de textes etiquetes, representatifs d\'un domaine ou d\'un style d\'ecriture donne. '
    'Pour UnRobot, nous distinguons cinq types de corpus essentiels, chacun servant un objectif specifique '
    'dans la validation du moteur de detection.'
))

corpus_table = make_table(
    ['ID', 'Corpus', 'Volume cible', 'Objectif'],
    [
        ['S-001', 'Academique', '500 textes', 'Articles, theses, papers - detection dans le style formel'],
        ['S-002', 'Journalistique', '500 textes', 'Articles de presse, editoriaux - detection dans le style narratif'],
        ['S-003', 'Technique', '300 textes', 'Documentation, specs, code comments - detection dans le style technique'],
        ['S-004', 'IA Generee', '1000 textes', 'Textes GPT-5, Claude, Gemini, Mistral - ground truth pour les benchmarks'],
        ['S-005', 'Humanise', '300 textes', 'Textes IA humanises par divers outils - detection des faux positifs'],
    ],
    col_widths=[0.1, 0.18, 0.18, 0.54]
)
story.append(Spacer(1, 10))
story.append(corpus_table)
story.append(Paragraph('Corpus de reference pour la validation scientifique', caption_style))
story.append(Spacer(1, 10))

story.append(body(
    'Chaque corpus est construit suivant un protocole strict : selection des sources, verification de '
    'l\'authenticite (pour les textes humains), generation controlee (pour les textes IA), etiquetage '
    'multi-axes (score de detection, metriques linguistiques, domaine, longueur). Les corpus sont '
    'versionnes et leur integrite est verifiee par checksum SHA-256, dans le pur esprit du Scientific '
    'Registry. La construction complete des cinq corpus represente un effort de 2 a 3 semaines, mais '
    'une fois en place, ils constituent un actif strategique irreplaceable.'
))

story.append(heading_h2('Benchmarks systematiques contre les LLM'))
story.append(body(
    'Le deuxieme pilier est le benchmark systematique. Il ne s\'agit pas de tester UnRobot une fois, '
    'mais d\'etablir un protocole reproductible qui peut etre relance a chaque nouvelle version du '
    'produit. Chaque benchmark mesure la precision de detection (Precision, Recall, F1) d\'UnRobot '
    'contre les textes generes par les principaux modeles de langage.'
))

bench_table = make_table(
    ['ID', 'Benchmark', 'Cible', 'Metriques'],
    [
        ['S-006', 'GPT-5', 'Textes generes par GPT-5', 'P, R, F1 par domaine'],
        ['S-007', 'Claude', 'Textes generes par Claude', 'P, R, F1 par domaine'],
        ['S-008', 'Gemini', 'Textes generes par Gemini', 'P, R, F1 par domaine'],
        ['S-009', 'Mistral', 'Textes generes par Mistral', 'P, R, F1 par domaine'],
        ['S-010', 'Humanizers', 'Textes passes par des outils de humanisation', 'Taux de faux positifs'],
    ],
    col_widths=[0.1, 0.15, 0.38, 0.37]
)
story.append(Spacer(1, 10))
story.append(bench_table)
story.append(Paragraph('Benchmarks systematiques contre les modeles de langage', caption_style))
story.append(Spacer(1, 10))

story.append(body(
    'Les benchmarks sont integres au pipeline CI/CD existant. A chaque merge sur la branche principale, '
    'la suite de benchmarks s\'execute automatiquement et compare les resultats avec la version precedente. '
    'Toute regression superieure a 2% sur le F1-score declenche une alerte et bloque la mise en production. '
    'Cette automatisation garantit que la qualite de detection ne degrade jamais, et fournit un historique '
    'quantitatif de l\'evolution des performances au fil du temps.'
))

# ================================================================
# CHAPITRE 5 : VAGUE 4 - INNOVATION
# ================================================================
story.extend(heading_chapter('5', 'Vague 4 : Innovation'))

story.append(heading_h2('Objectif strategique'))
story.append(body(
    'La quatrieme vague est intentionnellement placee en derniere position. Le developpeur a souligne que '
    'les fonctionnalites d\'innovation (Knowledge Packs avances, Fingerprint, Style Transfer) ne doivent '
    'etre abordees qu\'une fois le moteur stabilise (Vague 1), le coeur fonctionnel renforce (Vague 2) '
    'et la validation scientifique en place (Vague 3). Cette priorisation refle unei philosophie de '
    'discipline produit : on ne construit pas de nouvelles tours sur des fondations encore en mouvement.'
))
story.append(body(
    'La roadmap V2 recommandait deja de reporter la migration des Knowledge Packs tant que le moteur '
    'n\'est pas stabilise. La V3 confirme cette recommandation et l\'etend a l\'ensemble des fonctionnalites '
    'd\'innovation. Cela ne signifie pas que ces fonctionnalites sont abandonnees ; elles sont simplement '
    'conditionnees a l\'achevement prealable des trois premieres vagues. Leur conception et leur '
    'specification technique peuvent commencer en parallele des Vagues 2 et 3, mais leur implementation '
    'ne demarre qu\'apres validation.'
))

story.append(heading_h2('Knowledge Packs avances'))
story.append(body(
    'Le systeme de Knowledge Packs existant (versionning v2026.MM, import/export ZIP, rollback) constitue '
    'une base solide. La Vague 4 l\'etend avec des packs specialises par domaine (academique, journalistique, '
    'technique, creatif), des mecanismes de fusion intelligente (quand deux packs se contredisent, le systeme '
    'propose une resolution), et une validation automatique des packs via les corpus de reference. L\'objectif '
    'est de permettre a la communaute de contribuer des packs de connaissances qui sont automatiquement '
    'valides contre les corpus avant d\'etre acceptes dans le registry.'
))

story.append(heading_h2('Fingerprint linguistique avance'))
story.append(body(
    'Le fingerprint linguistique va au-dela de la simple detection IA/humain. Il s\'agit de construire '
    'une signature numerique du style d\'un auteur, basee sur un ensemble de metriques linguistiques '
    'stables (frequence des mots fonctionnels, distribution des longueurs de phrases, patterns de '
    'ponctuation, preference syntaxique). Cette signature permet de repondre a la question "ce texte '
    'a-t-il ete ecrit par la meme personne que ce texte de reference ?" avec une precision mesuree. '
    'C\'est un differenciateur majeur qui ouvre la voie a des applications en authentification d\'auteur, '
    'detection de plagiat avancee, et analyse de style comparatif.'
))

story.append(heading_h2('Style Transfer'))
story.append(body(
    'Le Style Transfer est la capacite d\'adapter un texte pour qu\'il adopte le style linguistique '
    'd\'un auteur ou d\'un corpus de reference, tout en preservant le contenu semantique. Contrairement '
    'a l\'humanisation qui vise a effacer les marqueurs IA, le Style Transfer vise a imposer un style '
    'specifique. Cette fonctionnalite necessite un moteur mature (Vague 2) et un corpus de reference '
    'solide (Vague 3) pour fonctionner correctement, ce qui confirme son positionnement en Vague 4.'
))

# ================================================================
# CHAPITRE 6 : ROADMAP SCIENTIFIQUE
# ================================================================
story.extend(heading_chapter('6', 'Roadmap Scientifique'))

story.append(heading_h2('Pourquoi une roadmap scientifique separee'))
story.append(body(
    'Le developpeur a identifie une lacune structurelle dans la V2 : la roadmap repondait a "que '
    'developpe-t-on" mais pas a "pourquoi le developpe-t-on maintenant et comment le valide-t-on". '
    'La roadmap scientifique repond a cette question en definissant un plan parallele de construction '
    'de preuves. Elle n\'est pas subordonnee a la roadmap technique ; elle avance en parallele, et '
    'les deux se nourrissent mutuellement. Les resultats scientifiques influencent les priorites '
    'techniques, et les avancees techniques ouvrent de nouvelles possibilites de validation.'
))
story.append(body(
    'Le developpeur a qualifie cette roadmap comme "aussi importante que la roadmap logicielle". '
    'C\'est une declaration forte qui reflete la vision d\'UnRobot non plus comme un simple logiciel, '
    'mais comme un projet de R&D appliquee en intelligence linguistique. La roadmap scientifique '
    'donne un cadre formel a cette ambition, avec des livrables mesurables et des jalons clairs.'
))

story.append(heading_h2('S-001 a S-005 : Construction des corpus'))
story.append(body(
    'Les cinq corpus (Academique, Journalistique, Technique, IA Generee, Humanise) constituent la '
    'fondation empirique de toute la validation scientifique. Chaque corpus suit un protocole de '
    'construction rigoureux : definition du perimetre, selection des sources, collecte ou generation, '
    'etiquetage multi-axes, verification de qualite, versionnement et checksum. Les corpus sont '
    'stockes dans un format normalise (JSON Schema valide) et sont accompagnes d\'un manifeste qui '
    'documente leurs statistiques (nombre de textes, distribution des longueurs, distribution des '
    'scores de detection, couverture des domaines).'
))
story.append(body(
    'Le corpus IA Generee (S-004) est particulierement critique car il constitue le ground truth '
    'pour les benchmarks. Il doit couvrir les quatre principaux modeles de langage (GPT-5, Claude, '
    'Gemini, Mistral) avec des textes generes dans des styles varies (academique, conversationnel, '
    'technique, creatif) et des longueurs variees (court, moyen, long). Le corpus Humanise (S-005) '
    'est egalement essentiel pour mesurer le taux de faux positifs d\'UnRobot face aux textes qui '
    'ont ete intentionnellement modifies pour eviter la detection.'
))

story.append(heading_h2('S-006 a S-010 : Benchmarks inter-LLM'))
story.append(body(
    'Les benchmarks systematiques constituent le deuxieme pilier de la roadmap scientifique. Pour chaque '
    'modele de langage cible (GPT-5, Claude, Gemini, Mistral), le benchmark mesure les metriques classiques '
    'de classification binaire (Precision, Recall, F1-score) ainsi que des metriques specifiques a UnRobot '
    'taux de zone indeterminee, distribution des scores par module, et taux de faux positifs par domaine. '
    'Le benchmark Humanizers (S-010) est particulierement important car il mesure la capacite d\'UnRobot a '
    'detecter les textes qui ont ete traites par des outils de humanisation concurrents, ce qui constitue '
    'un cas d\'usage reel frequent.'
))
story.append(body(
    'Chaque benchmark est automatise et integre au pipeline CI. Les resultats sont stockes dans le benchmark '
    'history (benchmark-history.json deja existant) et sont compares version apres version pour detecter les '
    'regressions. Un tableau de bord dans l\'Innovation Center permet de visualiser l\'evolution des performances '
    'au fil du temps, par modele et par domaine.'
))

# ================================================================
# CHAPITRE 7 : OBSERVATORY ROADMAP
# ================================================================
story.extend(heading_chapter('7', 'Observatory Roadmap'))

story.append(heading_h2('Vision strategique'))
story.append(pullquote(
    'L\'Observatory est le pipeline qui transforme UnRobot d\'un outil artisanal en une plateforme '
    'industrielle de reference en intelligence linguistique.'
))
story.append(body(
    'L\'Observatory Roadmap est la recommandation la plus strategique du retour du developpeur. C\'est '
    'le mecanisme qui permet de mesurer l\'impact de chaque changement de code sur la qualite de '
    'detection, de produire des rapports de regression automatiques, et de suivre l\'evolution des '
    'modeles LLM en temps reel. L\'Observatory n\'est pas une fonctionnalite que l\'utilisateur final '
    'voit directement ; c\'est une infrastructure interne qui garantit la qualite et la credibilite '
    'de tout ce qu\'UnRobot produit.'
))
story.append(body(
    'Sans l\'Observatory, UnRobot reste un outil dont la qualite depend du jugement humain et des '
    'tests ponctuels. Avec l\'Observatory, UnRobot dispose d\'un systeme de surveillance continue '
    'qui detecte les regressions avant qu\'elles n\'atteignent l\'utilisateur, qui produit des preuves '
    'scientifiques automatiquement, et qui s\'adapte aux evolution du paysage des LLM sans intervention '
    'manuelle. C\'est ce qui rendra UnRobot le plus difficile a reproduire par un concurrent.'
))

story.append(heading_h2('Les six phases de l\'Observatory'))

obs_table = make_table(
    ['Phase', 'Nom', 'Livrable', 'Duree estimee'],
    [
        ['1', 'Datasets', 'Corpus normalises et versionnes', '2-3 semaines'],
        ['2', 'Benchmarks', 'Suite de benchmarks automatises inter-LLM', '2 semaines'],
        ['3', 'Continuous Benchmark', 'Execution automatique a chaque commit/merge', '1 semaine'],
        ['4', 'Scientific Dashboard', 'Tableaux de bord de qualite en temps reel', '2 semaines'],
        ['5', 'Knowledge Evolution', 'Suivi de l\'evolution des metriques et des patterns', '2 semaines'],
        ['6', 'Automatic Regression Reports', 'Rapports de regression auto-genres et archives', '1-2 semaines'],
    ],
    col_widths=[0.08, 0.20, 0.48, 0.24]
)
story.append(Spacer(1, 10))
story.append(obs_table)
story.append(Paragraph('Les six phases de l\'Observatory Roadmap', caption_style))
story.append(Spacer(1, 10))

story.append(body(
    'Les phases 1 et 2 correspondent a la construction des fondations (corpus et benchmarks) et sont '
    'couvertes par la Vague 3 de la roadmap principale. Les phases 3 a 6 constituent l\'automatisation '
    'progressive du pipeline de validation. La phase 3 (Continuous Benchmark) est le point de bascule : '
    'une fois en place, chaque changement de code est automatiquement evalue contre l\'ensemble des corpus, '
    'et les resultats sont compares aux performances de la version precedente. La phase 4 (Scientific '
    'Dashboard) rend ces resultats visibles et exploitables. La phase 5 (Knowledge Evolution) ajoute une '
    'dimension temporelle en suivant l\'evolution des metriques au fil du temps. La phase 6 (Automatic '
    'Regression Reports) automatise la production de rapports de regression qui peuvent etre utilises '
    'comme preuves dans des publications scientifiques ou des presentations technique.'
))

# ================================================================
# CHAPITRE 8 : ANALYSE CRITIQUE ET RECOMMANDATIONS
# ================================================================
story.extend(heading_chapter('8', 'Analyse Critique et Recommandations'))

story.append(heading_h2('Ce que la V3 apporte par rapport a la V2'))

compare_table = make_table(
    ['Dimension', 'V2', 'V3'],
    [
        ['Ordonnancement', 'Sequentiel (UR-001 vers UR-015)', '4 vagues paralleles'],
        ['Dimension scientifique', 'Absente', 'Roadmap S-001 a S-010 + Observatory'],
        ['Pipeline de preuve', 'Ponctuel (benchmarks manuels)', 'Continu (Observatory 6 phases)'],
        ['Documentation', 'Static', 'Mesurable (20 puis 50 puis 100 metriques)'],
        ['Marketing', 'Non aborde', 'Reporte a post-V3 (bonne decision)'],
        ['Timeline', 'Non calibree', '14-18 semaines avec buffers'],
    ],
    col_widths=[0.22, 0.39, 0.39]
)
story.append(Spacer(1, 10))
story.append(compare_table)
story.append(Paragraph('Comparaison V2 versus V3', caption_style))
story.append(Spacer(1, 10))

story.append(heading_h2('Decisions d\'arbitrage'))

story.append(heading_h3('Conserver'))
story.append(body(
    'L\'ensemble des taches UR-001 a UR-015 de la V2 sont conservees dans la V3, mais reorganisees '
    'en vagues plutot qu\'en sequence lineaire. Le coeur du produit (LIC, LKE, PLI, Explainability, '
    'Scientific Registry) reste la priorite absolue, conformement a la recommandation du developpeur. '
    'Les criteres d\'acceptation detailles (valeur, difficulte, risques, impact, tests) sont maintenus '
    'et enrichis avec des seuils quantitatifs supplementaires.'
))

story.append(heading_h3('Abandonner definitivement'))
story.append(body(
    'Les fonctionnalites suivantes sont formellement abandonnees dans la V3, confirmand les decisions '
    'de la V2 : CLI standalone, API REST, extension VS Code, Adaptive Humanizer actuel, Bypass Score, '
    'Pass Turnitin, Pass GPTZero, Undetectable Score. Ces abandon ne sont pas des pertes mais des '
    'gains de focus. Chaque fonctionnalite abandonnee reduit la surface d\'attaque, la dette technique '
    'potentielle, et les ressources necessaires a la maintenance.'
))

story.append(heading_h3('Reporter'))
story.append(body(
    'La roadmap Marketing est reportee a post-V3. Le developpeur a propose quatre roadmaps paralleles '
    '(Produit, Scientifique, Technique, Marketing) mais nous recommandons de ne lancer la dimension '
    'marketing qu\'une fois que la preuve scientifique est etablie. La valeur marketing d\'UnRobot '
    'viendra naturellement des benchmarks publies, du Scientific Registry public, et de la reproductibilite '
    'des resultats, pas de campagnes de communication prematurees.'
))

story.append(heading_h2('Invariants de non-regression'))
story.append(body(
    'Un invariant traverse toutes les vagues et toutes les taches de la V3 : aucune regression sur les '
    'metriques V2 existantes ne sera toleree. Ce invariant se decompose en quatre seuils bloquants. '
    'Premierement, le F1-IA doit rester a 100% sur le corpus de test actuel. Deuxiemement, les 545 tests '
    'existants doivent continuer a passer sans echec. Troisiemement, la zone indeterminee doit rester a '
    '58% ou s\'ameliorer, jamais se degrader. Quatriemement, la taille du WASM doit rester a 2.1 MB ou '
    'se reduire (grace a UR-001), jamais augmenter. Tout commit qui enfreint un de ces seuils est '
    'automatiquement rejete par le pipeline CI.'
))

story.append(heading_h2('Vision a 5 ans'))
story.append(body(
    'La vision a long terme d\'UnRobot reste concentree sur le domaine de la Personal Linguistic '
    'Intelligence. Les evolutions realistes pour les 5 prochaines annees incluent : la construction '
    'd\'un observatoire linguistique de reference avec des corpus couvrant 10+ langues ; l\'integration '
    'de metriques de style avancees (rhythm fingerprint, semantic coherence, pragmatic markers) ; '
    'le developpement d\'un ecosysteme de Knowledge Packs communautaires valides scientifiquement ; '
    'et l\'etablissement d\'UnRobot comme reference dans les publications academiques sur la detection '
    'de texte genere par IA. Cette vision est ambitieuse mais realiste, car chaque etape est appuyee '
    'sur des fondations techniques et scientifiques solides, construites methodiquement vague apres vague.'
))
story.append(body(
    'Ce qui rend cette vision difficile a reproduire par un concurrent, c\'est la combinaison de trois '
    'piliers qui doivent avancer en parallele : le produit (fonctionnalites utiles et robustes), la science '
    '(corpus, benchmarks, validation, Scientific Registry), et la preuve (tests continus, reproductibilite, '
    'explicabilite). Un concurrent peut copier une fonctionnalite, mais il ne peut pas copier des mois de '
    'donnees empiriques accumulees dans l\'Observatory, ni le corpus de reference versionne, ni le registry '
    'scientifique qui trace chaque decision de seuil. C\'est cette combinaison qui constitue le veritable '
    'moat defensif d\'UnRobot.'
))


# ============================================================
# BUILD
# ============================================================
doc.multiBuild(story, onLaterPages=page_title, onFirstPage=page_title)
print(f'Body PDF generated: {OUTPUT_PATH}')