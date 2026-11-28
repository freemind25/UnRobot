# ADR-0001: Architecture Offline-First

## Statut
Accepté

## Contexte
UnRobot traite du texte sensible (rédaction des utilisateurs). La confidentialité est une valeur fondamentale de l'application. Les outils de détection d'IA basés sur le cloud envoient le texte à des serveurs distants, ce qui expose les données des utilisateurs. UnRobot a fait le choix d'être entièrement exécuté dans le navigateur pour garantir que les données ne quittent jamais l'appareil de l'utilisateur.

## Décision
Toute l'analyse est effectuée dans le navigateur en utilisant du JavaScript/TypeScript pur. Aucun appel réseau n'est effectué pendant l'analyse. IndexedDB est utilisé pour le stockage des empreintes stylistiques, et localStorage pour l'historique. L'exécution optionnelle de modèles ML se fait via ONNX Runtime, chargé localement dans le navigateur.

## Conséquences
- **+** Confidentialité totale : aucune donnée ne quitte le navigateur
- **+** Fonctionnement hors-ligne complet
- **+** Aucun coût serveur d'infrastructure
- **-** Performances limitées par la mémoire et le CPU du navigateur
- **-** Impossible d'utiliser des modèles pré-entraînés côté serveur plus performants
- **-** La taille du corpus de référence est limitée par les ressources du client

## Alternatives Considérées
- **Analyse côté serveur** : rejetée pour des raisons de confidentialité des données utilisateurs
- **Architecture hybride local-first** : rejetée pour la complexité supplémentaire qu'elle introduirait
- **Approche WASM pure** : partiellement adoptée via l'utilisation d'ONNX Runtime pour les modèles ML