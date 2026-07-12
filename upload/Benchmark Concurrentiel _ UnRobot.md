# Benchmark Concurrentiel : UnRobot

## 1. Introduction

Le marché des outils de détection et d'humanisation de textes générés par intelligence artificielle (IA) est actuellement dominé par des solutions cloud (SaaS) [1]. Ces outils, tels que GPTZero, Originality.ai ou Copyleaks, proposent des fonctionnalités de vérification, mais manquent souvent de transparence, d'explicabilité et de respect de la vie privée. 

Ce document présente un benchmark comparatif entre **UnRobot** et les principaux concurrents actuels du marché. L'analyse se concentre sur les fonctionnalités stratégiques, les modèles de prix et l'approche scientifique.

## 2. Comparaison des Fonctionnalités Clés

Le tableau ci-dessous compare UnRobot aux solutions les plus reconnues du secteur [2] [3].

| Critère Stratégique | **UnRobot** | **GPTZero** | **Originality.ai** | **TextSight** |
| :--- | :--- | :--- | :--- | :--- |
| **Traitement des Données** | 100% Local / Offline | Cloud | Cloud | Cloud |
| **Confidentialité** | Totale (aucun envoi de données) | Faible (texte envoyé au serveur) | Faible (texte envoyé au serveur) | Faible (texte envoyé au serveur) |
| **Explicabilité (Why)** | Totale (20 modules LIC indépendants) | Partielle (score global) | Partielle (score global) | Partielle (Authenticity Score) |
| **Personnalisation du Style** | Oui (Fingerprint Linguistique) | Non | Non | Non |
| **Humanisation Intégrée** | Oui (Adaptative Humanization) | Non | Non | Oui (Rewriter basique) |
| **Approche Scientifique** | Oui (Corpus, SV Protocol, Labs) | Non (Black box) | Non (Black box) | Non |
| **Analyse Forensique** | Oui (Timeline, Heatmap) | Non | Oui (PDF Reports) | Non |
| **Modèle de Prix** | Gratuit et Open Source | Freemium / Abonnement ($10.40/mo) | Abonnement ($14.95/mo) | Freemium / Abonnement ($7.49/mo) |

*Source des données concurrentielles : Pangram Labs [2] et TextSight [3].*

## 3. Analyse Comparative Détaillée

### 3.1. La Prédominance du Traitement Local
Contrairement à la majorité des outils du marché qui nécessitent l'envoi du texte à des serveurs externes pour traitement, UnRobot exécute son moteur Linguistic Intelligence Core (LIC) directement dans le navigateur de l'utilisateur via des technologies WebAssembly et ONNX Runtime Web. Cette architecture garantit une confidentialité absolue, ce qui est un avantage critique pour les utilisateurs traitant des documents sensibles (avocats, chercheurs, entreprises).

### 3.2. Explicabilité et Approche Scientifique
Les concurrents fournissent généralement un score binaire ou probabiliste sans explication claire de la méthodologie employée. UnRobot utilise 20 modules indépendants qui fournissent une granularité extrême sur les raisons pour lesquelles un texte est classé comme IA. De plus, la roadmap d'UnRobot prévoit la construction de corpus de référence (corpus académiques, journalistiques) et l'application d'un Scientific Validation Protocol, garantissant une rigueur bien supérieure aux déclarations de précision marketing (souvent gonflées à 98-99%) des concurrents.

### 3.3. Humanisation Adaptative et Empreinte Stylistique
Le principal concurrent d'UnRobot en matière d'humanisation est TextSight [3], qui propose un réécriture basique. Cependant, UnRobot va plus loin en intégrant un **Linguistic Fingerprint**. L'outil apprend le style propre de l'utilisateur et propose une humanisation adaptative ("Humanize like ME") qui préserve la voix unique de l'auteur, plutôt que d'appliquer une réécriture générique.

### 3.4. Modèle Économique
La plupart des solutions cloud (GPTZero, Originality.ai, Copyleaks) fonctionnent sur un modèle d'abonnement récurrent souvent coûteux pour les utilisateurs intensifs. UnRobot, en tant que solution Open Source et statique, est gratuit à l'utilisation et offre une portabilité totale (déploiement possible sur n'importe quelle infrastructure hébergeant des fichiers statiques).

## 4. Conclusion du Benchmark

UnRobot ne se positionne pas comme un simple détecteur d'IA de plus sur le marché. Il s'impose comme un **Laboratoire d'Intelligence Linguistique Personnelle**. 

Les concurrents actuels répondent à un besoin ponctuel de vérification (souvent motivé par la peur du plagiat ou de la sanction académique). UnRobot répond à un besoin stratégique de maîtrise de son identité d'écriture, avec des garanties de confidentialité et d'explicabilité que le modèle cloud ne peut offrir. L'absence de coûts récurrents et la possibilité d'exécuter l'outil hors ligne font d'UnRobot une alternative pérenne et éthique dans un écosystème dominé par des boîtes noires commerciales.

---
**References**
[1] "AI writing is everywhere, but can it be detected? I tested 30+ tools", Substack, Sept 2025.
[2] "Which AI Detector Is Most Accurate? 30 Tools Tested", Pangram Labs, 2026.
[3] "TextSight vs Originality, GPTZero, Copyleaks & Winston AI", TextSight.ai, 2026.
