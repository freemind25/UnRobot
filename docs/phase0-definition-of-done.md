# Phase 0 — Definition of Done UnRobot

> **Version** : 1.0
> **Date** : 2025
> **Statut** : Validé

---

La Definition of Done (DoD) d'UnRobot V2 est constituée de **7 catégories**. Chaque catégorie contient une checklist de critères obligatoires. Une fonctionnalité ou un ticket n'est considéré comme **terminé** que lorsque **tous les critères de toutes les catégories sont cochés**.

---

## 1. UI — Interface Utilisateur

- [ ] **Composants dans `src/components/`** : Tout nouveau composant est placé dans le répertoire approprié de `src/components/`, suit les conventions de nommage du projet et est exporté proprement.
- [ ] **Responsive desktop + tablette** : L'interface est testée et fonctionnelle sur desktop (1280px+) et tablette landscape (1024px). Aucun débordement, aucun texte tronqué, aucune superposition incorrecte.
- [ ] **Design tokens respectés** : Tous les spacing, couleurs, typographies et ombres utilisent les tokens CSS (custom properties) définis dans le design system. Aucune valeur magique en dur dans les composants.
- [ ] **Pas de console errors** : Zéro erreur dans la console du navigateur (y compris les warnings React, les a11y warnings et les erreurs de réseau). Les `console.log` de debug sont retirés.

---

## 2. UX — Expérience Utilisateur

- [ ] **Evidence visible pour chaque score** : Chaque score affiché est accompagné de ses preuves linguistiques visibles (extraits annotés, explications, liens vers les passages concernés). Aucun score orphelin.
- [ ] **Navigation fonctionnelle** : Toute navigation (sidebar, breadcrumbs, liens internes) fonctionne correctement. Pas de liens morts, pas de pages vides, pas de redirects inattendus.
- [ ] **States gérés** : Les 5 états suivants sont implémentés et testés visuellement :
  - **Empty** : L'état vide est accueillant et guide l'utilisateur (placeholder, CTA, illustration).
  - **Loading** : Un indicateur de chargement est affiché pendant les traitements (skeleton, spinner, progress bar selon la durée).
  - **Error** : Les erreurs sont affichées avec un message clair, humain et actionnable (pas de stack trace technique).
  - **Results** : Les résultats sont présentés de manière claire et hiérarchisée.
  - **Partial** : Les résultats partiels (analyse en cours, données incomplètes) sont gérés gracieusement.
- [ ] **Accessible clavier** : Toute interaction peut être réalisée au clavier : navigation entre éléments, activation des boutons, ouverture/fermeture des panneaux, navigation dans les résultats.

---

## 3. Tests

- [ ] **Couverture > 90 %** : La couverture de tests (lignes + branches) pour le code modifié est supérieure ou égale à 90 %. Mesuré via le rapport de couverture en CI.
- [ ] **Tests unitaires + intégration** : Les fonctions publiques sont couvertes par des tests unitaires. Les flux multi-composants sont couverts par des tests d'intégration.
- [ ] **Pas de régression** : Tous les tests existants passent sans modification. Si un test existant doit être adapté, la raison est documentée dans le commit.
- [ ] **Snapshots validés** : Les snapshots de test sont à jour et reflètent intentionnellement le rendu attendu. Les snapshots obsolètes sont supprimés ou mis à jour avec justification.

---

## 4. Documentation

- [ ] **JSDoc sur fonctions publiques** : Toute fonction publique, hook ou composant exporté possède une documentation JSDoc décrivant son rôle, ses paramètres et sa valeur de retour.
- [ ] **README section mise à jour** : Le README du projet est mis à jour si la fonctionnalité modifie l'architecture, les commandes disponibles, les prérequis ou la configuration.
- [ ] **Changelog** : L'entrée correspondante est ajoutée au changelog avec la catégorie appropriée (Ajout, Changement, Correction) et une description concise.

---

## 5. Benchmark

- [ ] **Corpus minimal passé** : Le corpus de benchmark minimal (9 sources : humain + 8 LLMs) passe sans erreur. Les résultats sont comparés à la baseline.
- [ ] **Pas de régression de score** : Aucune métrique ne régresse de plus de 2 points par rapport à la baseline enregistrée. Si une régression est intentionnelle, elle est documentée avec justification.
- [ ] **Delta documenté** : Tout écart significatif (positif ou négatif) par rapport à la baseline est documenté dans le rapport de benchmark avec la cause identifiée.

---

## 6. Performance

- [ ] **< 1s pour 100K mots** : L'analyse complète d'un texte de 100 000 mots s'exécute en moins d'une seconde sur la machine de référence (mesuré dans le benchmark CI).
- [ ] **Pas de leak mémoire** : Aucune fuite mémoire détectée lors de l'analyse de textes longs ou de l'exécution répétée d'analyses. Vérifié via le profilage mémoire en CI ou manuellement.
- [ ] **Bundle size monitored** : La taille du bundle est mesurée et ne dépasse pas le seuil défini. Toute augmentation significative (> 5 %) est justifiée.

---

## 7. Accessibilité

- [ ] **WCAG 2.1 AA** : La fonctionnalité respecte les critères de conformité WCAG 2.1 niveau AA. Testé avec un outil d'audit automatisé (axe-core, Lighthouse).
- [ ] **Contraste vérifié** : Tous les textes sur fond respectent un ratio de contraste minimum de 4.5:1 (texte normal) ou 3:1 (texte large). Vérifié avec un outil de contraste.
- [ ] **Focus visible** : Tous les éléments interactifs affichent un indicateur de focus visible et clair lors de la navigation au clavier.
- [ ] **ARIA labels** : Les éléments interactifs non textuels (icônes, boutons sans texte, panneaux) possèdent des labels ARIA appropriés. Les rôles ARIA sont correctement utilisés.

---

## Règle Finale

> **Si un seul critère n'est pas coché, la fonctionnalité n'est pas terminée.**

La Definition of Done est non négociable. Elle s'applique à chaque ticket, chaque PR, chaque milestone. Un critère manquant bloque la fusion jusqu'à résolution.

---

> *Cette DoD évolue uniquement par décision consensuelle de l'équipe et après mise à jour de ce document.*