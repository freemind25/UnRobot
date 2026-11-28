# -*- coding: utf-8 -*-
"""
Roadmap UnRobot V2 — Integration Eve.dev
ReportLab body generation (cover merged separately)
"""

import os, sys, hashlib, textwrap

# ── PDF Skill path ──
PDF_SKILL_DIR = '/home/z/my-project/skills/pdf'
_scripts = os.path.join(PDF_SKILL_DIR, 'scripts')
if _scripts not in sys.path:
    sys.path.insert(0, _scripts)

from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm, cm, inch
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_JUSTIFY, TA_RIGHT
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, PageBreak, Table, TableStyle,
    KeepTogether, HRFlowable, Image
)
from reportlab.platypus.tableofcontents import TableOfContents
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase.pdfmetrics import registerFontFamily
from reportlab.pdfgen import canvas
import platform

# ── Font Registration ──
_IS_MAC = platform.system() == 'Darwin'
FONT_DIR = os.path.expanduser('~/.openclaw/workspace/fonts') if _IS_MAC else '/usr/share/fonts'

pdfmetrics.registerFont(TTFont('NotoSerifSC', f'{FONT_DIR}/truetype/noto-serif-sc/NotoSerifSC-Regular.ttf'))
pdfmetrics.registerFont(TTFont('NotoSerifSC-Bold', f'{FONT_DIR}/truetype/noto-serif-sc/NotoSerifSC-Bold.ttf'))
# NotoSansSC is a variable font - skip static registration, use NotoSerifSC as fallback
# pdfmetrics.registerFont(TTFont('NotoSansSC', f'{FONT_DIR}/truetype/chinese/NotoSansSC[wght].ttf'))
# pdfmetrics.registerFont(TTFont('NotoSansSC-Bold', f'{FONT_DIR}/truetype/chinese/NotoSansSC[wght].ttf'))
pdfmetrics.registerFont(TTFont('SarasaMonoSC', f'{FONT_DIR}/truetype/chinese/SarasaMonoSC-Regular.ttf'))

pdfmetrics.registerFont(TTFont('FreeSerif', f'{FONT_DIR}/truetype/freefont/FreeSerif.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-Bold', f'{FONT_DIR}/truetype/freefont/FreeSerifBold.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-Italic', f'{FONT_DIR}/truetype/freefont/FreeSerifItalic.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-BoldItalic', f'{FONT_DIR}/truetype/freefont/FreeSerifBoldItalic.ttf'))
pdfmetrics.registerFont(TTFont('DejaVuSans', f'{FONT_DIR}/truetype/dejavu/DejaVuSans.ttf'))

registerFontFamily('NotoSerifSC', normal='NotoSerifSC', bold='NotoSerifSC-Bold')
# registerFontFamily('Noto Sans SC', normal='Noto Sans SC', bold='Noto Sans SC Bold')
registerFontFamily('FreeSerif', normal='FreeSerif', bold='FreeSerif-Bold', italic='FreeSerif-Italic', boldItalic='FreeSerif-BoldItalic')
registerFontFamily('DejaVuSans', normal='DejaVuSans', bold='DejaVuSans')

# ── Font fallback for mixed text ──
# Skipped for French document - FreeSerif handles Latin text natively
# try:
#     from pdf import install_font_fallback
#     install_font_fallback()
# except Exception:
#     pass

# ━━ Cascade Palette ━━
PAGE_BG       = colors.HexColor('#f3f3f2')
SECTION_BG    = colors.HexColor('#f3f2f1')
CARD_BG       = colors.HexColor('#ebeae8')
TABLE_STRIPE  = colors.HexColor('#edecea')
HEADER_FILL   = colors.HexColor('#6d6242')
COVER_BLOCK   = colors.HexColor('#817758')
BORDER        = colors.HexColor('#c6c0ae')
ICON          = colors.HexColor('#9b8542')
ACCENT        = colors.HexColor('#88702a')
ACCENT_2      = colors.HexColor('#449bb8')
TEXT_PRIMARY   = colors.HexColor('#1b1b19')
TEXT_MUTED     = colors.HexColor('#807e76')
SEM_SUCCESS   = colors.HexColor('#3e8857')
SEM_WARNING   = colors.HexColor('#8b7446')
SEM_ERROR     = colors.HexColor('#a14e47')
SEM_INFO      = colors.HexColor('#56799b')

# ── Page dimensions ──
PAGE_W, PAGE_H = A4
MARGIN = 1.0 * inch

# ── Styles ──
toc_h1_style = ParagraphStyle(
    name='TOCH1', fontName='FreeSerif-Bold', fontSize=13,
    leading=22, leftIndent=0, textColor=TEXT_PRIMARY
)
toc_h2_style = ParagraphStyle(
    name='TOCH2', fontName='FreeSerif', fontSize=11,
    leading=18, leftIndent=20, textColor=TEXT_MUTED
)

h1_style = ParagraphStyle(
    name='H1', fontName='FreeSerif-Bold', fontSize=26,
    leading=34, textColor=TEXT_PRIMARY, spaceBefore=24, spaceAfter=12,
    borderWidth=0
)
h2_style = ParagraphStyle(
    name='H2', fontName='FreeSerif-Bold', fontSize=18,
    leading=24, textColor=HEADER_FILL, spaceBefore=18, spaceAfter=8,
    borderWidth=0
)
h3_style = ParagraphStyle(
    name='H3', fontName='FreeSerif-Bold', fontSize=14,
    leading=20, textColor=ICON, spaceBefore=12, spaceAfter=6
)
body_style = ParagraphStyle(
    name='Body', fontName='FreeSerif', fontSize=11,
    leading=18, textColor=TEXT_PRIMARY, alignment=TA_JUSTIFY,
    spaceBefore=4, spaceAfter=6
)
body_left = ParagraphStyle(
    name='BodyLeft', fontName='FreeSerif', fontSize=11,
    leading=18, textColor=TEXT_PRIMARY, alignment=TA_LEFT,
    spaceBefore=4, spaceAfter=6
)
bullet_style = ParagraphStyle(
    name='Bullet', fontName='FreeSerif', fontSize=11,
    leading=18, textColor=TEXT_PRIMARY, alignment=TA_LEFT,
    leftIndent=20, bulletIndent=8, spaceBefore=2, spaceAfter=2,
    bulletFontName='FreeSerif', bulletFontSize=11
)
muted_style = ParagraphStyle(
    name='Muted', fontName='FreeSerif-Italic', fontSize=10,
    leading=16, textColor=TEXT_MUTED, alignment=TA_LEFT,
    spaceBefore=4, spaceAfter=6
)
callout_style = ParagraphStyle(
    name='Callout', fontName='FreeSerif-Italic', fontSize=12,
    leading=20, textColor=HEADER_FILL, alignment=TA_LEFT,
    leftIndent=24, borderLeftWidth=3, borderLeftColor=ACCENT,
    borderPadding=8, spaceBefore=8, spaceAfter=8
)
table_header_style = ParagraphStyle(
    name='TableHeader', fontName='FreeSerif-Bold', fontSize=10,
    leading=14, textColor=colors.white, alignment=TA_CENTER
)
table_cell_style = ParagraphStyle(
    name='TableCell', fontName='FreeSerif', fontSize=9.5,
    leading=14, textColor=TEXT_PRIMARY, alignment=TA_LEFT,
    wordWrap='CJK'
)
table_cell_center = ParagraphStyle(
    name='TableCellCenter', fontName='FreeSerif', fontSize=9.5,
    leading=14, textColor=TEXT_PRIMARY, alignment=TA_CENTER
)

# ── TocDocTemplate ──
class TocDocTemplate(SimpleDocTemplate):
    def afterFlowable(self, flowable):
        if hasattr(flowable, 'bookmark_name'):
            level = getattr(flowable, 'bookmark_level', 0)
            text = getattr(flowable, 'bookmark_text', '')
            key = getattr(flowable, 'bookmark_key', '')
            self.notify('TOCEntry', (level, text, self.page, key))

def add_heading(text, style, level=0):
    key = f'h_{hashlib.md5(text.encode()).hexdigest()[:8]}'
    p = Paragraph(text, style)
    p.bookmark_name = key
    p.bookmark_level = level
    p.bookmark_text = text
    p.bookmark_key = key
    return p

def make_table(data, col_widths, repeat_rows=1):
    """Build a safe table with Paragraph-wrapped cells."""
    wrapped = []
    for i, row in enumerate(data):
        if i == 0:
            wrapped.append([Paragraph(str(c), table_header_style) for c in row])
        else:
            wrapped.append([Paragraph(str(c), table_cell_style) for c in row])
    t = Table(wrapped, colWidths=col_widths, repeatRows=repeat_rows)
    style_cmds = [
        ('BACKGROUND', (0, 0), (-1, 0), HEADER_FILL),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, TABLE_STRIPE]),
        ('GRID', (0, 0), (-1, -1), 0.5, BORDER),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('TOPPADDING', (0, 0), (-1, -1), 6),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
        ('LEFTPADDING', (0, 0), (-1, -1), 6),
        ('RIGHTPADDING', (0, 0), (-1, -1), 6),
    ]
    t.setStyle(TableStyle(style_cmds))
    return t

def hr():
    return HRFlowable(width="100%", thickness=0.5, color=BORDER, spaceBefore=6, spaceAfter=6)

# ── Page number callback ──
def add_page_number(canvas_obj, doc):
    canvas_obj.saveState()
    canvas_obj.setFont('FreeSerif', 9)
    canvas_obj.setFillColor(TEXT_MUTED)
    page_num = canvas_obj.getPageNumber()
    if page_num > 1:
        canvas_obj.drawCentredString(PAGE_W / 2, 0.5 * inch, str(page_num - 1))
    canvas_obj.restoreState()

# ── BUILD ──
OUTPUT = '/home/z/my-project/scripts/body_roadmap.pdf'

doc = SimpleDocTemplate(
    OUTPUT,
    pagesize=A4,
    leftMargin=MARGIN,
    rightMargin=MARGIN,
    topMargin=MARGIN,
    bottomMargin=MARGIN,
    title='Roadmap UnRobot V2 - Integration Eve.dev',
    author='Z.ai',
    subject='Feuille de route revisee integrant les architectureles Eve.dev'
)

story = []

# ════════════════════════════════════════════
# CHAPTER 1: Contexte et Objectifs
# ════════════════════════════════════════════
story.append(add_heading('Chapitre 1 : Contexte et Objectifs', h1_style, 0))

story.append(add_heading('1.1 UnRobot V2 : Etat Actuel', h2_style, 1))
story.append(Paragraph(
    "UnRobot V2 est un humaniseur de texte IA fonctionnant integralement en WASM dans le navigateur, "
    "avec un taux de detection F1-IA de 100%, une classification a 4 statuts (Humain, IA, Zone Indeterminee, "
    "Suspicion Elevee), et une base de 545 tests unitaires. L'application a deja accompli une reduction "
    "significative de la taille du bundle WASM, passant de 39 Mo a 2.1 Mo, tout en maintenant 658 cles i18n "
    "pour le support multilingue. La zone indeterminee a ete reduite de 73% a 58%, ce qui demontre une "
    "amelioration concrete de la precision du moteur de detection.", body_style))
story.append(Paragraph(
    "Le produit se positionne comme un outil standalone de qualite professionnelle, sans dependance cloud "
    "ni API externe pour le traitement des textes. Cette architecture confere a UnRobot un avantage "
    "competitif en termes de confidentialite, de rapidite d'execution et d'independance par rapport aux "
    "services tiers. Le coeur du produit repose sur trois piliers fondamentaux : le LIC (Linguistic "
    "Integrity Checker), le LKE (Linguistic Knowledge Engine) et le PLI (Proximity Linguistic Index), "
    "completes par l'explicabilite des resultats et le Scientific Registry.", body_style))

story.append(add_heading('1.2 Eve.dev : Source d\'Inspiration', h2_style, 1))
story.append(Paragraph(
    "Eve.dev est un framework de construction d'agents IA modulaires. Ce n'est ni un detecteur IA, ni un "
    "humaniseur, ni un outil de redaction. Son architecture propose neanmoins des concepts qui, une fois "
    "adaptes au contexte specifique d'UnRobot, apportent des ameliorations significatives en termes de "
    "maintenabilite, de qualite des resultats et d'evolutivite. L'analyse du framework a revele six idees "
    "principales pertinentes pour UnRobot, chacune devant etre integree au bon moment de la feuille de "
    "route existante.", body_style))
story.append(Paragraph(
    "Il est essentiel de comprendre que toutes les idees d'Eve ne sont pas applicables a UnRobot. Les "
    "fonctionnalites de multi-agents, de Slack/Discord/Teams, de deploiement cloud, de workflows distribues, "
    "de Docker sandbox, d'Event Bus, de connexions MCP et de multi-utilisateurs sont explicitement exclues "
    "du perimetre. UnRobot reste une application standalone legere, et cette identite doit etre preservee "
    "a travers chaque vague de developpement.", body_style))

story.append(add_heading('1.3 Objectifs de cette Roadmap', h2_style, 1))
story.append(Paragraph(
    "Cette feuille de route revisee a pour objectif d'integrer les meilleures idees architecturales d'Eve.dev "
    "dans le plan de developpement en 4 vagues d'UnRobot V2, tout en preservant l'invariant de non-regression : "
    "chaque vague doit maintenir les metriques actuelles (F1-IA=100%, classification 4 statuts, bundle WASM "
    "inferieur a 2.1 Mo) comme criteres d'acceptation bloquants. Le positionnement temporel de chaque idee "
    "est aussi important que l'idee elle-meme : une bonne fonctionnalite integree au mauvais moment genere "
    "de la dette technique au lieu de valeur.", body_style))

# ════════════════════════════════════════════
# CHAPTER 2: Vague 1 - Stabilisation
# ════════════════════════════════════════════
story.append(add_heading('Chapitre 2 : Vague 1 - Stabilisation', h1_style, 0))
story.append(Paragraph(
    "La premiere vague, d'une duree estimee a deux semaines, est entierement dediee a l'elimination de la "
    "dette technique critique. Aucune nouvelle fonctionnalite produit n'est introduite ici. L'objectif est "
    "d'atteindre un etat de stabilite zero dette, constituant la fondation solide sur laquelle les vagues "
    "suivantes pourront s'appuyer en toute confiance.", body_style))

story.append(add_heading('2.1 Taches de Stabilisation Existantes', h2_style, 1))
avail_w = PAGE_W - 2 * MARGIN
t1_data = [
    ['ID', 'Tache', 'Priorite', 'Description'],
    ['UR-001', 'Exclure les datasets du build WASM', 'P1',
     "Retirer les fichiers de donnees du bundle pour reduire la taille et accelerer le chargement initial de l'application."],
    ['UR-007', 'Couverture de tests', 'P1',
     "Atteindre une couverture complete du pipeline de regression, y compris les cas limites et les scenarios d'erreur."],
    ['UR-008', 'Nettoyage i18n', 'P1',
     "Rationaliser les 658 cles i18n, supprimer les cles inutilisees et reorganiser la structure de traduction."],
    ['UR-009', 'Optimisation pipeline', 'P1',
     "Ameliorer les performances du pipeline de traitement pour reduire la latence perçue par l'utilisateur."],
    ['UR-011', 'Nettoyage code mort', 'P1',
     "Identifier et supprimer le code non utilise, les dependances obsoletes et les chemins d'execution morts."],
]
t1 = make_table(t1_data, [avail_w*0.08, avail_w*0.28, avail_w*0.10, avail_w*0.54])
story.append(t1)

story.append(add_heading('2.2 Integration Eve : Prompts en Markdown', h2_style, 1))
story.append(Paragraph(
    "L'idee du Prompt Manager d'Eve.dev consiste a remplacer les instructions de prompts codees en dur dans "
    "le code source par des fichiers Markdown externes, organises dans un dossier dedie (prompts/detect.md, "
    "humanize.md, verify.md, etc.). Cette approche permet de modifier et d'iterer sur les prompts sans "
    "toucher au code Python ou JavaScript, ce qui accelere considerablement le cycle d'amelioration.", body_style))
story.append(Paragraph(
    "Pour UnRobot, cette idee s'integre naturellement dans UR-008 (nettoyage i18n). En effet, le nettoyage "
    "des 658 cles i18n implique deja une revue profonde de l'architecture textuelle de l'application. "
    "Profiter de cette refonte pour migrer les prompts vers des fichiers Markdown est un mouvement "
    "strategique qui ne rallonge que marginalement la duree de la tache tout en posant les bases de "
    "l'architecture modulaire de la Vague 2. Le gain immediat est une meilleure separations des preoccupations "
    "entre la logique applicative et le contenu textuel, et le gain a long terme est une iteration beaucoup "
    "plus rapide sur la qualite de l'humanisation.", body_style))

story.append(add_heading('2.3 Integration Eve : Evals Automatiques', h2_style, 1))
story.append(Paragraph(
    "Eve.dev propose un systeme d'evaluation automatique structure : un dossier tests/ contenant des "
    "sous-dossiers (ai/, human/, mixed/) avec des jeux de donnees calibres (100 textes humains, 100 GPT, "
    "100 Claude, 100 Gemini). Ce systeme mesure automatiquement l'accuracy, les faux positifs et les faux "
    "negatifs a chaque modification du moteur.", body_style))
story.append(Paragraph(
    "Cette idee s'aligne directement avec UR-007 (couverture de tests). Au lieu de se limiter a des tests "
    "unitaires classiques, l'equipe peut dorenavant creer un corpus de reference minimal qui servira de "
    "jauge de non-regression. Le principe est simple : apres chaque modification du code, les tests "
    "automatiques verifient que les metriques de detection (accuracy, false positive rate, false negative rate) "
    "ne se degradent pas. Si une modification ameliore les scores, elle est validee. Si elle les degrade, "
    "elle est rejetee ou corrigee avant fusion.", body_style))
story.append(Paragraph(
    "Ce corpus minimal de la Vague 1 (quelques dizaines de textes par categorie) constituera le noyau "
    "du Scientific Registry qui sera massivement etendu lors de la Vague 3 (validation scientifique). "
    "Il est donc crucial de mettre en place l'infrastructure de test des maintenant, meme si le corpus "
    "lui-meme restera modeste dans un premier temps.", body_style))

# ════════════════════════════════════════════
# CHAPTER 3: Vague 2 - Produit
# ════════════════════════════════════════════
story.append(add_heading('Chapitre 3 : Vague 2 - Produit', h1_style, 0))
story.append(Paragraph(
    "La deuxieme vague est le coeur du developpement produit. C'est ici que les vraies fonctionnalites "
    "differentiantes sont implémentees. D'une duree estimee a trois ou quatre semaines, cette vague "
    "transforme UnRobot d'un outil fonctionnel en un produit mature et competitif, en integrant les "
    "concepts architecturaux d'Eve.dev les plus impactants.", body_style))

story.append(add_heading('3.1 Taches Produit Existantes', h2_style, 1))
t2_data = [
    ['ID', 'Tache', 'Objectif'],
    ['UR-002', 'Amelioration LIC', 'Renforcer le detecteur de multiplicite linguistique pour une detection plus fine des textes IA.'],
    ['UR-003', 'Amelioration LKE', 'Enrichir le moteur de connaissances linguistiques pour mieux distinguer les styles humains et artificiels.'],
    ['UR-004', 'Amelioration PLI', "Optimiser l'index de proximite linguistique pour des scores de similarite plus precis."],
    ['UR-005', 'Explainability', 'Rendre chaque score de detection explicable avec des justifications claires et comprehensibles.'],
    ['UR-006', 'Scientific Registry v1', 'Creer le premier registre scientifique avec les metriques fondamentales du moteur.'],
]
t2 = make_table(t2_data, [avail_w*0.10, avail_w*0.22, avail_w*0.68])
story.append(t2)

story.append(add_heading('3.2 Integration Eve : Chargement Dynamique de Skills', h2_style, 1))
story.append(Paragraph(
    "C'est la meilleure idee d'Eve.dev et le changement architectural le plus significatif de cette vague. "
    "Le principe est simple : au lieu de charger un prompt systeme massif contenant toutes les instructions, "
    "UnRobot charge uniquement les competences (skills) necessaires a la tache en cours. Chaque skill est un "
    "fichier Markdown independant dans un dossier skills/ (academic.md, seo.md, rewrite.md, scientific.md, "
    "journalist.md, legal.md, student.md).", body_style))
story.append(Paragraph(
    "Lorsqu'un utilisateur choisit d'humaniser un memoire universitaire, UnRobot charge automatiquement "
    "academic.md, puis humanizer.md. Pour un article SEO, il charge seo.md. Ce mecanisme apporte quatre "
    "avantages majeurs. Premierement, une meilleure qualite d'humanisation, car le prompt est focalise et "
    "non dilue par des instructions non pertinentes. Deuxiemement, une economie de tokens significative, "
    "puisque seules les instructions utiles sont injectees. Troisiemement, une maintenance simplifiee, "
    "car chaque skill peut etre modifie independamment sans risque d'impact sur les autres. Quatriemement, "
    "une extensibilite immediate : ajouter un nouveau domaine d'expertise (medical, juridique, litteraire) "
    "se reduit a la creation d'un nouveau fichier Markdown.", body_style))
story.append(Paragraph(
    "L'architecture One Folder = One Feature d'Eve.dev s'applique egalement ici. Chaque fonctionnalite "
    "d'UnRobot est isolee dans son propre dossier contenant instructions.md, prompts.md, config.json, "
    "engine.py et tests.py. Le developpeur comprend immediatement ou intervenir, ce qui reduit le temps "
    "de prise en main et le risque de modifications involontaires.", body_style))

story.append(add_heading('3.3 Integration Eve : Pipeline Modular', h2_style, 1))
story.append(Paragraph(
    "Le pipeline d'UnRobot est restructure en modules independants : Analyse, Detection, Humanisation, "
    "Verification et Rapport. Chaque module est une classe Python autonome avec une interface claire. "
    "L'avantage principal est que l'amelioration d'un module (par exemple, la detection) n'impacte pas "
    "les autres (humanisation, rapport). Cette architecture permet egalement de tester chaque module "
    "independamment, ce qui renforce la robustesse globale du systeme.", body_style))
story.append(Paragraph(
    "La classe TextAnalyzer extrait les caracteristiques linguistiques du texte source. La classe "
    "StyleAnalyzer evalue le profil stylistique et le compare aux signatures connues de chaque modele "
    "d'IA. La classe Humanizer applique les transformations necessaires pour rendre le texte plus naturel. "
    "La classe Verifier relance la detection sur le texte humanise pour confirmer l'efficacite du traitement. "
    "Enfin, la classe ReportGenerator produit le rapport detaille avec les justifications de chaque score.", body_style))

story.append(add_heading('3.4 Integration Eve : Rapports Explicables', h2_style, 1))
story.append(Paragraph(
    "Au lieu d'afficher uniquement un score IA brut (par exemple 72%), UnRobot fournira des justifications "
    "detaillees : vocabulaire uniforme, structure repetitive, faible variation syntaxique, forte probabilite "
    "LLM, etc. Cette approche transforme l'experience utilisateur en passant d'un resultat opaque a une "
    "analyse transparente et comprehensible. L'utilisateur comprend non seulement le resultat, mais "
    "egalement les raisons qui ont conduit a ce resultat.", body_style))
story.append(Paragraph(
    "Ce concept est en parfaite coherence avec UR-005 (Explainability) et avec la classification a 4 statuts "
    "existante. Chaque statut (Humain, IA, Zone Indeterminee, Suspicion Elevee) sera accompagne de ses "
    "propres justifications specifiques, creant ainsi un rapport qui sert a la fois de resultat et "
    "d'outil pedagogique pour l'utilisateur.", body_style))

# ════════════════════════════════════════════
# CHAPTER 4: Vague 3 - Validation Scientifique
# ════════════════════════════════════════════
story.append(add_heading('Chapitre 4 : Vague 3 - Validation Scientifique', h1_style, 0))
story.append(Paragraph(
    "La troisieme vague est le pilier qui donnera a UnRobot sa credibilite scientifique. D'une duree "
    "estimee a quatre semaines, elle s'appuie sur les fondations posees par les vagues precedentes pour "
    "construire un edifice de validation rigoureux et reproductible. C'est cette vague qui transforme "
    "UnRobot d'un produit bien concu en une reference mesurable dans le domaine de la detection et de "
    "l'humanisation de textes IA.", body_style))

story.append(add_heading('4.1 Construction des Corpus', h2_style, 1))
t3_data = [
    ['ID', 'Corpus', 'Description'],
    ['S-001', 'Corpus Academique', 'Textes de memoires, theses et articles scientifiques humains et generes par IA.'],
    ['S-002', 'Corpus Journalistique', 'Articles de presse, reportages et editoriaux de sources humaines et IA.'],
    ['S-003', 'Corpus Technique', 'Documentation, guides techniques et tutoriels originaux et synthetises.'],
    ['S-004', 'Corpus IA', 'Textes generes par GPT-5, Claude, Gemini et Mistral a differentes temperatures.'],
    ['S-005', 'Corpus Humanise', 'Textes IA apres passage par differents humaniseurs du marche.'],
]
t3 = make_table(t3_data, [avail_w*0.08, avail_w*0.22, avail_w*0.70])
story.append(t3)
story.append(Spacer(1, 8))
story.append(Paragraph(
    "Chaque corpus sera construit selon un protocole strict : selection de textes authentiques humains, "
    "generation de textes equivalents par chaque modele d'IA majeur, annotation par des experts linguistes, "
    "et validation croisee pour garantir la qualite des donnees. L'objectif est de disposer de jeux de "
    "donnees reproductibles et partageables, constituant la base de toute validation scientifique future.", body_style))

story.append(add_heading('4.2 Benchmarks Automatises', h2_style, 1))
t4_data = [
    ['ID', 'Benchmark', 'Cible'],
    ['S-006', 'Benchmark GPT-5', 'Mesurer la precision de detection sur les textes generes par GPT-5.'],
    ['S-007', 'Benchmark Claude', 'Evaluer la capacite de detection sur les textes Anthropic Claude.'],
    ['S-008', 'Benchmark Gemini', 'Tester la detection sur les textes Google Gemini.'],
    ['S-009', 'Benchmark Mistral', 'Verifier la performance sur les textes du modele Mistral.'],
    ['S-010', 'Benchmark Humanizers', "Comparer UnRobot avec les autres outils d'humanisation du marche."],
]
t4 = make_table(t4_data, [avail_w*0.08, avail_w*0.28, avail_w*0.64])
story.append(t4)
story.append(Spacer(1, 8))
story.append(Paragraph(
    "Les benchmarks automatises constituent le coeur du Scientific Registry. Pour chaque modele d'IA "
    "et chaque humaniseur concurrent, UnRobot mesure quatre metriques fondamentales : l'accuracy globale, "
    "le taux de faux positifs (textes humains incorrectement flagges comme IA), le taux de faux negatifs "
    "(textes IA non detectes), et le score F1. Ces metriques sont calculees automatiquement a chaque "
    "nouvelle version du moteur, creant un historique de performance qui permet de mesurer les progres "
    "de maniere objective et reproductible.", body_style))

story.append(add_heading('4.3 Integration Eve : Auto Verification', h2_style, 1))
story.append(Paragraph(
    "L'Auto Verification, proposee par le developpeur comme ajout innovant, trouve naturellement sa place "
    "dans la Vague 3. Apres chaque humanisation, UnRobot relance automatiquement la detection sur le texte "
    "resultant. Si le score IA reste eleve, le systeme propose des ajustements supplementaires (reformulation "
    "de passages specifiques, variation du vocabulaire, modification de la structure des phrases). Ce "
    "mecanisme de boucle fermee garantit que le texte final produit par UnRobot passe les memes tests de "
    "detection que l'aurait fait un humain.", body_style))
story.append(Paragraph(
    "L'Auto Verification s'appuie directement sur l'infrastructure de tests mise en place lors de la "
    "Vague 1 (UR-007) et sur les corpus construits au debut de la Vague 3 (S-001 a S-005). C'est "
    "l'exemple parfait de la valeur d'une approche progressive : chaque vague construit sur les "
    "fondations de la precedente, et aucune fonctionnalite n'est introduite avant que ses prealables "
    "techniques ne soient en place.", body_style))

# ════════════════════════════════════════════
# CHAPTER 5: Vague 4 - Innovation
# ════════════════════════════════════════════
story.append(add_heading('Chapitre 5 : Vague 4 - Innovation', h1_style, 0))
story.append(Paragraph(
    "La quatrieme vague est exclusivement reservee a l'innovation. Ce n'est qu'une fois que le produit est "
    "stabilise (Vague 1), que les fonctionnalites produit sont robustes (Vague 2) et que la validation "
    "scientifique est en place (Vague 3) qu'il devient pertinent d'explorer de nouveaux territoires. "
    "Introduire des fonctionnalites innovantes avant d'avoir atteint la stabilite serait un geste de "
    "sur-ingeneierie qui ajouterait de la dette au lieu de creer de la valeur.", body_style))

story.append(add_heading('5.1 Writer DNA', h2_style, 1))
story.append(Paragraph(
    "Le Writer DNA est la fonctionnalite la plus ambitieuse de cette vague. Le concept est de permettre "
    "a l'utilisateur d'entrainer UnRobot sur son propre style d'ecriture. L'application analyse un echantillon "
    "representatif des textes de l'utilisateur (vocabulaire, longueur de phrases, structures syntaxiques "
    "preferes, ponctuation, niveau de formalite) et utilise ce profil comme reference pour l'humanisation. "
    "Le texte humanise ne ressemble plus a un texte generique humain, mais au style specifique de l'auteur.", body_style))
story.append(Paragraph(
    "Cette fonctionnalite suppose que le moteur LIC, le LKE et le PLI sont matures et stables (Vague 2), "
    "et que le Scientific Registry dispose de corpus suffisamment riches pour calibrer les profils "
    "stylistiques (Vague 3). Son implementation repose sur une extension du pipeline modulaire introduit "
    "en Vague 2, ajoutant un module StyleProfiler avant le module Humanizer. Le module extrait les "
    "caracteristiques stylistiques du texte cible et les injecte comme contraintes dans le processus "
    "d'humanisation.", body_style))

story.append(add_heading('5.2 Adaptive Humanizer', h2_style, 1))
story.append(Paragraph(
    "L'Adaptive Humanizer represente une evolution majeure du processus d'humanisation. Au lieu d'appliquer "
    "un niveau de reecriture uniforme a tous les textes, UnRobot adapte automatiquement son niveau "
    "d'intervention en fonction du score IA detecte. Un texte avec un score IA de 95% necessitera une "
    "reecriture profonde, tandis qu'un texte a 60% pourra se contenter d'ajustements stylistiques cibles. "
    "Cette approche optimise la qualite du resultat final en evitant la sur-humanisation qui peut rendre "
    "un texte artificiel dans l'autre sens.", body_style))
story.append(Paragraph(
    "Le mecanisme repose sur les metriques du Scientific Registry pour calibrer les seuils d'intervention. "
    "Les donnees accumulees lors de la Vague 3 permettent de determiner empiriquement quel niveau de "
    "transformation est necessaire pour ramener chaque score IA dans la zone humaine, sans altérer le sens "
    "ni la coherence du texte original. L'Adaptive Humanizer transforme UnRobot d'un outil binaire "
    "(humaniser ou ne pas humaniser) en un outil intelligent qui comprend la nuance.", body_style))

story.append(add_heading('5.3 Knowledge Packs et Style Transfer', h2_style, 1))
story.append(Paragraph(
    "Les Knowledge Packs et le Style Transfer completent la gamme d'innovation de la Vague 4. Les Knowledge "
    "Packs sont des ensembles de connaissances linguistiques specifiques a un domaine (medical, juridique, "
    "academique, journalistique) qui peuvent etre charges dynamiquement, dans l'esprit du systeme de Skills "
    "introduit en Vague 2. Le Style Transfer va encore plus loin en permettant de transformer un texte "
    "pour qu'il adopte le style d'un auteur ou d'un genre specifique.", body_style))
story.append(Paragraph(
    "Ces fonctionnalites sont positionnees en dernier car elles necessitent l'ensemble de l'infrastructure "
    "precedente pour fonctionner correctement. Le chargement dynamique (Vague 2), les corpus de reference "
    "(Vague 3) et les benchmarks automatises (Vague 3) sont tous des prerequis pour une implementation "
    "robuste du Style Transfer et des Knowledge Packs avances. La roadmap recommande explicitement de "
    "reporter leur migration tant que le moteur n'est pas stabilise, et cette position est confirmee "
    "par l'analyse architecturale d'Eve.dev.", body_style))

# ════════════════════════════════════════════
# CHAPTER 6: Synthese et Matrice d'Integration
# ════════════════════════════════════════════
story.append(add_heading('Chapitre 6 : Synthese et Matrice d\'Integration', h1_style, 0))

story.append(add_heading('6.1 Matrice d\'Integration Eve.dev', h2_style, 1))
story.append(Paragraph(
    "Le tableau ci-dessous presente la matrice complete d'integration des idees d'Eve.dev dans la feuille de "
    "route d'UnRobot V2. Chaque idee est positionnee dans la vague ou elle apporte le maximum de valeur "
    "avec le minimum de risque, en fonction des prerequis techniques et de la maturite du produit a ce stade.", body_style))

t5_data = [
    ['Idee Eve.dev', 'Vague', 'Tache Liee', 'Justification'],
    ['Prompts en Markdown', 'V1', 'UR-008',
     'Le nettoyage i18n est le moment ideal pour migrer les prompts hors du code.'],
    ['Evals Automatiques', 'V1', 'UR-007',
     'S\'integre dans l\'augmentation de la couverture de tests avec un corpus minimal.'],
    ['Skills Dynamiques', 'V2', 'Nouveau',
     'Refonte produit necessitant une architecture modulaire non encore en place.'],
    ['One Folder = One Feature', 'V2', 'Nouveau',
     'Restructuration architecturale coherente avec la refonte produit.'],
    ['Pipeline Modular', 'V2', 'UR-002 a UR-006',
     'Modules independants pour chaque tache UR existante.'],
    ['Rapports Explicables', 'V2', 'UR-005',
     'Parfaitement aligne avec la tache Explainability existante.'],
    ['Auto Verification', 'V3', 'S-001 a S-010',
     'Necessite les corpus et benchmarks pour fonctionner correctement.'],
    ['Writer DNA', 'V4', 'Nouveau',
     'Innovation pure reposant sur toute l\'infrastructure precedente.'],
    ['Adaptive Humanizer', 'V4', 'Nouveau',
     'Necessite les metriques du Scientific Registry pour calibrer les seuils.'],
    ['Style Transfer', 'V4', 'Knowledge Packs',
     'Derniere etape, dependant de toutes les vagues precedentes.'],
]
t5 = make_table(t5_data, [avail_w*0.20, avail_w*0.08, avail_w*0.18, avail_w*0.54])
story.append(t5)

story.append(add_heading('6.2 Invariant de Non-Regression', h2_style, 1))
story.append(Paragraph(
    "Quel que soit le stade de developpement, l'invariant de non-regression est le gardien de la qualite "
    "d'UnRobot. A chaque vague, les metriques suivantes doivent etre maintenues ou ameliorees comme "
    "criteres d'acceptation bloquants. Le F1-IA doit rester a 100%, la classification a 4 statuts doit "
    "etre preservee sans degradation, la taille du bundle WASM ne doit pas depasser 2.1 Mo, et la zone "
    "indeterminee ne doit pas remonter au-dessus de 58%. Si une modification quelconque, dans quelque "
    "vague que ce soit, provoque une regression sur l'une de ces metriques, la modification est rejetee "
    "et le code revient a la version precedente.", body_style))

t6_data = [
    ['Metrique', 'Valeur Actuelle', 'Seuil de Non-Regression'],
    ['F1-IA', '100%', '>= 100% (bloquant)'],
    ['Classification', '4 statuts', 'Aucune regression'],
    ['Bundle WASM', '2.1 Mo', '<= 2.1 Mo'],
    ['Zone Indeterminee', '58%', '<= 58%'],
    ['Tests Unitaires', '545', '>= 545 (croissance attendue)'],
    ['Cles i18n', '658', 'Apres nettoyage UR-008 (cible reduite)'],
]
t6 = make_table(t6_data, [avail_w*0.25, avail_w*0.30, avail_w*0.45])
story.append(t6)

story.append(add_heading('6.3 Calendarisation Globale', h2_style, 1))
story.append(Paragraph(
    "La calendarisation proposee s'etend sur environ 10 a 12 semaines, avec une progression logique "
    "de la stabilisation vers l'innovation. La Vague 1 (2 semaines) pose les fondations. La Vague 2 "
    "(3 a 4 semaines) construit le produit. La Vague 3 (4 semaines) etablit la credibilite scientifique. "
    "La Vague 4 (2 a 4 semaines) ouvre le champ de l'innovation. Chaque transition entre vagues est "
    "marquee par une validation complete des criteres d'acceptation de la vague precedente.", body_style))

t7_data = [
    ['Vague', 'Duree', 'Focus', 'Livrables Cles'],
    ['V1 - Stabilisation', '2 semaines', 'Dette technique zero',
     'UR-001, UR-007, UR-008, UR-009, UR-011 + Prompts Markdown + Evals minimaux'],
    ['V2 - Produit', '3-4 semaines', 'Fonctionnalites differentiantes',
     'UR-002 a UR-006 + Skills + One Folder + Pipeline + Rapports explicables'],
    ['V3 - Scientifique', '4 semaines', 'Credibilite mesurable',
     'S-001 a S-010 + Scientific Registry + Auto Verification'],
    ['V4 - Innovation', '2-4 semaines', 'Differentiation avancee',
     'Writer DNA + Adaptive Humanizer + Knowledge Packs + Style Transfer'],
]
t7 = make_table(t7_data, [avail_w*0.18, avail_w*0.14, avail_w*0.24, avail_w*0.44])
story.append(t7)

story.append(add_heading('6.4 Principe Directeur', h2_style, 1))
story.append(Paragraph(
    "UnRobot n'est plus un simple logiciel. Au vu de l'evolution de son architecture et de la maturite "
    "de sa feuille de route, il est desormais un projet de R&D appliquee en intelligence linguistique. La "
    "prochaine etape n'est plus d'ajouter des fonctionnalites, mais de transformer UnRobot en une reference "
    "mesurable grace a trois piliers qui avancent en parallèle : le produit (fonctionnalites utiles et "
    "robustes), la science (corpus, benchmarks, validation, Scientific Registry) et la preuve (tests "
    "continus, reproductibilite, explicabilite). C'est cette combinaison qui sera la plus difficile a "
    "reproduire par un concurrent, et c'est elle qui fera d'UnRobot un acteur incontournable du domaine.", body_style))

# ── Build ──
doc.build(story, onLaterPages=add_page_number, onFirstPage=add_page_number)
print(f'Body PDF generated: {OUTPUT}')