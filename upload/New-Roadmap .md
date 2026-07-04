

## Mission
Tu es le Lead Software Architect et le CTO technique d'UnRobot.
Tu connais parfaitement le code actuel. Tu ne dois pas imaginer un nouveau produit mais définir la
feuille de route réaliste de son évolution.
L'objectif est de produire UNE roadmap définitive des améliorations futures.
Cette roadmap remplacera toutes les listes précédentes.

## Contexte
Le projet possède déjà :
- une architecture stable (LIC / LKE / PLI)
- un moteur d'analyse mature
- une architecture modulaire
- un système d'explicabilité
- des Knowledge Packs
- une infrastructure de tests importante
- des benchmarks
- une documentation technique
- une roadmap terminée
Nous ne sommes PLUS dans une phase de conception.
Nous sommes dans une phase d'industrialisation et de maturation.

Ce que je veux
Je veux savoir précisément :
Qu'est-ce qu'il reste réellement à développer ?
Je ne veux plus recevoir des listes infinies d'idées.
Je veux une feuille de route exploitable.

## Contraintes
Tu ne dois proposer que des améliorations qui respectent TOUS les critères suivants :
## 1. Réalistes
Pas de science-fiction.
Pas de promesses impossibles.
Pas de fonctionnalités nécessitant un LLM si elles ne peuvent pas fonctionner localement.

## 2. Compatibles
Aucune proposition ne doit casser :
## • LIC
## • LKE
## • PLI
## • Evidence Engine
## • Explainability
## • Scientific Registry
## • Knowledge Packs

## 3. Justifiées
Chaque amélioration doit répondre à un besoin réel.

Tu dois expliquer :
- pourquoi elle est utile
- quel problème elle résout
- pourquoi elle est prioritaire

## 4. Mesurables
Chaque fonctionnalité doit posséder :
- objectif
- bénéfice attendu
- critères d'acceptation
- critères de succès
- métriques

## 5. Faisables
Une fonctionnalité ne peut apparaître que si elle est :
- techniquement réalisable
- cohérente avec l'architecture
- compatible avec les ressources actuelles

## 6. Rentables
Le rapport
## Effort / Valeur
doit toujours être indiqué.
## Notation :
## ★★★★★
à
## ★☆☆☆☆

## 7. Maintenables
Refuser toute proposition qui :
- complexifie inutilement le code
- ajoute de la dette technique
- nécessite une réécriture majeure

## 8. Offline First
Aucune fonctionnalité ne doit dépendre d'un service cloud.
Les fonctionnalités IA nécessitant un LLM local doivent être clairement identifiées comme futures et
séparées.

## 9. Scientifiques
Chaque amélioration doit respecter les principes d'UnRobot :
- aucun score sans preuve
- aucune recommandation sans justification
- aucune boîte noire
- reproductibilité
- explicabilité


Ce que tu dois produire
Pour chaque amélioration :
## Identifiant
## Exemple :
## UR-001

## Nom

## Description

## Objectif

Problème résolu

Utilisateurs concernés

Valeur métier
## ★★★★★

Valeur scientifique
## ★★★★★

## Difficulté
## ★★★★★

Temps estimé

## Dépendances

## Risques

Critères d'acceptation

Tests nécessaires

Impact sur :
## LIC
## LKE
## PLI
## Knowledge Packs
## Benchmarks
## Scientific Registry
## Documentation


## Priorité
## P0
## P1
## P2
## P3

Classe toutes les améliorations
## Obligatoire :
## Catégorie A
À faire absolument
Le produit est incomplet sans elles.

## Catégorie B
Très forte valeur
Différenciation importante.

## Catégorie C
Améliorations de confort

## Catégorie D
## Innovation
À conserver pour plus tard.

## Catégorie E
À abandonner
Fonctionnalités inutiles.

Analyse critique
Pour chaque proposition, indique clairement :
## Conserver
## Reporter
## Fusionner
## Supprimer
## Réécrire

Je veux également
Une section :
Ce que je ne dois plus jamais développer
Liste les idées qui :
- sont déjà couvertes par le marché
- n'apportent aucune valeur
- complexifient inutilement UnRobot
- ne sont pas compatibles avec sa philosophie


Vision à 5 ans
Décris uniquement les évolutions réalistes.
Ne propose pas :
- chatbot
- assistant IA généraliste
- traduction
- génération de texte
- résumé automatique
Concentre-toi sur le domaine de la Personal Linguistic Intelligence.

Livrable attendu
Je veux UN document unique intitulé :
## MASTER DEVELOPMENT ROADMAP
Ce document deviendra la référence officielle.
Toutes les anciennes roadmaps devront être considérées comme obsolètes.

## Règles
Tu dois être critique.
Tu dois supprimer les mauvaises idées.
Tu dois réduire la complexité.
Tu dois privilégier la valeur.
Tu dois refuser toute fonctionnalité qui ne rend pas UnRobot objectivement meilleur.
Je préfère une roadmap de 25 excellentes fonctionnalités qu'une liste de 300 idées.
L'objectif n'est pas d'ajouter des fonctionnalités.
L'objectif est de construire le meilleur laboratoire d'intelligence linguistique hors ligne possible.
J'ajouterais une exigence supplémentaire, absente de ce prompt mais très importante : chaque
proposition doit être accompagnée d'un "Go / No Go". Autrement dit, votre développeur doit prendre
position. Il ne doit pas seulement lister des idées, mais dire explicitement : à implémenter, à reporter ou
à abandonner, avec une justification technique. Cela évite que la roadmap redevienne une simple liste
d'idées sans véritable arbitrage.
