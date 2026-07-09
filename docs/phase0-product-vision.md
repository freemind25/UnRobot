# Phase 0 — Vision Produit UnRobot

> **Version** : 1.0
> **Date** : 2025
> **Statut** : Validé

---

## Mission

> Démocratiser l'analyse linguistique forensique en offrant un outil offline-first qui explique chaque score, chaque preuve et chaque recommandation.

UnRobot existe pour rendre l'analyse de texte accessible, transparente et maîtrisable. Chaque résultat produit par l'outil peut être compris, contesté et vérifié par l'utilisateur.

---

## Vision

> Devenir la référence open-source pour l'analyse et l'amélioration de textes, sans boîte noire, sans envoi de données.

Nous croyons que l'analyse linguistique ne doit pas dépendre de services opaques. UnRobot vise à établir un standard d'openness et de rigueur scientifique dans le domaine de l'analyse forensique de textes, en permettant à chacun de comprendre *pourquoi* un résultat est produit et *comment* il peut être amélioré.

---

## Positionnement

**UnRobot est un « Intelligence Workspace »** — pas un simple détecteur d'IA.

Il ne se limite pas à afficher un score de probabilité. C'est un environnement complet d'analyse linguistique qui combine détection, explication, humanisation et monitoring continu dans une interface unifiée conçue pour les professionnels du texte.

---

## Différenciation

UnRobot se distingue de tout concurrent existant par **7 piliers fondamentaux** :

| # | Pilier | Description |
|---|--------|-------------|
| 1 | **Offline-First** | Zéro dépendance serveur. L'intégralité de l'analyse s'exécute dans le navigateur ou l'application de bureau. Aucune donnée ne quitte la machine de l'utilisateur. |
| 2 | **Explainable AI** | Chaque score est accompagné de preuves linguistiques concrètes : extraits annotés, explications des métriques, justification pas-à-pas. |
| 3 | **Knowledge Packs versionnés** | L'intelligence de l'outil évolue indépendamment du code via des packs de connaissances versionnés, testables et auditables. |
| 4 | **Privacy by Design** | Aucune collecte, aucun télémétrie, aucun envoi de texte. La confidentialité est architecturale, pas déclarative. |
| 5 | **Scientific Reports** | Génération de rapports détaillés avec méthodologie, métriques, corpus de référence et reproductibilité. |
| 6 | **7 modes d'humanisation** | Sept stratégies distinctes pour améliorer l'authenticité textuelle, de la variation syntaxique à la personnalisation stylistique. |
| 7 | **Continuous Monitoring** | Surveillance continue de l'évolution des modèles d'IA via un corpus de benchmark fixe, avec traçabilité des performances dans le temps. |

---

## Personas

### 1. Le Rédacteur Pro — Freelance / Content Creator

- **Profil** : Rédacteur indépendant, créateur de contenu, blogueur professionnel
- **Besoins** : Vérifier que ses textes (ou ceux qu'il édite) ne sont pas perçus comme générés par IA ; comprendre précisément quels éléments posent problème
- **Frustrations** : Les détecteurs opaques qui affichent un score sans explication ; la peur d'être injustement flagué
- **Objectif avec UnRobot** : Obtenir un diagnostic précis avec preuves, corriger les passages problématiques, et livrer un texte dont il maîtrise chaque aspect

### 2. L'Étudiant Chercheur — Académique

- **Profil** : Étudiant en master/doctorat, jeune chercheur, rédacteur de papiers scientifiques
- **Besoins** : S'assurer que ses travaux respectent les standards d'originalité ; comprendre les biais potentiels de l'outil IA qu'il utilise comme assistant
- **Frustrations** : Les accusations non fondées de plagiat IA ; l'impossibilité de contester un score
- **Objectif avec UnRobot** : Disposer d'un rapport scientifique qu'il peut présenter pour défendre l'authenticité de son travail

### 3. L'Éditeur — Maison d'édition

- **Profil** : Éditeur, directeur de collection, chef de rédaction dans une maison d'édition
- **Besoins** : Évaluer la qualité et l'authenticité des manuscrits reçus ; maintenir la crédibilité de son catalogue
- **Frustrations** : Le volume de soumissions à traiter ; les outils en ligne qui exigent d'envoyer des manuscrits confidentiels sur des serveurs tiers
- **Objectif avec UnRobot** : Analyser les manuscrits en local, obtenir des rapports détaillés par chapitre et par critère, sans jamais exposer le contenu

### 4. Le Développeur Tech Writer — Documentation

- **Profil** : Développeur ou ingénieur responsable de la documentation technique, README, guides d'API
- **Besoins** : Produire une documentation claire et naturelle ; éviter le style « manuel » typique des générations IA
- **Frustrations** : Les textes générés par IA qui sonnent génériques ; le manque d'outils spécialisés pour la documentation technique
- **Objectif avec UnRobot** : Analyser et améliorer ses documents techniques avec des métriques adaptées (structure, clarté, variété lexicale)

### 5. Le Consultant SEO — Optimisation

- **Profil** : Consultant en référencement, spécialiste content marketing, agence web
- **Besoins** : Produire du contenu optimisé qui reste authentique et naturel ; ne pas être pénalisé par les moteurs de recherche pour contenu IA non déclaré
- **Frustrations** : Les détecteurs qui ne fournissent pas de pistes d'amélioration actionnables ; les clients qui exigent des garanties d'originalité
- **Objectif avec UnRobot** : Valider rapidement la qualité perçue des contenus produits, disposer de rapports pour ses clients, et optimiser itérativement

---

## Cas d'Usage

### UC-1 : Vérifier un article avant publication
Le Rédacteur Pro colle son article dans UnRobot, lance l'analyse forensique complète, identifie les passages flaggés comme potentiellement générés par IA, consulte les preuves linguistiques pour chaque alerte, applique les corrections suggérées, et exporte un rapport de conformité.

### UC-2 : Améliorer un texte académique
L'Étudiant Chercheur analyse son brouillon de papier, identifie les sections où le style est trop uniforme (signe d'assistance IA), utilise les 7 modes d'humanisation pour diversifier l'expression, et génère un rapport scientifique à joindre en annexe de sa soumission.

### UC-3 : Préparer un rapport d'analyse pour un client
Le Consultant SEO analyse le corpus de contenus d'un client, génère un rapport multi-textes avec scores comparatifs, identifie les contenus à risque, et livre un document actionnable avec recommandations prioritaires.

### UC-4 : Vérifier la qualité d'une documentation technique
Le Développeur Tech Writer importe sa documentation (ou la colle en bloc), lance l'analyse des métriques de lisibilité et de style, détecte les passages trop formels ou répétitifs, et améliore la clarté perçue.

### UC-5 : Analyser un corpus de textes en lot
L'Éditeur importe un ensemble de manuscrits, lance l'analyse par lot, compare les résultats, identifie les soumissions nécessitant une attention particulière, et archive les rapports pour suivi.

### UC-6 : Suivre l'évolution de la détection d'IA
Tout utilisateur peut consulter le dashboard de monitoring pour voir comment les performances de détection évoluent au fil des versions, comparer les résultats sur le corpus de référence, et comprendre l'impact des mises à jour.

---

## Ce qu'UnRobot n'est PAS

| UnRobot n'est pas… | Pourquoi c'est important |
|---------------------|--------------------------|
| **Un bypass de détection** | UnRobot ne promet jamais de rendre un texte « indétectable ». Il aide à améliorer l'authenticité linguistique, pas à tromper les systèmes. |
| **Un générateur de texte** | UnRobot analyse et améliore des textes existants. Il ne crée pas de contenu de toutes pièces. |
| **Un outil cloud** | Pas de compte, pas d'abonnement, pas d'envoi de données. Tout fonctionne localement. |
| **Un détecteur noir** | Chaque score est expliqué, chaque preuve est visible, chaque métrique est traçable. Zéro boîte noire. |
| **Un correcteur orthographique** | UnRobot ne corrige pas les fautes d'orthographe ou de grammaire. Son rôle est l'analyse forensique et l'amélioration stylistique, pas la correction linguistique de base. |

---

> *Ce document constitue le socle stratégique de la V2 d'UnRobot. Toute décision de produit doit être évaluée à l'aune de cette vision.*