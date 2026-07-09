# ADR-0002: Séparation LIC / Code Algorithmique

## Statut
Accepté

## Contexte
Initialement, les seuils, les poids et les règles étaient codés en dur dans les modules d'analyse. Cela rendait le réglage des paramètres difficile et mélangeait les connaissances linguistiques avec le code de calcul. Une simple modification d'un seuil nécessitait de modifier le code algorithmique, augmentant le risque d'introduire des bugs et rendant la maintenance fastidieuse.

## Décision
Création du Linguistic Intelligence Core (LIC) — un singleton de connaissances qui sépare TOUTE la configuration (seuils, poids, règles, motifs, phrases) du code algorithmique. Point d'entrée unique : l'objet `knowledge` issu de `src/lib/knowledge/registry.ts`. Sous-registres : `metrics.ts`, `evidence.ts`, `humanization.ts`, `phrases.ts`, `patterns-fr.ts`, `patterns-en.ts`.

## Conséquences
- **+** Les connaissances linguistiques peuvent être mises à jour sans toucher au code algorithmique
- **+** Les Knowledge Packs permettent l'import/export de configurations complètes
- **+** Les poids de mode (académique, créatif, etc.) sont entièrement pilotés par les données
- **+** Traçabilité de chaque paramètre grâce à la centralisation
- **+** Coût d'indirection faible et négligeable en termes de performances
- **-** Plus de fichiers à maintenir dans la base de code

## Alternatives Considérées
- **Fichiers de configuration JSON** : rejetés car moins sûrs au niveau typage
- **Base de données** : rejetée, solution disproportionnée pour une application navigateur
- **Variables d'environnement** : rejetées, non applicables à une SPA (Single Page Application)