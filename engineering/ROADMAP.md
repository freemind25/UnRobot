# UnRobot — Feuille de Route

> Plateforme d'Intelligence Linguistique Personnelle · 100 % local · React 19 + TypeScript + Vite

---

## Sprints Réalisés

### Sprints 1–4 · Moteur d'analyse fondamental
Construction du moteur d'analyse à 17 modules pondérés, interface utilisateur de base avec saisie et résultats en temps réel, et première couche d'humanisation textuelle. Pose des fondations architecturales : séparation stricte moteur / UI, pipeline d'analyse modulaire.

### Sprint 5 · Refonte LIC (Linguistic Intelligence Core)
Externalisation intégrale des connaissances hors du code source. Création du système de Knowledge Packs : chaque module LIC charge ses règles, patterns et seuils depuis des fichiers de données dissociés, permettant une maintenance et une évolution indépendantes.

### Sprint 6 · Détection d'humanisation
Implémentation de 12 sous-scores d'humanisation regroupés en une classification à 4 classes (naturel / faiblement humanisé / modérément humanisé / fortement humanisé). Modèle de scoring pondéré avec visualisation par radar.

### Sprints 7–8 · Moteur forensique et détection de plagiat
Intégration de l'algorithme MinHash pour la détection de plagiat, chargement de modèles ONNX pour l'analyse ML locale, et construction du moteur forensique complet : extraction de signatures stylistiques, comparaison de corpus, timeline d'évolution.

### Sprint 9 · Interface forensique
Tableau de bord forensique avec timeline interactive, graphe de preuves textuelles, et interface de comparaison multi-documents. Visualisation des similarités et des dérives stylistiques.

### Sprint 10 · Repositionnement PLI et lancement fonctionnel
Repositionnement en tant que plateforme PLI (Personal Linguistic Intelligence). Ajout de 10 fonctionnalités avancées : Style Distance, Consistency Lab, Writing Coach, Goal Profiles, Evolution Engine, Signature Drift, Research Mode, Pattern Engine, Humanization Detection et Forensics Engine. Benchmark atteint : < 25 ms par analyse complète.

**Bilan actuel :** 20 modules LIC, 5 pages, 10 fonctionnalités avancées, 9 PR dans la dernière batch.

---

## Phase Courante · Stabilisation & Documentation

Objectif : consolider la base technique avant toute nouvelle fonctionnalité majeure.

- **Documentation engineering** — Structuration complète du dossier `engineering/` (architecture, conventions, guides).
- **Registre scientifique** — Création d'un registre formel des algorithmes, modèles et seuils utilisés, avec références et justifications.
- **Couverture de tests** — Amélioration significative de la couverture sur les modules LIC et les utilitaires de calcul.

---

## Prochaines Évolutions

### Phase 3.1 — Export & Rapports · *Court terme*

| ID | Fonctionnalité | Description |
|----|----------------|-------------|
| FR-017 | Export PDF / Markdown | Génération de rapports d'analyse complets, exportables en PDF et Markdown avec graphiques intégrés |
| FR-024 | Carte de chaleur d'humanisation | Visualisation heat-map par segment de texte, montrant les zones suspectes de génération artificielle |
| — | Polish UI | Améliorations responsive, conformité WCAG 2.1 AA (accessibilité), animations de transition |

### Phase 3.2 — Maturité LKE · *Moyen terme*

- **Marketplace de Knowledge Packs** — Partage, notation et installation de packs communautaires directement depuis l'interface.
- **Éditeur avancé de Knowledge Packs** — Interface visuelle de création et d'édition de règles, patterns et seuils.
- **Règles communautaires** — Contribution de règles et patterns par la communauté, avec système de validation.
- **Support multilingue** — Extension au-delà du français : analyse de textes en anglais avec patterns adaptés.

### Phase 3.3 — PLI Avancé · *Moyen terme*

- **Comparaison multi-auteurs** — Alignement et comparaison de signatures linguistiques entre plusieurs auteurs.
- **API de vérification d'auteur** — Endpoint local pour vérifier l'appartenance d'un texte à un profil connu.
- **Prédictions d'évolution stylistique** — Projection de la trajectoire d'écriture d'un auteur sur la base de ses textes passés.
- **Humanisation adaptative** — Ajustement automatique des recommandations d'humanisation en fonction du profil stocké de l'auteur.

### Phase 4 — Industrialisation · *Long terme*

- **Application desktop (Tauri / Electron)** — Prise en charge de corpus volumineux et traitement hors-ligne intensif.
- **Version CLI** — Traitement par lot (batch) depuis la ligne de commande pour l'intégration dans des pipelines.
- **Système de plugins** — Architecture extensible permettant l'ajout de modules personnalisés par les utilisateurs.
- **API REST** — Exposition des fonctionnalités d'analyse via une API locale pour l'intégration dans des outils tiers.

---

## Backlog Non Priorisé

- **FR-025** — Simulation de détection multi-outils (test de résistance face à différents détecteurs d'IA).
- **Amélioration du modèle ONNX** — Réentraînement avec un corpus plus large et plus diversifié.
- **Extension navigateur** — Analyse en temps réel directement dans les éditeurs de texte web.
- **Partage collaboratif d'empreintes** — Partage chiffré de signatures stylistiques entre utilisateurs.

---

## Métriques de Suivi

| Métrique | Valeur actuelle | Cible |
|----------|-----------------|-------|
| Modules LIC | 20 | 30+ |
| Benchmark (ms) | < 25 | < 20 |
| Couverture de tests | En progression | > 80 % |
| Entrées du registre scientifique | En création | Complet |
| Knowledge Packs | 1 (défaut) | 10+ |