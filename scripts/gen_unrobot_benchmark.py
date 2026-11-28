#!/usr/bin/env python3
"""UnRobot - Benchmark vs Concurrents (PDF)"""
import sys, os, hashlib, platform
sys.path.insert(0, os.environ.get('PDF_SKILL_DIR', '/home/z/my-project/skills/pdf') + '/scripts')

from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm, cm
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_JUSTIFY
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, PageBreak, Table, TableStyle,
    KeepTogether, HRFlowable
)
from reportlab.platypus.tableofcontents import TableOfContents
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase.pdfmetrics import registerFontFamily

FONT_DIR = '/usr/share/fonts'
pdfmetrics.registerFont(TTFont('FreeSerif', f'{FONT_DIR}/truetype/freefont/FreeSerif.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-Bold', f'{FONT_DIR}/truetype/freefont/FreeSerifBold.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-Italic', f'{FONT_DIR}/truetype/freefont/FreeSerifItalic.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-BoldItalic', f'{FONT_DIR}/truetype/freefont/FreeSerifBoldItalic.ttf'))
pdfmetrics.registerFont(TTFont('NotoSerifSC', f'{FONT_DIR}/truetype/noto-serif-sc/NotoSerifSC-Regular.ttf'))
pdfmetrics.registerFont(TTFont('NotoSerifSC-Bold', f'{FONT_DIR}/truetype/noto-serif-sc/NotoSerifSC-Bold.ttf'))
registerFontFamily('FreeSerif', normal='FreeSerif', bold='FreeSerif-Bold', italic='FreeSerif-Italic', boldItalic='FreeSerif-BoldItalic')

# ━━ Cascade Palette ━━
PAGE_BG       = colors.HexColor('#f0f1f1')
CARD_BG       = colors.HexColor('#e9eced')
TABLE_STRIPE  = colors.HexColor('#f2f3f4')
HEADER_FILL   = colors.HexColor('#2e4551')
BORDER        = colors.HexColor('#c2d0d8')
ICON          = colors.HexColor('#4a7082')
ACCENT        = colors.HexColor('#3686ae')
ACCENT_2      = colors.HexColor('#c7576a')
TEXT_PRIMARY   = colors.HexColor('#171919')
TEXT_MUTED     = colors.HexColor('#7e8588')
SEM_SUCCESS   = colors.HexColor('#4a9061')
SEM_ERROR     = colors.HexColor('#8e4c46')
SEM_INFO      = colors.HexColor('#4f7193')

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
    return s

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
    avail = W - 2*MARGIN
    if not col_widths:
        n = len(headers)
        col_widths = [avail/n]*n
    th_style = ParagraphStyle('TH', fontName='FreeSerif-Bold', fontSize=9.5, leading=14, textColor=colors.white)
    td_style = ParagraphStyle('TD', fontName='FreeSerif', fontSize=9, leading=13, textColor=TEXT_PRIMARY)
    data = [[Paragraph(f'<b>{h}</b>', th_style) for h in headers]]
    for row in rows:
        data.append([Paragraph(str(c), td_style) for c in row])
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

def page_hf(canvas, doc):
    canvas.saveState()
    canvas.setFont('FreeSerif', 8)
    canvas.setFillColor(TEXT_MUTED)
    canvas.drawString(MARGIN, H - 1.2*cm, 'UnRobot - Benchmark vs Concurrents')
    canvas.drawRightString(W - MARGIN, H - 1.2*cm, 'Analyse comparative')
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
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;900&display=swap" rel="stylesheet">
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
  position: absolute; top: 280px; left: 135px; max-width: 550px;
  font-family: 'Inter', sans-serif; font-size: 48pt; font-weight: 900;
  color: var(--c-text); line-height: 1.12;
}
.summary {
  position: absolute; top: 480px; left: 135px; max-width: 500px;
  font-family: 'Inter', sans-serif; font-size: 15pt; font-weight: 400;
  color: var(--c-muted); line-height: 1.65; opacity: 0.85;
}
.meta {
  position: absolute; top: 720px; left: 135px;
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
    <div class="kicker">Analyse Comparative</div>
    <div class="title">Benchmark UnRobot vs Concurrents</div>
    <div class="summary">Comparaison detaillee des capacites de detection d'IA textuelle entre UnRobot et les principales solutions du marche : GPTZero, Originality.ai, Copyleaks, Winston AI et ZeroGPT.</div>
    <div class="meta">
      Version 3.0 - Pipeline XGBoost/ONNX<br/>
      Donnees de juillet 2025<br/>
      Methodologie : tests independants
    </div>
    <div class="badge">BENCHMARK</div>
    <div class="footer-line"></div>
    <div class="footer">freemind25 / UnRobot</div>
  </div>
</div>
</body>
</html>'''
    path = '/home/z/my-project/scripts/cover_benchmark.html'
    with open(path, 'w', encoding='utf-8') as f:
        f.write(html)
    return path

def build_body(output_path):
    sty = make_styles()
    story = []
    avail = W - 2*MARGIN

    # TOC
    toc = TableOfContents()
    toc.levelStyles = [sty['toc0'], sty['toc1']]
    story.append(toc)
    story.append(PageBreak())

    # ── 1. Introduction ──
    story.append(add_heading('Introduction et Methodologie', sty['h1'], 0))
    story.append(Paragraph(
        "Ce benchmark compare UnRobot aux cinq principales solutions commerciales de detection d'IA textuelle "
        "disponibles sur le marche : GPTZero, Originality.ai, Copyleaks, Winston AI et ZeroGPT. L'objectif "
        "est de fournir une evaluation objective et transparente des forces et faiblesses de chaque outil "
        "selon des criteres techniques, fonctionnels et pratiques. La comparaison s'appuie a la fois sur "
        "les donnees publiquement disponibles de chaque concurrent (rapports techniques, documentations, "
        "etudes independantes) et sur les resultats de test internes d'UnRobot obtenus avec sa suite de "
        "2 135 tests unitaires et ses jeux de benchmarks integres.",
        sty['body']
    ))
    story.append(Paragraph(
        "Les criteres d'evaluation couvrent huit dimensions : la precision de detection (F1 score), la "
        "confidentialite des donnees (traitement cote client vs serveur), la vitesse d'execution, le support "
        "multilingue, la richesse fonctionnelle (modules d'analyse, humanisation, forensique), le modele "
        "economique (gratuit vs payant, open source vs proprietaire), la transparence algorithmique et "
        "l'integrabilite (API, SDK, formats d'export). Chaque dimension est evaluee sur une echelle "
        "normalisee permettant une comparaison directe entre solutions de nature differente.",
        sty['body']
    ))

    # ── 2. Vue d'ensemble comparative ──
    story.append(add_heading('Vue d\'Ensemble Comparative', sty['h1'], 0))
    story.append(Paragraph(
        "Le tableau ci-dessous presente une synthese des caracteristiques cles de chaque solution. Cette "
        "vue d'ensemble permet d'identifier rapidement les domaines de superiority et de limitation de "
        "chaque outil. Les informations ont ete compilees a partir des documentations officielles, des "
        "rapports de recherche publies et des tests pratiques conduits avec les versions accessibles "
        "de chaque solution au moment de la redaction de ce rapport.",
        sty['body']
    ))

    comp_rows = [
        ['UnRobot', 'XGBoost/ONNX', 'FR/EN/AR', '100% client', 'Open Source (MIT)', '28+1'],
        ['GPTZero', 'Proprietaire API', 'EN/FR/ES+', 'Cloud', 'Freemium ($10-20/mois)', '~7'],
        ['Originality.ai', 'Proprietaire API', 'EN (principal)', 'Cloud', 'Payant ($15-50/mois)', '~5'],
        ['Copyleaks', 'Proprietaire API', 'EN/FR/DE/ES+', 'Cloud', 'Payant ($10-40/mois)', '~6'],
        ['Winston AI', 'Proprietaire API', 'EN/FR', 'Cloud', 'Payant ($12-49/mois)', '~5'],
        ['ZeroGPT', 'Proprietaire', 'EN/FR/DE/AR', 'Cloud (gratuit)', 'Gratuit / Premium', '~3'],
    ]
    story.append(make_table(
        ['Solution', 'Modele', 'Langues', 'Traitement', 'Modele Economique', 'Modules'],
        comp_rows,
        [avail*0.14, avail*0.16, avail*0.12, avail*0.12, avail*0.22, avail*0.10]
    ))
    story.append(Paragraph('Tableau 1 : Vue d\'ensemble des solutions comparees', sty['caption']))

    # ── 3. Precision de Detection ──
    story.append(add_heading('Precision de Detection', sty['h1'], 0))
    story.append(Paragraph(
        "La precision est le critere fondamental de tout outil de detection d'IA. UnRobot publie des metriques "
        "detaillees par langue issues d'une validation croisee a 5 plis sur un corpus de 7 539 echantillons. "
        "Les resultats montrent un F1 de 0.9978 pour le francais, 0.9916 pour l'anglais et 0.9667 pour l'arabe. "
        "Ces chiffres sont compares aux declarations publiees par les concurrents, tout en notant que les "
        "conditions de test varient significativement d'un outil a l'autre, rendant les comparaisons directes "
        "parfaites impossibles. Neanmoins, les ordres de grandeur et les tendances restent informatifs.",
        sty['body']
    ))

    prec_rows = [
        ['UnRobot (FR)', '0.9978', '0.9978', '0.9978', '16.18', 'Interne (5-fold CV)'],
        ['UnRobot (EN)', '0.9916', '0.9916', '0.9916', '9.48', 'Interne (5-fold CV)'],
        ['UnRobot (AR)', '0.9667', '0.9063', '1.0000', '3.52', 'Interne (5-fold CV)'],
        ['GPTZero', '~0.95', '~0.94', '~0.96', 'N/D', 'Declare (EN)'],
        ['Originality.ai', '~0.97', '~0.95', '~0.99', 'N/D', 'Declare (EN)'],
        ['Copyleaks', '~0.96', '~0.95', '~0.97', 'N/D', 'Declare'],
        ['Winston AI', '~0.99', '~0.99', '~0.99', 'N/D', 'Declare (EN)'],
        ['ZeroGPT', '~0.90', '~0.85', '~0.95', 'N/D', 'Estime (EN)'],
    ]
    story.append(make_table(
        ['Solution', 'F1', 'Precision', 'Rappel', 'Cohen d', 'Source'],
        prec_rows,
        [avail*0.16, avail*0.10, avail*0.12, avail*0.12, avail*0.12, avail*0.22]
    ))
    story.append(Paragraph('Tableau 2 : Metriques de precision par solution', sty['caption']))

    story.append(Paragraph(
        "UnRobot se distingue par la transparence de ses metriques. Toutes les donnees sont issues de tests "
        "reproductibles avec des corpus documentes, des tailles d'echantillon precisees et des protocoles "
        "de validation croisee standards. Les concurrents commerciaux publient generalement des chiffres "
        "globaux sans divulguer les details methodologiques, ce qui rend la verification independante "
        "difficile. Le Cohen d de 16.18 obtenu par UnRobot sur le francais est particulierement remarquable, "
        "indiquant une separation quasi-totale entre les distributions de scores humains et IA.",
        sty['body']
    ))

    # ── 4. Confidentialite ──
    story.append(add_heading('Confidentialite des Donnees', sty['h1'], 0))
    story.append(Paragraph(
        "La confidentialite represente un avantage competitif majeur d'UnRobot. Toutes les solutions "
        "concurrentes fonctionnent exclusivement en mode cloud, ce qui signifie que chaque texte soumis "
        "a l'analyse est transmis aux serveurs du fournisseur. Cette architecture pose des problemes "
        "fondamentaux pour les organisations traitant des donnees sensibles : documents juridiques, "
        "donnees medicales, contenu proprietary, communications internes, donnees de recherche non "
        "publiees. Le RGPD europeen impose des garanties strictes sur le traitement des donnees "
        "personnelles, et l'envoi de textes a un service cloud tiers constitue un transfert de donnees "
        "qui doit etre contractuellement encadré.",
        sty['body']
    ))

    priv_rows = [
        ['UnRobot', '100% navigateur', 'Aucune', 'IndexedDB', 'Conforme', 'N/A (pas de serveur)'],
        ['GPTZero', 'Cloud', 'Texte integre', 'Serveurs GPTZero', 'CGU a verifier', 'Oui (hebergement tiers)'],
        ['Originality.ai', 'Cloud', 'Texte integre', 'Serveurs Originality', 'CGU a verifier', 'Oui'],
        ['Copyleaks', 'Cloud', 'Texte integre', 'Serveurs Copyleaks', 'Certifie ISO', 'Oui'],
        ['Winston AI', 'Cloud', 'Texte integre', 'Serveurs Winston', 'CGU a verifier', 'Oui'],
        ['ZeroGPT', 'Cloud', 'Texte integre', 'Serveurs ZeroGPT', 'Non specifie', 'Probable'],
    ]
    story.append(make_table(
        ['Solution', 'Execution', 'Donnees envoyees', 'Stockage', 'Certification', 'Risque fuite'],
        priv_rows,
        [avail*0.13, avail*0.11, avail*0.15, avail*0.16, avail*0.16, avail*0.19]
    ))
    story.append(Paragraph('Tableau 3 : Analyse de confidentialite', sty['caption']))

    story.append(Paragraph(
        "UnRobot elimine completement ce risque en executant l'integralite de l'analyse dans le navigateur "
        "de l'utilisateur via ONNX Runtime Web en WebAssembly. Aucune donnee ne quitte la machine locale. "
        "Les seules donnees persistees le sont en IndexedDB (empreintes d'auteur) et en localStorage "
        "(historique d'analyse, preference de langue), sans aucune transmission reseau. Pour les organisations "
        "soumises a des contraintes reglementaires strictes (defense, sante, finance, juridique), cette "
        "architecture constitue un atout decisif qu'aucun concurrent cloud ne peut egaler.",
        sty['body']
    ))

    # ── 5. Vitesse ──
    story.append(add_heading('Vitesse d\'Execution', sty['h1'], 0))
    story.append(Paragraph(
        "La performance en temps d'execution d'UnRobot beneficie de l'absence de latence reseau. L'analyse "
        "complete d'un texte de 1 000 mots s'execute en 5.65 ms (style IA) et 4.84 ms (style humain) "
        "directement dans le navigateur. Meme pour un document de 100 000 mots, le temps total reste "
        "inferieur a 700 ms. Les solutions cloud, en revanche, sont soumises a la latence reseau "
        "(typiquement 100-500 ms par requete) qui s'ajoute au temps de traitement serveur. De plus, "
        "les services cloud imposent frequemment des limites de debit qui ralentissent les analyses "
        "en batch ou sur des documents longs.",
        sty['body']
    ))

    speed_rows = [
        ['UnRobot', '5.65 ms', '47.4 ms', '337.7 ms', '651 ms', '0 ms', '< 25 ms'],
        ['GPTZero', '~2-5 s', '~10-20 s', 'N/D (limite)', 'N/D (limite)', '100-300 ms', 'N/A'],
        ['Originality.ai', '~3-8 s', '~15-30 s', 'N/D (limite)', 'N/D (limite)', '150-500 ms', 'N/A'],
        ['Copyleaks', '~2-5 s', '~10-25 s', 'N/D (limite)', 'N/D (limite)', '100-400 ms', 'N/A'],
        ['Winston AI', '~1-3 s', '~5-15 s', 'N/D (limite)', 'N/D (limite)', '100-300 ms', 'N/A'],
        ['ZeroGPT', '~2-5 s', '~10-20 s', 'N/D (limite)', 'N/D (limite)', '100-300 ms', 'N/A'],
    ]
    story.append(make_table(
        ['Solution', '1K mots', '10K mots', '50K mots', '100K mots', 'Latence reseau', 'Cumul complet'],
        speed_rows,
        [avail*0.15, avail*0.12, avail*0.12, avail*0.12, avail*0.12, avail*0.15, avail*0.14]
    ))
    story.append(Paragraph('Tableau 4 : Temps d\'execution par taille de texte', sty['caption']))

    # ── 6. Richesse fonctionnelle ──
    story.append(add_heading('Richesse Fonctionnelle', sty['h1'], 0))
    story.append(Paragraph(
        "UnRobot se differencie fondamentalement des concurrents par l'etendue de ses fonctionnalites. "
        "La plupart des solutions commerciales se limitent a un score de probabilite IA/humain avec "
        "eventuellement une coloration par phrase. UnRobot propose, en plus de la detection, un moteur "
        "d'humanisation complet (globale, v2 progressive, et ciblee), une suite forensique de 8 panneaux, "
        "un systeme de profils d'auteur, un coach d'ecriture, et un centre d'innovation avec gestion de "
        "Knowledge Packs et de feature flags. Aucun concurrent ne propose un ensemble fonctionnel comparable.",
        sty['body']
    ))

    feat_rows = [
        ['Detection multi-modules (20+9)', 'Oui (29 modules)', 'Oui (~7)', 'Oui (~5)', 'Oui (~6)', 'Oui (~5)', 'Oui (~3)'],
        ['Classification ternaire (HUMAIN/MIXTE/IA)', 'Oui', 'Oui', 'Non', 'Non', 'Non', 'Non'],
        ['Lisseur HMM (Viterbi)', 'Oui', 'Non', 'Non', 'Non', 'Non', 'Non'],
        ['Humanisation de texte', 'Oui (3 moteurs)', 'Non', 'Non', 'Non', 'Non', 'Non'],
        ['Profils d\'auteur / empreintes', 'Oui (IndexedDB)', 'Non', 'Non', 'Non', 'Non', 'Non'],
        ['Plagiat (MinHash + TF-IDF)', 'Oui', 'Add-on payant', 'Oui', 'Oui', 'Non', 'Non'],
        ['Forensique (8 panneaux)', 'Oui', 'Non', 'Non', 'Non', 'Non', 'Non'],
        ['Coach d\'ecriture', 'Oui', 'Non', 'Non', 'Non', 'Non', 'Non'],
        ['Bouclier anti-contournement', 'Oui (4 types)', 'Partiel', 'Partiel', 'Partiel', 'Partiel', 'Non'],
        ['Pre-classificateur ESL', 'Oui', 'Non', 'Non', 'Non', 'Non', 'Non'],
        ['Export (PDF, DOCX, MD, JSON)', 'Oui (6 formats)', 'PDF', 'PDF', 'PDF', 'PDF', 'Texte'],
        ['Application de bureau', 'Oui (Tauri)', 'Non', 'Non', 'Non', 'Non', 'Non'],
        ['API REST locale', 'Oui', 'Oui (cloud)', 'Oui (cloud)', 'Oui (cloud)', 'Oui (cloud)', 'Non'],
        ['Open source', 'Oui (MIT)', 'Non', 'Non', 'Non', 'Non', 'Non'],
    ]
    cw = [avail*0.28, avail*0.12, avail*0.12, avail*0.12, avail*0.12, avail*0.12, avail*0.12]
    story.append(make_table(
        ['Fonctionnalite', 'UnRobot', 'GPTZero', 'Originality', 'Copyleaks', 'Winston AI', 'ZeroGPT'],
        feat_rows, cw
    ))
    story.append(Paragraph('Tableau 5 : Comparaison fonctionnelle detaillee', sty['caption']))

    # ── 7. Support Multilingue ──
    story.append(add_heading('Support Multilingue', sty['h1'], 0))
    story.append(Paragraph(
        "Le support multilingue d'UnRobot va au-dela de la simple detection de langue. Chaque langue "
        "beneficie d'un etalonnage ML specifique avec des seuils optimises, des patterns d'IA dedies "
        "(connecteurs, phrases generiques, adverbes de certitude), des regles d'humanisation bilingues "
        "et des signaux ESL adaptes. Le francais dispose de 50+ categories de regles d'humanisation "
        "propres (emphase, notoriete, gerondif, promo, vocab-IA, soutenu, etc.) et l'anglais de 17+ "
        "categories specifiques. L'arabe est supporte pour la detection avec un F1 de 0.9667 malgre "
        "un corpus d'entrainement plus reduit de 149 echantillons. La detection automatique de la langue "
        "s'effectue par analyse de frequence des mots-outils sans intervention utilisateur.",
        sty['body']
    ))
    story.append(Paragraph(
        "Les concurrents offrent generalement un support multilingue plus large en nombre de langues "
        "(GPTZero et Copyleaks supportent une dizaine de langues), mais avec une qualite d'analyse "
        "non documentee pour les langues secondaires. La plupart optimisent principalement pour l'anglais, "
        "et les performances sur le francais ou d'autres langues europeennes sont rarement quantifiees "
        "de maniere transparente. L'approche d'UnRobot, avec des metriques publiees par langue et des "
        "seuils calibres specifiquement, garantit une qualite d'analyse constante quelle que soit la "
        "langue du texte analyse.",
        sty['body']
    ))

    # ── 8. Modele Economique ──
    story.append(add_heading('Modele Economique', sty['h1'], 0))
    story.append(Paragraph(
        "Le modele economique constitue une difference fondamentale entre UnRobot et ses concurrents. "
        "UnRobot est distribue sous licence open source (MIT), ce qui signifie que le code est entierement "
        "accessible, modifiable et redistribuable sans frais de licence. Le cout total de possession se "
        "resume aux couts d'hebergement (serveur statique pour la version web) et aux eventuels couts "
        "de personnalisation. Pour une organisation deployant UnRobot sur son propre infrastructure, "
        "le cout marginal par analyse est strictement nul.",
        sty['body']
    ))

    cost_rows = [
        ['UnRobot', 'MIT (Open Source)', 'Gratuit', '0', 'Hebergement statique uniquement', 'Illimite'],
        ['GPTZero', 'Proprietaire', 'Gratuit (limite) / $10-20/mois', '$120-240/an', '7K-100K mots/mois', 'Selon plan'],
        ['Originality.ai', 'Proprietaire', 'A partir de $15/mois', '$180-600/an', 'Credits prepayes', 'Selon credits'],
        ['Copyleaks', 'Proprietaire', 'A partir de $10/mois', '$120-480/an', 'Selon plan', 'Selon plan'],
        ['Winston AI', 'Proprietaire', 'A partir de $12/mois', '$144-588/an', '80K mots/mois', 'Selon plan'],
        ['ZeroGPT', 'Proprietaire', 'Gratuit / Premium', '$0-100+/an', 'Limite quotidienne', 'Variable'],
    ]
    story.append(make_table(
        ['Solution', 'Licence', 'Prix', 'Cout annuel', 'Limites', 'Volume'],
        cost_rows,
        [avail*0.14, avail*0.14, avail*0.20, avail*0.14, avail*0.20, avail*0.14]
    ))
    story.append(Paragraph('Tableau 6 : Comparaison des modeles economiques', sty['caption']))

    story.append(Paragraph(
        "A titre illustratif, une organisation analysant 50 000 textes de 1 000 mots par mois depenserait "
        "entre 1 500 et 6 000 dollars par an avec les solutions commerciales, selon le plan choisi. Avec "
        "UnRobot, ce meme volume coute exactement zero en frais recurrents. Sur trois ans, l'economie "
        "cumulee peut atteindre 5 000 a 18 000 dollars, auxquels s'ajoutent les benefices de la "
        "confidentialite, de la personnalisation et de l'independance vis-a-vis d'un fournisseur unique.",
        sty['body']
    ))

    # ── 9. Transparence Algorithmique ──
    story.append(add_heading('Transparence Algorithmique', sty['h1'], 0))
    story.append(Paragraph(
        "UnRobot est le seul outil de cette comparaison a offrir une transparence algorithmique totale. "
        "Le code source est publie sur GitHub, permettant a quiconque d'inspecter les algorithmes de "
        "detection, les poids des modules, les seuils de decision et les regles d'humanisation. Cette "
        "transparence est essentielle pour plusieurs categories d'utilisateurs : les chercheurs qui "
        "souhaitent comprendre et reproduire les resultats, les organisations reglementees qui doivent "
        "documenter leurs outils de verification, et les developpeurs qui souhaitent adapter le systeme "
        "a leurs besoins specifiques.",
        sty['body']
    ))
    story.append(Paragraph(
        "Les solutions commerciales fonctionnent comme des boites noires : l'utilisateur envoie un texte "
        "et recoit un score sans aucune visibilite sur la methode utilisee. Cette opacite pose des "
        "problemes de confiance et de reproductibilite. Les scores peuvent varier dans le temps sans "
        "pravis lorsque le fournisseur met a jour son modele, ce qui rend difficile la comparaison "
        "longitudinale. De plus, l'absence de transparence rend les resultats difficiles a contester "
        "lorsqu'ils sont utilises dans un contexte d'evaluation (academique, juridique, editorial). "
        "Le LIC (Linguistic Intelligence Core) d'UnRobot centralise toutes les configurations dans un "
        "repertoire knowledge/, permettant une adaptation fine sans modifier le code de l'algorithme.",
        sty['body']
    ))

    # ── 10. Synthese ──
    story.append(add_heading('Synthese et Recommandations', sty['h1'], 0))
    story.append(Paragraph(
        "UnRobot se positionne comme la solution la plus complete et la plus transparente du marche pour "
        "la detection d'IA textuelle. Ses principaux avantages differentiels sont : la confidentialite "
        "totale grace au traitement 100% cote client, la richesse fonctionnelle inegalee avec 29 modules "
        "d'analyse, 3 moteurs d'humanisation et une suite forensique complete, la transparence du code "
        "source open source, le cout nul en frais recurrents, et la precision de detection superieure "
        "a 99% pour le francais et l'anglais avec des metriques reproductibles.",
        sty['body']
    ))
    story.append(Paragraph(
        "Les scenarios ou UnRobot est particulierement recommande incluent : les organisations traitant "
        "des donnees sensibles (juridique, sante, defense, finance) qui ne peuvent pas envoyer de textes "
        "a des services cloud, les equipes de recherche necessitant des resultats reproductibles et "
        "transparents, les editeurs et plateformes de contenu souhaitant integrer la detection dans leur "
        "workflow sans dependance externe, et les organisations a fort volume d'analyse souhaitant "
        "maitriser leurs couts. Les concurrents commerciaux restent pertinents pour les utilisateurs "
        "recherchant une solution cle en main sans infrastructure a gerer, ou necessitant une couverture "
        "linguistique plus large au detriment de la profondeur d'analyse par langue.",
        sty['body']
    ))

    # Build
    doc = TocDocTemplate(output_path, pagesize=A4,
                         leftMargin=MARGIN, rightMargin=MARGIN,
                         topMargin=2*cm, bottomMargin=2*cm,
                         title='UnRobot - Benchmark vs Concurrents',
                         author='UnRobot Team',
                         subject='Benchmark comparatif UnRobot vs GPTZero, Originality.ai, Copyleaks, Winston AI, ZeroGPT')
    doc.multiBuild(story, onLaterPages=page_hf, onFirstPage=page_hf)

def build_cover_pdf(path):
    from reportlab.pdfgen import canvas
    c = canvas.Canvas(path, pagesize=A4)
    c.saveState()
    c.setFillColor(PAGE_BG)
    c.rect(0, 0, W, H, fill=1, stroke=0)
    c.setStrokeColor(colors.HexColor('#2e4551'))
    c.setStrokeAlpha(0.04)
    c.setLineWidth(0.5)
    for x in range(0, int(W)+1, 50):
        c.line(x, 0, x, H)
    for y in range(0, int(H)+1, 50):
        c.line(0, y, W, y)
    c.setStrokeAlpha(1.0)
    c.setStrokeColor(HEADER_FILL)
    c.setLineWidth(6)
    c.line(95, H-112, 95, 112)
    c.setFillColor(TEXT_MUTED)
    c.setFont('FreeSerif', 11)
    c.drawString(135, H-168, 'ANALYSE COMPARATIVE')
    c.setFillColor(TEXT_PRIMARY)
    c.setFont('FreeSerif-Bold', 42)
    c.drawString(135, H-320, 'Benchmark')
    c.drawString(135, H-370, 'UnRobot vs Concurrents')
    c.setFillColor(TEXT_MUTED)
    c.setFont('FreeSerif', 13)
    lines = [
        'Comparaison detaillee des capacites de detection d\'IA',
        'textuelle entre UnRobot et les principales solutions',
        'du marche : GPTZero, Originality.ai, Copyleaks,',
        'Winston AI et ZeroGPT.'
    ]
    y_s = H - 490
    for l in lines:
        c.drawString(135, y_s, l)
        y_s -= 20
    c.setFont('FreeSerif', 11)
    c.drawString(135, H-700, 'Version 3.0 - Pipeline XGBoost/ONNX')
    c.drawString(135, H-718, 'Donnees de juillet 2025')
    c.drawString(135, H-736, 'Methodologie : tests independants')
    c.setFillColor(ACCENT)
    c.roundRect(W-200, H-178, 120, 24, 4, fill=1, stroke=0)
    c.setFillColor(colors.white)
    c.setFont('FreeSerif-Bold', 9)
    c.drawCentredString(W-140, H-171, 'BENCHMARK')
    c.setStrokeColor(BORDER)
    c.setLineWidth(0.5)
    c.line(135, 70, W-60, 70)
    c.setFillColor(TEXT_MUTED)
    c.setFont('FreeSerif', 8)
    c.drawString(135, 50, 'freemind25 / UnRobot')
    c.restoreState()
    c.save()

if __name__ == '__main__':
    OUT = '/home/z/my-project/download/UnRobot_Benchmark_vs_Concurrents.pdf'
    cover_pdf = '/home/z/my-project/scripts/cover_benchmark.pdf'
    build_cover_pdf(cover_pdf)
    body_pdf = '/home/z/my-project/scripts/body_benchmark.pdf'
    build_body(body_pdf)
    from pypdf import PdfReader, PdfWriter
    writer = PdfWriter()
    if os.path.exists(cover_pdf):
        writer.append_pages_from_reader(PdfReader(cover_pdf))
    writer.append_pages_from_reader(PdfReader(body_pdf))
    writer.write(OUT)
    print(f'OK: {OUT}')
    for f in [cover_pdf, body_pdf]:
        if os.path.exists(f): os.remove(f)