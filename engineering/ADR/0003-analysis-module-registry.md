# ADR-0003: Registre de Modules d'Analyse

## Statut
Accepté

## Contexte
La logique d'analyse était initialement monolithique dans le fichier `textAnalysis.ts` (plus de 500 lignes). L'ajout d'une nouvelle métrique nécessitait de modifier l'orchestrateur principal. Les tests unitaires de métriques individuelles étaient difficiles à isoler, et la cohésion du code diminuait à chaque nouvelle fonctionnalité ajoutée.

## Décision
Création de l'interface `AnalysisModule` et du pattern `analysisRegistry`. Chaque module est un fichier TypeScript indépendant implémentant `{id, label, weight, execute()}`. Les modules sont enregistrés dans `analysisRegistry.ts`. L'orchestrateur appelle `runModule()` ou `runAllModules()`. Un `AnalysisContext` partagé est pré-calculé une seule fois puis transmis à tous les modules.

## Conséquences
- **+** Chaque module est testable indépendamment
- **+** Ajouter un module = créer un fichier + importer + enregistrer (3 étapes simples)
- **+** Contrat clair entre modules (entrée : texte + contexte, sortie : score + données)
- **+** Les modules peuvent avoir un poids de 0 (observation uniquement, sans impact sur le score)
- **-** Léger overhead lié au passage du contexte (négligeable en pratique)

## Alternatives Considérées
- **Modules basés sur des classes (OOP)** : rejeté, orienté objet inutilement complexe pour ce cas d'usage
- **Système de plugins avec imports dynamiques** : rejeté, optimisation prématurée
- **Fonction monolithique** : approche initiale, rejetée pour des raisons de maintenabilité et de testabilité