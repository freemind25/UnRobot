#!/usr/bin/env python3
"""UnRobot - Rapport de Presentation Produit (PDF)"""
import sys, os, hashlib, platform
sys.path.insert(0, os.environ.get('PDF_SKILL_DIR', '/home/z/my-project/skills/pdf') + '/scripts')

from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm, cm
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_JUSTIFY
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, PageBreak, Table, TableStyle,
    KeepTogether, Image, HRFlowable
)
from reportlab.platypus.tableofcontents import TableOfContents
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase.pdfmetrics import registerFontFamily
from reportlab.lib.utils import simpleSplit

# ━━ Fonts ━━
FONT_DIR = '/usr/share/fonts'
pdfmetrics.registerFont(TTFont('FreeSerif', f'{FONT_DIR}/truetype/freefont/FreeSerif.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-Bold', f'{FONT_DIR}/truetype/freefont/FreeSerifBold.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-Italic', f'{FONT_DIR}/truetype/freefont/FreeSerifItalic.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-BoldItalic', f'{FONT_DIR}/truetype/freefont/FreeSerifBoldItalic.ttf'))
pdfmetrics.registerFont(TTFont('NotoSerifSC', f'{FONT_DIR}/truetype/noto-serif-sc/NotoSerifSC-Regular.ttf'))
pdfmetrics.registerFont(TTFont('NotoSerifSC-Bold', f'{FONT_DIR}/truetype/noto-serif-sc/NotoSerifSC-Bold.ttf'))
pdfmetrics.registerFont(TTFont('DejaVuSans', f'{FONT_DIR}/truetype/dejavu/DejaVuSans.ttf'))
pdfmetrics.registerFont(TTFont('DejaVuSans-Bold', f'{FONT_DIR}/truetype/dejavu/DejaVuSans-Bold.ttf'))
registerFontFamily('FreeSerif', normal='FreeSerif', bold='FreeSerif-Bold', italic='FreeSerif-Italic', boldItalic='FreeSerif-BoldItalic')
registerFontFamily('NotoSerifSC', normal='NotoSerifSC', bold='NotoSerifSC-Bold')

# ━━ Cascade Palette ━━
PAGE_BG       = colors.HexColor('#f0f1f1')
SECTION_BG    = colors.HexColor('#f0f1f1')
CARD_BG       = colors.HexColor('#e9eced')
TABLE_STRIPE  = colors.HexColor('#f2f3f4')
HEADER_FILL   = colors.HexColor('#2e4551')
COVER_BLOCK   = colors.HexColor('#4f5d64')
BORDER        = colors.HexColor('#c2d0d8')
ICON          = colors.HexColor('#4a7082')
ACCENT        = colors.HexColor('#3686ae')
ACCENT_2      = colors.HexColor('#c7576a')
TEXT_PRIMARY   = colors.HexColor('#171919')
TEXT_MUTED     = colors.HexColor('#7e8588')
SEM_SUCCESS   = colors.HexColor('#4a9061')
SEM_WARNING   = colors.HexColor('#8c7341')
SEM_ERROR     = colors.HexColor('#8e4c46')
SEM_INFO      = colors.HexColor('#4f7193')

# ━━ Styles ━━
W, H = A4
MARGIN = 2.2*cm

def make_styles():
    s = {}
    s['h1'] = ParagraphStyle('H1', fontName='FreeSerif-Bold', fontSize=22, leading=28, textColor=HEADER_FILL, spaceAfter=12, spaceBefore=24)
    s['h2'] = ParagraphStyle('H2', fontName='FreeSerif-Bold', fontSize=16, leading=22, textColor=ICON, spaceAfter=8, spaceBefore=18)
    s['h3'] = ParagraphStyle('H3', fontName='FreeSerif-Bold', fontSize=13, leading=18, textColor=TEXT_PRIMARY, spaceAfter=6, spaceBefore=12)
    s['body'] = ParagraphStyle('Body', fontName='FreeSerif', fontSize=10.5, leading=17, textColor=TEXT_PRIMARY, alignment=TA_JUSTIFY, spaceAfter=8)
    s['body_left'] = ParagraphStyle('BodyLeft', fontName='FreeSerif', fontSize=10.5, leading=17, textColor=TEXT_PRIMARY, alignment=TA_LEFT, spaceAfter=8)
    s['bullet'] = ParagraphStyle('Bullet', fontName='FreeSerif', fontSize=10.5, leading=17, textColor=TEXT_PRIMARY, alignment=TA_LEFT, spaceAfter=4, leftIndent=18, bulletIndent=6)
    s['caption'] = ParagraphStyle('Caption', fontName='FreeSerif-Italic', fontSize=9, leading=13, textColor=TEXT_MUTED, alignment=TA_LEFT, spaceAfter=6)
    s['toc0'] = ParagraphStyle('TOC0', fontName='FreeSerif-Bold', fontSize=12, leading=20, textColor=HEADER_FILL, leftIndent=0, spaceBefore=6)
    s['toc1'] = ParagraphStyle('TOC1', fontName='FreeSerif', fontSize=11, leading=18, textColor=TEXT_PRIMARY, leftIndent=20, spaceBefore=3)
    s['callout'] = ParagraphStyle('Callout', fontName='FreeSerif-Bold', fontSize=11, leading=16, textColor=ACCENT, alignment=TA_CENTER, spaceBefore=8, spaceAfter=8)
    return s

# ━━ TocDocTemplate ━━
class TocDocTemplate(SimpleDocTemplate):
    def afterFlowable(self, flowable):
        if hasattr(flowable, 'bookmark_name'):
            level = getattr(flowable, 'bookmark_level', 0)
            text = getattr(flowable, 'bookmark_text', '')
            key = getattr(flowable, 'bookmark_key', '')
            self.notify('TOCEntry', (level, text, self.page, key))

def add_heading(text, style, level=0, styles=None):
    key = f'h_{hashlib.md5(text.encode()).hexdigest()[:8]}'
    p = Paragraph(f'<a name="{key}"/>{text}', style)
    p.bookmark_name = key
    p.bookmark_level = level
    p.bookmark_text = text
    p.bookmark_key = key
    return p

def make_table(headers, rows, col_widths=None):
    avail = W - 2*MARGIN
    if not col_widths:
        n = len(headers)
        col_widths = [avail/n]*n
    data = [[Paragraph(f'<b>{h}</b>', ParagraphStyle('TH', fontName='FreeSerif-Bold', fontSize=9.5, leading=14, textColor=colors.white)) for h in headers]]
    body_style = ParagraphStyle('TD', fontName='FreeSerif', fontSize=9, leading=13, textColor=TEXT_PRIMARY)
    for row in rows:
        data.append([Paragraph(str(c), body_style) for c in row])
    t = Table(data, colWidths=col_widths, repeatRows=1)
    t.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), HEADER_FILL),
        ('TEXTCOLOR', (0,0), (-1,0), colors.white),
        ('ALIGN', (0,0), (-1,-1), 'LEFT'),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('GRID', (0,0), (-1,-1), 0.5, BORDER),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, TABLE_STRIPE]),
        ('TOPPADDING', (0,0), (-1,-1), 5),
        ('BOTTOMPADDING', (0,0), (-1,-1), 5),
        ('LEFTPADDING', (0,0), (-1,-1), 6),
        ('RIGHTPADDING', (0,0), (-1,-1), 6),
    ]))
    return t

def page_header_footer(canvas, doc):
    canvas.saveState()
    canvas.setFont('FreeSerif', 8)
    canvas.setFillColor(TEXT_MUTED)
    canvas.drawString(MARGIN, H - 1.2*cm, 'UnRobot - Rapport de Presentation')
    canvas.drawRightString(W - MARGIN, H - 1.2*cm, 'Confidentiel')
    canvas.setStrokeColor(BORDER)
    canvas.setLineWidth(0.5)
    canvas.line(MARGIN, H - 1.5*cm, W - MARGIN, H - 1.5*cm)
    canvas.drawCentredString(W/2, 1.0*cm, f'{doc.page}')
    canvas.restoreState()

def build_cover():
    html = '''<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;900&family=Noto+Sans+SC:wght@300;400;500;700;900&display=swap" rel="stylesheet">
<style>
:root {
  --c-bg: #f4f5f5; --c-accent: #3580a6; --c-text: #161818; --c-muted: #7b8286;
  --c-mid: #304753; --c-surface: #e9ebec;
}
* { margin: 0; padding: 0; box-sizing: border-box; }
html, body { width: 794px; height: 1123px; background: var(--c-bg); }
.cover { position: relative; width: 794px; height: 1123px; overflow: hidden; }
.grid-bg {
  position: absolute; inset: 0; z-index: 1;
  background-image:
    linear-gradient(rgba(48,71,83,0.04) 1px, transparent 1px),
    linear-gradient(90deg, rgba(48,71,83,0.04) 1px, transparent 1px);
  background-size: 50px 50px;
}
.anchor-line {
  position: absolute; left: 95px; top: 112px; bottom: 112px; width: 6px;
  background: var(--c-mid); z-index: 2;
}
.content { position: absolute; inset: 0; z-index: 3; }
.kicker {
  position: absolute; top: 168px; left: 135px;
  font-family: 'Inter', sans-serif; font-size: 13pt; font-weight: 600;
  letter-spacing: 4pt; color: var(--c-muted); text-transform: uppercase;
}
.title {
  position: absolute; top: 270px; left: 135px; max-width: 550px;
  font-family: 'Inter', sans-serif; font-size: 62pt; font-weight: 900;
  color: var(--c-text); line-height: 1.08;
}
.summary {
  position: absolute; top: 480px; left: 135px; max-width: 500px;
  font-family: 'Inter', sans-serif; font-size: 15pt; font-weight: 400;
  color: var(--c-muted); line-height: 1.65; opacity: 0.85;
}
.meta {
  position: absolute; top: 750px; left: 135px;
  font-family: 'Inter', sans-serif; font-size: 12pt; font-weight: 400;
  color: var(--c-muted); line-height: 1.8;
}
.footer-line {
  position: absolute; bottom: 70px; left: 135px; right: 60px; height: 1px;
  background: var(--border); z-index: 2;
}
.footer {
  position: absolute; bottom: 42px; left: 135px;
  font-family: 'Inter', sans-serif; font-size: 10pt; font-weight: 400;
  letter-spacing: 2pt; color: var(--c-muted); text-transform: uppercase; opacity: 0.6;
}
.badge {
  position: absolute; top: 168px; right: 60px;
  font-family: 'Inter', sans-serif; font-size: 9pt; font-weight: 600;
  color: white; background: var(--c-accent); padding: 6px 14px;
  border-radius: 4px; letter-spacing: 1pt;
}
</style>
</head>
<body>
<div class="cover">
  <div class="grid-bg"></div>
  <div class="anchor-line"></div>
  <div class="content">
    <div class="kicker">Rapport de Presentation Produit</div>
    <div class="title">UnRobot</div>
    <div class="summary">Detection d'IA 100% cote client. Analyse, humanisation et expertise forensique des textes generees par intelligence artificielle.</div>
    <div class="meta">
      Version 3.0 - Pipeline XGBoost/ONNX<br/>
      38 dimensions - Multilingue FR/EN/AR<br/>
      Juillet 2025
    </div>
    <div class="badge">OPEN SOURCE</div>
    <div class="footer-line"></div>
    <div class="footer">freemind25 / UnRobot</div>
  </div>
</div>
</body>
</html>'''
    cover_path = '/home/z/my-project/scripts/cover_presentation.html'
    with open(cover_path, 'w', encoding='utf-8') as f:
        f.write(html)
    return cover_path

def build_body(output_path):
    sty = make_styles()
    story = []

    # TOC
    toc = TableOfContents()
    toc.levelStyles = [sty['toc0'], sty['toc1']]
    story.append(toc)
    story.append(PageBreak())

    # ── Chapter 1: Introduction ──
    story.append(add_heading('Introduction', sty['h1'], 0))
    story.append(Paragraph(
        "UnRobot est une solution logicielle de detection de texte genere par intelligence artificielle, "
        "concue pour fonctionner integralement cote client, sans aucun appel reseau vers un serveur externe. "
        "Dans un contexte ou la proliferation des modeles de langage (GPT-4, Claude, Gemini, Llama) rend "
        "de plus en plus floue la frontiere entre contenu humain et contenu synthetique, UnRobot offre un outil "
        "d'analyse fiable, rapide et respectueux de la confidentialite des donnees traitees. La philosophie "
        "fondamentale du projet repose sur un principe simple : l'utilisateur ne devrait jamais avoir a "
        "confier ses textes a un tiers pour savoir s'ils ont ete rediges par une machine.",
        sty['body']
    ))
    story.append(Paragraph(
        "Le produit se presente sous trois formes complementaires : une application web Next.js deployable "
        "sur tout serveur statique, une API REST legere pour l'integration dans des workflows existants, et "
        "une application de bureau Tauri pour une utilisation locale hors ligne. Cette triple approche garantit "
        "que chaque cas d'usage, de la verification ponctuelle d'un paragraphe a l'integration systematique dans "
        "une chaine de publication, puisse etre couvert avec la meme precision d'analyse.",
        sty['body']
    ))
    story.append(Paragraph(
        "Ce rapport presente de maniere exhaustive les fonctionnalites d'UnRobot, son architecture technique, "
        "ses performances mesurees et sa positionnement par rapport aux solutions concurrentes du marche. "
        "Il s'adresse aux decideurs techniques, aux responsables de la qualite editoriale et aux equipes de "
        "developpement evaluant l'adoption d'un outil de detection d'IA.",
        sty['body']
    ))

    # ── Chapter 2: Architecture Technique ──
    story.append(add_heading('Architecture Technique', sty['h1'], 0))

    story.append(add_heading('Pipeline ML : XGBoost vers ONNX', sty['h2'], 1))
    story.append(Paragraph(
        "Le coeur analytique d'UnRobot repose sur un modele XGBoost entraine sur un jeu de donnees de 7 539 "
        "echantillons (4 044 textes humains et 3 495 textes generes par IA), puis converti au format ONNX "
        "pour une execution optimisee dans le navigateur via ONNX Runtime Web en WebAssembly. Ce pipeline "
        "en cascade comprend quatre niveaux de fallback : le modele v3 enrichi (F1 = 0.97 sur le corpus "
        "d'entrainement), le modele v2 (F1 = 0.91), un modele RoBERTa INT8 legacy, et enfin un classifieur "
        "logistique embarque d'environ 2 Ko qui garantit un resultat meme dans les cas les plus degeneres.",
        sty['body']
    ))

    story.append(add_heading('Vecteur de 38 Dimensions', sty['h2'], 1))
    story.append(Paragraph(
        "Chaque texte soumis a l'analyse est decompose en un vecteur de 38 caracteristiques numeriques, "
        "regroupees en neuf modules complementaires. Les sept premieres dimensions proviennent des scores "
        "heuristiques normalises : burstiness (regularite des longueurs de phrases), diversite lexicale (TTR), "
        "frequence des transitions mecaniques, perfection stylistique, voix generique, perplexite et profondeur "
        "semantique. Les modules syntaxiques ajoutent sept mesures de structure phrastique (longueur moyenne, "
        "ecart-type, ratio de questions, longueur moyenne des mots, voix passive). Les modules lexicaux "
        "contribuent six dimensions dont le ratio hapax, la densite de mots-outils et la diversite des bigrammes. "
        "Enfin, les modules de patterns, structure, semantique, personnalisation, paraphrase et style completent "
        "le vecteur pour atteindre 38 dimensions d'analyse.",
        sty['body']
    ))

    avail = W - 2*MARGIN
    mod_data = [
        ['Heuristiques', '7', 'burstiness, vocabulaire, transitions, perfection, voix, perplexite, profondeur'],
        ['Syntaxe', '7', 'longueur phrase (moy/max/min/std), ratio questions, longueur mots, voix passive'],
        ['Lexique', '6', 'TTR, hapax, mots-outils, bigrammes, densite chiffres, inverse-sqrt mots'],
        ['Patterns IA', '4', 'connecteurs ponderes, phrases generiques, adverbes de certitude, enumerations'],
        ['Structure', '4', 'CV paragraphes, ratio debuts connecteurs, compteur enumerations, nb paragraphes'],
        ['Semantique', '3', 'repetition semantique, paires suspectes, paires par phrase'],
        ['Personnalisation', '3', 'densite marqueurs, ratio pronoms, total marqueurs personnels'],
        ['Paraphrase', '2', 'densite paraphrase, nominalisations/verbes faibles/reformulations'],
        ['Style', '2', 'taux de repetition, TTR empreinte stylistique'],
    ]
    story.append(Spacer(1, 6))
    story.append(make_table(['Module', 'Dims', 'Caracteristiques'], mod_data, [avail*0.18, avail*0.08, avail*0.74]))
    story.append(Paragraph('Tableau 1 : Composition du vecteur de 38 dimensions', sty['caption']))

    story.append(add_heading('Etalonnage Multilingue', sty['h2'], 1))
    story.append(Paragraph(
        "UnRobot ne se limite pas a une seule langue. Le systeme integre un etalonnage specifique par langue, "
        "avec des seuils de decision optimises pour le francais, l'anglais et l'arabe. Sur le corpus de validation, "
        "les performances sont remarquables : le francais atteint un F1 de 0.9978 avec un Cohen d de 16.18 "
        "(separation quasi-totale entre distributions humaines et IA), l'anglais obtient un F1 de 0.9916 avec "
        "un Cohen d de 9.48, et l'arabe, malgre un corpus plus reduit de 149 echantillons, atteint un F1 de "
        "0.9667. La detection automatique de la langue s'effectue par analyse de frequence des mots-outils, "
        "ce qui permet a UnRobot de s'adapter transparentement au texte soumis sans intervention de l'utilisateur.",
        sty['body']
    ))

    perf_data = [
        ['FR', '2 881', '1 378 / 1 503', '0.30', '0.9978', '16.18'],
        ['EN', '2 409', '1 187 / 1 222', '0.50', '0.9916', '9.48'],
        ['AR', '149', '30 / 119', '0.45', '0.9667', '3.52'],
    ]
    story.append(Spacer(1, 6))
    story.append(make_table(['Langue', 'Echantillons', 'IA / Humain', 'Seuil', 'F1', "Cohen d"], perf_data,
                            [avail*0.10, avail*0.14, avail*0.18, avail*0.10, avail*0.12, avail*0.12]))
    story.append(Paragraph('Tableau 2 : Performances ML par langue (validation croisee 5-fold)', sty['caption']))

    # ── Chapter 3: Modules d'Analyse ──
    story.append(add_heading('Modules d\'Analyse', sty['h1'], 0))

    story.append(add_heading('20 Modules Pondérés', sty['h2'], 1))
    story.append(Paragraph(
        "Le registre d'analyse d'UnRobot comprend 29 modules, dont 20 contribuent directement au score composite "
        "de detection IA. Chaque module est defini par un identifiant unique, un libelle descriptif, un poids "
        "relatif dans le calcul du score final, et une fonction d'execution qui prend en entree le texte et un "
        "contexte d'analyse pour produire un resultat structure. Les poids sont geres par le LIC (Linguistic "
        "Intelligence Core), un systeme centralise qui stocke toutes les configurations de poids et de seuils "
        "dans un repertoire knowledge/, evitant toute valeur codee en dur dans les algorithmes.",
        sty['body']
    ))
    story.append(Paragraph(
        "Parmi les modules les plus discriminants, le module de perplexite (poids ~0.14) mesure la complexite "
        "textuelle et la previsibilite des n-grammes, signalant la tendance des modeles de langage a produire "
        "des textes statistiquement previsibles. Le module de burstiness (~0.13) detecte la regularite anormale "
        "des longueurs de phrases, caracteristique marquee des textes generes qui tendent a produire des phrases "
        "de 15 a 25 mots de maniere quasi-constante. Le module de vocabulaire (~0.10) evalue la diversite lexicale "
        "via le ratio type-token et le taux d'hapax legomena, les textes IA presentant souvent une richesse "
        "lexicale superficielle masquee par un vocabulaire etendu.",
        sty['body']
    ))
    story.append(Paragraph(
        "D'autres modules essentiels incluent la voix generique (~0.10) qui detecte l'absence de marqueurs "
        "personnels et d'opinions subjectives, les transitions mecaniques (~0.09) qui repèrent l'utilisation "
        "excessive de connecteurs logiques formulaires, et la structure IA (~0.09) qui identifie les schemas "
        "paragraphiques previsibles. Le module d'uniformite structurelle (Cohen d = 1.817, F1 = 0.878) detecte "
        "l'homogeneite transversale des comptes de phrases entre paragraphes.",
        sty['body']
    ))

    story.append(add_heading('9 Modules d\'Observation', sty['h2'], 1))
    story.append(Paragraph(
        "Neuf modules supplementaires fonctionnent en mode observation pure, avec un poids de zero, et ne "
        "modifient pas le score de detection. Ils fournissent neanmoins des informations precieuses dans "
        "l'interface forensique. Le module de stabilite de style analyse la coherence intra-textuelle entre "
        "les differentes sections. Le module de confiance identitaire compare le texte a un profil d'auteur "
        "stocke en base IndexedDB. Le module de derive de style mesure l'evolution par rapport aux donnees "
        "historiques de l'utilisateur. Le module de richesse structurelle evalue la diversite des structures "
        "de phrases. Le module de degenerescence est un composite de quatre sous-analyses : repetition de "
        "n-grammes, formulations generiques, monotonie structurelle et cycles de contenu. Enfin, les modules "
        "de composition/retrieval, de rythme de ponctuation, de preference syntaxique et de structure des "
        "propositions completent le panorama analytique.",
        sty['body']
    ))

    # ── Chapter 4: Pipeline GPTZero-Inspire ──
    story.append(add_heading('Pipeline GPTZero-Inspire', sty['h1'], 0))
    story.append(Paragraph(
        "Au-dela du score composite base sur les 20 modules pondérés, UnRobot integre un second pipeline "
        "d'analyse inspire des techniques popularisees par GPTZero. Ce pipeline enrichit le resultat d'analyse "
        "avec six sous-modules complementaires qui apportent une couche de sophistication supplementaire, "
        "particulierement utile pour les cas limites et les textes mixtes contenant des passages humains et "
        "des passages generes par IA.",
        sty['body']
    ))

    story.append(add_heading('Classification Mixte (Ternaire)', sty['h2'], 1))
    story.append(Paragraph(
        "Le classifieur mixte effectue une classification ternaire en trois categories : HUMAIN, MIXTE et IA. "
        "Il analyse la distribution des scores par phrase pour detecter une bimodalite significative. Lorsque "
        "l'ecart-type des scores depasse 12 et que les deux categories (phrases a score eleve et phrases a "
        "score faible) representent chacune au moins 15% du texte, le document est classe comme MIXTE. Ce "
        "systeme est particulierement utile pour detecter les textes partiellement reecrits ou les documents "
        "collaboratifs ou certaines sections ont ete generees par IA et d'autres redigees manuellement.",
        sty['body']
    ))

    story.append(add_heading('Lisseur HMM (Viterbi)', sty['h2'], 1))
    story.append(Paragraph(
        "Le lisseur base sur un Modele de Markov Cache (HMM) a deux etats (H = humain, A = IA) utilise "
        "l'algorithme de Viterbi pour determiner la sequence d'etats la plus probable. Le score brut de chaque "
        "phrase est discretise en trois bins (bas < 35, moyen 35-60, eleve >= 60), puis la matrice de "
        "transition (P(H vers H) = 0.85, P(H vers A) = 0.15, P(A vers A) = 0.85, P(A vers H) = 0.15) et "
        "les probabilites d'emission calibrees permettent de lisser les scores et d'eliminer les faux positifs "
        "isoles. Une phrase humaine isolee au milieu d'un texte IA ne sera plus signalee a tort comme suspecte.",
        sty['body']
    ))

    story.append(add_heading('Ponderation Documentaire', sty['h2'], 1))
    story.append(Paragraph(
        "Le module de ponderation documentaire ajuste le score composite en fonction des statistiques de "
        "distribution des scores : une variance elevee (> 400) tire le score vers le centre, un skewness "
        "positif (> 1.0) indiquant une minorite de phrases IA provoque une legere diminution, un skewness "
        "negatif (< -1.0) indiquant une minorite de phrases humaines provoque une legere augmentation, et "
        "un kurtosis excessif (> 2) signalant une distribution bimodale tire vers 50 (incertain). Le facteur "
        "d'ajustement est contraint entre 0.85 et 1.15, et le module necessite au minimum 4 phrases analysables "
        "de 20 caracteres chacune pour s'activer.",
        sty['body']
    ))

    story.append(add_heading('Pre-Classificateur ESL', sty['h2'], 1))
    story.append(Paragraph(
        "Inspiré par le taux de faux positifs de 1.1% de GPTZero sur les textes d'apprenants de langues, "
        "le pre-classificateur ESL detecte les signaux d'ecriture non-native pour reduire les fausses alertes. "
        "Il analyse les articles manquants, les connecteurs repetitifs, les faux-amis (pour le francais) et "
        "les structures syntaxiques simplifiees. Le score de nativete (0-100) et la confiance ESL (0-0.95) "
        "permettent d'appliquer un facteur d'ajustement maximal de 30% pour les textes a forte confiance ESL, "
        "evitant ainsi de penaliser injustement les auteurs non-natifs dont l'ecriture peut etre "
        "incorrectement classee comme generee par IA.",
        sty['body']
    ))

    story.append(add_heading('Bouclier Paraphrase', sty['h2'], 1))
    story.append(Paragraph(
        "Le bouclier paraphrase detecte les tentatives de contournement de la detection, c'est-a-dire les textes "
        "modifies specifiquement pour eviter l'identification comme contenu IA. Il analyse quatre types de "
        "signaux : les homoglyphes (caracteres cyrilliques ou grecs dissimules en caracteres latins, poids 35%), "
        "les caracteres invisibles de largeur nulle (U+200B, U+200C, poids 35%), les perturbations de casse "
        "(majuscules aleatoires en milieu de mot, poids 10%), et les motifs de paraphrase automatique "
        "(15+ motifs en francais et anglais, poids 20%). Lorsqu'un score de contournement depasse 30, "
        "le score IA final est augmente de jusqu'a 50 points, signalant clairement la tentative de manipulation.",
        sty['body']
    ))

    story.append(add_heading('Categories de Confiance', sty['h2'], 1))
    story.append(Paragraph(
        "Le systeme de confiance a cinq niveaux est calibre par langue pour fournir une interpretation "
        "humainement lisible du score de detection. Les seuils different significativement entre langues : "
        "pour l'anglais, les bornes sont [25, 50, 65, 75], pour le francais [15, 30, 39, 45], et pour "
        "l'arabe [23, 45, 59, 68]. Les cinq categories sont : tres probablement humain (taux d'erreur < 0.5%), "
        "probablement humain (< 3%), incertain (~15%), probablement IA (< 3%), et tres probablement IA (< 0.5%). "
        "Chaque categorie est associee a un code couleur Tailwind pour une visualisation immediate dans l'interface.",
        sty['body']
    ))

    # ── Chapter 5: Humanisation ──
    story.append(add_heading('Moteur d\'Humanisation', sty['h1'], 0))

    story.append(add_heading('Humanisation Globale v1', sty['h2'], 1))
    story.append(Paragraph(
        "Le moteur d'humanisation v1 comprend plus de 1 375 lignes de regles de reecriture basees sur des "
        "expressions regulieres, fonctionnant a 100% en local sans aucun appel reseau. Les regles couvrent "
        "plus de 50 categories distinctes regroupees en plusieurs familles : emphase (reduction des "
        "formulations emphatiques), notoriete (remplacement des tournures a visibilite), gérondif "
        "(simplification des constructions au gérondif), promo (elimination du langage promotionnel), "
        "vocabulaire IA (remplacement des termes stereotypiques de l'IA), et bien d'autres. Le moteur "
        "propose trois niveaux d'intensite (leger, modere, agressif) et six modes stylistiques (naturel, "
        "professionnel, academique, expert, personnel, persona).",
        sty['body']
    ))

    story.append(add_heading('Humanisation v2 avec Modes Progressifs', sty['h2'], 1))
    story.append(Paragraph(
        "La version 2 du moteur introduit sept modes stylistiques avec des cibles specifiques : Naturel "
        "(burstiness 70, vocabulaire 60, formalite 20), Academique (priorite profondeur, formalite 90), "
        "Business (perfection et structure, formalite 70), Journalistique (voix et burstiness prioritaires), "
        "Creatif (burstiness 85, vocabulaire 80, formalite 30), SEO (structure avec 14% de poids), et "
        "Technique (perfection, vocabulaire et profondeur, formalite 80). Cinq niveaux progressifs (0, 25, "
        "50, 75, 100) controlent finement le nombre maximal de regles par passe, les modifications "
        "structurelles, lexicales et de connecteurs.",
        sty['body']
    ))
    story.append(Paragraph(
        "Un systeme de protection integre preserve les mots-cles importants, les citations, et quatre "
        "domaines terminologiques (medical, juridique, programmation, scientifique). Des metriques de "
        "preservation du style mesurent la conservation du vocabulaire, du ton, de l'intention et du sens "
        "original tout au long du processus d'humanisation. La fonctionnalite Humaniser jusqu'a naturalite "
        "itere automatiquement la reecriture jusqu'a ce que le score IA descende en dessous d'une cible, "
        "avec un maximum de 5 passes successives.",
        sty['body']
    ))

    story.append(add_heading('Humanisation Ciblee', sty['h2'], 1))
    story.append(Paragraph(
        "L'humanisation ciblee ne reecrit que les phrases signalees en rouge (score IA superieur au seuil), "
        "proposant trois variantes (A/B/C) par phrase pour un choix utilisateur informe. L'intensite est "
        "adaptee automatiquement en fonction du score IA de chaque phrase : un score modere declenche une "
        "reecriture legere, un score eleve provoque une transformation plus agressive. Chaque modification "
        "est verifiee par une re-analyse complete (heuristique + ML) avant et apres, et un historique de "
        "versions avec diffs permet de revenir en arriere a tout moment.",
        sty['body']
    ))

    # ── Chapter 6: Forensique ──
    story.append(add_heading('Module Forensique', sty['h1'], 0))
    story.append(Paragraph(
        "La page Forensique d'UnRobot offre huit panneaux d'investigation approfondie pour les cas necessitant "
        "une analyse au-dela du simple score de detection. Le panneau de corrections propose des suggestions "
        "actionnables avec explications, exemples avant/apres et niveaux d'impact. Le panneau de plagiat "
        "utilise un algorithme MinHash avec 128 fonctions de hachage pour l'estimation de Jaccard, un "
        "empreintage par windowing (fenetre de 4), une similarite cosinus TF-IDF et une detection multi-grammes "
        "(n=3,4,5) au niveau des caracteres et des lemmes.",
        sty['body']
    ))
    story.append(Paragraph(
        "La timeline des phrases visualise le score IA de chaque phrase avec un code couleur (propre, suspect, "
        "signale). Le graphe d'evidences represente les elements de preuve et leurs correlations sous forme de "
        "noeuds et d'aretes. La simulation de detection reproduit le comportement de six detecteurs externes "
        "pour anticiper la reaction d'autres outils. La heatmap d'humanisation cartographie visuellement les "
        "zones necessitant une intervention. Le panneau de distance de style calcule la similarite cosinus "
        "et la distance euclidienne sur six dimensions d'empreinte. Le laboratoire de coherence mesure l'Indice "
        "de Coherence d'Auteur (ACI) par section, et le panneau de derive de signature fournit des explications "
        "en langage naturel de l'evolution stylistique detectee.",
        sty['body']
    ))

    # ── Chapter 7: Interface Utilisateur ──
    story.append(add_heading('Interface Utilisateur', sty['h1'], 0))
    story.append(Paragraph(
        "L'interface d'UnRobot est construite avec React 19, TypeScript en mode strict, Tailwind CSS 4 et "
        "le systeme de composants shadcn/ui (Radix UI). L'application comprend six pages principales "
        "accessibles via React Router v6 : le Tableau de bord (vue d'ensemble), l'Analyse (detection complete "
        "avec score composite, checklist, metriques detaillees, mode Recherche et transfert learning), "
        "l'Intelligence (moteur d'humanisation avec 7 modes, 5 niveaux d'intensite, profils de redacteur, "
        "coach d'ecriture, empreintes, evolution, comparaison avant/apres et replay des transformations), "
        "la Forensique (8 onglets d'investigation), les Laboratoires (tableau de bord d'apprentissage, "
        "historique d'analyse en localStorage, profil linguistique, experiences) et l'Innovation (notes de "
        "recherche, benchmarks, Knowledge Packs, feature flags et suivi de la roadmap).",
        sty['body']
    ))
    story.append(Paragraph(
        "Le systeme de design utilise une palette personnalisee avec --color-signal (violet #6B4FBB pour "
        "l'IA/machine) et --color-ambre (#C17F4A pour l'humain), une typographie duale avec font-human "
        "(serif, italique) pour le contenu humain et font-machine (monospace) pour le contenu machine. "
        "Le theme sombre est active par defaut avec support du theme systeme. La navigation est responsive "
        "avec un sidebar repliable sur desktop et un menu hamburger sur mobile, incluant un lien de saut "
        "vers le contenu conforme WCAG 2.1 AA.",
        sty['body']
    ))

    # ── Chapter 8: Performances ──
    story.append(add_heading('Performances', sty['h1'], 0))
    story.append(Paragraph(
        "Les performances d'UnRobot ont ete rigoureusement mesurees sur quatre tailles de texte (1 000, "
        "10 000, 50 000 et 100 000 mots) en style IA et humain. L'analyse complete (20 modules) s'execute "
        "en moins de 5.6 ms pour un texte de 1 000 mots, et en 651 ms pour 100 000 mots de style IA. "
        "Le cumul de toutes les analyses (style distance, coherence, coach d'ecriture, profils, derive "
        "de signature, moteur de patterns, detection d'humanisation, moteur forensique) reste inferieur "
        "a 25 ms pour un texte standard.",
        sty['body']
    ))

    perf_rows = [
        ['1 000', 'IA', '5.65', '178 549', '+32.95'],
        ['1 000', 'Humain', '4.84', '204 411', '+31.60'],
        ['10 000', 'IA', '47.40', '205 844', '-37.97'],
        ['10 000', 'Humain', '39.54', '245 061', '-12.77'],
        ['50 000', 'IA', '337.69', '144 131', '+10.69'],
        ['50 000', 'Humain', '299.37', '161 638', '-93.98'],
        ['100 000', 'IA', '651.01', '149 473', '-8.90'],
        ['100 000', 'Humain', '547.05', '176 913', '+27.24'],
    ]
    story.append(Spacer(1, 6))
    story.append(make_table(['Mots', 'Style', 'Temps (ms)', 'Mots/s', 'Delta Memoire (MB)'], perf_rows,
                            [avail*0.15, avail*0.15, avail*0.18, avail*0.22, avail*0.30]))
    story.append(Paragraph('Tableau 3 : Performances brutes par taille de texte', sty['caption']))

    story.append(Paragraph(
        "Le test de fuite memoire (20 iterations) montre une croissance de -5.88 MB, ce qui confirme l'absence "
        "de fuite. La taille totale du bundle est de 27 783 Ko repartis en 48 chunks, dont le module ONNX "
        "WASM SIMD-threaded represente 26 199 Ko (94% du bundle), le JS principal 719 Ko, le JS ONNX 387 Ko, "
        "le worker de traitement de texte 225 Ko et le CSS 58 Ko. Le worker Web dedie au traitement de texte "
        "garantit que l'interface reste reactive meme lors de l'analyse de documents volumineux.",
        sty['body']
    ))

    # ── Chapter 9: API et Integration ──
    story.append(add_heading('API et Integration', sty['h1'], 0))
    story.append(Paragraph(
        "L'API REST d'UnRobot est un serveur HTTP Node.js leger sans dependance externe (uniquement les "
        "modules standards de Node.js), ce qui en facilite le deploiement et reduit la surface d'attaque. "
        "Elle expose six endpoints : /api/analyze (analyse complete), /api/humanize (humanisation avec "
        "parametres d'intensite, mode, score cible et passes maximales), /api/detect-humanization (detection "
        "de textes prealablement humanises), /api/targeted-humanize (humanisation ciblee phrase par phrase), "
        "ainsi que les endpoints de sante et de gestion des versions. Le port par defaut est 3456, "
        "configurable via la variable d'environnement PORT, avec CORS active pour tous les origines.",
        sty['body']
    ))
    story.append(Paragraph(
        "L'application de bureau Tauri offre quatre commandes Rust : lecture de documents (supportant .docx, "
        ".odt, .txt, .md, .csv, .json, .xml, .html, .rtf, .tex, .log avec extraction de texte nativement "
        "pour les formats ZIP/XML), lecture batch de multiples fichiers, scan recursif de repertoires et "
        "sauvegarde de documents. Les plugins tauri-plugin-fs, tauri-plugin-dialog et tauri-plugin-shell "
        "completent les capacites d'integration desktop.",
        sty['body']
    ))

    # ── Chapter 10: Export ──
    story.append(add_heading('Capacites d\'Export', sty['h1'], 0))
    story.append(Paragraph(
        "UnRobot propose six formats d'export de rapports d'analyse : JSON (donnees completes avec metadonnees), "
        "PDF (rapport imprimable avec graphiques radar, barres de metriques par module et comparaison "
        "avant/apres humanisation), rapport scientifique (format academique), DOCX (document Word), "
        "Markdown (rapport structure) et JSON de corrections (suggestions actionnables uniquement). "
        "En complement, le texte humanise peut etre telecharge en .txt ou copie dans le presse-papiers "
        "en un clic. Le module de plagiat supporte l'import de references textuelles pour enrichir "
        "le corpus de comparaison.",
        sty['body']
    ))

    # ── Chapter 11: Stack Technique ──
    story.append(add_heading('Stack Technique', sty['h1'], 0))
    stack_rows = [
        ['Frontend', 'React 19, TypeScript (strict), Vite, Tailwind CSS 4'],
        ['Composants', 'shadcn/ui (Radix UI), Lucide React, React Router v6'],
        ['Etat / Data', 'TanStack Query, Sonner (toasts), IndexedDB, localStorage'],
        ['ML Runtime', 'ONNX Runtime Web (WebAssembly, SIMD-threaded)'],
        ['Desktop', 'Tauri (Rust), tauri-plugin-fs/dialog/shell'],
        ['API', 'Node.js HTTP (zero dependance), port 3456'],
        ['Tests', 'Vitest (2 135 tests), Stryker (mutation testing)'],
        ['I18n', 'React Context, FR (defaut) / EN'],
    ]
    story.append(make_table(['Couche', 'Technologies'], stack_rows, [avail*0.22, avail*0.78]))
    story.append(Paragraph('Tableau 4 : Stack technique complete', sty['caption']))

    # Build
    doc = TocDocTemplate(output_path, pagesize=A4,
                         leftMargin=MARGIN, rightMargin=MARGIN,
                         topMargin=2*cm, bottomMargin=2*cm,
                         title='UnRobot - Rapport de Presentation',
                         author='UnRobot Team',
                         subject='Presentation du produit UnRobot et ses fonctionnalites')
    doc.multiBuild(story, onLaterPages=page_header_footer, onFirstPage=page_header_footer)

def build_cover_pdf(path):
    from reportlab.pdfgen import canvas
    c = canvas.Canvas(path, pagesize=A4)
    c.saveState()
    # Background
    c.setFillColor(PAGE_BG)
    c.rect(0, 0, W, H, fill=1, stroke=0)
    # Grid
    c.setStrokeColor(colors.HexColor('#2e4551'))
    c.setStrokeAlpha(0.04)
    c.setLineWidth(0.5)
    for x in range(0, int(W)+1, 50):
        c.line(x, 0, x, H)
    for y in range(0, int(H)+1, 50):
        c.line(0, y, W, y)
    c.setStrokeAlpha(1.0)
    # Anchor line
    c.setStrokeColor(HEADER_FILL)
    c.setLineWidth(6)
    c.line(95, H-112, 95, 112)
    # Kicker
    c.setFillColor(TEXT_MUTED)
    c.setFont('FreeSerif', 11)
    c.drawString(135, H-168, 'RAPPORT DE PRESENTATION PRODUIT')
    # Title
    c.setFillColor(TEXT_PRIMARY)
    c.setFont('FreeSerif-Bold', 62)
    c.drawString(135, H-337, 'UnRobot')
    # Summary
    c.setFillColor(TEXT_MUTED)
    c.setFont('FreeSerif', 14)
    summary_lines = [
        'Detection d\'IA 100% cote client. Analyse, humanisation et',
        'expertise forensique des textes generees par intelligence',
        'artificielle.'
    ]
    y_sum = H - 500
    for line in summary_lines:
        c.drawString(135, y_sum, line)
        y_sum -= 22
    # Meta
    c.setFont('FreeSerif', 11)
    c.drawString(135, H-750, 'Version 3.0 - Pipeline XGBoost/ONNX')
    c.drawString(135, H-768, '38 dimensions - Multilingue FR/EN/AR')
    c.drawString(135, H-786, 'Juillet 2025')
    # Badge
    c.setFillColor(ACCENT)
    c.roundRect(W-200, H-178, 120, 24, 4, fill=1, stroke=0)
    c.setFillColor(colors.white)
    c.setFont('FreeSerif-Bold', 9)
    c.drawCentredString(W-140, H-171, 'OPEN SOURCE')
    # Footer line
    c.setStrokeColor(BORDER)
    c.setLineWidth(0.5)
    c.line(135, 70, W-60, 70)
    # Footer text
    c.setFillColor(TEXT_MUTED)
    c.setFont('FreeSerif', 8)
    c.drawString(135, 50, 'freemind25 / UnRobot')
    c.restoreState()
    c.save()

# ━━ MAIN ━━
if __name__ == '__main__':
    OUT = '/home/z/my-project/download/UnRobot_Rapport_Presentation.pdf'

    # 1. Generate cover
    cover_pdf = '/home/z/my-project/scripts/cover_presentation.pdf'
    build_cover_pdf(cover_pdf)

    # 2. Generate body
    body_pdf = '/home/z/my-project/scripts/body_presentation.pdf'
    build_body(body_pdf)

    # 3. Merge
    from pypdf import PdfReader, PdfWriter
    writer = PdfWriter()
    if os.path.exists(cover_pdf):
        writer.append_pages_from_reader(PdfReader(cover_pdf))
    writer.append_pages_from_reader(PdfReader(body_pdf))
    writer.write(OUT)
    print(f'OK: {OUT}')
    for f in [cover_pdf, body_pdf]:
        if os.path.exists(f): os.remove(f)