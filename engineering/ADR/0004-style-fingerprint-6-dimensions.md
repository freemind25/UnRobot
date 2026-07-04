# ADR-0004: Empreinte Stylistique 6 Dimensions

## Statut
Accepté

## Contexte
UnRobot avait besoin d'un moyen de représenter le style d'écriture d'un auteur sous forme de vecteur comparable. L'empreinte stylistique est utilisée par plusieurs fonctionnalités : la Distance de Style, les Profils Objectif, le Laboratoire de Cohérence, le Moteur d'Évolution, la Dérive de Signature et la Confiance Identitaire. Il fallait une représentation à la fois compacte, interprétable et exploitable mathématiquement.

## Décision
Définition d'un `StyleVector` à 6 dimensions : `sentenceLength` (moyenne de mots par phrase), `vocabularyDensity` (TTR — Type-Token Ratio), `connectorRate` (connecteurs pondérés / nombre de mots), `repetitionRate` (1 — hapax / mots uniques), `complexity` (longueur moyenne des mots en caractères), `personalMarkers` (pronoms personnels / nombre de phrases). Chaque dimension a des bornes connues pour la normalisation. La comparaison utilise la similarité cosinus et la distance euclidienne.

## Conséquences
- **+** Représentation compacte (6 flottants uniquement)
- **+** Comparable dans toutes les fonctionnalités PLI
- **+** Normalisable dans l'intervalle [0,1] par dimension
- **+** Interprétable : chaque dimension a un sens linguistique clair
- **+** Rapide à calculer
- **-** 6 dimensions peuvent ne pas capturer toutes les nuances stylistiques (extensible à l'avenir)
- **-** Certaines dimensions sont corrélées entre elles (par ex., complexité et densité lexicale)

## Alternatives Considérées
- **Vecteurs TF-IDF haute dimension** : rejetés, non interprétables linguistiquement
- **Embeddings neuronaux** : rejetés, nécessitent un modèle ML lourd
- **3 dimensions** : rejeté, perte d'information trop importante
- **20+ dimensions** : rejeté, complexité excessive pour les besoins actuels