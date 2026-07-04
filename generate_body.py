#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Generate 7-chapter French PDF body: L'Essentiel de la France"""

import os, sys, hashlib
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import inch, mm
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_LEFT, TA_JUSTIFY, TA_CENTER
from reportlab.lib import colors
from reportlab.platypus import (
    Paragraph, Spacer, PageBreak, Table, TableStyle,
    KeepTogether, CondPageBreak, HRFlowable
)
from reportlab.platypus.tableofcontents import TableOfContents
from reportlab.platypus import SimpleDocTemplate
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase.pdfmetrics import registerFontFamily

# ── Font Setup ──
FONT_DIR = '/usr/share/fonts'
pdfmetrics.registerFont(TTFont('FreeSerif', f'{FONT_DIR}/truetype/freefont/FreeSerif.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-Bold', f'{FONT_DIR}/truetype/freefont/FreeSerifBold.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-Italic', f'{FONT_DIR}/truetype/freefont/FreeSerifItalic.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-BoldItalic', f'{FONT_DIR}/truetype/freefont/FreeSerifBoldItalic.ttf'))
registerFontFamily('FreeSerif', normal='FreeSerif', bold='FreeSerif-Bold',
                   italic='FreeSerif-Italic', boldItalic='FreeSerif-BoldItalic')

# ━━ Cascade Palette (auto-generated) ━━
PAGE_BG       = colors.HexColor('#f0f0ef')
SECTION_BG    = colors.HexColor('#ebeae8')
CARD_BG       = colors.HexColor('#e9e8e5')
TABLE_STRIPE  = colors.HexColor('#ebebe9')
HEADER_FILL   = colors.HexColor('#605638')
COVER_BLOCK   = colors.HexColor('#6c644e')
BORDER        = colors.HexColor('#c7c2b4')
ICON          = colors.HexColor('#a68e47')
ACCENT        = colors.HexColor('#87702b')
ACCENT_2      = colors.HexColor('#37a4c8')
TEXT_PRIMARY   = colors.HexColor('#21201e')
TEXT_MUTED     = colors.HexColor('#827f78')
SEM_SUCCESS   = colors.HexColor('#4b8f62')
SEM_WARNING   = colors.HexColor('#b38e44')
SEM_ERROR     = colors.HexColor('#a95b54')
SEM_INFO      = colors.HexColor('#4c6782')

TABLE_HEADER_COLOR = HEADER_FILL
TABLE_HEADER_TEXT  = colors.white
TABLE_ROW_EVEN     = colors.white
TABLE_ROW_ODD      = TABLE_STRIPE

# ── Page setup ──
PAGE_W, PAGE_H = A4
LEFT_M = 1.0 * inch
RIGHT_M = 1.0 * inch
TOP_M = 0.85 * inch
BOTTOM_M = 0.85 * inch
CONTENT_W = PAGE_W - LEFT_M - RIGHT_M

OUTPUT = '/home/z/my-project/body.pdf'

# ── Styles ──
toc_title_style = ParagraphStyle(
    name='TOCTitle', fontName='FreeSerif-Bold', fontSize=22,
    leading=28, alignment=TA_LEFT, textColor=TEXT_PRIMARY,
    spaceBefore=0, spaceAfter=18
)
toc_h1_style = ParagraphStyle(
    name='TOCH1', fontName='FreeSerif', fontSize=13,
    leading=22, leftIndent=20, textColor=TEXT_PRIMARY
)
toc_h2_style = ParagraphStyle(
    name='TOCH2', fontName='FreeSerif', fontSize=11,
    leading=20, leftIndent=44, textColor=TEXT_MUTED
)
h1_style = ParagraphStyle(
    name='H1', fontName='FreeSerif-Bold', fontSize=22,
    leading=28, alignment=TA_LEFT, textColor=TEXT_PRIMARY,
    spaceBefore=24, spaceAfter=12
)
h2_style = ParagraphStyle(
    name='H2', fontName='FreeSerif-Bold', fontSize=15,
    leading=21, alignment=TA_LEFT, textColor=TEXT_PRIMARY,
    spaceBefore=18, spaceAfter=8
)
h3_style = ParagraphStyle(
    name='H3', fontName='FreeSerif-Bold', fontSize=12,
    leading=17, alignment=TA_LEFT, textColor=TEXT_PRIMARY,
    spaceBefore=12, spaceAfter=6
)
body_style = ParagraphStyle(
    name='Body', fontName='FreeSerif', fontSize=10.5,
    leading=17, alignment=TA_JUSTIFY, textColor=TEXT_PRIMARY,
    spaceBefore=0, spaceAfter=6
)
quote_style = ParagraphStyle(
    name='Quote', fontName='FreeSerif-Italic', fontSize=10.5,
    leading=17, alignment=TA_LEFT, textColor=TEXT_MUTED,
    leftIndent=28, borderLeftWidth=2, borderLeftColor=ACCENT,
    borderPadding=6, spaceBefore=8, spaceAfter=8
)
caption_style = ParagraphStyle(
    name='Caption', fontName='FreeSerif-Italic', fontSize=9,
    leading=13, alignment=TA_CENTER, textColor=TEXT_MUTED,
    spaceBefore=3, spaceAfter=6
)
header_cell_style = ParagraphStyle(
    name='HeaderCell', fontName='FreeSerif-Bold', fontSize=10,
    leading=14, alignment=TA_CENTER, textColor=TABLE_HEADER_TEXT
)
cell_style = ParagraphStyle(
    name='Cell', fontName='FreeSerif', fontSize=10,
    leading=14, alignment=TA_CENTER, textColor=TEXT_PRIMARY
)
cell_left_style = ParagraphStyle(
    name='CellLeft', fontName='FreeSerif', fontSize=10,
    leading=14, alignment=TA_LEFT, textColor=TEXT_PRIMARY
)

# ── TocDocTemplate ──
class TocDocTemplate(SimpleDocTemplate):
    def __init__(self, *args, **kwargs):
        SimpleDocTemplate.__init__(self, *args, **kwargs)
        self.page_count = 0

    def afterFlowable(self, flowable):
        if hasattr(flowable, 'bookmark_name'):
            level = getattr(flowable, 'bookmark_level', 0)
            text = getattr(flowable, 'bookmark_text', '')
            key = getattr(flowable, 'bookmark_key', '')
            self.notify('TOCEntry', (level, text, self.page, key))

    def afterPage(self):
        self.page_count += 1

# ── Helpers ──
def add_heading(text, style, level=0):
    key = 'h_%s' % hashlib.md5(text.encode('utf-8')).hexdigest()[:8]
    p = Paragraph('<a name="%s"/>%s' % (key, text), style)
    p.bookmark_name = text
    p.bookmark_level = level
    p.bookmark_text = text
    p.bookmark_key = key
    return p

def body(text):
    return Paragraph(text, body_style)

def h1(text):
    return add_heading('<b>%s</b>' % text, h1_style, level=0)

def h2(text):
    return add_heading('<b>%s</b>' % text, h2_style, level=1)

def h3(text):
    return add_heading('<b>%s</b>' % text, h3_style, level=1)

def quote(text):
    return Paragraph(text, quote_style)

def make_table(headers, rows, col_ratios=None):
    """Create a styled table. col_ratios: list of floats summing to 1.0"""
    if col_ratios is None:
        n = len(headers)
        col_ratios = [1.0 / n] * n
    col_widths = [r * CONTENT_W for r in col_ratios]
    data = [[Paragraph('<b>%s</b>' % h, header_cell_style) for h in headers]]
    for row in rows:
        data.append([Paragraph(str(c), cell_left_style if len(str(c)) > 20 else cell_style) for c in row])
    t = Table(data, colWidths=col_widths, hAlign='CENTER')
    style_cmds = [
        ('BACKGROUND', (0, 0), (-1, 0), TABLE_HEADER_COLOR),
        ('TEXTCOLOR', (0, 0), (-1, 0), TABLE_HEADER_TEXT),
        ('GRID', (0, 0), (-1, -1), 0.5, BORDER),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('LEFTPADDING', (0, 0), (-1, -1), 8),
        ('RIGHTPADDING', (0, 0), (-1, -1), 8),
        ('TOPPADDING', (0, 0), (-1, -1), 6),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
    ]
    for i in range(1, len(data)):
        bg = TABLE_ROW_ODD if i % 2 == 0 else TABLE_ROW_EVEN
        style_cmds.append(('BACKGROUND', (0, i), (-1, i), bg))
    t.setStyle(TableStyle(style_cmds))
    return t

# ── Header/Footer callback ──
def header_footer(canvas, doc):
    canvas.saveState()
    # Header line
    canvas.setStrokeColor(BORDER)
    canvas.setLineWidth(0.5)
    canvas.line(LEFT_M, PAGE_H - TOP_M + 12, PAGE_W - RIGHT_M, PAGE_H - TOP_M + 12)
    # Header text
    canvas.setFont('FreeSerif', 7.5)
    canvas.setFillColor(TEXT_MUTED)
    canvas.drawString(LEFT_M, PAGE_H - TOP_M + 18, "L'Essentiel de la France: Histoire, Culture et Patrimoine")
    # Footer line
    canvas.line(LEFT_M, BOTTOM_M - 12, PAGE_W - RIGHT_M, BOTTOM_M - 12)
    # Footer text
    canvas.drawString(LEFT_M, BOTTOM_M - 24, "Z.ai")
    canvas.drawRightString(PAGE_W - RIGHT_M, BOTTOM_M - 24, str(canvas.getPageNumber()))
    canvas.restoreState()

# ── Build story ──
story = []

# TOC
story.append(Paragraph('<b>Table des Matieres</b>', toc_title_style))
story.append(Spacer(1, 12))
toc = TableOfContents()
toc.levelStyles = [toc_h1_style, toc_h2_style]
story.append(toc)
story.append(PageBreak())

# ═══════════════════════════════════════════════════
# CHAPITRE 1: Aux Origines de la France
# ═══════════════════════════════════════════════════
story.append(h1("Chapitre 1 : Aux Origines de la France"))
story.append(Spacer(1, 8))

story.append(h2("1.1 La Gaule pre-romaine et les celtes"))
story.append(body(
    "L'histoire de la France remonte a des milliers d'annees, bien avant que le territoire "
    "ne porte ce nom. La Gaule, comme les Romains l'appelaient, etait peuplee par des tribus "
    "celtes qui avaient developpe une civilisation complexe et sophistiquee. Les Celtes, originaires "
    "d'Europe centrale, se sont installes sur ce territoire vers le Ve siecle avant notre ere, "
    "apportant avec eux une langue, une religion et des coutumes qui allaient profondement "
    "marquer l'identite de la region. Leurs druides, a la fois pretres, juges et savants, "
    "exercaient une influence considerable sur la societe gauloise."
))
story.append(body(
    "La Gaule etait divisee en plusieurs dizaines de peuples, chacun avec ses propres institutions, "
    "ses dieux et ses territoires. Parmi les plus puissants, on comptait les Arvernes, les Eduens, "
    "les Sequanes et les Parisii. Les Gaulois excellaient dans la metallurgie, l'agriculture et "
    "le commerce, establishant des echanges avec le monde mediterraneen. Les oppida, ces "
    "forteresses urbaines situees sur les hauteurs, temoignent d'une organisation politique et "
    "economique avancee. Le site d'Alésia, ou Vercingetorix mena sa derniere bataille, reste "
    "l'un des symboles les plus puissants de cette epoque."
))
story.append(body(
    "La religion celte, polytheiste, honorait des divinites liees aux forces de la nature. "
    "Lugus, dieu de la lumiere et des artes, Cernunnos, maître des animaux, et Epona, deesse "
    "des chevaux, comptent parmi les figures les plus veneratees. Les rites druidiques, realises "
    "dans les clairières sacrees ou pres des sources, jouaient un role central dans la cohesion "
    "sociale. Malgre la conquete romaine, de nombreuses traditions celtiques ont perdure dans "
    "les campagnes francaises, influencant les legendes, les fêtes et les croyances populaires "
    "jusqu'au Moyen Age et meme au-dela."
))

story.append(h2("1.2 La conquete romaine et la Gaule romaine"))
story.append(body(
    "La conquete de la Gaule par Jules Cesar, entre 58 et 50 avant notre ere, constitue l'un "
    "des tournants decisifs de l'histoire francaise. En huit annees de campagnes militaires, "
    "Cesar a soumis l'ensemble du territoire gaulois, malgre la resistance heroique de chefs "
    "comme Vercingetorix. La bataille d'Alesia, en 52 avant J.-C., marqua la victoire definitive "
    "de Rome et le debut d'une nouvelle ere pour la Gaule. Cette conquete fut brutale et s'accompagna "
    "de massacres et de deportations, mais elle ouvrit egalement la voie a une transformation "
    "radicale de la societe gauloise."
))
story.append(body(
    "Sous la domination romaine, la Gaule connut une periode de prosperite sans precedent. "
    "Les Romains y construisirent des routes, des aqueducs, des theatres et des temples, "
    "transformant les oppida gauloises en veritables villes romaines. Lugdunum (Lyon) devint "
    "la capitale de la Gaule romaine, tandis que Lutetia (Paris), Burdigala (Bordeaux) et "
    "Narbo (Narbonne) prospéraient comme centres commerciaux et culturels. L'architecture "
    "romaine laissa des traces indelébiles, comme le pont du Gard, l'arenes d'Arles et les "
    "thermes de Cluny a Paris. La langue latine s'imposa progressivement, posant les "
    "fondations de la langue francaise."
))
story.append(body(
    "Le christianisme fit son apparition en Gaule des le Ier siecle, porté par des missionnaires "
    "comme Saint-Paul de Trois-Chateaux et Saint-Irenee de Lyon. Au IVe siecle, sous l'empereur "
    "Constantin, le christianisme devint religion d'Etat, accelérant la christianisation de la Gaule. "
    "Saint-Martin de Tours, au IVe siecle, joua un role fondamental dans l'evangelisation des "
    "campagnes. Les eveques devinrent des figures politiques majeures, et les eglises se "
    "multiplierent sur l'ensemble du territoire, formant le premier reseau institutionnel "
    "qui survivrait a la chute de l'Empire romain."
))

story.append(h2("1.3 Les Francs et Clovis : la naissance de la France"))
story.append(body(
    "La chute de l'Empire romain d'Occident en 476 plongea la Gaule dans une periode de "
    "tumulte connue sous le nom d'Invasions barbares. Parmi les peuples germaniques qui "
    "s'installerent sur le territoire, les Francs, conduits par leur roi Clovis, allaient "
    "donner naissance a ce qui deviendrait la France. Le baptême de Clovis a Reims, vers 496, "
    "fut un evenement capital : en se convertissant au catholicisme, Clovis obtint le soutien "
    "de l'Eglise et de la population gallo-romaine, unissant ainsi les traditions germaniques "
    "et romaines dans un meme royaume. Ce choix politique et religieux est souvent considere "
    "comme l'acte fondateur de la nation francaise."
))
story.append(body(
    "La dynastie merovingienne, fondee par Clovis, etendit progressivement son autorite sur "
    "l'essentiel de l'ancienne Gaule. Paris devint la capitale du royaume des Francs, et "
    "le droit salien, coutume germanique des Francs saliens, posa les bases de la tradition "
    "juridique francaise. Apres les Merovingiens, les Carolingiens prirent le pouvoir avec "
    "Pépin le Bref puis Charlemagne, qui fut couronné empereur a Rome en l'an 800. L'Empire "
    "carolingien, bien qu'ephemere, unifia brievement l'Europe occidentale sous une meme "
    "autorite et stimula une renaissance culturelle et intellectuelle connue sous le nom de "
    "Renaissance carolingienne."
))

# ═══════════════════════════════════════════════════
# CHAPITRE 2: L'Art de Vivre a la Francaise
# ═══════════════════════════════════════════════════
story.append(h1("Chapitre 2 : L'Art de Vivre a la Francaise"))
story.append(Spacer(1, 8))

story.append(h2("2.1 La philosophie du bien-vivre"))
story.append(body(
    "L'art de vivre a la francaise est bien plus qu'une simple expression folklorique : "
    "c'est une veritable philosophie de vie qui privilegie la qualite a la quantite, "
    "l'elegance a la ostentation, et le plaisir partage a la consommation solitaire. "
    "Ce concept, profondement ancre dans la culture francaise, se manifeste dans tous les "
    "aspects de la vie quotidienne, de la table aux conversations, en passant par la mode, "
    "le jardinage et la decoration interieure. L'art de vivre a la francaise repose sur "
    "plusieurs piliers fondamentaux : le gout de la refinement, le sens de la mesure, "
    "l'importance du partage et la recherche permanente de l'harmonie."
))
story.append(body(
    "Les ecrivains et philosophes francais ont longuement theorise cet art de vivre. "
    "Montaigne, dans ses Essais, celebrait la conversation comme le plus noble des loisirs. "
    "Jean-Jacques Rousseau exaltait la retour a la nature et la simplicite. Plus tard, "
    "Cyril Dion et Pierre Rabhi ont redefini cet art de vivre a l'aune de l'ecologie "
    "et de la responsabilite envers les generations futures. Aujourd'hui, le concept de "
    "'slow life', importé d'Italie mais parfaitement adapte a la tradition francaise, "
    "s'inscrit dans cette continuite : prendre le temps de cuisiner, de discuter, de "
    "se promener, d'observer. C'est un art qui s'apprend et se cultive, qui se transmet "
    "de generation en generation comme un heritage precieux."
))

story.append(h2("2.2 Le patrimoine du savoir-faire artisanal"))
story.append(body(
    "La France est mondialement reconnue pour son excellence artisanale, un savoir-faire "
    "qui se transmet de maitre a apprenti depuis des siecles. Des verreries de Baccarat aux "
    "tapisseries des Gobelins, des ateliers de haute couture aux caves des grands vignerons, "
    "l'artisanat francais incarne la quete de la perfection dans les moindres details. "
    "L'Institut National des Metiers d'Art recense plus de deux cents metiers d'art en "
    "France, allant de la ferronnerie a la dentelle de Chantilly, de la marqueterie a la "
    "lutherie. Ces metiers, souvent exigeants et difficiles, representent un patrimoine "
    "vivant qui contribue au rayonnement culturel et economique du pays."
))
story.append(Spacer(1, 12))
story.append(make_table(
    ["Metier d'Art", "Region", "Periode d'Origine", "Reconnaissance"],
    [
        ["Lacquerie", "Paris", "XVIIe siecle", "Meuble National"],
        ["Dentelle", "Chantilly", "XVIIe siecle", "IGP"],
        ["Tapisserie", "Aubusson", "XVe siecle", "UNESCO 2009"],
        ["Faience", "Nevers", "XVIe siecle", "Art de France"],
        ["Verrerie", "Baccarat", "XVIIIe siecle", "Entreprise du Patrimoine Vivant"],
        ["Maroquinerie", "Paris", "XIXe siecle", "Label EPV"],
    ],
    col_ratios=[0.22, 0.20, 0.22, 0.36]
))
story.append(Paragraph("Tableau 1 : Exemples de metiers d'art francais et leur reconnaissance", caption_style))
story.append(Spacer(1, 12))

story.append(body(
    "Le label Entreprise du Patrimoine Vivant (EPV), cree en 2005, recompense les entreprises "
    "francaises qui excellence dans les metiers artisanaux et industriels. A ce jour, plus de "
    "mille entreprises ont recu cette distinction, couvrant des domaines aussi varies que "
    "la gastronomie, la mode, la joaillerie et la metallurgie fine. Ce label garantit "
    "non seulement la qualite des produits, mais aussi la perennite des savoir-faire "
    "et la formation des nouvelles generations d'artisans. Le gouvernement francais soutien "
    "egalement ces metiers par le biais des Compagnons du Devoir, une organisation unique "
    "au monde qui forme des artisans hautement qualifies a travers un systeme de compagnonnage "
    "itinerant."
))

story.append(h2("2.3 Le jardin a la francaise et l'art des espaces"))
story.append(body(
    "Le jardin a la francaise, dont le chef-d'oeuvre est incontestablement le jardin de "
    "Versailles conçu par Andre Le Notre pour Louis XIV, represente l'expression la plus "
    "accomplie de la maitrise francaise des espaces naturels. Ce style paysager, developpé "
    "au XVIIe siecle, se caracterise par une geometrie rigoureuse, des perspectives "
    "monumentales, des parterres de broderie et des jeux d'eau sophistiqués. Le jardin a la "
    "francaise cherche a dompter la nature, a l'ordonner selon des principes mathematiques "
    "et philosophiques. Il reflete la conviction de l'epoque que la raison humaine peut et "
    "doit organiser le monde selon des regles harmonieuses."
))
story.append(body(
    "A l'oppose, le jardin a l'anglaise, introduit en France au XVIIIe siecle, privilegie "
    "les lignes courbes, les lacs irreguliers et une vegetation plus sauvage. Le jardin "
    "francais moderne sait meler ces deux traditions, creant des espaces qui sont a la fois "
    "structures et naturels. Les parcs et jardins publics francais, du Jardin du Luxembourg "
    "au Parc de la Tete d'Or a Lyon, offrent aux citadins des havres de paix ou l'art "
    "paysager se met au service du bien-etre collectif. La France compte plus de six mille "
    "jardins remarquables, dont plus de deux cents sont ouverts au public dans le cadre "
    "de la politique des parcs et jardins du ministere de la Culture."
))

# ═══════════════════════════════════════════════════
# CHAPITRE 3: La Gastronomie Francaise
# ═══════════════════════════════════════════════════
story.append(h1("Chapitre 3 : La Gastronomie Francaise"))
story.append(Spacer(1, 8))

story.append(h2("3.1 L'art culinaire : un patrimoine universel"))
story.append(body(
    "La gastronomie francaise a ete inscrite en 2010 sur la liste representative du "
    "patrimoine culturel immateriel de l'humanite par l'UNESCO, une reconnaissance qui "
    "consacre des siecles de tradition culinaire. Le 'repas gastronomique a la francaise', "
    "tel que defini par l'UNESCO, se caracterise par un rituel structure : l'aperitif, "
    "l'entree, le poisson ou la viande avec ses accompagnements, le fromage, le dessert "
    "et la digestion, le tout accompagne de vins soigneusement selectionnes. Cette structure "
    "n'est pas simplement une succession de plats, mais une experience sociale et culturelle "
    "qui privilegie la convivialite, le respect des saisons et la qualite des ingredients."
))
story.append(body(
    "L'histoire de la gastronomie francaise est jalonnée de figures emblematiques. "
    "Guillaume Tirel, dit Taillevent, ecrivit le premier grand livre de cuisine francaise "
    "au XIVe siecle. Marie-Antoine Careme, au XIXe siecle, codifia les grandes sauces "
    "et eleva la pâtisserie au rang d'art majeur. Auguste Escoffier, au debut du XXe siecle, "
    "modernisa la cuisine francaise et mit en place le systeme de brigade en cuisine qui est "
    "encore utilise dans les restaurants du monde entier. Plus recemment, Paul Bocuse, "
    "figure de la nouvelle cuisine, a revolutionne la gastronomie en privilegiant la "
    "fraisheur des ingredients et la legèrete des preparations. La France compte aujourd'hui "
    "plus de six cents restaurants etablis ouverts, un record mondial absolu."
))

story.append(h2("3.2 Les regions gastronomiques et leurs specialites"))
story.append(body(
    "Chaque region de France possede sa propre identite gastronomique, forgee par la "
    "geographie, le climat et les traditions locales. La Bretagne est celebre pour ses "
    "crepes et galettes, la Provence pour sa ratatouille et son aioli, l'Alsace pour sa "
    "choucroute et son kougelhopf, le Sud-Ouest pour son foie gras et son cassoulet, "
    "et la Bourgogne pour ses escargots et son boeuf bourguignon. Cette diversite est "
    "l'une des richesses les plus appreciees de la culture francaise, car elle temoigne "
    "d'un lien profond entre le territoire, les saisons et l'alimentation."
))
story.append(Spacer(1, 12))
story.append(make_table(
    ["Region", "Specialite Emblematique", "Ingrédient Principal", "Accompagnement"],
    [
        ["Bretagne", "Galette de ble noir", "Sarrasin, oeuf", "Cidre brut"],
        ["Provence", "Ratatouille", "Tomates, aubergines", "Huile d'olive"],
        ["Bourgogne", "Boeuf bourguignon", "Boeuf, vin rouge", "Pommes de terre"],
        ["Sud-Ouest", "Cassoulet", "Haricots, canard", "Vin de Cahors"],
        ["Alsace", "Choucroute garnie", "Chou, porc", "Biere"],
        ["Normandie", "Tripes a la mode de Caen", "Veau, cidre", "Calvados"],
        ["Lyon", "Quenelles de brochet", "Poisson, panure", "Sauce Nantua"],
        ["Corse", "Veau aux olives", "Veau, olives", "Vin corse"],
    ],
    col_ratios=[0.18, 0.28, 0.28, 0.26]
))
story.append(Paragraph("Tableau 2 : Specialites gastronomiques regionales de France", caption_style))
story.append(Spacer(1, 12))

story.append(h2("3.3 Les vins et les fromages : deux piliers de l'excellence"))
story.append(body(
    "La France est le deuxieme producteur de vin au monde, apres l'Italie, mais elle est "
    "incontestablement la reference en matiere de qualite et de diversite. Les vignobles "
    "francais couvrent pres de 750 000 hectares, repartis entre les grandes regions "
    "viticoles : Bordeaux, Bourgogne, Champagne, Rhone, Loire, Alsace, Provence et "
    "Languedoc-Roussillon. Le systeme d'appellation d'origine controlee (AOC), cree en 1935, "
    "garantit l'authenticite et la qualite des vins en limitant la production a des zones "
    "geographiques definies et en imposant des normes rigoureuses de culture et de vinification. "
    "Ce systeme a ete pris en modele par de nombreux pays producteurs a travers le monde."
))
story.append(body(
    "Le fromage, quant a lui, est l'autre pilier de la gastronomie francaise. Le president "
    "Charles de Gaulle aurait un jour demande comment on pouvait gouverner un pays qui compte "
    "plus de trois cents variétés de fromages. Aujourd'hui, la France en produit plus de mille, "
    "dont une cinquantaine beneficient d'une appellation d'origine protegee (AOP). Du Camembert "
    "de Normandie au Roquefort de l'Aveyron, du Comte du Jura au Chevre du Poitou, chaque "
    "fromage raconte l'histoire de son terroir, de ses traditions et de ses producteurs. "
    "La France reste le premier consommateur europeen de fromage, avec environ 26 kilogrammes "
    "par habitant et par an, un chiffre qui temoigne de l'attachement profond des Francais "
    "a ce patrimoine culinaire exceptionnel."
))

# ═══════════════════════════════════════════════════
# CHAPITRE 4: Le Patrimoine Architectural
# ═══════════════════════════════════════════════════
story.append(h1("Chapitre 4 : Le Patrimoine Architectural"))
story.append(Spacer(1, 8))

story.append(h2("4.1 Du roman au gothique : les cathedrales"))
story.append(body(
    "Le patrimoine architectural francais est l'un des plus riches et des plus diversifies "
    "au monde, couvrant plus de deux millénaires d'histoire. L'art roman, qui s'est developpe "
    "entre le Xe et le XIIe siecle, a laisse des chef-d'oeuvres comme l'abbatiale de "
    "Saint-Savin-sur-Gartempe, classée au patrimoine mondial de l'UNESCO pour ses peintures "
    "murales exceptionnelles, ou encore l'eglise Sainte-Foy de Conques, avec son tympan "
    "representant le Jugement dernier. Les eglises romanes se caracterisent par leurs voutes "
    "en berceau, leurs murs epais, leurs petites fenetres et leur atmosphère recueillie "
    "et mysterieuse."
))
story.append(body(
    "L'art gothique, ne a Saint-Denis sous l'impulsion de l'abbe Suger au XIIe siecle, "
    "a revolutionne l'architecture en introduisant l'arc brise, la croisee d'ogives et "
    "les arcs-boutants, permettant d'elever des nefs d'une hauteur vertigineuse et de percer "
    "les murs de vastes roses et de grandes verrieres. La cathedrale Notre-Dame de Paris, "
    "la cathedrale de Chartres avec ses vitraux inimitables, la cathedrale d'Amiens, la "
    "plus grande de France par sa surface, et la cathedrale de Reims, ou furent couronnes "
    "les rois de France, comptent parmi les plus beaux edifices gothiques du monde. La "
    "France possede plus de quatre-vingt-dix cathedrales, chacune temoignant de la ferveur "
    "religieuse et du genie architectural de son epoque."
))

story.append(h2("4.2 Les chateaux de la Loire et la Renaissance"))
story.append(body(
    "La vallee de la Loire, surnommée le Jardin de la France, abrite la plus forte "
    "concentration de chateaux de la Renaissance au monde. Plus de trois cents chateaux "
    "se dressent le long du fleuve royal, temoignant de l'âge d'or de la Renaissance "
    "francaise. Le chateau de Chambord, commandite par Francois Ier, est le plus vaste "
    "des chateaux de la Loire, avec ses quatre-cent-vingt-six pieces et son celebre "
    "escalier a double revolution attribue a Leonardo da Vinci. Le chateau de Chenonceau, "
    "qui enjambe le Cher, est l'un des plus photogéniques, avec ses galeries creusees "
    "dans le lit meme de la rivière."
))
story.append(body(
    "Le chateau d'Amboise fut la residence de Charles VIII et de Francois Ier, tandis que "
    "le chateau de Blois illustre parfaitement la transition entre le gothique et la "
    "Renaissance avec ses quatre facades representant quatre siecles d'architecture differente. "
    "Le chateau de Villandry est renommé pour ses jardins exceptionnels, consideres comme "
    "les plus beaux jardins Renaissance de France. L'ensemble de la vallee de la Loire a "
    "ete inscrit au patrimoine mondial de l'UNESCO en 2000, recompensant un paysage culturel "
    "unique ou l'architecture, les jardins et le paysage naturel s'harmonisent depuis des "
    "siecles. Ces chateaux attirent chaque annee plusieurs millions de visiteurs du monde "
    "entier, contribuant de maniere significative au tourisme culturel francais."
))

story.append(h2("4.3 Le patrimoine classique et les grands monuments parisiens"))
story.append(body(
    "L'architecture classique francaise, developpee aux XVIIe et XVIIIe siecles, a produit "
    "certains des monuments les plus celebres du monde. Le chateau de Versailles, "
    "transforme par Louis XIV a partir de 1661, est le symbole absolu de la grandeur "
    "monarchique francaise. Ses salons, dont la celebre Galerie des Glaces mesure soixante-treize "
    "metres de long, ses jardins a la francaise et son opera royal attirent plus de dix "
    "millions de visiteurs par an, ce qui en fait le monument le plus visite de France. "
    "Le Louvre, initialement forteresse medievale puis palais royal, est devenu le plus "
    "grand musee du monde, abritant plus de 380 000 oeuvres dont la Joconde de Leonardo "
    "da Vinci et la Venus de Milo."
))
story.append(body(
    "A Paris, le XVIIIe et le XIXe siecle ont vu la construction de monuments iconiques "
    "comme le Pantheon, l'Arc de Triomphe, l'Opera Garnier et la Tour Eiffel. Edifiee pour "
    "l'Exposition universelle de 1889 par Gustave Eiffel, la Tour Eiffel, haute de trois "
    "cent trente metres, est devenue le symbole universel de la France et de Paris. "
    "L'Haussmannisation, sous le Second Empire, a transforme la capitale en y creant de "
    "larges boulevards, des immeubles harmonieux et des places monumentales qui definissent "
    "encore aujourd'hui l'image de Paris dans le monde entier. La France compte plus de "
    "quarante-neuf sites inscrits au patrimoine mondial de l'UNESCO, ce qui la place au "
    "quatrieme rang mondial, apres l'Italie, la Chine et l'Allemagne."
))

# ═══════════════════════════════════════════════════
# CHAPITRE 5: La Litterature et la Philosophie
# ═══════════════════════════════════════════════════
story.append(h1("Chapitre 5 : La Litterature et la Philosophie"))
story.append(Spacer(1, 8))

story.append(h2("5.1 Les grandes figures de la litterature francaise"))
story.append(body(
    "La litterature francaise est l'une des plus riches et des plus influentes au monde, "
    "ayant produit des oeuvres qui ont faconne la pensee, le langage et l'imaginaire "
    "de l'humanite entière. Des Chansons de geste du Moyen Age, comme la Chanson de Roland, "
    "aux romans contemporains de Marie Ndiaye ou de Michel Houellebecq, en passant par "
    "les chef-d'oeuvres de Moliere, Racine, Victor Hugo, Gustave Flaubert, Marcel Proust "
    "et Albert Camus, la litterature francaise a constamment reinvente les formes et les "
    "genres litteraires. La France est le pays au monde qui compte le plus de prix Nobel "
    "de litterature, avec seize laureats, dont les plus recents sont Patrick Modiano en "
    "2014 et Annie Ernaux en 2022."
))
story.append(body(
    "Le XVIIe siecle, le siecle de Louis XIV, est souvent considere comme le siecle d'or "
    "de la litterature francaise. Moliere, avec Le Tartuffe, Le Misanthrope et L'Avare, "
    "a porte la comedie a un niveau de perfection inegale, utilisant le rire pour critiquer "
    "les travers de la societe de son temps. Jean Racine a eleve la tragedie a des sommets "
    "de passion et de beaute avec Phedre et Andromaque, tandis que La Fontaine a renouvele "
    "la fable en lui donnant une profondeur morale et philosophique exceptionnelle. "
    "Au XIXe siecle, Victor Hugo a domine la scene litteraire avec des romans comme Les "
    "Miserables et Notre-Dame de Paris, ainsi qu'avec son theatre et sa poesie. Gustave "
    "Flaubert, avec Madame Bovary, a revolutionne le roman realiste par son attention "
    "obsessionnelle au detail et sa prose parfaitement ciselée."
))

story.append(h2("5.2 Le Siecle des Lumieres et l'idee de liberte"))
story.append(body(
    "Le Siecle des Lumieres, qui s'etend sur la plus grande partie du XVIIIe siecle, "
    "constitue l'un des moments les plus intenses et les plus feconds de l'histoire "
    "intellectuelle de l'humanite. La France en fut le coeur battant, avec des philosophes "
    "comme Voltaire, Jean-Jacques Rousseau, Montesquieu, Denis Diderot et les encyclopedistes. "
    "Voltaire, de son vrai nom Francois-Marie Arouet, fut le champion de la tolerance "
    "religieuse et de la liberte d'expression. Ses ouvrages, comme les Lettres philosophiques "
    "et Candide, denonçaient l'intolerance, le fanatisme et l'abus de pouvoir avec une "
    "ironie mordante qui fit de lui l'ecrivain le plus lu de son epoque en Europe."
))
story.append(body(
    "Montesquieu, dans De l'esprit des lois, posa les fondements de la separation des "
    "pouvoirs, un principe qui allait inspirer les constitutions democratiques du monde "
    "entier, notamment celle des Etats-Unis d'Amerique. Jean-Jacques Rousseau, avec Du "
    "contrat social et L'Emile, theorisa la souverainete populaire et l'education naturelle, "
    "exercant une influence considerable sur la Revolution francaise et sur la pensee "
    "politique moderne. L'Encyclopedie, dirigee par Diderot et d'Alembert, rassembla "
    "les connaissances de l'epoque en trente-cinq volumes, promouvant l'esprit critique "
    "et la diffusion du savoir. Cet immense chantier intellectuel fut le symbole d'une "
    "epoque convaincue que la raison pouvait liberer l'humanite de l'ignorance et de "
    "la superstition."
))

story.append(h2("5.3 L'existentialisme et la pensee contemporaine"))
story.append(body(
    "Le XXe siecle a ete marque par l'emergence de l'existentialisme, un courant "
    "philosophique qui a eu un retentissement mondial. Jean-Paul Sartre, avec L'Etre et "
    "le Neant et La Nausee, a developpe une philosophie centree sur la liberte absolue "
    "de l'individu, la responsabilite face au choix et l'angoisse de la condition humaine. "
    "Sa compagne Simone de Beauvoir, dans Le Deuxieme Sexe, a pose les fondements du "
    "feminisme philosophique moderne, demontrant que 'on ne nait pas femme, on le devient'. "
    "Albert Camus, bien qu'il ait rejette le label d'existentialiste, a explore les themes "
    "de l'absurde et de la revolte dans L'Etranger et La Peste, oeuvres qui resonnent "
    "encore profondement avec les questionnements contemporains."
))
story.append(body(
    "Au-dela de l'existentialisme, la pensee francaise du XXe siecle a ete enrichie par "
    "des figures majeures comme Michel Foucault, qui a revolutionne l'histoire des idees "
    "en analysant les rapports entre pouvoir et savoir, Jacques Derrida, fondateur de la "
    "deconstruction, et Gilles Deleuze, qui a explore les concepts de difference et de "
    "devenir. Plus recemment, des philosophes comme Edgar Morin, pere de la pensee complexe, "
    "et Pierre Rosanvallon, historien de la democratie, continuent d'enrichir le debat "
    "intellectuel francais. La France reste l'un des rares pays au monde ou la philosophie "
    "occupe une place centrale dans le systeme educatif, le baccaleaureat de philosophie "
    "etant un rite de passage pour tous les lyceens."
))

# ═══════════════════════════════════════════════════
# CHAPITRE 6: La Musique et les Arts du Spectacle
# ═══════════════════════════════════════════════════
story.append(h1("Chapitre 6 : La Musique et les Arts du Spectacle"))
story.append(Spacer(1, 8))

story.append(h2("6.1 De la musique classique a l'opera"))
story.append(body(
    "La France a joue un role fondamental dans l'histoire de la musique classique "
    "occidentale. Des compositeurs du Moyen Age comme Guillaume de Machaut, considere "
    "comme l'un des pères de la polyphonie, aux maitres du XXe siecle comme Claude Debussy "
    "et Maurice Ravel, la musique francaise s'est constamment renouvelee tout en "
    "conservant une identite sonore reconnaissable entre toutes. La musique francaise se "
    "distingue par sa sensualite, son sens de la couleur orchestrale et sa recherche "
    "permanente de l'elegance et de la nuance. Hector Berlioz, avec sa Symphonie "
    "fantastique, revolutionna l'orchestration, tandis que Cesar Franck et Gabriel Faure "
    "developperent un style lyrique et profondement expressif qui influence encore les "
    "compositeurs contemporains."
))
story.append(body(
    "L'Opera de Paris, fonde sous Louis XIV en 1669, est l'une des institutions "
    "lyriques les plus prestigieuses au monde. Son repertoire s'etend de la tragedie "
    "lyrique de Jean-Baptiste Lully et de Jean-Philippe Rameau aux grands operas de "
    "Charles Gounod, Georges Bizet et Jules Massenet. Carmen de Bizet, cree en 1875, "
    "est l'un des operas les plus joues au monde, avec ses melodies inoubliables et sa "
    "heroine passionnee. L'Opera Bastille, inauguré en 1989, et le Palais Garnier, chef-d'oeuvre "
    "de l'architecture du Second Empire, forment l'actuel Opera national de Paris. La France "
    "compte egalement des festivals lyriques de renommee internationale, comme le Festival "
    "d'Aix-en-Provence, le Festival de Radio France a Montpellier et les Chorégies d'Orange, "
    "qui attiren chaque ete des melomanes du monde entier."
))

story.append(h2("6.2 La chanson francaise : la poesie de la rue"))
story.append(body(
    "La chanson francaise occupe une place unique dans le paysage culturel hexagonal. "
    "Bien plus qu'un simple divertissement, elle est une forme de poesie populaire qui "
    "a donne une voix aux emotions, aux revendications et aux reves de generations de "
    "Francais. Edith Piaf, la 'mome Piaf', reste l'icone absolue de la chanson francaise, "
    "avec des titres comme La Vie en rose, Non, je ne regrette rien et Hymne a l'amour "
    "qui font partie du patrimoine musical mondial. Sa voix, a la fois puissante et "
    "fragile, a su capter l'essence de la souffrance et de l'espoir humains."
))
story.append(body(
    "Les annees 1960 et 1970 ont vu l'eclosion du movement yeye, avec Sylvie Vartan, "
    "Francoise Hardy et France Gall, puis l'engagement politique de la chanson a travers "
    "des artistes comme Georges Brassens, Jacques Brel et Leo Ferre. Brassens, avec des "
    "chansons comme Les Copains d'abord et La Mauvaise Reputation, a su allier la "
    "poesie subversive a la melodie legere. Jacques Brel, bien que Belge, a ete adopte "
    "par la France comme l'un de ses plus grands poetes-chanteurs, avec Ne me quitte pas "
    "et Amsterdam. Aujourd'hui, des artistes comme Stromae, Christine and the Queens, "
    "Aya Nakamura et PNL continuent de reinventer la chanson francaise, la melant au "
    "rap, a la musique electronique et aux influences du monde entier, demontrant que "
    "ce genre reste vivant et en constante evolution."
))

story.append(h2("6.3 Le cinema : la septieme art et la Nouvelle Vague"))
story.append(body(
    "La France est le berceau du cinema, inventé par les freres Auguste et Louis Lumiere "
    "en 1895. Leur premiere projection publique, le 28 decembre 1895 au Grand Cafe de "
    "Paris, marqua la naissance d'un art qui allait transformer le monde. Des les premieres "
    "decennies du cinema, des pionniers comme Georges Melies, avec Le Voyage dans la Lune "
    "en 1902, ont explore les possibilites narratives et visuelles du nouveau medium. "
    "Les freres Lumiere eux-memes ont tourne plus de mille cinq cents films, documentant "
    "la vie quotidienne et les paysages du monde entier avec une curiosite et une sensibilite "
    "remarquables."
))
story.append(body(
    "La Nouvelle Vague, mouvement cinematographique ne a la fin des annees 1950, a "
    "revolutionne le langage cinématographique mondial. Sous l'impulsion de critiques "
    "des Cahiers du cinema comme Jean-Luc Godard, Francois Truffaut, Eric Rohmer et "
    "Claude Chabrol, la Nouvelle Vague bouscula les conventions du cinema classique en "
    "privilegiant la mise en scene personnelle, le tournage en exterieur, le dialogue "
    "improvise et l'utilisation innovante de la camera. Les Quatre Cents Coups de Truffaut, "
    "A bout de souffle de Godard et Les Cousins de Chabrol comptent parmi les films les "
    "plus influents de l'histoire du cinema. La France reste aujourd'hui le premier "
    "producteur de films en Europe et le troisieme au monde, avec environ deux cent "
    "cinquante longs metrages produits chaque annee."
))

# ═══════════════════════════════════════════════════
# CHAPITRE 7: La France Moderne et l'Avenir
# ═══════════════════════════════════════════════════
story.append(h1("Chapitre 7 : La France Moderne et l'Avenir"))
story.append(Spacer(1, 8))

story.append(h2("7.1 La Republique et ses institutions"))
story.append(body(
    "La Cinquieme Republique, fondee en 1958 sous l'impulsion du general de Gaulle, "
    "est le regime politique actuel de la France. Sa constitution, toujours en vigueur "
    "bien qu'elle ait ete modifiee a de nombreuses reprises, etablit un regime semi-presidentiel "
    "qui equilibre les pouvoirs entre un president de la Republique, elu au suffrage "
    "universel direct pour un mandat de cinq ans, et un Premier ministre responsable "
    "devant le Parlement. Le Parlement francais se compose de deux chambres : l'Assemblee "
    "nationale, elue au suffrage universel direct, et le Senat, elu au suffrage indirect "
    "par les grands electeurs. Ce systeme institutionnel a fait preuve d'une remarquable "
    "stabilite, la Cinquieme Republique etant le regime le plus durable de l'histoire "
    "republicaine francaise."
))
story.append(body(
    "La France est un Etat unitaire profondement decentralise depuis les lois de "
    "decentralisation de 1982, initiatees par le president Francois Mitterrand. Le "
    "territoire francais est divise en dix-huit regions, dont treize en metropole et "
    "cinq d'outre-mer, cent un departements et plus de trente-cinq mille communes. "
    "Les collectivites territoriales disposent de competences propres en matiere "
    "d'amenagement du territoire, d'education, de transport et de developpement economique. "
    "L'outre-mer francais, avec la Guadeloupe, la Martinique, la Reunion, la Guyane, "
    "Mayotte, la Nouvelle-Caledonie, la Polynesie francaise et d'autres territoires, "
    "confere a la France la deuxieme zone economique exclusive au monde, etendue sur "
    "tous les oceans, representant un atout strategique considerable."
))

story.append(h2("7.2 La France dans le monde : diplomatie et influence"))
story.append(body(
    "La France est l'une des puissances mondiales les plus influentes, membre permanent "
    "du Conseil de securite des Nations Unies, membre fondateur de l'Union europeenne, "
    "de l'OTAN et du G7. Sa diplomatie, longtemps animee par la notion de 'grandeur' "
    "heritee du gaullisme, vise a promouvoir un monde multipolaire, le multilateralisme "
    "et le respect du droit international. Paris, avec ses quelque cent cinquante ambassades "
    "et consulats, possede le troisieme reseau diplomatique au monde, derriere les "
    "Etats-Unis et la Chine. La Francophonie, organisation internationale de pays "
    "francophones, rassemble plus de trois cents millions de locuteurs sur les cinq "
    "continents, faisant du francais la cinquieme langue la plus parlee au monde."
))
story.append(body(
    "Sur le plan economique, la France est la septieme puissance economique mondiale "
    "et la troisieme d'Europe, avec un produit interieur brut depassant trois billions "
    "de dollars. L'economie francaise repose sur un secteur tertiaire dominant, mais "
    "egalement sur une industrie de pointe dans les secteurs de l'aeronautique, avec "
    "Airbus, de l'automobile, avec Renault et Stellantis, du luxe, avec LVMH et "
    "Kering, et du numerique, avec des entreprises comme Criteo et OVHcloud. Le "
    "secteur du tourisme, avec pres de quatre-vingt-dix millions de visiteurs "
    "internationaux par an avant la crise sanitaire, fait de la France la premiere "
    "destination touristique mondiale, un rang qu'elle a retrouve rapidement apres "
    "la pandemie. Ce tourisme repose en grande partie sur le patrimoine culturel, "
    "la gastronomie, la mode et la diversite des paysages francais."
))

story.append(h2("7.3 Defis contemporains et perspectives d'avenir"))
story.append(body(
    "La France contemporaine fait face a de nombreux defis qui testeront sa resilience "
    "et sa capacite d'innovation dans les decennies a venir. Le changement climatique "
    "constitue sans doute le defi le plus pressant. La France s'est engagee a atteindre "
    "la neutralite carbone d'ici 2050, conformement a l'Accord de Paris signe en 2015 "
    "sous l'impulsion du president Francois Hollande. La transition energetique implique "
    "une transformation profonde du modele energetique francais, traditionnellement "
    "fonde sur le nucleaire civil qui fournit environ soixante-dix pour cent de "
    "l'electricite du pays. Le developpement des energies renouvelables, notamment "
    "l'eolien en mer et le solaire, l'electrification des transports et la renovation "
    "thermique des batiments sont autant de chantiers majeurs en cours."
))
story.append(body(
    "Sur le plan social, la France doit relever le defi du vieillissement de sa population "
    "et de la transformation du marche du travail. Le systeme de protection sociale, l'un "
    "des plus generieux au monde, repose sur un modele solidariste qui inclut la securite "
    "sociale, l'assurance chomage, les retraites et la famille. Ce modele, herite du "
    "Conseil national de la Resistance et construit progressivement depuis la Liberation "
    "en 1945, est aujourd'hui confronte a des tensions budgetaires et demographiques "
    "considerables. La reforme des retraites, la lutte contre le chomage et l'insertion "
    "des jeunes figurent parmi les priorites gouvernementales."
))
story.append(body(
    "Malgre ces defis, la France dispose d'atouts considerables pour affronter l'avenir. "
    "Son systeme educatif, bien qu'imparfait, forme des ingenieurs, des chercheurs et "
    "des créateurs de talent reconnus mondialement. Ses universites et grandes ecoles "
    "attirent des etudiants du monde entier. La recherche francaise, dans des domaines "
    "comme les mathematiques, la physique, la medecine et les sciences humaines, figure "
    "parmi les meilleures au monde, comme en temoignent les nombreuses medailles Fields "
    "et prix Nobel attribues a des chercheurs francais. L'avenir de la France se joue "
    "egalement dans sa capacite a reinventer son modele social, a integrer sa diversite "
    "croissante et a maintenir son rang de puissance culturelle dans un monde de plus en "
    "plus globalise et concurrentiel. L'identite francaise, forgée par plus de deux "
    "mille ans d'histoire, repose sur des valeurs universelles de liberte, d'egalite "
    "et de fraternite qui continuent d'inspirer les peuples du monde entier."
))

# ── Build document ──
doc = TocDocTemplate(
    OUTPUT, pagesize=A4,
    leftMargin=LEFT_M, rightMargin=RIGHT_M,
    topMargin=TOP_M, bottomMargin=BOTTOM_M,
    title="L'Essentiel de la France: Histoire, Culture et Patrimoine",
    author='Z.ai',
    creator='Z.ai',
    subject='Document complet sur la civilisation francaise en sept chapitres'
)
doc.multiBuild(story, onLaterPages=header_footer, onFirstPage=header_footer)
print(f"Body PDF generated: {OUTPUT}")