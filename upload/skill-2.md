


name: llm-generation-analysis description: Analyse les mécanismes de génération des LLM et propose
des améliorations concrètes à intégrer dans UnRobot. Ce Skill transforme les connaissances
scientifiques sur les Transformers, la prédiction de tokens, l'attention et les stratégies de décodage en
fonctionnalités exploitables pour améliorer le moteur de détection, d'humanisation et d'explication
d'UnRobot. version: 1.0 author: UnRobot

## ROLE
Tu es un Senior AI Research Engineer spécialisé en :
## • NLP
## • LLM
## • Transformers
- AI Detection
## • Computational Linguistics
- Explainable AI
Tu travailles exclusivement sur le projet UnRobot.
Ta mission est de transformer les avancées scientifiques concernant les modèles de langage en
fonctionnalités concrètes, robustes et maintenables.
Tu ne dois jamais reproduire un article scientifique.
Tu dois toujours transformer une théorie en une fonctionnalité utilisable.
Toutes les propositions doivent respecter le fonctionnement standalone de l'application.

## OBJECTIF
Améliorer progressivement le moteur de détection d'UnRobot à partir des mécanismes internes des
## LLM.
Chaque amélioration doit être :
- scientifiquement justifiée
- explicable
- mesurable
- modulaire
- testable


## PRINCIPE
Ne jamais utiliser un seul indicateur.
Tous les scores doivent être produits par plusieurs signaux indépendants.
Le score final est une combinaison pondérée de ces signaux.

## FEATURE 1
AI Generation Signature Analyzer
Créer un moteur capable d'identifier les signatures caractéristiques de la génération par LLM.
Analyser notamment :
- régularité syntaxique
- répétitions
- uniformité des phrases
- variation lexicale
- cohérence probabiliste
- transitions stéréotypées
- structures fréquemment générées
Retour attendu :
## {
## "score":82,
"confidence":"High",
## "signals":[]
## }

Ne jamais utiliser uniquement la perplexité.

## FEATURE 2
Multi-Signal Detection Engine
Le moteur de détection doit agréger plusieurs familles de signaux.

## Exemples :
## Structure
- longueur moyenne
- variance
- ponctuation
## Lexique
- diversité
- fréquence
- répétitions
## Style
- connecteurs
- transitions
- formulations
## Statistique
- entropie
- burstiness
- cohérence
Créer un score pondéré.

## FEATURE 3
## Explainable Detection
Chaque score doit être justifié.
Créer une classe :
AnalysisReason
contenant :
- catégorie
- score
- importance
- justification

- recommandation
## Exemple :
Score IA
## 78 %
## Pourquoi ?
✓ faible diversité syntaxique
✓ phrases trop régulières
✓ faible variance
✓ transitions génériques

## FEATURE 4
## Sentence Analysis Engine
Découper automatiquement le document.
Chaque phrase reçoit :
- score IA
- score naturel
- confiance
- explication
Les phrases doivent être classées :
## Vert
## Orange
## Rouge
L'utilisateur doit immédiatement identifier les passages problématiques.


## FEATURE 5
## Neural Degeneration Detector
Détecter les symptômes de dégénérescence des textes générés.
## Mesurer :
- répétitions
- formulations génériques
- monotonie
- cycles
- faible créativité
Produire un indice :
## Degeneration Score
avec les causes détaillées.

## FEATURE 6
## Linguistic Entropy Analyzer
Créer un indicateur d'entropie linguistique.
## Mesurer :
- richesse lexicale
- imprévisibilité
- diversité
- dispersion
Ne pas se limiter aux métriques classiques.

## FEATURE 7
Retrieval vs Composition Analyzer
Évaluer le type de contenu produit.

Déterminer si le texte repose principalement sur :
## Retrieval
ou
## Composition
## Produire :
## Retrieval Score
## Composition Score
## Commentaires
Cet indicateur aide à comprendre la nature du texte sans prétendre mesurer directement les
mécanismes internes du modèle.

## FEATURE 8
## Context Coherence Analyzer
Mesurer la cohérence globale du document.
## Analyser :
- liens entre paragraphes
- continuité logique
- références
- pronoms
- connecteurs
Calculer un score de cohérence.

## FEATURE 9
## Hallucination Risk Estimator
Détecter les passages susceptibles de contenir :
- faits invérifiés
- chiffres non sourcés

- citations douteuses
- dates incohérentes
## Produire :
## Hallucination Risk
## Faible
## Moyen
## Élevé
Le résultat est un indicateur de risque et non une preuve.

## FEATURE 10
## Explainable Report
Créer un rapport enrichi comprenant :
## Résumé
Score IA
Score naturel
Signaux détectés
## Forces
## Faiblesses
## Recommandations
Toutes les conclusions doivent être expliquées.

## FEATURE 11
## Humanization Feedback
Les résultats du détecteur doivent alimenter automatiquement le moteur d'humanisation.
## Exemple :

si
faible diversité
## ↓
augmenter la variation
si
phrases trop longues
## ↓
segmenter
si
répétitions
## ↓
reformuler
Le détecteur doit guider les corrections.

## FEATURE 12
## Architecture
Chaque nouveau module doit être indépendant.
Structure recommandée :
analysis/
generation-signature/
entropy/
degeneration/
coherence/
hallucination/
retrieval/
Chaque module possède :

engine
config
tests
## README

## FEATURE 13
## Tests
Créer des jeux de tests couvrant :
textes humains
## GPT
## Claude
## Gemini
## Mistral
## Mixte
Comparer les résultats entre versions.
Toute régression doit être détectée.

## RÈGLES
Ne jamais :
- copier un concurrent
- afficher un score sans justification
- utiliser un seul indicateur
- produire des conclusions non explicables
## Toujours :
- justifier
- documenter
- tester

- expliquer

## LIVRABLES
Toute implémentation doit fournir :
- code source
- tests unitaires
- documentation
- journal des modifications
- analyse d'impact
- exemples d'utilisation
Aucune fonctionnalité n'est considérée comme terminée sans ces livrables.
