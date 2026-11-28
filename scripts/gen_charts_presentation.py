#!/usr/bin/env python3
"""Generate charts for UnRobot Rapport de Presentation."""

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import matplotlib.patches as mpatches
import matplotlib.font_manager as fm
import numpy as np
import os

# Font setup
fm.fontManager.addfont('/usr/share/fonts/truetype/chinese/SarasaMonoSC-Regular.ttf')
fm.fontManager.addfont('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf')
plt.rcParams['font.sans-serif'] = ['DejaVu Sans', 'Noto Sans SC']
plt.rcParams['axes.unicode_minus'] = False

OUT = '/home/z/my-project/upload/charts'
os.makedirs(OUT, exist_ok=True)

# Cascade palette (seed 42)
HEADER_FILL = '#4e4732'
ACCENT = '#92761f'
PAGE_BG = '#f5f5f4'
TEXT_PRIMARY = '#2d2a26'
TEXT_MUTED = '#8a8578'
GREEN = '#4a7c59'
AMBER = '#c17f4a'
RED = '#b44a4a'

# ══════════════════════════════════════════════════════════════
# CHART 1: LIC Module Weights
# ══════════════════════════════════════════════════════════════
def chart_lic_weights():
    modules = [
        ('Perplexite', 0.14),
        ('Burstiness', 0.13),
        ('Diversite lexicale', 0.10),
        ('Voix generique', 0.10),
        ('Transitions mecaniques', 0.09),
        ('Structure IA', 0.09),
        ('Perfection (oralite)', 0.05),
        ('Repetition semantique', 0.05),
        ('Personnalisation', 0.05),
        ('Paraphrase IA', 0.05),
        ('Evitement questions', 0.04),
        ('Uniformite structurelle', 0.04),
        ('Profondeur', 0.03),
        ('Perfection ortho.', 0.03),
        ('Style', 0.01),
    ]

    labels = [m[0] for m in reversed(modules)]
    weights = [m[1] for m in reversed(modules)]

    fig, ax = plt.subplots(figsize=(8, 6), constrained_layout=True)
    fig.patch.set_facecolor(PAGE_BG)
    ax.set_facecolor(PAGE_BG)

    # Color gradient from light to dark
    n = len(labels)
    colors = [plt.cm.YlOrBr(0.25 + 0.55 * i / (n - 1)) for i in range(n)]

    bars = ax.barh(labels, weights, color=colors, edgecolor=HEADER_FILL, linewidth=0.5, height=0.65)

    # Value labels
    for bar, w in zip(bars, weights):
        ax.text(bar.get_width() + 0.003, bar.get_y() + bar.get_height() / 2,
                f'{w:.0%}', va='center', fontsize=8.5, color=TEXT_PRIMARY, fontweight='bold')

    ax.set_xlim(0, 0.18)
    ax.set_xlabel('Poids dans le score composite', fontsize=10, color=TEXT_PRIMARY, labelpad=10)
    ax.set_title('Poids des 15 Modules LIC (score composite)', fontsize=13, color=HEADER_FILL, fontweight='bold', pad=15)
    ax.tick_params(axis='both', labelsize=9, colors=TEXT_PRIMARY)
    ax.spines['top'].set_visible(False)
    ax.spines['right'].set_visible(False)
    ax.spines['left'].set_color(TEXT_MUTED)
    ax.spines['bottom'].set_color(TEXT_MUTED)
    ax.xaxis.set_major_formatter(plt.FuncFormatter(lambda x, _: f'{x:.0%}'))

    path = os.path.join(OUT, 'lic_weights.png')
    fig.savefig(path, dpi=200, bbox_inches='tight', facecolor=PAGE_BG)
    plt.close()
    print(f'Chart 1: {path}')
    return path


# ══════════════════════════════════════════════════════════════
# CHART 2: Architecture 3 Pillars
# ══════════════════════════════════════════════════════════════
def chart_architecture():
    fig, ax = plt.subplots(figsize=(9, 5.5), constrained_layout=True)
    fig.patch.set_facecolor(PAGE_BG)
    ax.set_facecolor(PAGE_BG)
    ax.set_xlim(0, 10)
    ax.set_ylim(0, 6)
    ax.axis('off')

    # Title
    ax.text(5, 5.6, 'Architecture UnRobot : 3 Piliers Technologiques',
            ha='center', va='center', fontsize=14, fontweight='bold', color=HEADER_FILL)

    # UnRobot banner
    banner = mpatches.FancyBboxPatch((3.2, 4.9), 3.6, 0.5, boxstyle="round,pad=0.1",
                                     facecolor=HEADER_FILL, edgecolor='none', alpha=0.9)
    ax.add_patch(banner)
    ax.text(5, 5.15, 'UnRobot', ha='center', va='center', fontsize=14, fontweight='bold', color='white')

    # Arrow from UnRobot to pillars
    ax.annotate('', xy=(5, 4.4), xytext=(5, 4.9),
                arrowprops=dict(arrowstyle='->', color=ACCENT, lw=2))

    pillar_data = [
        {'x': 1.5, 'label': 'LIC', 'subtitle': 'Linguistic Intelligence\nCore',
         'items': ['29 modules d\'analyse', 'Pattern engine (regex)', 'Evidence system', 'Forensics engine'],
         'color': '#6B4FBB'},
        {'x': 5.0, 'label': 'LKE', 'subtitle': 'Linguistic Knowledge\nEngine',
         'items': ['Knowledge Packs', 'Mode weights (4 modes)', 'Research mode', 'Calibration data'],
         'color': ACCENT},
        {'x': 8.5, 'label': 'PLI', 'subtitle': 'Personal Linguistic\nIntelligence',
         'items': ['6D Fingerprint', 'Evolution engine', 'Signature drift', '5 Goal profiles'],
         'color': GREEN},
    ]

    for p in pillar_data:
        x = p['x']
        # Arrow from banner
        ax.annotate('', xy=(x, 4.4), xytext=(x, 4.85),
                    arrowprops=dict(arrowstyle='->', color=p['color'], lw=1.5))

        # Pillar box
        box = mpatches.FancyBboxPatch((x - 1.4, 1.5), 2.8, 2.8, boxstyle="round,pad=0.15",
                                       facecolor='white', edgecolor=p['color'], linewidth=2)
        ax.add_patch(box)

        # Label
        ax.text(x, 4.0, p['label'], ha='center', va='center', fontsize=18, fontweight='bold', color=p['color'])
        ax.text(x, 3.55, p['subtitle'], ha='center', va='center', fontsize=8.5, color=TEXT_MUTED, linespacing=1.4)

        # Items
        for i, item in enumerate(p['items']):
            ax.text(x, 3.0 - i * 0.38, f'  {item}', ha='center', va='center', fontsize=8.5, color=TEXT_PRIMARY)

    # Bottom note
    ax.text(5, 0.8, '100% Local  |  WebAssembly + ONNX  |  Zero appel reseau  |  IndexedDB',
            ha='center', va='center', fontsize=9, color=TEXT_MUTED, style='italic')

    path = os.path.join(OUT, 'architecture_3pillars.png')
    fig.savefig(path, dpi=200, bbox_inches='tight', facecolor=PAGE_BG)
    plt.close()
    print(f'Chart 2: {path}')
    return path


# ══════════════════════════════════════════════════════════════
# CHART 3: Data Flow Pipeline
# ══════════════════════════════════════════════════════════════
def chart_pipeline():
    fig, ax = plt.subplots(figsize=(9, 4.5), constrained_layout=True)
    fig.patch.set_facecolor(PAGE_BG)
    ax.set_facecolor(PAGE_BG)
    ax.set_xlim(0, 10)
    ax.set_ylim(0, 4.5)
    ax.axis('off')

    ax.text(5, 4.2, 'Pipeline de Traitement d\'UnRobot', ha='center', va='center',
            fontsize=13, fontweight='bold', color=HEADER_FILL)

    steps = [
        ('1', 'Saisie\ntexte', '#e8e4dc'),
        ('2', 'analyzeText()\nContext', '#d4d0c8'),
        ('3', '29 modules\nLIC', ACCENT),
        ('4', 'Pattern\nEngine', ACCENT),
        ('5', 'LIC\nKnowledge', '#8B7335'),
        ('6', 'Score\nComposite', HEADER_FILL),
        ('7', 'Humanization\nDetector', HEADER_FILL),
        ('8', 'Forensics\nEngine', '#3d3a30'),
        ('9', 'Resultat\nConsolide', GREEN),
        ('10', 'Rendu\nUI', GREEN),
    ]

    n = len(steps)
    box_w = 0.8
    start_x = 0.5
    spacing = (9.0) / n

    for i, (num, label, color) in enumerate(steps):
        x = start_x + i * spacing
        y = 2.2

        # Box
        box = mpatches.FancyBboxPatch((x - box_w/2, y - 0.55), box_w, 1.1,
                                       boxstyle="round,pad=0.08",
                                       facecolor=color, edgecolor='none', alpha=0.85)
        ax.add_patch(box)

        # Number circle
        circle = plt.Circle((x, y + 0.75), 0.18, color=HEADER_FILL, zorder=5)
        ax.add_patch(circle)
        ax.text(x, y + 0.75, num, ha='center', va='center', fontsize=8, fontweight='bold', color='white', zorder=6)

        # Label
        text_color = 'white' if i >= 2 else TEXT_PRIMARY
        ax.text(x, y, label, ha='center', va='center', fontsize=7, color=text_color, linespacing=1.3)

        # Arrow to next
        if i < n - 1:
            ax.annotate('', xy=(x + box_w/2 + 0.12, y), xytext=(x + box_w/2 + 0.02, y),
                        arrowprops=dict(arrowstyle='->', color=TEXT_MUTED, lw=1.2))

    # Bottom formula
    ax.text(5, 0.8, 'AI_SCORE = Sum(score_i x weight_i) + patternPoints',
            ha='center', va='center', fontsize=10, color=ACCENT, style='italic',
            bbox=dict(boxstyle='round,pad=0.4', facecolor='white', edgecolor=ACCENT, linewidth=1))

    path = os.path.join(OUT, 'pipeline_flow.png')
    fig.savefig(path, dpi=200, bbox_inches='tight', facecolor=PAGE_BG)
    plt.close()
    print(f'Chart 3: {path}')
    return path


# ══════════════════════════════════════════════════════════════
# CHART 4: Score Threshold System
# ══════════════════════════════════════════════════════════════
def chart_thresholds():
    fig, ax = plt.subplots(figsize=(8, 3.5), constrained_layout=True)
    fig.patch.set_facecolor(PAGE_BG)
    ax.set_facecolor(PAGE_BG)

    # Create gradient bar
    gradient = np.linspace(0, 100, 500).reshape(1, -1)
    ax.imshow(gradient, aspect='auto', cmap=plt.cm.RdYlGn_r, extent=[0, 100, 0, 1], alpha=0.3)

    # Color zones
    ax.axvspan(0, 45, alpha=0.15, color=GREEN, label='Faible suspicion (< 45%)')
    ax.axvspan(45, 70, alpha=0.15, color=AMBER, label='Suspicion moderee (45-70%)')
    ax.axvspan(70, 100, alpha=0.15, color=RED, label='Forte suspicion (>= 70%)')

    # Threshold lines
    ax.axvline(x=45, color=AMBER, linestyle='--', linewidth=2, alpha=0.8)
    ax.axvline(x=70, color=RED, linestyle='--', linewidth=2, alpha=0.8)

    # Labels
    ax.text(22.5, 0.5, 'FAIBLE\n< 45%', ha='center', va='center', fontsize=14, fontweight='bold', color=GREEN, alpha=0.8)
    ax.text(57.5, 0.5, 'MODERE\n45-70%', ha='center', va='center', fontsize=14, fontweight='bold', color=AMBER, alpha=0.8)
    ax.text(85, 0.5, 'ELEVE\n>= 70%', ha='center', va='center', fontsize=14, fontweight='bold', color=RED, alpha=0.8)

    ax.set_xlim(0, 100)
    ax.set_ylim(0, 1)
    ax.set_xlabel('Score Composite IA (%)', fontsize=11, color=TEXT_PRIMARY, labelpad=10)
    ax.set_title('Systeme de Seuils de Detection UnRobot', fontsize=13, color=HEADER_FILL, fontweight='bold', pad=12)
    ax.set_yticks([])
    ax.tick_params(axis='x', labelsize=9, colors=TEXT_PRIMARY)
    ax.spines['top'].set_visible(False)
    ax.spines['right'].set_visible(False)
    ax.spines['left'].set_visible(False)
    ax.spines['bottom'].set_color(TEXT_MUTED)

    path = os.path.join(OUT, 'score_thresholds.png')
    fig.savefig(path, dpi=200, bbox_inches='tight', facecolor=PAGE_BG)
    plt.close()
    print(f'Chart 4: {path}')
    return path


# ══════════════════════════════════════════════════════════════
# CHART 5: OmniRoute Integration Diagram
# ══════════════════════════════════════════════════════════════
def chart_omniroute():
    fig, ax = plt.subplots(figsize=(8, 4.5), constrained_layout=True)
    fig.patch.set_facecolor(PAGE_BG)
    ax.set_facecolor(PAGE_BG)
    ax.set_xlim(0, 10)
    ax.set_ylim(0, 5)
    ax.axis('off')

    ax.text(5, 4.7, 'Integration OmniRoute : Architecture Hybride', ha='center', va='center',
            fontsize=13, fontweight='bold', color=HEADER_FILL)

    # Input text box
    box_in = mpatches.FancyBboxPatch((0.5, 3.3), 2.0, 0.9, boxstyle="round,pad=0.1",
                                      facecolor='#e8e4dc', edgecolor=HEADER_FILL, linewidth=1.5)
    ax.add_patch(box_in)
    ax.text(1.5, 3.75, 'Texte\nsuspect', ha='center', va='center', fontsize=9, color=TEXT_PRIMARY)

    # Arrow
    ax.annotate('', xy=(3.0, 3.75), xytext=(2.55, 3.75),
                arrowprops=dict(arrowstyle='->', color=ACCENT, lw=2))

    # Targeted Humanizer
    box_th = mpatches.FancyBboxPatch((3.0, 3.1), 2.5, 1.3, boxstyle="round,pad=0.1",
                                      facecolor=ACCENT, edgecolor='none', alpha=0.85)
    ax.add_patch(box_th)
    ax.text(4.25, 3.95, 'targetedHumanizer', ha='center', va='center', fontsize=8, fontweight='bold', color='white')
    ax.text(4.25, 3.5, 'Identification phrases\nsuspectes (heuristiques)', ha='center', va='center', fontsize=7.5, color='white')

    # Split arrow
    ax.annotate('', xy=(6.2, 4.1), xytext=(5.55, 3.9),
                arrowprops=dict(arrowstyle='->', color=GREEN, lw=1.5))
    ax.annotate('', xy=(6.2, 3.0), xytext=(5.55, 3.3),
                arrowprops=dict(arrowstyle='->', color=TEXT_MUTED, lw=1.5, linestyle='--'))

    # OmniRoute box (top path)
    box_or = mpatches.FancyBboxPatch((6.2, 3.4), 3.3, 1.3, boxstyle="round,pad=0.1",
                                      facecolor=GREEN, edgecolor='none', alpha=0.85)
    ax.add_patch(box_or)
    ax.text(7.85, 4.35, 'OmniRoute (LLM)', ha='center', va='center', fontsize=10, fontweight='bold', color='white')
    ax.text(7.85, 3.9, '236 providers | 1-3 variantes', ha='center', va='center', fontsize=7.5, color='white')
    ax.text(7.85, 3.55, 'Compression tokens 15-95%', ha='center', va='center', fontsize=7.5, color='white')

    # Fallback box (bottom path)
    box_fb = mpatches.FancyBboxPatch((6.2, 1.8), 3.3, 0.9, boxstyle="round,pad=0.1",
                                      facecolor=TEXT_MUTED, edgecolor='none', alpha=0.3)
    ax.add_patch(box_fb)
    ax.text(7.85, 2.25, 'Moteur Regex Local (fallback)', ha='center', va='center', fontsize=8, color=TEXT_PRIMARY)

    # Label paths
    ax.text(5.9, 4.3, 'LLM actif', fontsize=7, color=GREEN, style='italic')
    ax.text(5.9, 2.9, 'LLM inactif', fontsize=7, color=TEXT_MUTED, style='italic')

    # Merge arrows to verification
    ax.annotate('', xy=(5.0, 1.5), xytext=(7.85, 3.4),
                arrowprops=dict(arrowstyle='->', color=ACCENT, lw=1.5))
    ax.annotate('', xy=(5.0, 1.5), xytext=(7.85, 1.8),
                arrowprops=dict(arrowstyle='->', color=ACCENT, lw=1.5))

    # Verification box
    box_verif = mpatches.FancyBboxPatch((3.5, 0.5), 3.0, 1.0, boxstyle="round,pad=0.1",
                                        facecolor=HEADER_FILL, edgecolor='none', alpha=0.85)
    ax.add_patch(box_verif)
    ax.text(5.0, 1.1, 'Verification (Score LIC + ML)', ha='center', va='center', fontsize=9, fontweight='bold', color='white')
    ax.text(5.0, 0.7, 'Selection meilleure variante', ha='center', va='center', fontsize=8, color='white')

    # Output
    ax.annotate('', xy=(1.5, 1.0), xytext=(3.45, 1.0),
                arrowprops=dict(arrowstyle='->', color=ACCENT, lw=2))
    box_out = mpatches.FancyBboxPatch((0.3, 0.5), 2.2, 0.9, boxstyle="round,pad=0.1",
                                       facecolor='#e8e4dc', edgecolor=GREEN, linewidth=1.5)
    ax.add_patch(box_out)
    ax.text(1.4, 1.1, 'Texte\nhumanise', ha='center', va='center', fontsize=9, color=GREEN, fontweight='bold')

    path = os.path.join(OUT, 'omniroute_flow.png')
    fig.savefig(path, dpi=200, bbox_inches='tight', facecolor=PAGE_BG)
    plt.close()
    print(f'Chart 5: {path}')
    return path


if __name__ == '__main__':
    paths = []
    paths.append(chart_lic_weights())
    paths.append(chart_architecture())
    paths.append(chart_pipeline())
    paths.append(chart_thresholds())
    paths.append(chart_omniroute())
    print(f'\nAll {len(paths)} charts generated in {OUT}/')