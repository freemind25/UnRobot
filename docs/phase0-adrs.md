# Phase 0 — Architecture Decision Records (ADR) UnRobot

> **Version** : 1.0
> **Date** : 2025
> **Statut** : Validé

---

## ADR-001 : Offline First

**Statut** : Accepté

**Contexte** : Les outils d'analyse de texte actuels reposent majoritairement sur des API cloud, ce qui pose un problème fondamental de confidentialité pour les utilisateurs qui analysent des contenus sensibles (manuscrits non publiés, travaux académiques, contenus confidentiels). De plus, la dépendance réseau introduit de la latence, des coûts récurrents et une vulnérabilité à la disponibilité du service.

**Decision** : UnRobot V2 fonctionne intégralement en local, sans aucun appel réseau vers un serveur d'analyse. Le modèle ML est embarqué au format ONNX et exécuté via WebAssembly dans le navigateur. Les Knowledge Packs sont stockés localement et chargés depuis le filesystem ou IndexedDB.

**Conséquences** :
- L'utilisateur garde un contrôle total sur ses données : aucun texte ne quitte sa machine, éliminant tout risque de fuite ou d'interception.
- La performance est prévisible et ne dépend pas de la qualité de la connexion réseau, garantissant une latence constante pour toutes les analyses.
- Les mises à jour de l'intelligence (Knowledge Packs) nécessitent un téléchargement manuel ou un mécanisme de mise à jour géré par l'utilisateur, introduisant une latence dans la distribution des améliorations.

---

## ADR-002 : Knowledge Packs

**Statut** : Accepté

**Contexte** : Les modèles de langage évoluent rapidement, et les patterns linguistiques qui les caractérisent changent avec chaque nouvelle version. Intégrer les règles d'analyse directement dans le code de l'application rend les mises à jour lentes et risquées. De plus, cela empêche la traçabilité et l'audit des règles utilisées.

**Decision** : L'intelligence d'UnRobot est encapsulée dans des Knowledge Packs versionnés, indépendants du moteur d'analyse. Chaque pack contient les patterns linguistiques, les seuils, les métriques et leur documentation. Les packs sont des fichiers structurés validés par un schéma JSON/TypeScript strict.

**Conséquences** :
- Les mises à jour de l'intelligence peuvent être publiées indépendamment du code de l'application, accélérant le cycle d'amélioration.
- Chaque version de pack est un snapshot auditable : on peut comparer les performances de la v1.3 et de la v1.4 sur le même corpus et documenter les différences.
- L'architecture introduit une complexité supplémentaire dans la gestion des versions et la compatibilité entre les packs et les versions du moteur.

---

## ADR-003 : No Bypass Score

**Statut** : Accepté

**Contexte** : De nombreux concurrents sur le marché promettent de rendre les textes « indétectables » par les outils comme Turnitin ou GPTZero. Cette promesse est scientifiquement fausse, éthiquement problématique et expose les utilisateurs à des sanctions lorsqu'ils découvrent que la promesse n'est pas tenue. Elle nuit aussi à la crédibilité de l'ensemble du secteur.

**Decision** : UnRobot ne propose aucun score de type « undetectable » ni aucune promesse de contourner un détecteur spécifique. L'outil se concentre sur l'amélioration de l'authenticité linguistique mesurée par ses propres métriques scientifiques, avec transparence totale sur les limites de chaque approche.

**Conséquences** :
- UnRobot se positionne clairement du côté de l'intégrité et de la transparence, se différenciant des concurrents qui font des promesses non fondées.
- Certains utilisateurs cherchant spécifiquement un outil de bypass ne trouveront pas ce qu'ils cherchent, ce qui peut réduire la base d'utilisateurs à court terme.
- La crédibilité à long terme est renforcée : les rapports d'UnRobot peuvent être présentés sans risque de contradiction ou de dé-crédibilisation.

---

## ADR-004 : Design System

**Statut** : Accepté

**Contexte** : Un projet avec une identité visuelle forte et cohérente est essentiel pour la confiance des utilisateurs professionnels. L'utilisation de composants génériques sans personnalisation crée une impression de produit générique, inadapté à un outil d'analyse sérieux. Cependant, un design system trop lourd ralentit le développement.

**Decision** : UnRobot utilise un design system basé sur des tokens CSS (custom properties) pour garantir la cohérence. La typographie combine **DM Mono** (pour les données techniques, scores et code) et **Spectral** (pour les textes éditoriaux et le contenu). La palette est restreinte à **violet #6B4FBB** (marque), **ambre #C17F4A** (alertes et actions), et une couleur contextuelle pour les états.

**Conséquences** :
- L'identité visuelle est immédiatement reconnaissable et cohérente sur toutes les pages et tous les composants, renforcant la perception de qualité professionnelle.
- Le choix de deux polices complémentaires (mono + serif) reflète la double nature du produit : technique et éditorial.
- Les tokens CSS permettent de modifier la palette ou la typographie globalement sans toucher aux composants, facilitant les évolutions futures du design.

---

## ADR-005 : Desktop-First

**Statut** : Accepté

**Contexte** : L'analyse forensique de texte est une activité qui nécessite de l'espace visuel : texte à gauche, preuves à droite, métriques en haut, détail en bas. Les interfaces mobiles ne peuvent pas offrir cette richesse sans sacrifier la lisibilité ou la fonctionnalité. Tenter de rendre l'interface responsive sur mobile dégraderait l'expérience desktop.

**Decision** : UnRobot V2 est conçu desktop-first, avec un support dégradé pour la tablette en mode paysage (1024px). Le mobile (portrait) n'est pas supporté. Les breakpoints principaux sont 1280px+ (desktop large) et 1024px (desktop standard / tablette landscape).

**Conséquences** :
- L'interface desktop peut exploiter pleinement l'espace disponible pour une expérience d'analyse riche et productive, sans compromis liés au responsive.
- L'application Tauri (desktop natif) bénéficie d'une interface optimisée pour son format, sans surcoût d'adaptation.
- Les utilisateurs mobiles sont informés clairement que l'outil n'est pas conçu pour leur appareil, évitant une expérience dégradée.

---

## ADR-006 : PR Gates

**Statut** : Accepté

**Contexte** : Sans garde-fous automatisés, la qualité du code se dégrade progressivement avec chaque contribution. Les tests ne sont pas exécutés, la couverture baisse, les performances régressent silencieusement. Ce phénomène est particulièrement critique pour un outil d'analyse où la précision des résultats dépend directement de la qualité du code.

**Decision** : Toute Pull Request doit passer un ensemble de gates obligatoires avant fusion : couverture de tests ≥ 90 %, tous les tests unitaires et d'intégration passent, le benchmark corpus ne montre aucune régression de score, et les performances ne régressent pas en dessous du seuil de 1s/100K mots.

**Conséquences** :
- La qualité du code est garantie mécaniquement à chaque fusion, empêchant la dégradation progressive de la base de code.
- Le cycle de review peut être ralenti lorsqu'une PR échoue un gate, mais ce coût est largement compensé par la prévention des régressions.
- Les contributeurs doivent inclure des tests et des benchmarks avec chaque modification, ce qui élève le niveau d'exigence mais améliore la fiabilité globale.

---

## ADR-007 : Performance Baseline

**Statut** : Accepté

**Contexte** : La performance est un avantage concurrentiel clé pour UnRobot. Sans une baseline mesurée et surveillée, les régressions de performance passent inaperçues jusqu'à ce qu'elles affectent l'expérience utilisateur. Il est aussi impossible de revendiquer la performance sans preuves chiffrées.

**Decision** : Une baseline de performance est établie et mesurée dans la pipeline CI à chaque commit. Le seuil obligatoire est de **moins de 1 seconde** pour l'analyse complète de 100 000 mots. Toute régression de performance bloque la fusion de la PR associée.

**Conséquences** :
- L'outil reste compétitif et agréable à utiliser même sur les textes les plus volumineux, ce qui est un argument de différenciation fort.
- Les développeurs sont incités à écrire du code performant dès le départ, sachant que les régressions seront détectées automatiquement.
- Le benchmark CI ajoute un temps d'exécution à la pipeline, mais ce coût est justifié par la garantie de performance continue.

---

## ADR-008 : Benchmark Corpus

**Statut** : Accepté

**Contexte** : Pour évaluer la précision d'un outil d'analyse de texte, il faut un corpus de référence fixe et représentatif. Sans corpus standardisé, les comparaisons entre versions sont impossibles, et les améliorations ne peuvent pas être mesurées objectivement. L'utilisation d'un corpus variable introduit du bruit dans les évaluations.

**Decision** : Un corpus fixe de **9 sources** est utilisé comme référence : 1 source humaine et 8 modèles LLM (GPT-4, Claude, Gemini, Llama, Mistral, et autres). Ce corpus est versionné, intégré au dépôt et exécuté à chaque version pour produire un rapport de benchmark comparable dans le temps.

**Conséquences** :
- Les performances de détection sont mesurées de manière reproductible, permettant de comparer objectivement la V2.0, la V2.1 et la V2.2 sur les mêmes textes.
- Le corpus doit être mis à jour périodiquement pour refléter l'évolution des LLMs, mais chaque mise à jour est versionnée et les deltas sont documentés.
- La transparence du corpus renforce la crédibilité scientifique d'UnRobot : tout le monde peut vérifier les résultats sur les mêmes données.

---

## ADR-009 : Milestones

**Statut** : Accepté

**Contexte** : Un projet de la complexité d'UnRobot V2 nécessite un plan de livraison structuré pour maintenir l'élan, prioriser les fonctionnalités et communiquer clairement sur l'avancement. Un développement monolithique sans jalons augmente le risque de retard et de dérive du périmètre.

**Decision** : Le développement d'UnRobot V2 est organisé en **4 milestones** (M1 à M4), correspondant aux versions **V2.0**, **V2.1** et **V2.2**. Chaque milestone a un périmètre défini, des critères d'acceptation et une date cible. Les fonctionnalités sont priorisées selon leur valeur utilisateur et leurs dépendances techniques.

**Conséquences** :
- L'équipe et les parties prenantes disposent d'une roadmap claire avec des livrables intermédiaires tangibles, réduisant l'incertitude.
- Chaque milestone produit une version fonctionnelle, permettant de recueillir des retours utilisateurs avant la suite du développement.
- La planification initiale peut nécessiter des ajustements, mais le cadre des milestones reste stable et fournit une structure de référence.

---

## ADR-010 : Metrics Validation Pipeline

**Statut** : Accepté

**Contexte** : Ajouter une nouvelle métrique d'analyse est facile ; démontrer qu'elle est pertinente, fiable et non redondante l'est beaucoup moins. Sans pipeline de validation, le risque est d'accumuler des métriques qui ajoutent du bruit sans valeur, ou qui entrent en contradiction avec les métriques existantes.

**Decision** : Toute nouvelle métrique suit un **pipeline de validation obligatoire** en 6 étapes : (1) définition formelle de la métrique, (2) test sur le corpus de benchmark (9 sources), (3) analyse de corrélation avec les métriques existantes, (4) mesure de l'impact sur le score global, (5) validation par un pair avec documentation, (6) intégration dans le Knowledge Pack avec rétro-compatibilité.

**Conséquences** :
- Chaque métrique présente dans UnRobot est scientifiquement justifiée et apporte une valeur mesurable, renforçant la crédibilité des résultats.
- Le pipeline ajoute un délai avant l'intégration de nouvelles métriques, mais ce délai prévient l'accumulation de métriques non validées.
- La documentation de chaque métrique (formule, validation, corrélation) constitue un asset scientifique valuable pour le projet.

---

> *Ces ADRs constituent les décisions fondatrices de l'architecture UnRobot V2. Tout écart doit faire l'objet d'un nouvel ADR documenté et approuvé.*