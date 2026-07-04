# Phase 0 — Principes de Design UnRobot

> **Version** : 1.0
> **Date** : 2025
> **Statut** : Validé

---

Les 12 principes de design suivants gouvernent chaque décision d'implémentation dans UnRobot V2. Ils sont intensionnels, non négociables et testables.

---

## DP-01 — Le texte est toujours au centre

**Définition** : L'interface est organisée autour du texte analysé, qui occupe l'espace principal et reste toujours visible.

**Rationale** : L'utilisateur vient pour analyser un texte, pas pour naviguer dans des panneaux. Le contenu doit dominer l'espace visuel et rester accessible à tout moment, même pendant l'exploration des résultats. Tout élément d'interface qui cache ou éloigne le texte est un anti-pattern.

**Exemples concrets** :
- L'éditeur de texte occupe minimum 60 % de la largeur sur desktop, les panneaux d'analyse sont en sidebar retractable.
- Les scores et preuves s'affichent en overlay ou en panneau latéral, jamais en page séparée qui masquerait le texte.
- Le scroll du texte reste synchronisé avec les annotations : cliquer sur une preuve scroll automatiquement vers le passage correspondant.

---

## DP-02 — Chaque score est explicable

**Définition** : Aucun score n'est affiché sans un mécanisme d'explication accessible en un clic.

**Rationale** : La confiance repose sur la transparence. Un score nu sans contexte est une boîte noire déguisée. L'utilisateur doit pouvoir comprendre *pourquoi* ce score a été attribué, quels indices linguistiques ont contribué, et comment il se compare aux seuils de référence.

**Exemples concrets** :
- Chaque métrique affiche une info-bulle avec sa formule, sa plage de valeurs et son interprétation.
- Un bouton « Détails » à côté de chaque score déploie les preuves linguistiques exactes (phrases flaggées, valeurs intermédiaires).
- Les rapports scientifiques incluent la méthodologie complète de chaque métrique.

---

## DP-03 — Chaque transformation est réversible

**Définition** : Toute modification proposée par UnRobot peut être annulée, et l'état original est toujours accessible.

**Rationale** : L'utilisateur doit garder le contrôle total sur son texte. Une transformation automatique non réversible est une perte de souveraineté. Le système de diff et d'historique garantit que l'utilisateur peut comparer, accepter ou rejeter chaque changement individuellement.

**Exemples concrets** :
- Le panneau d'humanisation affiche chaque modification avec un bouton « Annuler » par changement.
- Un mode diff coloré (vert/rouge) montre les ajouts et suppressions avant application.
- L'historique des versions est accessible via un panneau latéral avec navigation temporelle.

---

## DP-04 — Aucune boîte noire

**Définition** : Chaque algorithme, chaque seuil, chaque règle est inspectable et documenté.

**Rationale** : C'est le fondement de la crédibilité d'UnRobot. Si un utilisateur ne peut pas comprendre *comment* un résultat est obtenu, l'outil perd sa valeur différentielle. L'opacité est l'ennemi de la confiance scientifique.

**Exemples concrets** :
- Un « Inspecteur de Règles » permet de voir chaque règle activée, son poids dans le score final, et les passages déclencheurs.
- Les Knowledge Packs incluent la documentation de chaque pattern, seuil et formule.
- Le code source est ouvert et chaque module d'analyse est testé de manière reproductible.

---

## DP-05 — Offline First

**Définition** : L'intégralité des fonctionnalités fonctionne sans connexion Internet.

**Rationale** : La confidentialité et l'indépendance sont des prérequis, pas des options. Un outil d'analyse forensique qui envoie des données sur un serveur est intrinsèquement incompatible avec la mission d'UnRobot. Le offline-first garantit aussi une latence prévisible et une disponibilité totale.

**Exemples concrets** :
- Le modèle ML (ONNX) est embarqué et exécuté via WebAssembly dans le navigateur.
- Les Knowledge Packs sont téléchargés une fois et stockés localement (IndexedDB / filesystem).
- L'interface affiche un indicateur clair « 100 % offline — Aucune donnée envoyée » en permanence.

---

## DP-06 — Privacy by Design

**Définition** : La confidentialité est garantie par l'architecture, pas par une politique de confidentialité.

**Rationale** : Les déclarations de confidentialité peuvent changer ; l'architecture ne ment pas. En concevant un système où les données ne *peuvent* physiquement pas quitter la machine, on élimine le risque de fuite, de surveillance ou de réutilisation non consentie.

**Exemples concrets** :
- Zéro appel réseau vers des serveurs tiers (pas d'API, pas de télémétrie, pas d'analytics).
- Les textes analysés ne sont jamais stockés en persistant au-delà de la session (sauf action explicite de l'utilisateur).
- Le code source est auditable : n'importe qui peut vérifier qu'aucune donnée n'est transmise.

---

## DP-07 — Knowledge Packs indépendants

**Définition** : L'intelligence de l'analyse est découplée du moteur via des packs de connaissances versionnés et interchangeables.

**Rationale** : Le paysage de l'IA évolue rapidement. En séparant les règles d'analyse du code de l'application, on permet des mises à jour rapides de l'intelligence sans redéployer l'outil. Cela garantit aussi la traçabilité : chaque version de pack est un snapshot auditable.

**Exemples concrets** :
- Un sélecteur de Knowledge Pack dans les paramètres permet de choisir la version active.
- Chaque pack affiche son numéro de version, sa date et un changelog.
- Les packs sont des fichiers JSON/TS validés par un schéma strict avant intégration.

---

## DP-08 — Performance < 1s pour 100K mots

**Définition** : L'analyse complète d'un texte de 100 000 mots doit s'exécuter en moins d'une seconde.

**Rationale** : La performance est un enjeu d'adoption. Un outil lent ne sera pas utilisé pour l'analyse de documents longs (manuscrits, thèses, documentations). Ce seuil de 1 seconde pour 100K mots garantit une expérience fluide même sur les textes les plus volumineux.

**Exemples concrets** :
- Les analyses sont exécutées dans un Web Worker pour ne pas bloquer le thread principal.
- Un benchmark automatisé en CI vérifie ce seuil à chaque commit.
- L'interface affiche le temps d'exécution réel après chaque analyse.

---

## DP-09 — Desktop-first, tablette landscape supportée

**Définition** : L'interface est optimisée pour le desktop, avec un support dégradé pour la tablette en mode paysage. Le mobile n'est pas supporté.

**Rationale** : L'analyse forensique de texte est une activité de bureau par nature. Elle implique la lecture attentive, la comparaison de panneaux, et souvent l'utilisation simultanée d'autres outils. Sacrifier la richesse de l'interface desktop pour du responsive mobile serait un faux service à l'utilisateur.

**Exemples concrets** :
- Les breakpoints principaux sont `1024px` (desktop) et `1280px+` (desktop large).
- La tablette landscape (1024px) affiche les panneaux en mode onglets plutôt qu'en side-by-side.
- Aucune interface mobile n'est développée ; un message clair informe les utilisateurs mobiles.

---

## DP-10 — 3 couleurs fortes maximum

**Définition** : La palette de l'interface utilise au maximum 3 couleurs fortes (accent) pour maintenir la hiérarchie visuelle et la lisibilité.

**Rationale** : Un excès de couleurs crée du bruit visuel et dilue l'impact des informations importantes. Avec 3 couleurs fortes, chaque couleur porte un sens clair : le violet pour la marque, l'ambre pour les alertes/actions, et une troisième couleur contextuelle pour les états (succès, danger).

**Exemples concrets** :
- **Violet (#6B4FBB)** : Marque, éléments interactifs primaires, liens, navigation active.
- **Ambre (#C17F4A)** : Alertes, scores à risque, boutons d'action secondaires, accents chauds.
- **Contextuelle** : Vert pour les scores sains, rouge pour les alertes critiques — utilisée avec parcimonie.
- Les backgrounds, textes et bordures utilisent des nuances de gris et neutres.

---

## DP-11 — Evidence toujours visible

**Définition** : Les preuves linguistiques (extraits annotés, valeurs de métriques, passages source) sont toujours affichées à côté des résultats, jamais cachées.

**Rationale** : La preuve est le cœur de la valeur d'UnRobot. Si un résultat est présenté sans sa preuve associée, l'utilisateur perd la capacité de juger et de comprendre. La preuve ne doit jamais être à plus d'un clic du résultat qu'elle soutient.

**Exemples concrets** :
- Chaque alerte affiche immédiatement le passage du texte concerné, surligné en contexte.
- Les métriques numériques sont accompagnées d'un mini-graphique de distribution ou d'un indicateur visuel.
- Le panneau de preuves est visible par défaut (pas replié) lors de l'affichage des résultats.

---

## DP-12 — Toute métrique doit être scientifiquement démontrable

**Définition** : Chaque métrique utilisée dans UnRobot doit être validée par une méthodologie scientifique reproductible.

**Rationale** : Les métriques non validées sont des opinions déguisées en chiffres. Pour que les rapports d'UnRobot aient une valeur scientifique, chaque indicateur doit pouvoir être reproduit, contesté et amélioré de manière transparente.

**Exemples concrets** :
- Chaque nouvelle métrique passe par le pipeline de validation : corpus de test → corrélation → mesure d'impact → documentation → intégration.
- Les rapports scientifiques citent les sources et la méthodologie de chaque métrique.
- Le corpus de benchmark (9 sources : humain + 8 LLMs) est public et versionné.

---

> *Ces 12 principes sont les gardiens de la cohérence. Tout écart doit être explicitement justifié, documenté et approuvé.*