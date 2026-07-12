#!/usr/bin/env python3
"""UnRobot - Notice d'Utilisation (PDF)"""
import sys, os, hashlib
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
    s['note'] = ParagraphStyle('Note', fontName='FreeSerif-Italic', fontSize=10, leading=15, textColor=ICON, alignment=TA_LEFT, spaceAfter=6, leftIndent=12, borderPadding=6, backColor=CARD_BG)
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
    th_s = ParagraphStyle('TH', fontName='FreeSerif-Bold', fontSize=9.5, leading=14, textColor=colors.white)
    td_s = ParagraphStyle('TD', fontName='FreeSerif', fontSize=9, leading=13, textColor=TEXT_PRIMARY)
    data = [[Paragraph(f'<b>{h}</b>', th_s) for h in headers]]
    for row in rows:
        data.append([Paragraph(str(c), td_s) for c in row])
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
    canvas.drawString(MARGIN, H - 1.2*cm, 'UnRobot - Notice d\'Utilisation')
    canvas.drawRightString(W - MARGIN, H - 1.2*cm, 'v3.0')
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
  font-family: 'Inter', sans-serif; font-size: 52pt; font-weight: 900;
  color: var(--c-text); line-height: 1.10;
}
.summary {
  position: absolute; top: 470px; left: 135px; max-width: 500px;
  font-family: 'Inter', sans-serif; font-size: 15pt; font-weight: 400;
  color: var(--c-muted); line-height: 1.65; opacity: 0.85;
}
.meta {
  position: absolute; top: 710px; left: 135px;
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
    <div class="kicker">Guide Utilisateur</div>
    <div class="title">Notice d'Utilisation</div>
    <div class="summary">Guide complet de toutes les fonctionnalites d'UnRobot : detection, humanisation, forensique, intelligence, laboratoires et innovation.</div>
    <div class="meta">
      Version 3.0 - Pipeline XGBoost/ONNX<br/>
      Multilingue FR / EN / AR<br/>
      Juillet 2025
    </div>
    <div class="badge">GUIDE</div>
    <div class="footer-line"></div>
    <div class="footer">freemind25 / UnRobot</div>
  </div>
</div>
</body>
</html>'''
    path = '/home/z/my-project/scripts/cover_notice.html'
    with open(path, 'w', encoding='utf-8') as f:
        f.write(html)
    return path

def B(text):
    return f'<b>{text}</b>'

def build_body(output_path):
    sty = make_styles()
    story = []
    avail = W - 2*MARGIN

    # TOC
    toc = TableOfContents()
    toc.levelStyles = [sty['toc0'], sty['toc1']]
    story.append(toc)
    story.append(PageBreak())

    # ── 1. Prise en main ──
    story.append(add_heading('Prise en Main', sty['h1'], 0))

    story.append(add_heading('Acces a l\'application', sty['h2'], 1))
    story.append(Paragraph(
        "UnRobot est accessible sous trois formes. La premiere est l'application web Next.js, deployable "
        "sur tout serveur supportant l'hébergement de fichiers statiques (Vercel, Netlify, GitHub Pages, "
        "serveur Apache/Nginx). Une fois deployee, ouvrez simplement l'URL dans un navigateur moderne "
        "supportant WebAssembly (Chrome, Firefox, Safari, Edge). La deuxieme est l'application de bureau "
        "Tauri, disponible pour Windows, macOS et Linux, qui fonctionne entierement hors ligne apres "
        "installation. La troisieme est l'API REST, demarree via la commande <b>npx tsx src/api/server.ts</b> "
        "sur le port 3456 par defaut (configurable via la variable d'environnement PORT).",
        sty['body']
    ))

    story.append(add_heading('Navigation et interface', sty['h2'], 1))
    story.append(Paragraph(
        "L'interface comprend six pages principales accessibles via la barre de navigation laterale. Sur "
        "desktop, la sidebar est repliable pour maximiser l'espace d'edition. Sur mobile, un menu hamburger "
        "remplace la sidebar. Un lien de saut vers le contenu (skip-to-content) est accessible pour la "
        "conformite WCAG 2.1 AA. Le theme sombre est active par defaut, avec la possibilite de basculer "
        "vers le theme systeme. L'interface est disponible en francais (par defaut) et en anglais, la "
        "prefrence etant stockee en localStorage. Un indicateur MLStatus en haut de la page affiche l'etat "
        "de chargement du modele ONNX (chargement en cours, pret, erreur).",
        sty['body']
    ))

    story.append(add_heading('Saisie de texte', sty['h2'], 1))
    story.append(Paragraph(
        "Trois methodes de saisie sont disponibles. La premiere est l'editeur de texte integre (zone de "
        "saisie) ou vous pouvez coller ou taper directement votre texte. La deuxieme est le glisser-deposer "
        "(drag and drop) de fichiers directement dans la zone de saisie, supportant les formats .txt, "
        ".md, .csv, .json, .xml, .html, .rtf, .tex et .log. La troisieme est le chargement de fichiers "
        "via l'application de bureau Tauri, qui supporte en plus les formats .docx et .odt avec extraction "
        "native du texte. Des textes d'exemple precharges sont egalement disponibles pour une prise en main "
        "rapide. L'analyse automatique se declenche deux secondes apres la derniere modification du texte, "
        "via requestIdleCallback pour ne pas bloquer l'interface.",
        sty['body']
    ))

    # ── 2. Page Analyse ──
    story.append(add_heading('Page Analyse', sty['h1'], 0))

    story.append(add_heading('Score composite et classification', sty['h2'], 1))
    story.append(Paragraph(
        "La page Analyse est le coeur fonctionnel d'UnRobot. Apres saisie du texte, le score composite "
        "s'affiche immediatement sous forme d'une jauge visuelle et d'un chiffre pourcentage. Ce score "
        "resulte de la combinaison ponderee de 20 modules d'analyse. La classification s'effectue selon "
        "le pipeline GPTZero-inspire en trois etapes : le score composite est d'abord ajuste par le "
        "pre-classificateur ESL si des signaux d'ecriture non-native sont detectes, puis par la ponderation "
        "documentaire (variance, skewness, kurtosis), et enfin par le bouclier paraphrase si une tentative "
        "de contournement est detectee. Le resultat final est presente sous forme de categorie de confiance "
        "a cinq niveaux avec code couleur.",
        sty['body']
    ))

    conf_rows = [
        ['Tres probablement humain', 'FR: 0-14', 'EN: 0-24', 'Taux d\'erreur < 0.5%'],
        ['Probablement humain', 'FR: 15-29', 'EN: 25-49', 'Taux d\'erreur < 3%'],
        ['Incertain', 'FR: 30-38', 'EN: 50-64', 'Taux d\'erreur ~ 15%'],
        ['Probablement IA', 'FR: 39-44', 'EN: 65-74', 'Taux d\'erreur < 3%'],
        ['Tres probablement IA', 'FR: 45-100', 'EN: 75-100', 'Taux d\'erreur < 0.5%'],
    ]
    story.append(make_table(['Categorie', 'Seuil FR', 'Seuil EN', 'Fiabilite'], conf_rows,
                            [avail*0.28, avail*0.14, avail*0.14, avail*0.24]))
    story.append(Paragraph('Tableau 1 : Categories de confiance et seuils par langue', sty['caption']))

    story.append(add_heading('Resultats du pipeline GPTZero', sty['h2'], 1))
    story.append(Paragraph(
        "En dessous du score principal, le panneau de resultats detailles affiche les informations du "
        "pipeline GPTZero-inspire. La classification mixte (HUMAIN / MIXTE / IA) indique si le texte "
        "est uniformement humain, uniformement IA, ou un melange des deux. Le lisseur HMM affiche les "
        "scores lisses phrase par phrase avec les probabilites posterieures d'etat IA. La ponderation "
        "documentaire montre les statistiques de distribution (variance, skewness, kurtosis, nombre de "
        "phrases) et le facteur d'ajustement applique. Le pre-classificateur ESL indique le score de "
        "nativite et la confiance de detection. Le bouclier paraphrase signale toute tentative de "
        "contournement detectee avec le type et le score associes.",
        sty['body']
    ))

    story.append(add_heading('Metriques detaillees par module', sty['h2'], 1))
    story.append(Paragraph(
        "Chaque module d'analyse affiche un score individuel, un libelle descriptif et un code couleur "
        "indiquant si la valeur est normale (vert), modereement suspecte (orange) ou fortement suspecte "
        "(rouge). Les 20 modules ponderes sont : Variation des phrases (burstiness), Diversite lexicale, "
        "Repetition semantique, Equilibre des paragraphes, Transitions mecaniques, Entropie lexicale, "
        "Ratio de compression, Loi de Zipf, Voix passive, Perfection (oralite), Voix generique, "
        "Perplexite, Profondeur, Structure IA, Personnalisation, Paraphrase IA, Style, Evitement des "
        "questions, Perfection orthographique et Uniformite structurelle. Les 9 modules d'observation "
        "sont visibles dans l'onglet forensique et ne contribuent pas au score.",
        sty['body']
    ))

    story.append(add_heading('Mode Recherche et Transfer Learning', sty['h2'], 1))
    story.append(Paragraph(
        "Le Mode Recherche active un profil de poids optimise pour les textes academiques, modifiant "
        "la ponderation des modules pour privilegier les indices de profondeur semantique et de "
        "structuration formelle. Le Transfer Learning permet d'ajuster les seuils de detection en "
        "fonction d'un domaine specifique, utile lorsque le style de l'organisation differes "
        "significativement du style general du corpus d'entrainement.",
        sty['body']
    ))

    # ── 3. Page Intelligence ──
    story.append(add_heading('Page Intelligence', sty['h1'], 0))

    story.append(add_heading('Selection du mode d\'humanisation', sty['h2'], 1))
    story.append(Paragraph(
        "La page Intelligence propose le moteur d'humanisation d'UnRobot. Commencez par selectionner un "
        "mode stylistique parmi les sept disponibles. Chaque mode cible des caracteristiques textuelles "
        "specifiques et ajuste les regles de reecriture en consequence. Le mode Naturel vise un texte "
        "fluide et spontane avec une forte variation de longueurs de phrases. Le mode Academique "
        "preserve la formalite et la profondeur tout en eliminant les marqueurs IA. Le mode Business "
        "maintient un ton professionnel. Le mode Journalistique favorise la voix auteur et la dynamique. "
        "Le mode Creatif maximise la diversite lexicale et le burstiness. Le mode SEO optimise la "
        "structure pour le referencement. Le mode Technique preserve la precision terminologique.",
        sty['body']
    ))

    mode_rows = [
        ['Naturel', 'Burstiness 70, Vocab 60, Formalite 20', 'Fluide, spontane'],
        ['Academique', 'Priorite profondeur, Formalite 90', 'Rigoureux, formel'],
        ['Business', 'Perfection + Structure, Formalite 70', 'Professionnel'],
        ['Journalistique', 'Voix + Burstiness', 'Dynamique, engage'],
        ['Creatif', 'Burstiness 85, Vocab 80, Formalite 30', 'Diversifie, original'],
        ['SEO', 'Structure 14% poids', 'Optimise moteurs'],
        ['Technique', 'Perfection + Vocab + Profondeur, Formalite 80', 'Precis, expertise'],
    ]
    story.append(make_table(['Mode', 'Cibles', 'Rendu'], mode_rows,
                            [avail*0.16, avail*0.50, avail*0.20]))
    story.append(Paragraph('Tableau 2 : Modes d\'humanisation disponibles', sty['caption']))

    story.append(add_heading('Niveaux d\'intensite', sty['h2'], 1))
    story.append(Paragraph(
        "Cinq niveaux d'intensite progressifs controlent l'agressivite de la reecriture. Le niveau 0 "
        "desactive l'humanisation. Le niveau 25 (leger) applique des modifications minimes, ideal pour "
        "corriger les marqueurs IA les plus evidents sans alterer le style. Le niveau 50 (modere) "
        "effectue un equilibre entre correction et preservation du style original. Le niveau 75 (fort) "
        "applique des transformations plus profondes. Le niveau 100 (maximum) reecrit aggressivement "
        "le texte pour maximiser le score d'humanite, au risque de modifier davantage le style original. "
        "Le curseur progressif permet un ajustement fin entre chaque niveau, et le systeme de protection "
        "integre preserve les mots-cles, citations et termes de domaines specialises.",
        sty['body']
    ))

    story.append(add_heading('Humanisation ciblee par phrase', sty['h2'], 1))
    story.append(Paragraph(
        "L'humanisation ciblee est la methode la plus precise. Au lieu de reecrire l'integralite du texte, "
        "elle n'intervient que sur les phrases signalees en rouge (score IA eleve). Pour chaque phrase "
        "ciblee, trois variantes de reecriture (A/B/C) sont proposees, allant de la plus conservatrice "
        "a la plus agressive. L'intensite est adaptee automatiquement au score de chaque phrase. Apres "
        "selection d'une variante, une re-analyse complete (heuristique + ML) verifie l'amelioration. "
        "Un historique de versions avec diffs permet de revenir en arriere a tout moment, et le bouton "
        "de reinitialisation restaure le texte original complet.",
        sty['body']
    ))

    story.append(add_heading('Fonctionnalite Humaniser jusqu\'a naturalite', sty['h2'], 1))
    story.append(Paragraph(
        "Le bouton Humaniser jusqu'a naturalite declenche une boucle iterative automatique. Le systeme "
        "rewritte le texte, le re-analyse, et repete l'operation jusqu'a ce que le score IA descende "
        "en dessous du seuil cible (parametrable). Le nombre maximum de passes est limite a 5 pour "
        "eviter une degradation excessive du texte. Cette fonctionnalite est particulierement utile "
        "lorsqu'un texte genere par IA necessite une conversion rapide et fiable en un texte passant "
        "les filtres de detection.",
        sty['body']
    ))

    story.append(add_heading('Profils de redacteur et empreintes', sty['h2'], 1))
    story.append(Paragraph(
        "Le gestionnaire d'empreintes (FingerprintManager) permet de sauvegarder et de gerer des profils "
        "linguistiques d'auteurs en IndexedDB. Pour creer un profil, collez un ou plusieurs textes "
        "representatifs de votre style d'ecriture. Le systeme analyse huit metriques : longueur moyenne "
        "des phrases, ecart-type des longueurs, diversite lexicale (TTR), taux de contractions, taux "
        "de virgules, taux d'exclamations, taux de questions et taux de premiere personne. Il extrait "
        "egalement vos phrases signatures (bigrammes/trigrammes frequents) et vos connecteurs preferes. "
        "Une fois le profil cree, il peut etre applique lors de l'humanisation pour que le texte reecrit "
        "se rapproche de votre style personnel plutot que d'un style generique.",
        sty['body']
    ))

    story.append(add_heading('Coach d\'ecriture', sty['h2'], 1))
    story.append(Paragraph(
        "Le coach d'ecriture est un outil d'amelioration base sur des regles et des statistiques, sans "
        "appel a un LLM externe. Il analyse votre texte et detecte cinq types de problemes : connecteurs "
        "repetitifs (meme mot de transition utilise plus de trois fois), uniformite rythmique (phrases "
        "de longueur trop similaire), diversite lexicale insuffisante, absence de voix personnelle, et "
        "usage excessif de la voix passive. Pour chaque probleme detecte, le coach propose des alternatives "
        "contextuelles en francais et en anglais avec des explications claires.",
        sty['body']
    ))

    story.append(add_heading('Comparaison avant/apres et replay', sty['h2'], 1))
    story.append(Paragraph(
        "La vue de comparaison (BeforeAfterDiffView) affiche cote a cote le texte original et le texte "
        "humanise avec un surlignage couleur des modifications : vert pour les ajouts, rouge pour les "
        "suppressions. Le replay de transformation (TransformationReplay) permet de revisionner "
        "etape par etape chaque transformation appliquee au texte, utile pour comprendre quelles regles "
        "ont ete declenchees et pourquoi. Le panneau d'evolution (EvolutionPanel) affiche des sparklines "
        "SVG montrant l'evolution temporelle de votre style d'ecriture au fil des analyses, avec detection "
        "de tendances (hausse, baisse, stable).",
        sty['body']
    ))

    # ── 4. Page Forensique ──
    story.append(add_heading('Page Forensique', sty['h1'], 0))
    story.append(Paragraph(
        "La page Forensique est destinee aux investigations approfondies necessitant une analyse au-dela "
        "du score global. Elle comprend huit onglets specialises, chacun traitant un aspect specifique de "
        "l'analyse textuelle. Cette page s'adresse aux utilisateurs avances : chercheurs, analystes "
        "editoriaux, enquêteurs et toute personne necessitant une comprehension fine des indices "
        "detectes dans un texte.",
        sty['body']
    ))

    story.append(add_heading('Panneau Corrections', sty['h2'], 1))
    story.append(Paragraph(
        "Le panneau Corrections transforme les resultats bruts de l'analyse en suggestions actionnables. "
        "Chaque correction comprend une explication claire du probleme detecte, des suggestions concretes "
        "d'amelioration, des exemples avant/apres illustratifs, un niveau d'impact (faible, moyen, fort) "
        "et un mappage vers les regles du moteur d'humanisation correspondantes. Les corrections couvrent "
        "tous les modules d'analyse : burstiness, vocabulaire, transitions, voix, structure, perfection, "
        "paraphrase, style, profondeur et personnalisation. Ce panneau est particulierement utile pour "
        "les redacteurs souhaitant comprendre et corriger manuellement les marqueurs IA de leur texte.",
        sty['body']
    ))

    story.append(add_heading('Panneau Plagiat', sty['h2'], 1))
    story.append(Paragraph(
        "Le panneau Plagiat integre un moteur de detection de similarite multi-algorithmes. Il combine "
        "quatre methodes complementaires : MinHash avec 128 fonctions de hachage pour une estimation "
        "rapide de la similarite de Jaccard, fingerprinting par windowing (fenetre de 4), similarite "
        "cosinus TF-IDF pour la pertinence semantique, et detection multi-grammes (n=3,4,5) au niveau "
        "des caracteres et des lemmes. Vous pouvez ajouter des documents de reference au corpus de "
        "comparaison (par import de fichiers) pour verifier la similarite de votre texte avec des sources "
        "specifiques. Le score de similarite composite est affiche avec une ventilation par methode.",
        sty['body']
    ))

    story.append(add_heading('Timeline des phrases', sty['h2'], 1))
    story.append(Paragraph(
        "La timeline des phrases affiche une visualisation graphique du score IA de chaque phrase, "
        "avec un code couleur en trois niveaux : vert (propre, score faible), orange (suspect, score "
        "moyen) et rouge (signale, score eleve). Cette vue permet d'identifier rapidement les zones "
        "problematic dans un document long. Les phrases sont cliqueables pour un zoom sur les metriques "
        "detaillees de chaque phrase individuelle.",
        sty['body']
    ))

    story.append(add_heading('Graphe d\'evidences', sty['h2'], 1))
    story.append(Paragraph(
        "Le graphe d'evidences represente les indices de detection sous forme de reseau de noeuds "
        "(elements de preuve) relies par des aretes (correlations). Chaque noeud correspond a un "
        "module d'analyse ayant detecte un signal significatif, et les aretes indiquent des correlations "
        "entre modules (par exemple, un score de voix generique eleve est souvent correle avec un score "
        "de personnalisation faible). Cette representation permet d'apprecier la robustesse de la "
        "detection : un texte avec de nombreux noeuds fortement correles presente une certitude de "
        "detection plus elevee qu'un texte avec un seul noeud isole.",
        sty['body']
    ))

    story.append(add_heading('Simulation de detection externe', sty['h2'], 1))
    story.append(Paragraph(
        "Le panneau de simulation reproduit le comportement estime de six detecteurs d'IA externes. "
        "Cette fonctionnalite permet d'anticiper la reaction d'autres outils du marche sans avoir a "
        "soumettre le texte a chaque service individuellement. Les resultats sont des estimations basees "
        "sur les metriques d'UnRobot et ne remplacent pas un test reel, mais ils fournissent une indication "
        "utile pour les utilisateurs confrontes a des evaluations multi-outils.",
        sty['body']
    ))

    story.append(add_heading('Heatmap d\'humanisation', sty['h2'], 1))
    story.append(Paragraph(
        "La heatmap d'humanisation est une carte de chaleur visuelle qui superpose au texte les zones "
        "necessitant une intervention d'humanisation. Les zones les plus chaudes (rouge) indiquent les "
        "passages avec les scores IA les plus eleves, tandis que les zones froides (bleu/vert) "
        "representent les passages deja percus comme humains. Cette vue est particulierement utile "
        "pour l'humanisation ciblee, permettant d'identifier visuellement quelles phrases reecrire "
        "en priorite pour obtenir le maximum d'impact avec le minimum de modifications.",
        sty['body']
    ))

    story.append(add_heading('Distance de style et coherence', sty['h2'], 1))
    story.append(Paragraph(
        "Le panneau de distance de style calcule la similarite cosinus et la distance euclidienne entre "
        "le texte analyse et un profil de reference sur six dimensions d'empreinte. Cette fonctionnalite "
        "est utilisee pour verifier qu'un texte correspond bien au style attendu d'un auteur donne, "
        "detecter les ghostwriters (redacteurs fantomes), ou mesurer l'impact de l'humanisation sur le "
        "style global. Le laboratoire de coherence (ConsistencyLab) mesure l'Indice de Coherence "
        "d'Auteur (ACI) en analysant chaque section du document separement, permettant de detecter "
        "les ruptures de style qui pourraient indiquer des contributions multiples.",
        sty['body']
    ))

    story.append(add_heading('Derive de signature', sty['h2'], 1))
    story.append(Paragraph(
        "Le panneau de derive de signature fournit des explications en langage naturel de l'evolution "
        "du style detectee entre le texte actuel et les empreintes historiques stockees en IndexedDB. "
        "Il identifie les tendances d'evolution (augmentation de la formalite, diminution de la diversite "
        "lexicale, etc.) et les explique dans un format lisible par un non-technicien. Cette fonctionnalite "
        "est particulierement utile pour le suivi longitudinal d'auteurs ou la detection de changements "
        "de style soudains pouvant indiquer l'utilisation d'un outil d'IA.",
        sty['body']
    ))

    # ── 5. Page Laboratoires ──
    story.append(add_heading('Page Laboratoires', sty['h1'], 0))
    story.append(Paragraph(
        "La page Laboratoires est un espace d'apprentissage et de suivi. Le tableau de bord affiche "
        "des statistiques d'utilisation : nombre total d'analyses, distribution des scores, langues "
        "les plus analysees. L'historique d'analyse conserve les 50 dernieres analyses en localStorage, "
        "avec la date, le texte (tronque), le score et la classification pour chaque entree. Chaque "
        "entree est cliquable pour recharger l'analyse correspondante. Le profil linguistique affiche "
        "une synthesis de vos metriques d'ecriture moyennes sur l'ensemble de vos analyses. La section "
        "Experiences permet de tester differentes configurations de poids et de seuils pour comprendre "
        "leur impact sur les resultats de detection.",
        sty['body']
    ))

    # ── 6. Page Innovation ──
    story.append(add_heading('Page Innovation', sty['h1'], 0))
    story.append(Paragraph(
        "La page Innovation est un centre de recherche integre a l'application. Les notes de recherche "
        "permettent de documenter des observations, des hypotheses et des resultats d'experimentation "
        "directement dans l'interface. Les benchmarks permettent d'enregistrer et de suivre les resultats "
        "de tests de performance au fil du temps. Les Knowledge Packs sont des archives ZIP importables "
        "et exportables contenant des configurations d'analyse, des profils et des donnees d'entrainement "
        "personnalisees. Les feature flags permettent d'activer ou de desactiver des fonctionnalites "
        "experimentales. Le suivi de la roadmap affiche l'avancement du developpement par phase et par sprint, "
        "donnant aux utilisateurs une visibilite sur les fonctionnalites a venir.",
        sty['body']
    ))

    # ── 7. Export ──
    story.append(add_heading('Export des Resultats', sty['h1'], 0))
    story.append(Paragraph(
        "Les resultats d'analyse peuvent etre exportes dans six formats differents, accessibles depuis "
        "le menu d'export de la page Analyse. Le format JSON exporte l'integralite des donnees d'analyse "
        "avec metadonnees (timestamp, version du modele, langue detectee). Le format PDF genere un "
        "rapport imprimable avec graphiques radar, barres de metriques par module et comparaison "
        "avant/apres si une humanisation a ete effectuee. Le rapport scientifique produit un document "
        "au format academique avec references et methodologie detaillee. Le format DOCX genere un "
        "document Word editable. Le format Markdown produit un rapport structure en syntaxe Markdown. "
        "Le format JSON de corrections exporte uniquement les suggestions actionnables sans les metriques "
        "brutes, utile pour l'integration dans des workflows de correction.",
        sty['body']
    ))
    story.append(Paragraph(
        "En complement des rapports d'analyse, le texte humanise peut etre telecharge en fichier .txt "
        "ou copie dans le presse-papiers en un clic via le bouton de copie. Pour le plagiat, des fichiers "
        "de reference peuvent etre importes pour enrichir le corpus de comparaison. L'API REST permet "
        "egalement une integration programmatique pour l'export automatise de resultats dans des pipelines "
        "de traitement de contenu.",
        sty['body']
    ))

    # ── 8. API ──
    story.append(add_heading('Utilisation de l\'API', sty['h1'], 0))
    story.append(Paragraph(
        "L'API REST d'UnRobot permet une integration programmatique dans des workflows existants. "
        "Pour demarrer le serveur, executez la commande <b>npx tsx src/api/server.ts</b>. Le serveur "
        "ecoute sur le port 3456 par defaut (configurable via PORT). Toutes les reponses sont au format "
        "JSON. Le endpoint principal est POST /api/analyze qui accepte un corps JSON avec le champ "
        "text et retourne le resultat complet de l'analyse incluant le score composite, la classification "
        "GPTZero, les metriques par module et le pipeline complet.",
        sty['body']
    ))

    api_rows = [
        ['POST', '/api/analyze', 'Analyse complete du texte'],
        ['POST', '/api/humanize', 'Humanisation (intensite, mode, score cible)'],
        ['POST', '/api/detect-humanization', 'Detection de pre-humanisation'],
        ['POST', '/api/targeted-humanize', 'Humanisation ciblee par phrase'],
        ['POST', '/api/targeted-humanize/apply', 'Application d\'une variante specifique'],
        ['GET', '/api/targeted-humanize/versions/:id', 'Restauration d\'une version'],
        ['GET', '/api/health', 'Statut du serveur (version, uptime)'],
    ]
    story.append(make_table(['Methode', 'Endpoint', 'Description'], api_rows,
                            [avail*0.10, avail*0.35, avail*0.45]))
    story.append(Paragraph('Tableau 3 : Endpoints de l\'API REST', sty['caption']))

    # ── 9. Conseils ──
    story.append(add_heading('Conseils d\'Utilisation', sty['h1'], 0))
    story.append(Paragraph(
        "Pour obtenir les meilleurs resultats avec UnRobot, respectez quelques bonnes pratiques. "
        "Premierement, soumettez des textes d'au moins 200 mots pour que l'analyse soit statistiquement "
        "significative. Les textes tres courts (moins de 50 mots) produisent des resultats moins fiables. "
        "Deuxiemement, le score doit etre interprete dans son contexte : un texte academique formel peut "
        "obtenir un score legerement eleve meme s'il est humain, car le style academique partage certaines "
        "caracteristiques avec le style de l'IA. Troisiemement, utilisez la classification mixte plutot "
        "que le score brut pour les documents collaboratifs ou partiellement reecrits.",
        sty['body']
    ))
    story.append(Paragraph(
        "Pour l'humanisation, commencez toujours par le niveau d'intensite 25 ou 50 avant de passer "
        "aux niveaux superieurs. Le mode cible est generalement preferable au mode global car il "
        "preserve davantage le style original. N'oubliez pas de verifier le texte humanise avec le "
        "coach d'ecriture pour vous assurer que les modifications sont coherentes. Enfin, sauvegardez "
        "regulierement vos profils d'auteur en IndexedDB pour beneficier de l'adaptation au style "
        "personnel lors des humanisations futures.",
        sty['body']
    ))

    # Build
    doc = TocDocTemplate(output_path, pagesize=A4,
                         leftMargin=MARGIN, rightMargin=MARGIN,
                         topMargin=2*cm, bottomMargin=2*cm,
                         title='UnRobot - Notice d\'Utilisation',
                         author='UnRobot Team',
                         subject='Guide d\'utilisation complet d\'UnRobot v3.0')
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
    c.drawString(135, H-168, 'GUIDE UTILISATEUR')
    c.setFillColor(TEXT_PRIMARY)
    c.setFont('FreeSerif-Bold', 46)
    c.drawString(135, H-330, "Notice d'Utilisation")
    c.setFillColor(TEXT_MUTED)
    c.setFont('FreeSerif', 13)
    lines = [
        'Guide complet de toutes les fonctionnalites d\'UnRobot :',
        'detection, humanisation, forensique, intelligence,',
        'laboratoires et innovation.'
    ]
    y_s = H - 480
    for l in lines:
        c.drawString(135, y_s, l)
        y_s -= 20
    c.setFont('FreeSerif', 11)
    c.drawString(135, H-700, 'Version 3.0 - Pipeline XGBoost/ONNX')
    c.drawString(135, H-718, 'Multilingue FR / EN / AR')
    c.drawString(135, H-736, 'Juillet 2025')
    c.setFillColor(ACCENT)
    c.roundRect(W-200, H-178, 120, 24, 4, fill=1, stroke=0)
    c.setFillColor(colors.white)
    c.setFont('FreeSerif-Bold', 9)
    c.drawCentredString(W-140, H-171, 'GUIDE')
    c.setStrokeColor(BORDER)
    c.setLineWidth(0.5)
    c.line(135, 70, W-60, 70)
    c.setFillColor(TEXT_MUTED)
    c.setFont('FreeSerif', 8)
    c.drawString(135, 50, 'freemind25 / UnRobot')
    c.restoreState()
    c.save()

if __name__ == '__main__':
    OUT = '/home/z/my-project/download/UnRobot_Notice_Utilisation.pdf'
    cover_pdf = '/home/z/my-project/scripts/cover_notice.pdf'
    build_cover_pdf(cover_pdf)
    body_pdf = '/home/z/my-project/scripts/body_notice.pdf'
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