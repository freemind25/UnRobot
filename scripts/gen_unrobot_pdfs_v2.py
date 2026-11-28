#!/usr/bin/env python3
"""Generate 3 UnRobot PDFs from uploaded markdown content."""

import os, sys, hashlib, textwrap
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm, cm
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_JUSTIFY, TA_RIGHT
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
    PageBreak, KeepTogether, HRFlowable, Image
)
from reportlab.platypus.tableofcontents import TableOfContents
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase.pdfmetrics import registerFontFamily
from reportlab.pdfgen import canvas
from pypdf import PdfReader, PdfWriter

# ─── Paths ───
FONT_DIR = '/usr/share/fonts'
OUT_DIR = '/home/z/my-project/download'
UPLOAD_DIR = '/home/z/my-project/upload'

# ─── Register Fonts ───
pdfmetrics.registerFont(TTFont('FreeSerif', f'{FONT_DIR}/truetype/freefont/FreeSerif.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerifB', f'{FONT_DIR}/truetype/freefont/FreeSerifBold.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerifI', f'{FONT_DIR}/truetype/freefont/FreeSerifItalic.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerifBI', f'{FONT_DIR}/truetype/freefont/FreeSerifBoldItalic.ttf'))
pdfmetrics.registerFont(TTFont('FreeSans', f'{FONT_DIR}/truetype/freefont/FreeSans.ttf'))
pdfmetrics.registerFont(TTFont('FreeSansB', f'{FONT_DIR}/truetype/freefont/FreeSansBold.ttf'))
pdfmetrics.registerFont(TTFont('FreeSansI', f'{FONT_DIR}/truetype/freefont/FreeSansOblique.ttf'))
pdfmetrics.registerFont(TTFont('FreeMono', f'{FONT_DIR}/truetype/freefont/FreeMono.ttf'))
registerFontFamily('FreeSerif', normal='FreeSerif', bold='FreeSerifB', italic='FreeSerifI', boldItalic='FreeSerifBI')
registerFontFamily('FreeSans', normal='FreeSans', bold='FreeSansB', italic='FreeSansI')

# ━━ Cascade Palette (UnRobot - seed 42) ━━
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

# ─── Styles ───
styles = getSampleStyleSheet()

s_title = ParagraphStyle('s_title', fontName='FreeSansB', fontSize=22, leading=28, textColor=HEADER_FILL, spaceAfter=12, spaceBefore=24)
s_h1 = ParagraphStyle('s_h1', fontName='FreeSansB', fontSize=16, leading=22, textColor=HEADER_FILL, spaceAfter=10, spaceBefore=20)
s_h2 = ParagraphStyle('s_h2', fontName='FreeSansB', fontSize=13, leading=18, textColor=ICON, spaceAfter=8, spaceBefore=14)
s_h3 = ParagraphStyle('s_h3', fontName='FreeSansB', fontSize=11, leading=15, textColor=HEADER_FILL, spaceAfter=6, spaceBefore=10)
s_body = ParagraphStyle('s_body', fontName='FreeSerif', fontSize=10.5, leading=16, textColor=TEXT_PRIMARY, alignment=TA_JUSTIFY, spaceAfter=8)
s_body_indent = ParagraphStyle('s_body_indent', parent=s_body, leftIndent=18)
s_bullet = ParagraphStyle('s_bullet', parent=s_body, leftIndent=24, bulletIndent=12, spaceAfter=4)
s_table_header = ParagraphStyle('s_table_header', fontName='FreeSansB', fontSize=9, leading=12, textColor=colors.white, alignment=TA_CENTER)
s_table_cell = ParagraphStyle('s_table_cell', fontName='FreeSerif', fontSize=9, leading=13, textColor=TEXT_PRIMARY)
s_table_cell_c = ParagraphStyle('s_table_cell_c', fontName='FreeSerif', fontSize=9, leading=13, textColor=TEXT_PRIMARY, alignment=TA_CENTER)
s_footer = ParagraphStyle('s_footer', fontName='FreeSans', fontSize=7.5, leading=10, textColor=TEXT_MUTED, alignment=TA_CENTER)
s_meta = ParagraphStyle('s_meta', fontName='FreeSans', fontSize=9, leading=12, textColor=TEXT_MUTED)

# ─── TOC Styles ───
toc_level0 = ParagraphStyle('toc0', fontName='FreeSansB', fontSize=11, leading=18, leftIndent=0, textColor=TEXT_PRIMARY)
toc_level1 = ParagraphStyle('toc1', fontName='FreeSerif', fontSize=10, leading=16, leftIndent=20, textColor=TEXT_MUTED)

# ─── TocDocTemplate ───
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
    avail = A4[0] - 60*mm
    if col_widths is None:
        n = len(headers)
        col_widths = [avail / n] * n
    header_row = [Paragraph(h, s_table_header) for h in headers]
    data = [header_row]
    for row in rows:
        data.append([Paragraph(str(c), s_table_cell) for c in row])
    t = Table(data, colWidths=col_widths, repeatRows=1)
    style_cmds = [
        ('BACKGROUND', (0, 0), (-1, 0), HEADER_FILL),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('FONTNAME', (0, 0), (-1, 0), 'FreeSansB'),
        ('FONTSIZE', (0, 0), (-1, 0), 9),
        ('ALIGN', (0, 0), (-1, 0), 'CENTER'),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('TOPPADDING', (0, 0), (-1, -1), 5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
        ('LEFTPADDING', (0, 0), (-1, -1), 6),
        ('RIGHTPADDING', (0, 0), (-1, -1), 6),
        ('GRID', (0, 0), (-1, -1), 0.5, BORDER),
    ]
    for i in range(1, len(data)):
        if i % 2 == 0:
            style_cmds.append(('BACKGROUND', (0, i), (-1, i), TABLE_STRIPE))
    t.setStyle(TableStyle(style_cmds))
    return t

def footer_handler(canvas_obj, doc):
    canvas_obj.saveState()
    canvas_obj.setFont('FreeSans', 7.5)
    canvas_obj.setFillColor(TEXT_MUTED)
    canvas_obj.drawString(A4[0] - 90*mm, 12*mm, 'UnRobot')
    canvas_obj.drawRightString(A4[0] - 25*mm, 12*mm, f'Page {doc.page}')
    # Top accent line
    canvas_obj.setStrokeColor(ACCENT)
    canvas_obj.setLineWidth(0.5)
    canvas_obj.line(25*mm, A4[1] - 15*mm, A4[0] - 25*mm, A4[1] - 15*mm)
    canvas_obj.restoreState()

# ─── Cover Generator (Template 01 - HUD) ───
def draw_cover_pdf(pdf_path, title, subtitle, summary, date_text):
    """Draw cover page using pure ReportLab canvas (Template 01 HUD style)."""
    W, H = A4
    c = canvas.Canvas(pdf_path, pagesize=A4)
    U = W * 0.05
    
    # Layer 0: Background
    c.setFillColor(PAGE_BG)
    c.rect(0, 0, W, H, fill=1, stroke=0)
    
    # Layer 1: Grid pattern (very subtle)
    c.setStrokeColor(HEADER_FILL)
    c.setLineWidth(0.3)
    c.saveState()
    # Set opacity via alpha
    grid_spacing = 50
    for x in range(0, int(W), grid_spacing):
        c.setStrokeAlpha(0.04)
        c.line(x, 0, x, H)
    for y in range(0, int(H), grid_spacing):
        c.setStrokeAlpha(0.04)
        c.line(0, y, W, y)
    c.restoreState()
    
    # Accent block (bottom right)
    c.saveState()
    c.setFillColor(COVER_BLOCK)
    c.setFillAlpha(0.12)
    block_w = W * 0.25
    block_h = H * 0.35
    c.rect(W - block_w, 0, block_w, block_h, fill=1, stroke=0)
    c.restoreState()
    
    # Layer 2: Anchor line (thick vertical)
    anchor_x = W * 0.12
    c.setStrokeColor(HEADER_FILL)
    c.setLineWidth(6)
    c.line(anchor_x, H * 0.1, anchor_x, H * 0.9)
    
    # Top accent line
    c.setStrokeColor(ACCENT)
    c.setLineWidth(1.5)
    c.line(25*mm, H - 15*mm, W - 25*mm, H - 15*mm)
    
    # Layer 3: Text content
    text_x = anchor_x + 30
    
    # A - Kicker (subtitle type)
    c.setFont('FreeSans', 11)
    c.setFillColor(TEXT_MUTED)
    c.drawString(text_x, H * 0.85, subtitle.upper())
    
    # B - Hero Title
    c.setFont('FreeSansB', 42)
    c.setFillColor(TEXT_PRIMARY)
    c.drawString(text_x, H * 0.70, title)
    
    # C - Summary (wrapped)
    c.setFont('FreeSerif', 11)
    c.setFillColor(TEXT_PRIMARY)
    # Set opacity for summary
    c.saveState()
    c.setFillAlpha(0.7)
    max_w = W * 0.6
    lines = []
    words = summary.split()
    current_line = ''
    for word in words:
        test = current_line + (' ' if current_line else '') + word
        if c.stringWidth(test, 'FreeSerif', 11) < max_w:
            current_line = test
        else:
            lines.append(current_line)
            current_line = word
    if current_line:
        lines.append(current_line)
    y_summary = H * 0.55
    for line in lines[:4]:
        c.drawString(text_x, y_summary, line)
        y_summary -= 17
    c.restoreState()
    
    # D - Meta/Date
    c.setFont('FreeSans', 10)
    c.setFillColor(TEXT_MUTED)
    c.drawString(text_x, H * 0.22, date_text)
    
    # Footer
    c.setFont('FreeSans', 8)
    c.setFillColor(TEXT_MUTED)
    c.saveState()
    c.setFillAlpha(0.4)
    c.drawString(text_x, 50, 'UnRobot  -  Linguistic Intelligence Platform')
    c.restoreState()
    
    c.save()

def merge_cover_body(cover_pdf, body_pdf, output_pdf):
    """Merge cover + body PDFs."""
    reader_cover = PdfReader(cover_pdf)
    reader_body = PdfReader(body_pdf)
    writer = PdfWriter()
    for page in reader_cover.pages:
        writer.add_page(page)
    for page in reader_body.pages:
        writer.add_page(page)
    with open(output_pdf, 'wb') as f:
        writer.write(f)

def add_metadata(pdf_path, title, author='UnRobot'):
    """Add PDF metadata."""
    from pypdf import PdfReader, PdfWriter
    reader = PdfReader(pdf_path)
    writer = PdfWriter()
    writer.clone_reader_document_root(reader)
    for page in reader.pages:
        writer.add_page(page)
    writer.add_metadata({
        '/Title': title,
        '/Author': author,
        '/Creator': 'UnRobot Document System',
        '/Subject': title,
    })
    with open(pdf_path, 'wb') as f:
        writer.write(f)


# ════════════════════════════════════════════════════════════════
#  DOCUMENT 1: RAPPORT DE PRESENTATION
# ════════════════════════════════════════════════════════════════

def build_presentation(output_path):
    story = []

    # TOC
    toc = TableOfContents()
    toc.levelStyles = [toc_level0, toc_level1]
    story.append(toc)
    story.append(PageBreak())

    # ── Section 1: Introduction ──
    story.append(add_heading('1. Introduction et Proposition de Valeur', s_h1, 0))

    story.append(Paragraph(
        "UnRobot se positionne comme une plateforme d'intelligence linguistique personnelle (Personal Linguistic Intelligence - PLI). "
        "Contrairement aux solutions actuelles qui se limitent a la simple detection de textes generes par intelligence artificielle, "
        "UnRobot ambitionne de devenir un veritable laboratoire d'identite linguistique. Sa proposition de valeur fondamentale reside dans "
        "sa capacite a decouvrir, mesurer, expliquer, proteger et ameliorer l'identite d'ecriture unique de chaque utilisateur.",
        s_body))

    story.append(Paragraph(
        "L'application repose sur une architecture de traitement integralement locale (100% local), garantissant que les donnees textuelles "
        "et les empreintes linguistiques ne quittent jamais l'appareil de l'utilisateur. Cette approche assure une confidentialite totale, "
        "un atout majeur dans le paysage actuel domine par des solutions cloud opaques. Dans un contexte ou les preoccupations de vie privee "
        "sont croissantes, tant chez les particuliers que dans les organisations, UnRobot offre une reponse concrete et technique au probleme "
        "de la souverainete des donnees linguistiques.",
        s_body))

    story.append(Paragraph(
        "Le marche des outils de detection d'IA est aujourd'hui domine par des solutions SaaS cloud telles que GPTZero, Originality.ai et "
        "Copyleaks. Ces outils, bien qu'utiles, imposent l'envoi du texte vers des serveurs externes, posant des problemes de confidentialite "
        "irreversibles pour les documents sensibles. UnRobot inverse ce paradigme en executant l'integralite de son moteur d'analyse directement "
        "dans le navigateur, grace a des technologies WebAssembly et ONNX Runtime Web, sans aucun appel reseau.",
        s_body))

    # ── Section 2: Architecture LIC ──
    story.append(add_heading('2. Architecture et Fonctionnalites du Moteur LIC', s_h1, 0))

    story.append(Paragraph(
        "Le coeur technologique d'UnRobot est son Linguistic Intelligence Core (LIC). Ce moteur d'analyse repose sur 20 modules independants "
        "qui evaluent les differentes dimensions stylistiques d'un texte. L'architecture modulaire permet d'isoler et de mesurer precisement "
        "chaque caracteristique de l'ecriture, depuis la regularite des longueurs de phrases (burstiness) jusqu'a la richesse lexicale (TTR, "
        "hapax) et la densite des transitions logiques. Chaque module produit un score individuel qui alimente un score composite global.",
        s_body))

    avail = A4[0] - 60*mm
    t = make_table(
        ['Categorie de Module', 'Fonctionnalites Cles'],
        [
            ['Analyse Linguistique', 'Evaluation de la perfection, de la voix passive, de la perplexite, et de l\'entropie.'],
            ['Detection de Patterns IA', 'Identification des structures repetitives, du vocabulaire generique et des paraphrases automatisees.'],
            ['Observation et Evolution', 'Suivi de la stabilite du style, mesure de la confiance identitaire et detection de la derive stylistique.'],
        ],
        [avail*0.3, avail*0.7]
    )
    story.append(t)
    story.append(Spacer(1, 8))

    # Chart: LIC Module Weights
    _charts_dir = '/home/z/my-project/upload/charts'
    _avail_w = A4[0] - 50*mm
    story.append(Image(os.path.join(_charts_dir, 'lic_weights.png'), width=_avail_w, height=_avail_w*0.75))
    story.append(Spacer(1, 8))

    story.append(Paragraph(
        "Le graphique ci-dessus illustre la repartition des poids des 15 modules composites qui composent le score global. "
        "La perplexite (0.14) et la burstiness (0.13) sont les contributeurs les plus importants, refletant le fait que la "
        "regularite statistique et l'uniformite des longueurs de phrases sont les indicateurs les plus fiables de l'origine IA. "
        "Cette repartition a ete calibree sur des corpus de reference et peut etre ajustee selon les modes d'analyse "
        "(academique, creatif, journalistique, technique) via le moteur LKE.",
        s_body))

    story.append(Paragraph(
        "L'interface utilisateur est structuree autour de cinq pages principales offrant une experience complete et coherente. "
        "La page Analyse fournit un score composite detaille via le LIC, accompagne d'une checklist pre-envoi et d'un mode Recherche "
        "pour des ponderations academiques. La page Intelligence propose des outils d'humanisation avec un controle precis du ton et de "
        "l'intensite, couples a des profils d'auteur et un coach d'ecriture.",
        s_body))

    story.append(Paragraph(
        "La page Forensics deploie des analyses approfondies incluant une timeline phrase par phrase, une simulation de detection "
        "multi-outils et une heatmap de l'humanisation. La page Labs offre un tableau de bord d'apprentissage pour suivre la progression "
        "linguistique et analyser l'historique des analyses. Enfin, la page Innovation herberge les bancs d'essai, les experiences A/B "
        "et la gestion des Knowledge Packs.",
        s_body))

    # Chart: Architecture 3 Pillars
    story.append(Image(os.path.join(_charts_dir, 'architecture_3pillars.png'), width=_avail_w, height=_avail_w*0.61))
    story.append(Spacer(1, 6))

    story.append(Paragraph(
        "L'architecture d'UnRobot repose sur trois piliers technologiques complementaires. Le LIC (Linguistic Intelligence Core) "
        "constitue le moteur d'analyse avec ses 29 modules, le systeme de patterns et le moteur forensique. Le LKE (Linguistic "
        "Knowledge Engine) fournit la base de connaissances avec les modes de ponderation, les packs de connaissances et le mode "
        "recherche. Enfin, le PLI (Personal Linguistic Intelligence) gerer l'identite linguistique personnelle avec le fingerprint "
        "6D, le moteur d'evolution et l'analyse de la derive de signature.",
        s_body))

    # Chart: Pipeline
    story.append(Image(os.path.join(_charts_dir, 'pipeline_flow.png'), width=_avail_w, height=_avail_w*0.50))
    story.append(Spacer(1, 6))

    story.append(Paragraph(
        "Le pipeline de traitement illustre le flux complet depuis la saisie du texte jusqu'au rendu dans l'interface. "
        "Chaque etape est deterministe et locale : les 29 modules LIC produisent des scores individuels, le Pattern Engine "
        "ajoute des points de pattern, puis le score composite est calcule selon la formule Somme(score_i x poids_i) + points_pattern. "
        "Les resultats sont enrichis par le detecteur d'humanisation et le moteur forensique avant d'etre consolides et affiches.",
        s_body))

    # Chart: Score Thresholds
    story.append(Image(os.path.join(_charts_dir, 'score_thresholds.png'), width=_avail_w, height=_avail_w*0.44))
    story.append(Spacer(1, 6))

    # ── Section 3: Fonctions Avancees ──
    story.append(add_heading('3. Fonctions Avancees et Differentiation', s_h1, 0))

    story.append(add_heading('3.1. Style Distance et Consistency Lab', s_h2, 1))
    story.append(Paragraph(
        "L'outil permet de comparer deux textes via leurs empreintes stylistiques (similarite cosinus, distance euclidienne) et d'analyser "
        "la coherence stylistique interne d'un meme document. Cela permet de detecter des variations soudaines, comme l'intervention d'un "
        "redacteur tiers (ghostwriter) ou l'impact d'une humanisation. Le Consistency Lab est particulierement utile dans les contextes "
        "academiques et juridiques ou l'authenticite d'un document peut etre contestee.",
        s_body))

    story.append(add_heading('3.2. Writing Coach et Goal Profiles', s_h2, 1))
    story.append(Paragraph(
        "Sans recourir a des modeles de langage (LLM) externes, le Writing Coach propose des suggestions d'amelioration basees sur des "
        "patterns statistiques. Les Goal Profiles permettent de comparer l'empreinte de l'utilisateur contre cinq profils cibles prededefinis "
        "(Chercheur, Journaliste, Essayiste, Vulgarisateur, Propre style), offrant des recommandations priorisees. Cette approche purement "
        "statistique garantit que les suggestions restent locales et ne dependent d'aucun service externe.",
        s_body))

    story.append(add_heading('3.3. Evolution Engine et Signature Drift', s_h2, 1))
    story.append(Paragraph(
        "En s'appuyant sur IndexedDB, UnRobot stocke et compare les empreintes stylistiques dans le temps. L'Evolution Engine genere des "
        "tendances visuelles, tandis que le moteur Signature Drift fournit des explications en langage naturel sur l'evolution de l'ecriture "
        "(ex: Vos phrases sont devenues plus longues), accompagnees de suggestions actionnables. Cette capacite unique sur le marche permet "
        "aux utilisateurs de comprendre comment leur style evolue, notamment sous l'influence d'outils d'ecriture assistee.",
        s_body))

    story.append(add_heading('3.4. Integration OmniRoute : Humanisation LLM Locale', s_h2, 1))
    story.append(Paragraph(
        "UnRobot integre nativement <b>OmniRoute</b>, un routeur AI open-source (omniroute.online) qui expose 236 fournisseurs d'IA via "
        "un seul endpoint local (port 20128). Cette integration constitue un atout strategique majeur : elle permet de combiner le moteur "
        "d'humanisation regex local avec une reecriture par LLM de qualite superieure, le tout sans jamais envoyer de donnees texte vers "
        "un serveur distant. OmniRoute fonctionne entierement en local sur la machine de l'utilisateur.",
        s_body))

    avail_or = A4[0] - 60*mm
    t_or = make_table(
        ['Caracteristique', 'Detail'],
        [
            ['Fournisseurs', '236 providers IA accessibles via un seul endpoint'],
            ['Cout', '90+ providers gratuits, environ 1.6 milliard de tokens gratuits par mois'],
            ['Performance', 'Auto-fallback entre providers en environ 8 ms'],
            ['Compression', 'Compression integrée des tokens de 15 a 95% (5 niveaux : lite, standard, aggressive, ultra)'],
            ['Installation', 'Installation en un clic depuis l\'interface UnRobot (npm i -g omniroute)'],
            ['Interface', 'Detection automatique, configuration API key, indicateur de statut en temps reel'],
        ],
        [avail_or*0.25, avail_or*0.75]
    )
    story.append(t_or)
    story.append(Spacer(1, 8))

    story.append(Paragraph(
        "Le fonctionnement concret est le suivant : le moteur d'humanisation ciblee (targetedHumanizer) identifie d'abord les phrases "
        "suspectes via des heuristiques locales. Si OmniRoute est actif, chaque phrase est ensuite envoyee a un LLM pour generer 1 a 3 "
        "variantes de reecriture. Chaque variante est verifiee avec le score heuristique et le modele ML d'UnRobot, et la meilleure "
        "proposition est conservee. Si OmniRoute est indisponible, le moteur regex local sert de fallback automatique, garantissant "
        "que l'humanisation fonctionne toujours, avec ou sans LLM.",
        s_body))

    story.append(Paragraph(
        "Cette architecture hybride offre le meilleur des deux mondes : la fiabilite et la rapidite du traitement local d'une part, "
        "et la qualite de reecriture d'un modele de langage d'autre part. L'utilisateur reste completement maitre de son experience : "
        "un simple toggle dans l'interface permet d'activer ou desactiver l'humanisation LLM. Les parametres OmniRoute (URL de base, "
        "cle API, niveau de compression) sont configurables directement depuis la page Intelligence d'UnRobot, et l'etat de connexion "
        "est affiche en temps reel avec la latence et le nombre de modeles disponibles.",
        s_body))

    # Chart: OmniRoute Flow
    story.append(Image(os.path.join(_charts_dir, 'omniroute_flow.png'), width=_avail_w, height=_avail_w*0.56))
    story.append(Spacer(1, 6))

    # ── Section 4: Vision Strategique ──
    story.append(add_heading('4. Vision Strategique et Roadmap', s_h1, 0))
    story.append(Paragraph(
        "La vision a long terme d'UnRobot est de passer d'un moteur d'analyse a un veritable miroir de l'identite d'ecriture. "
        "La strategie s'articule autour de plusieurs axes majeurs qui positionnent l'outil bien au-dela de la simple detection.",
        s_body))

    story.append(Paragraph(
        "<b>Linguistic Fingerprint Database :</b> L'objectif est d'entrainer l'outil sur le style propre de l'utilisateur pour creer un "
        "jumeau linguistique (Linguistic Twin). L'humanisation ne sera plus generique, mais visera le style specifique de l'auteur, "
        "preservant ainsi sa voix unique meme apres transformation. Cette fonctionnalite constitue un differenciateur fondamental par "
        "rapport aux solutions de reecriture generiques existantes sur le marche.",
        s_body))

    story.append(Paragraph(
        "<b>Approche Scientifique Rigoureuse :</b> La construction de corpus de reference massifs (corpus academiques, journalistiques, "
        "techniques) et la mise en place d'un protocole de validation scientifique (Scientific Validation Protocol) sont prioritaires pour "
        "asseoir la credibilite de l'outil. UnRobot ne se contente pas de declarer des taux de precision marketing : il vise une "
        "reproductibilite scientifique verifiable par la communaute de recherche.",
        s_body))

    story.append(Paragraph(
        "<b>Conformite et Pipelines de Qualite :</b> L'implementation d'un pipeline qualite automatise et le respect de criteres stricts "
        "(SSRS, ADR, Scientific Registry) garantissent la robustesse et la perennite de la solution. Chaque version d'UnRobot est validee "
        "contre des bancs d'essai standardises avant publication.",
        s_body))

    # ── Section 5: Conclusion ──
    story.append(add_heading('5. Conclusion', s_h1, 0))
    story.append(Paragraph(
        "UnRobot represente une avancee significative dans le domaine de l'intelligence linguistique. En combinant un traitement 100% local, "
        "une explicabilite poussee et une approche centree sur l'identite de l'auteur, l'outil se positionne comme une alternative credible "
        "et ethique aux detecteurs d'IA commerciaux actuels. Sa roadmap scientifique et technique promet une evolution continue vers une "
        "comprehension toujours plus fine des nuances stylistiques humaines et artificielles.",
        s_body))

    story.append(Paragraph(
        "L'absence de couts recourants, la portabilite totale de la solution et le respect absolu de la vie privee font d'UnRobot un choix "
        "strategique pour les chercheurs, les professionnels et les institutions qui necessitent des outils d'analyse linguistique fiables, "
        "transparents et souverains. La plateforme est non seulement un outil de detection, mais un veritable ecosysteme d'intelligence "
        "linguistique personnelle, destine a evoluer avec les besoins de ses utilisateurs.",
        s_body))

    # Build
    doc = TocDocTemplate(output_path, pagesize=A4,
        leftMargin=25*mm, rightMargin=25*mm, topMargin=20*mm, bottomMargin=20*mm)
    doc.multiBuild(story, onLaterPages=footer_handler, onFirstPage=footer_handler)


# ════════════════════════════════════════════════════════════════
#  DOCUMENT 2: BENCHMARK CONCURRENTIEL
# ════════════════════════════════════════════════════════════════

def build_benchmark(output_path):
    story = []

    toc = TableOfContents()
    toc.levelStyles = [toc_level0, toc_level1]
    story.append(toc)
    story.append(PageBreak())

    # ── Section 1 ──
    story.append(add_heading('1. Introduction', s_h1, 0))
    story.append(Paragraph(
        "Le marche des outils de detection et d'humanisation de textes generes par intelligence artificielle (IA) est actuellement "
        "domine par des solutions cloud (SaaS). Ces outils, tels que GPTZero, Originality.ai ou Copyleaks, proposent des fonctionnalites "
        "de verification, mais manquent souvent de transparence, d'explicabilite et de respect de la vie privee. Ce document presente un "
        "benchmark comparatif entre UnRobot et les principaux concurrents actuels du marche, en se concentrant sur les fonctionnalites "
        "strategiques, les modeles de prix et l'approche scientifique.",
        s_body))

    story.append(Paragraph(
        "L'analyse s'appuie sur des donnees publiees par Pangram Labs (test de 30 outils, 2026) et TextSight (comparatif 2026), "
        "ainsi que sur les informations officielles de chaque concurrent. L'objectif n'est pas de produire un comparatif marketing, "
        "mais d'identifier les axes de differentiation concrets et verifiables d'UnRobot par rapport a l'existant.",
        s_body))

    # ── Section 2: Comparison Table ──
    story.append(add_heading('2. Comparaison des Fonctionnalites Cles', s_h1, 0))
    story.append(Paragraph(
        "Le tableau ci-dessous compare UnRobot aux solutions les plus reconnues du secteur sur huit criteres strategiques "
        "fondamentaux. Ces criteres ont ete selectionnes pour refléter les besoins reels des utilisateurs professionnels et academiques "
        "en matiere de detection d'IA, de confidentialite et d'explicabilite des resultats.",
        s_body))

    avail = A4[0] - 60*mm
    cw = [avail*0.22, avail*0.195, avail*0.195, avail*0.195, avail*0.195]
    t = make_table(
        ['Critere Strategique', 'UnRobot', 'GPTZero', 'Originality.ai', 'TextSight'],
        [
            ['Traitement des Donnees', '100% Local / Offline', 'Cloud', 'Cloud', 'Cloud'],
            ['Confidentialite', 'Totale (aucun envoi)', 'Faible (envoi serveur)', 'Faible (envoi serveur)', 'Faible (envoi serveur)'],
            ['Explicabilite (Why)', 'Totale (20 modules LIC)', 'Partielle (score global)', 'Partielle (score global)', 'Partielle (Auth. Score)'],
            ['Personnalisation Style', 'Oui (Fingerprint)', 'Non', 'Non', 'Non'],
            ['Humanisation Integree', 'Oui (Adaptative)', 'Non', 'Non', 'Oui (Rewriter basique)'],
            ['Approche Scientifique', 'Oui (Corpus, SVP)', 'Non (Black box)', 'Non (Black box)', 'Non'],
            ['Analyse Forensique', 'Oui (Timeline, Heatmap)', 'Non', 'Oui (PDF Reports)', 'Non'],
            ['Humanisation LLM', 'Oui (OmniRoute, 236 providers)', 'Non', 'Non', 'Non'],
            ['Modele de Prix', 'Gratuit / Open Source', 'Freemium ($10.40/mo)', 'Abonnement ($14.95/mo)', 'Freemium ($7.49/mo)'],
        ],
        cw
    )
    story.append(t)
    story.append(Spacer(1, 8))

    # ── Section 3: Detailed Analysis ──
    story.append(add_heading('3. Analyse Comparative Detaillee', s_h1, 0))

    story.append(add_heading('3.1. La Predominance du Traitement Local', s_h2, 1))
    story.append(Paragraph(
        "Contrairement a la majorite des outils du marche qui necessitent l'envoi du texte a des serveurs externes pour traitement, "
        "UnRobot execute son moteur Linguistic Intelligence Core (LIC) directement dans le navigateur de l'utilisateur via des technologies "
        "WebAssembly et ONNX Runtime Web. Cette architecture garantit une confidentialite absolue, ce qui est un avantage critique pour "
        "les utilisateurs traitant des documents sensibles (avocats, chercheurs, entreprises). Aucune donnee textuelle ne quitte "
        "l'appareil de l'utilisateur, eliminant tout risque de fuite ou d'utilisation non autorisee.",
        s_body))

    story.append(add_heading('3.2. Explicabilite et Approche Scientifique', s_h2, 1))
    story.append(Paragraph(
        "Les concurrents fournissent generalement un score binaire ou probabiliste sans explication claire de la methodologie employee. "
        "UnRobot utilise 20 modules independants qui fournissent une granularite extreme sur les raisons pour lesquelles un texte est "
        "classe comme IA. De plus, la roadmap d'UnRobot prevoit la construction de corpus de reference (corpus academiques, journalistiques) "
        "et l'application d'un Scientific Validation Protocol, garantissant une rigueur bien superieure aux declarations de precision "
        "marketing (souvent gonflees a 98-99%) des concurrents.",
        s_body))

    story.append(add_heading('3.3. Humanisation Adaptative et Empreinte Stylistique', s_h2, 1))
    story.append(Paragraph(
        "Le principal concurrent d'UnRobot en matiere d'humanisation est TextSight, qui propose une reecriture basique. Cependant, "
        "UnRobot va plus loin en integrant un Linguistic Fingerprint. L'outil apprend le style propre de l'utilisateur et propose une "
        "humanisation adaptative (Humanize like ME) qui preserve la voix unique de l'auteur, plutot que d'appliquer une reecriture "
        "generique. Cette capacite est unique sur le marche et constitue un avantage concurrentiel determinant pour les utilisateurs "
        "soucieux de preserver leur identite d'ecriture.",
        s_body))

    story.append(add_heading('3.4. Avantage OmniRoute : Humanisation LLM Locale', s_h2, 1))
    story.append(Paragraph(
        "UnRobot est le seul outil du benchmark a integrer <b>OmniRoute</b>, un routeur AI open-source (omniroute.online) "
        "qui donne acces a 236 fournisseurs d'IA via un seul endpoint local. Cette fonctionnalite permet une humanisation par LLM "
        "de qualite superieure tout en conservant le traitement en local. Aucun concurrent du marche ne propose cette capacite : "
        "TextSight se limite a une reecriture basique, et les autres outils n'offrent aucune fonctionnalite d'humanisation.",
        s_body))
    story.append(Paragraph(
        "L'architecture hybride d'UnRobot combine le moteur regex local avec la reecriture LLM via OmniRoute, offrant un "
        "fallback automatique si OmniRoute est indisponible. Les 236 fournisseurs incluent plus de 90 providers gratuits, soit "
        "environ 1,6 milliard de tokens gratuits par mois. La compression integree (5 niveaux, de 15 a 95%) optimise la "
        "consommation de tokens. Cette combinaison fait d'UnRobot la solution la plus complete et la plus economique pour "
        "l'humanisation de textes, sans compromis sur la confidentialite.",
        s_body))

    story.append(add_heading('3.5. Modele Economique', s_h2, 1))
    story.append(Paragraph(
        "La plupart des solutions cloud (GPTZero, Originality.ai, Copyleaks) fonctionnent sur un modele d'abonnement recurrent souvent "
        "couteux pour les utilisateurs intensifs. UnRobot, en tant que solution Open Source et statique, est gratuit a l'utilisation et "
        "offre une portabilite totale (deploiement possible sur n'importe quelle infrastructure hebergeant des fichiers statiques). "
        "Le cout total de possession (TCO) est donc nul, ce qui constitue un argument decisive pour les institutions a budget limite "
        "et les utilisateurs individuels.",
        s_body))

    # ── Section 4: Concurrents Data ──
    story.append(add_heading('4. Synthese des Donnees Concurrentielles', s_h1, 0))

    avail2 = A4[0] - 60*mm
    cw2 = [avail2*0.18, avail2*0.20, avail2*0.18, avail2*0.22, avail2*0.22]
    t2 = make_table(
        ['Outil', 'Prix', 'Precision Declinee', 'Points Forts', 'Points Faibles'],
        [
            ['GPTZero', '$10.40/mo', '~98%', 'LMS, bulk grading, multilingue', 'Pas de reecriture, pas de fingerprint'],
            ['Originality.ai', '$14.95/mo', '99.41%', 'Fact-checker, bulk scanning', 'Pas de reecriture, API enterprise only'],
            ['Copyleaks', '$13.99/mo', '~98-99%', 'Plagiat+IA, 30+ langues, LMS', 'Pricing credits, cher par scan'],
            ['Winston AI', '$10/mo', '99.98%', 'Rapports PDF forensiques', 'Reecriture = add-on payant'],
            ['ZeroGPT', 'Gratuit 15K car.', 'N/A', 'Gratuit, sans inscription', 'Resultats mitiges sur ChatGPT/Claude'],
            ['TextSight', '$7.49/mo', 'N/A', 'Detecteur+Reecriture combines', 'Pas de fingerprint, pas scientifique'],
            ['Undetectable.ai', '$5/mo', 'N/A', 'Pas cher par mot', 'Pas de detecteur, cloud uniquement'],
        ],
        cw2
    )
    story.append(t2)
    story.append(Spacer(1, 8))

    # ── Section 5: Conclusion ──
    story.append(add_heading('5. Conclusion du Benchmark', s_h1, 0))
    story.append(Paragraph(
        "UnRobot ne se positionne pas comme un simple detecteur d'IA de plus sur le marche. Il s'impose comme un Laboratoire "
        "d'Intelligence Linguistique Personnelle. Les concurrents actuels repondent a un besoin ponctuel de verification (souvent "
        "motivé par la peur du plagiat ou de la sanction academique). UnRobot repond a un besoin strategique de maitrise de son "
        "identite d'ecriture, avec des garanties de confidentialite et d'explicabilite que le modele cloud ne peut offrir.",
        s_body))

    story.append(Paragraph(
        "L'absence de couts recourants et la possibilite d'executer l'outil hors ligne font d'UnRobot une alternative perenne et ethique "
        "dans un ecosysteme domine par des boites noires commerciales. Sa differentiation repose sur des criteres mesurables et verifiables : "
        "traitement local, explicabilite par 20 modules independants, fingerprint linguistique personnalise, humanisation adaptative "
        "avec OmniRoute (236 providers LLM), approche scientifique avec corpus de reference et protocoles de validation reproductibles.",
        s_body))

    doc = TocDocTemplate(output_path, pagesize=A4,
        leftMargin=25*mm, rightMargin=25*mm, topMargin=20*mm, bottomMargin=20*mm)
    doc.multiBuild(story, onLaterPages=footer_handler, onFirstPage=footer_handler)


# ════════════════════════════════════════════════════════════════
#  DOCUMENT 3: NOTICE D'UTILISATION
# ════════════════════════════════════════════════════════════════

def build_notice(output_path):
    story = []

    toc = TableOfContents()
    toc.levelStyles = [toc_level0, toc_level1]
    story.append(toc)
    story.append(PageBreak())

    # ── Section 1 ──
    story.append(add_heading('1. Introduction', s_h1, 0))
    story.append(Paragraph(
        "UnRobot est une application web 100% locale concue pour analyser, humaniser et proteger votre identite linguistique. "
        "Elle fonctionne entierement dans votre navigateur, sans aucune connexion internet requise pour les fonctionnalites de base. "
        "Cette notice explique comment utiliser efficacement les differentes fonctionnalites de la plateforme, depuis l'installation "
        "initiale jusqu'aux analyses forensiques avancees.",
        s_body))

    story.append(Paragraph(
        "L'application est basee sur une architecture React 19 avec TypeScript, Vite et Tailwind CSS. Le stockage des donnees "
        "s'effectue localement via IndexedDB et localStorage, garantissant que vos empreintes stylistiques et historiques d'analyse "
        "restent strictement confidentiels sur votre appareil. Un mode ML optionnel utilise ONNX Runtime Web pour des fonctionnalites "
        "avancees de detection, toujours sans appel reseau. En complement, UnRobot integre <b>OmniRoute</b>, un routeur AI open-source "
        "(omniroute.online) permettant d'activer une humanisation par LLM locale et facultative, decrite en detail dans la section 3.5.",
        s_body))

    # ── Section 2 ──
    story.append(add_heading('2. Installation et Demarrage', s_h1, 0))

    story.append(add_heading('2.1. Installation', s_h2, 1))
    story.append(Paragraph(
        "UnRobot est une application statique (SPA). Vous pouvez l'utiliser directement via la demo en ligne, ou l'installer localement "
        "en suivant les etapes suivantes. L'installation ne necessite qu'un environnement Node.js et un clone du depot officiel. "
        "Une fois installee, l'application fonctionne completement hors ligne apres le premier chargement.",
        s_body))

    steps = [
        "Clonez le depot officiel : git clone https://github.com/freemind25/UnRobot.git",
        "Accedez au dossier : cd UnRobot",
        "Installez les dependances : npm install --legacy-peer-deps",
        "Lancez l'application : npm run dev",
        "Ouvrez votre navigateur a l'adresse http://localhost:5173",
    ]
    for i, step in enumerate(steps, 1):
        story.append(Paragraph(f"<b>{i}.</b> {step}", s_body_indent))

    story.append(add_heading('2.2. Interface Principale', s_h2, 1))
    story.append(Paragraph(
        "L'application est divisee en plusieurs onglets situes dans la barre laterale (Sidebar). Chaque onglet correspond a un module "
        "fonctionnel distinct, permettant une navigation intuitive entre les differentes capacites de la plateforme.",
        s_body))

    avail = A4[0] - 60*mm
    t = make_table(
        ['Onglet', 'Fonction Principale'],
        [
            ['Analyse', 'Detecter et mesurer l\'origine IA d\'un texte via le moteur LIC.'],
            ['Intelligence', 'Humaniser un texte et gerer son profil d\'auteur (Fingerprint).'],
            ['Forensics', 'Analyses approfondies et preuves visuelles (timeline, heatmap).'],
            ['Labs', 'Suivre l\'evolution de votre style dans le temps.'],
            ['Innovation', 'Bancs d\'essai, experiences A/B et Knowledge Packs.'],
        ],
        [avail*0.2, avail*0.8]
    )
    story.append(t)
    story.append(Spacer(1, 8))

    # ── Section 3 ──
    story.append(add_heading('3. Parcours d\'Utilisation', s_h1, 0))

    story.append(add_heading('3.1. Analyser un texte (Page Analyse)', s_h2, 1))
    story.append(Paragraph(
        "Dans la zone d'edition (TextEditor), collez ou tapez votre texte. L'analyse se lance automatiquement via le moteur LIC "
        "(Linguistic Intelligence Core). Le Score Composite global vous donne la probabilite d'origine IA du texte soumis. "
        "Les 20 Modules LIC detaillent les raisons specifiques du score, par exemple l'uniformite rythmique ou la densite de transitions "
        "logiques. La Checklist pre-envoi indique si le texte semble pret pour soumission.",
        s_body))
    story.append(Paragraph(
        "Pour les utilisateurs academiques, le Mode Recherche applique des ponderations plus strictes, adaptees aux standards des "
        "publications scientifiques. Ce mode augmente la sensibilite de detection pour les textes qui necessitent un niveau de "
        "confiance eleve, comme les articles de recherche ou les memoires de these.",
        s_body))

    story.append(add_heading('3.2. Humaniser un texte (Page Intelligence)', s_h2, 1))
    story.append(Paragraph(
        "Si votre texte a un score IA eleve, rendez-vous dans l'onglet Intelligence. Selectionnez le Mode d'Humanisation souhaite "
        "parmi les options disponibles (Naturel, Academique, Professionnel, Creatif, etc.). Ajustez le curseur Intensite Progressive "
        "(de 1 a 5) pour determiner l'ampleur des modifications appliquees au texte. Une fois l'operation validee, un journal "
        "(Humanize Log) et une vue Avant/Apres vous permettent de verifier en detail les changements effectues.",
        s_body))
    story.append(Paragraph(
        "Le systeme de replay des transformations offre une capacite unique : vous pouvez visualiser etape par etape comment le texte "
        "a ete modifie, comprenant ainsi la logique sous-jacente de chaque transformation. Cette transparence est essentielle pour "
        "les utilisateurs qui souhaitent conserver le controle sur leur texte final.",
        s_body))

    story.append(add_heading('3.3. Gerer votre Profil d\'Auteur', s_h2, 1))
    story.append(Paragraph(
        "Pour preserver votre style unique, utilisez le Fingerprint Manager dans l'onglet Intelligence. Fournissez plusieurs de vos "
        "textes ecrits manuellement pour que l'algorithme apprenne votre style. Le moteur Evolution Engine sauvegardera cette empreinte "
        "dans votre navigateur (IndexedDB). Les prochaines humanisations pourront cibler votre propre style (Humanize like ME), "
        "garantissant que les transformations preservent votre voix unique plutot que d'appliquer un style generique.",
        s_body))

    story.append(add_heading('3.4. Analyses Forensiques (Page Forensics)', s_h2, 1))
    story.append(Paragraph(
        "Pour une investigation poussee, le moteur Forensics Engine fournit une Timeline phrase par phrase avec des indicateurs de "
        "suspicion. Le Style Distance Panel permet de comparer l'empreinte de ce texte avec un autre, utile pour detecter un changement "
        "d'auteur ou l'impact d'un outil de reecriture. Le Consistency Lab analyse la coherence interne du document, identifiant les "
        "sections qui presentent des variations stylistiques significatives.",
        s_body))
    story.append(Paragraph(
        "Le Writing Coach propose des suggestions d'amelioration purement statistiques, sans utiliser d'IA externe. Cette approche "
        "garantit que les recommandations sont basees sur des patterns linguistiques observables et non sur des predictions opaque "
        "de modeles de langage distants.",
        s_body))

    # ── Section 3.5 : OmniRoute ──
    story.append(add_heading('3.5. Utiliser OmniRoute pour l\'Humanisation LLM', s_h2, 1))
    story.append(Paragraph(
        "<b>OmniRoute</b> (omniroute.online) est un routeur AI open-source integre nativement dans UnRobot. Il permet d'acceder "
        "a 236 fournisseurs d'IA via un seul endpoint local (port 20128), dont plus de 90 providers gratuits, pour un total d'environ "
        "1,6 milliard de tokens gratuits par mois. OmniRoute fonctionne entierement en local sur votre machine : aucune donnee "
        "texte n'est envoyee vers un serveur distant. Son role dans UnRobot est d'enrichir le moteur d'humanisation regex local "
        "en proposant une reecriture par LLM de qualite superieure pour les phrases identifiees comme suspectes par l'analyse LIC.",
        s_body))

    story.append(add_heading('Installation d\'OmniRoute', s_h3, 2))
    story.append(Paragraph(
        "Pour installer OmniRoute, deux methodes sont disponibles. La premiere, la plus simple, consiste a utiliser le bouton "
        "d'installation integre directement dans l'interface UnRobot (page Intelligence, section OmniRoute). Ce bouton tente "
        "d'executer la commande d'installation automatiquement et copie la commande dans votre presse-papiers en cas de "
        "restriction du navigateur. La seconde methode est une installation manuelle via le terminal :",
        s_body))

    or_install_steps = [
        "Installez OmniRoute globalement : npm i -g omniroute",
        "Lancez le serveur OmniRoute : omniroute",
        "Le serveur demarre sur le port 20128 par defaut.",
        "Retournez dans UnRobot, page Intelligence, section OmniRoute.",
    ]
    for i, step in enumerate(or_install_steps, 1):
        story.append(Paragraph(f"<b>{i}.</b> {step}", s_body_indent))

    story.append(Spacer(1, 6))
    story.append(Paragraph(
        "Une fois OmniRoute lance, UnRobot le detecte automatiquement en quelques secondes et affiche le nombre de modeles "
        "disponibles ainsi que la latence de connexion. Si la detection automatique echoue, verifiez que le port 20128 n'est pas "
        "bloque par un pare-feu et que le processus omniroute est bien actif dans votre terminal.",
        s_body))

    story.append(add_heading('Configuration depuis UnRobot', s_h3, 2))
    story.append(Paragraph(
        "Depuis la page Intelligence, la section OmniRoute offre plusieurs options de configuration. Un toggle principal "
        "permet d'activer ou de desactiver l'humanisation LLM en un clic. Le bouton de configuration (icone d'engrenage) "
        "ouvre un panneau ou vous pouvez modifier l'URL de base du gateway (par defaut http://localhost:20128), saisir votre "
        "cle API OmniRoute obtenue depuis le dashboard du site omniroute.online, et ajuster le niveau de compression des "
        "tokens (none, lite, standard, aggressive, ultra). La compression reduit la consommation de tokens de 15 a 95%% "
        "selon le niveau choisi, ce qui permet d'optimiser les couts et la vitesse de reponse.",
        s_body))

    avail_or = A4[0] - 60*mm
    t_or = make_table(
        ['Parametre', 'Description'],
        [
            ['Toggle OmniRoute', 'Active/desactive l\'humanisation LLM via OmniRoute'],
            ['URL de base', 'Adresse du gateway (par defaut : http://localhost:20128)'],
            ['Cle API', 'Cle personnelle depuis le dashboard omniroute.online'],
            ['Compression', 'Niveau de reduction des tokens : none, lite, standard, aggressive, ultra'],
            ['Modele', 'Modele LLM utilise (par defaut : auto, selection automatique par OmniRoute)'],
        ],
        [avail_or*0.3, avail_or*0.7]
    )
    story.append(t_or)
    story.append(Spacer(1, 8))

    story.append(add_heading('Fonctionnement de l\'Humanisation avec OmniRoute', s_h3, 2))
    story.append(Paragraph(
        "Le processus d'humanisation avec OmniRoute se deroule en deux etapes coordonnees. Premiere etape : le moteur "
        "d'humanisation ciblee (targetedHumanizer) identifie les phrases suspectes dans votre texte en utilisant des "
        "heuristiques locales (meme methode que le moteur regex standard). Deuxieme etape : si OmniRoute est actif, chaque "
        "phrase suspecte est envoyee au LLM via OmniRoute pour generer 1 a 3 variantes de reecriture. Chaque variante est "
        "ensuite verifiee avec le score heuristique et le modele ML d'UnRobot, et seule la meilleure proposition est conservee. "
        "Cette double verification garantit que la reecriture ameliore reellement le score d'humanite du texte.",
        s_body))
    story.append(Paragraph(
        "Si OmniRoute est indisponible (non installe, serveur eteint, ou erreur de connexion), le moteur regex local prend "
        "automatiquement le relais en tant que fallback. L'humanisation fonctionne donc toujours, avec ou sans OmniRoute. "
        "L'indicateur de statut en temps reel dans l'interface vous informe de la disponibilite d'OmniRoute et du nombre de "
        "modeles accessibles, vous permettant de prendre une decision eclairee avant de lancer une humanisation LLM.",
        s_body))

    story.append(add_heading('Avantages d\'OmniRoute dans UnRobot', s_h3, 2))
    avail_or2 = A4[0] - 60*mm
    t_or2 = make_table(
        ['Avantage', 'Detail'],
        [
            ['Cout', '90+ providers gratuits, environ 1,6 milliard de tokens gratuits par mois'],
            ['Performance', 'Auto-fallback entre providers en environ 8 ms de latence'],
            ['Souverainete', 'Fonctionne en local, aucune donnee envoyee a un serveur distant'],
            ['Compatibilite', 'Format 100%% compatible OpenAI, fonctionne avec tous les providers'],
            ['Compression', 'Reduction des tokens de 15 a 95%% selon 5 niveaux de compression'],
            ['Resilience', 'Fallback automatique vers le moteur regex si OmniRoute est indisponible'],
        ],
        [avail_or2*0.25, avail_or2*0.75]
    )
    story.append(t_or2)
    story.append(Spacer(1, 8))

    # ── Section 4 ──
    story.append(add_heading('4. Bonnes Pratiques et Conseils', s_h1, 0))
    story.append(Paragraph(
        "<b>Longueur du texte :</b> Les analyses sont plus precises sur des textes de plus de 500 mots, permettant aux 20 modules LIC "
        "d'etablir des tendances statistiques fiables. Les textes trop courts (moins de 100 mots) produisent des scores moins stables "
        "en raison de l'insuffisance de donnees pour les calculs statistiques.",
        s_body))
    story.append(Paragraph(
        "<b>Confidentialite :</b> Puisque le traitement est local, vous pouvez analyser des documents confidentiels, juridiques ou "
        "medicaux sans risque de fuite de donnees. Aucune information n'est transmise a un serveur externe, meme pendant les "
        "operations d'humanisation les plus complexes.",
        s_body))
    story.append(Paragraph(
        "<b>Bruit linguistique :</b> Le moteur est concu pour gerer le texte brut, mais il est preferable de copier-coller le texte "
        "sans les formats Markdown ou HTML complexes pour une analyse optimale. Les elements de formatage peuvent interférer avec "
        "certains modules d'analyse qui s'attendent a du texte propre.",
        s_body))
    story.append(Paragraph(
        "<b>Evolution :</b> Utilisez regulierement l'onglet Labs pour voir comment votre style change au fil du temps, notamment si "
        "vous utilisez souvent des outils de correction automatique. Le suivi de la derive stylistique vous alerte sur les changements "
        "involontaires de votre ecriture.",
        s_body))

    # ── Section 5 ──
    story.append(add_heading('5. Limites et Prerequis Techniques', s_h1, 0))
    story.append(Paragraph(
        "<b>Navigateur :</b> UnRobot necessite un navigateur moderne (Chrome, Firefox, Edge, Safari) supportant ES6 et IndexedDB. "
        "Les anciens navigateurs ne sont pas compatibles en raison de l'utilisation de fonctionnalites JavaScript recentes et de "
        "l'API IndexedDB pour le stockage local.",
        s_body))
    story.append(Paragraph(
        "<b>Performance :</b> L'analyse de textes tres longs (plus de 5000 mots) peut necessiter quelques secondes supplementaires "
        "selon la puissance de votre appareil. Les appareils plus anciens peuvent presenter des temps de traitement legerement "
        "superieurs pour les documents volumineux.",
        s_body))
    story.append(Paragraph(
        "<b>Mode ML Optionnel :</b> Certaines fonctionnalites avancees (comme la detection ONNX) necessitent le chargement initial "
        "de modeles machine learning qui peuvent prendre du temps au premier lancement. Ce chargement s'effectue une seule fois, "
        "les utilisations subsequentes beneficient du cache du navigateur.",
        s_body))

    # ── Section 6 ──
    story.append(add_heading('6. Depannage', s_h1, 0))
    story.append(Paragraph(
        "<b>L'analyse ne se lance pas :</b> Verifiez la console du navigateur (F12) pour voir s'il y a des erreurs de syntaxe. "
        "Assurez-vous que le texte depasse 50 caracteres pour que l'analyse puisse etre effectuee.",
        s_body))
    story.append(Paragraph(
        "<b>Le style n'est pas sauvegarde :</b> Verifiez que vous n'avez pas efface les donnees de navigation (les empreintes sont "
        "stockees localement en IndexedDB). L'effacement des donnees de navigation supprime egalement les empreintes stylistiques.",
        s_body))
    story.append(Paragraph(
        "<b>Les Knowledge Packs ne fonctionnent pas :</b> Assurez-vous que le fichier ZIP importe respecte le schema de metadonnees "
        "attendu. Consultez la documentation technique pour le format exact des Knowledge Packs compatibles.",
        s_body))
    story.append(Paragraph(
        "<b>OmniRoute n'est pas detecte :</b> Verifiez que le serveur OmniRoute est bien en cours d'execution dans votre terminal "
        "(commande : omniroute). Assurez-vous que le port 20128 n'est pas bloque par votre pare-feu. Vous pouvez tester "
        "manuellement la connexion en ouvrant http://localhost:20128/v1/models dans votre navigateur. Si le probleme "
        "persiste, essayez de redemarrer OmniRoute ou de modifier l'URL de base dans la configuration OmniRoute d'UnRobot.",
        s_body))
    story.append(Paragraph(
        "<b>L'humanisation LLM est lente :</b> La vitesse depend du provider selectionne par OmniRoute et du niveau de "
        "compression. Essayez de passer au niveau de compression 'standard' ou 'aggressive' pour reduire le nombre de tokens "
        "envoyes. Si la latence reste elevee, OmniRoute basculera automatiquement vers un autre provider disponible.",
        s_body))
    story.append(Paragraph(
        "<b>Erreur 'OmniRoute indisponible' lors de l'humanisation :</b> Cette erreur signifie que le gateway OmniRoute n'est "
        "pas accessible. Activez le toggle OmniRoute pour revenir au moteur regex local, ou relancez le serveur OmniRoute "
        "dans votre terminal. L'humanisation regex fonctionnera toujours, meme sans OmniRoute.",
        s_body))

    doc = TocDocTemplate(output_path, pagesize=A4,
        leftMargin=25*mm, rightMargin=25*mm, topMargin=20*mm, bottomMargin=20*mm)
    doc.multiBuild(story, onLaterPages=footer_handler, onFirstPage=footer_handler)


# ════════════════════════════════════════════════════════════════
#  MAIN
# ════════════════════════════════════════════════════════════════

def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    PDF_SKILL = '/home/z/my-project/skills/pdf'

    docs = [
        {
            'name': 'Rapport de Presentation',
            'subtitle': 'Rapport de Presentation',
            'summary': 'Plateforme d\'intelligence linguistique personnelle : architecture locale, 20 modules LIC, fingerprint stylistique et vision strategique.',
            'date': 'Juillet 2026',
            'cover_file': 'cover_presentation_v2.html',
            'body_file': 'body_presentation_v2.pdf',
            'final_file': 'UnRobot_Rapport_Presentation.pdf',
            'builder': build_presentation,
        },
        {
            'name': 'Benchmark Concurrentiel',
            'subtitle': 'Benchmark Concurrentiel',
            'summary': 'Analyse comparative d\'UnRobot face a GPTZero, Originality.ai, Copyleaks, Winston AI, ZeroGPT et TextSight sur 8 criteres strategiques.',
            'date': 'Juillet 2026',
            'cover_file': 'cover_benchmark_v2.html',
            'body_file': 'body_benchmark_v2.pdf',
            'final_file': 'UnRobot_Benchmark_vs_Concurrents.pdf',
            'builder': build_benchmark,
        },
        {
            'name': 'Notice d\'Utilisation',
            'subtitle': 'Notice d\'Utilisation',
            'summary': 'Guide complet d\'utilisation : installation, analyse, humanisation, forensics, profil d\'auteur et bonnes pratiques.',
            'date': 'Juillet 2026',
            'cover_file': 'cover_notice_v2.html',
            'body_file': 'body_notice_v2.pdf',
            'final_file': 'UnRobot_Notice_Utilisation.pdf',
            'builder': build_notice,
        },
    ]

    for doc_info in docs:
        print(f'\n--- Generation: {doc_info["name"]} ---')

        # 1. Draw cover PDF directly with ReportLab canvas
        cover_pdf = os.path.join(OUT_DIR, doc_info['final_file'].replace('.pdf', '_cover.pdf'))
        draw_cover_pdf(
            cover_pdf,
            title='UnRobot',
            subtitle=doc_info['subtitle'],
            summary=doc_info['summary'],
            date_text=doc_info['date']
        )
        print(f'  Cover PDF: {cover_pdf}')

        # 3. Build body PDF
        body_path = os.path.join(OUT_DIR, doc_info['body_file'])
        doc_info['builder'](body_path)
        print(f'  Body PDF: {body_path}')

        # 4. Merge cover + body
        final_path = os.path.join(OUT_DIR, doc_info['final_file'])
        if os.path.exists(cover_pdf):
            merge_cover_body(cover_pdf, body_path, final_path)
            # Clean up temp files
            os.remove(cover_pdf)
            os.remove(body_path)
        else:
            os.rename(body_path, final_path)

        # 5. Metadata
        add_metadata(final_path, f'UnRobot - {doc_info["name"]}')

        size = os.path.getsize(final_path)
        print(f'  FINAL: {final_path} ({size:,} octets)')

    print('\n=== ALL 3 PDFs GENERATED SUCCESSFULLY ===')

if __name__ == '__main__':
    main()