# Notice d'utilisation : UnRobot

## 1. Introduction

**UnRobot** est une application web 100% locale conçue pour analyser, humaniser et protéger votre identité linguistique. Elle fonctionne entièrement dans votre navigateur, sans aucune connexion internet requise pour les fonctionnalités de base. Cette notice explique comment utiliser efficacement les différentes fonctionnalités de la plateforme.

## 2. Installation et Démarrage

### 2.1. Installation
UnRobot est une application statique (SPA). Vous pouvez l'utiliser directement via la démo en ligne, ou l'installer localement :

1. Clonez le dépôt officiel : `git clone https://github.com/freemind25/UnRobot.git`
2. Accédez au dossier : `cd UnRobot`
3. Installez les dépendances : `npm install --legacy-peer-deps`
4. Lancez l'application : `npm run dev`
5. Ouvrez votre navigateur à l'adresse `http://localhost:5173`

### 2.2. Interface Principale
L'application est divisée en plusieurs onglets situés dans la barre latérale (Sidebar) :
*   **Analyse :** Pour détecter et mesurer l'origine IA d'un texte.
*   **Intelligence :** Pour humaniser un texte et gérer son profil d'auteur.
*   **Forensics :** Pour des analyses approfondies et des preuves visuelles.
*   **Labs :** Pour suivre l'évolution de votre style dans le temps.
*   **Innovation :** Pour les bancs d'essai et les Knowledge Packs.

## 3. Parcours d'utilisation

### 3.1. Analyser un texte (Page Analyse)
1. Dans la zone d'édition (TextEditor), collez ou tapez votre texte.
2. L'analyse se lance automatiquement via le moteur LIC (Linguistic Intelligence Core).
3. **Lecture des résultats :**
   * Le **Score Composite** global vous donne la probabilité d'origine IA.
   * Les **20 Modules LIC** détaillent les raisons (ex: Uniformité rythmique, Densité de transitions).
   * La **Checklist pré-envoi** vous indique si le texte semble prêt.
4. Activez le **Mode Recherche** pour appliquer des pondérations académiques plus strictes.

### 3.2. Humaniser un texte (Page Intelligence)
Si votre texte a un score IA élevé :
1. Allez dans l'onglet **Intelligence**.
2. Sélectionnez le **Mode d'Humanisation** souhaité (Naturel, Académique, Professionnel, Créatif, etc.).
3. Ajustez le curseur **Intensité Progressive** (de 1 à 5) pour déterminer l'ampleur des modifications.
4. Validez l'opération. Un journal (Humanize Log) et une vue **Avant/Après** vous permettent de vérifier les changements.
5. **Replay des transformations :** Vous pouvez visualiser étape par étape comment le texte a été modifié.

### 3.3. Gérer votre Profil d'Auteur
Pour préserver votre style unique :
1. Dans l'onglet **Intelligence**, utilisez le **Fingerprint Manager**.
2. Fournissez plusieurs de vos textes écrits manuellement pour que l'algorithme apprenne votre style.
3. Le moteur **Evolution Engine** sauvegardera cette empreinte dans votre navigateur (IndexedDB).
4. Les prochaines humanisations pourront cibler votre propre style ("Humanize like ME").

### 3.4. Analyses Forensiques (Page Forensics)
Pour une investigation poussée :
1. Le moteur **Forensics Engine** fournit une **Timeline phrase par phrase** avec des indicateurs de suspicion.
2. Le **Style Distance Panel** permet de comparer l'empreinte de ce texte avec un autre (ex: pour détecter un changement d'auteur).
3. Le **Consistency Lab** analyse la cohérence interne du document.
4. Le **Writing Coach** propose des suggestions d'amélioration purement statistiques (sans utiliser d'IA externe).

## 4. Bonnes Pratiques et Conseils

*   **Longueur du texte :** Les analyses sont plus précises sur des textes de plus de 500 mots, permettant aux 20 modules LIC d'établir des tendances statistiques fiables.
*   **Confidentialité :** Puisque le traitement est local, vous pouvez analyser des documents confidentiels, juridiques ou médicaux sans risque de fuite de données.
*   **Bruit linguistique :** Le moteur est conçu pour gérer le texte brut, mais il est préférable de copier-coller le texte sans les formats Markdown ou HTML complexes pour une analyse optimale.
*   **Évolution :** Utilisez régulièrement l'onglet **Labs** pour voir comment votre style change au fil du temps, notamment si vous utilisez souvent des outils de correction automatique.

## 5. Limites et Prérequis Techniques

*   **Navigateur :** UnRobot nécessite un navigateur moderne (Chrome, Firefox, Edge, Safari) supportant ES6 et IndexedDB.
*   **Performance :** L'analyse de textes très longs (plus de 5000 mots) peut nécessiter quelques secondes supplémentaires selon la puissance de votre appareil.
*   **Mode ML Optionnel :** Certaines fonctionnalités avancées (comme la détection ONNX) nécessitent le chargement initial de modèles machine learning qui peuvent prendre du temps au premier lancement.

## 6. Dépannage

*   **L'analyse ne se lance pas :** Vérifiez la console du navigateur (F12) pour voir s'il y a des erreurs de syntaxe.
*   **Le style n'est pas sauvegardé :** Vérifiez que vous n'avez pas effacé les données de navigation (les empreintes sont stockées localement en IndexedDB).
*   **Les Knowledge Packs ne fonctionnent pas :** Assurez-vous que le fichier ZIP importé respecte le schéma de métadonnées attendu.

---
**Note :** Cette notice est une version condensée. Pour une vue détaillée de l'architecture technique et des contributions au code source, veuillez consulter le fichier `README.md` du dépôt GitHub.
