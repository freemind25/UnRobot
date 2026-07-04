

Après analyse de Eve.dev, je pense qu'il ne faut pas regarder Eve comme un concurrent, mais comme
une source d'inspiration architecturale.
En revanche, il est important de distinguer ce qui est pertinent pour UnRobot de ce qui ne l'est pas.

Mon analyse
Eve est essentiellement un framework de construction d'agents IA.
Ce n'est pas un détecteur IA.
Ce n'est pas un humanizer.
Ce n'est pas un outil de rédaction.
C'est un framework permettant de créer des agents intelligents très modulaires.
Votre application UnRobot poursuit un objectif différent.
Par conséquent, il ne faut pas copier Eve, mais reprendre certaines excellentes idées.

Les fonctionnalités que j'intégrerais dans UnRobot
- Les Skills (Priorité ★★★★★)
C'est probablement la meilleure idée d'Eve.
Au lieu d'avoir un énorme prompt système, Eve charge uniquement les compétences nécessaires à la
tâche.
Par exemple :
skills/

academic.md

seo.md

rewrite.md

scientific.md

journalist.md

legal.md

student.md

Lorsque l'utilisateur choisit :

Humaniser un mémoire universitaire
UnRobot charge automatiquement :
academic.md
## Puis :
humanizer.md
Si l'utilisateur choisit :
Article SEO
Il charge :
seo.md
Au lieu d'avoir un prompt gigantesque.
## Pourquoi ?
✔ meilleure qualité
✔ moins de tokens
✔ plus facile à maintenir
✔ facilement extensible

## 2. Instructions.md
J'aime énormément cette idée.
Au lieu de coder les comportements partout.
Créer un dossier :
profiles/

academic/

instructions.md

professional/

instructions.md

creative/

instructions.md
## Exemple :

Tu es un expert académique.

## Respecte :

- vocabulaire scientifique

- neutralité

- style universitaire

- phrases longues
Votre application devient immédiatement plus flexible.

## 3. Prompt Manager
Aujourd'hui beaucoup d'applications font :
if mode == academic

prompt = ...
Je remplacerais par :
prompts/

detect.md

rewrite.md

humanize.md

verify.md

summarize.md
Le programme lit simplement le fichier Markdown.
Ainsi, pour améliorer un prompt, il n'est plus nécessaire de modifier le code.

- Pipeline modulaire
Eve fonctionne par composants indépendants.
Dans UnRobot :
## Analyse

## ↓


## Détection

## ↓

## Humanisation

## ↓

## Vérification

## ↓

## Rapport
Chaque module est indépendant.
Ainsi, si vous améliorez la détection, vous ne touchez pas au reste.

## 5. Sous-agents (adaptés)
Je ne créerais pas plusieurs agents IA complets.
En revanche :
## Text Analyzer

## ↓

## Style Analyzer

## ↓

## Humanizer

## ↓

## Quality Checker
Chaque "agent" est simplement une classe Python.
## Exemple :
TextAnalyzer

StyleAnalyzer

## Humanizer


## Verifier

ReportGenerator
Plus propre.
Plus maintenable.

- Evals automatiques
Excellente idée d'Eve.
Créer un dossier :
tests/

ai/

human/

mixed/
Chaque nouvelle version de UnRobot est testée automatiquement.
Par exemple :
100 textes humains

## 100 GPT

## 100 Claude

## 100 Gemini
## Puis :
## Accuracy

## False Positive

## False Negative
Vous saurez immédiatement si une modification améliore ou dégrade le moteur.

- Sandbox local
Eve exécute les outils dans un environnement isolé.
Pour UnRobot :

workspace/

temp/

cache/

logs/
Toutes les opérations temporaires passent par ce dossier.
Aucun risque d'écraser les fichiers utilisateur.

- Rapport détaillé
J'aime beaucoup la philosophie d'Eve :
Tout est explicable.
Pour UnRobot :
Au lieu de :
Score IA : 72%
## Afficher :
Score IA :

## 72%

## Pourquoi ?

✓ vocabulaire uniforme

✓ structure répétitive

✓ faible variation

✓ forte probabilité LLM
L'utilisateur comprend le résultat.

- Architecture "One Folder"
C'est probablement l'idée que je préfère.
Une fonctionnalité = un dossier.
## Exemple :

humanizer/

instructions.md

prompts.md

config.json

engine.py

tests.py
Le développeur comprend immédiatement où intervenir.

Ce que je n'intégrerais pas
Je laisserais de côté les éléments suivants, qui répondent à un besoin très différent :
Fonction Eve Pour UnRobot
## Multi-agents
## Inutile
## Slack

## Discord

## Teams

## Cron

Déploiement cloud

Workflows distribués

Docker sandbox
(si l'application reste standalone)
## Event Bus
Trop complexe
MCP Connections
Pas indispensable
## Multi-utilisateur


Les fonctionnalités que j'ajouterais même si elles ne sont pas dans Eve
Voici les améliorations qui, selon moi, apporteraient le plus de valeur à UnRobot :
- Writer DNA ⭐⭐⭐⭐⭐
L'utilisateur entraîne UnRobot sur son propre style.

## 2. Adaptive Humanizer ⭐⭐⭐⭐⭐
Au lieu d'un simple "Rewrite", UnRobot adapte automatiquement son niveau de réécriture selon le score
IA détecté.


## 3. Explainable Detection ⭐⭐⭐⭐⭐
Expliquer précisément pourquoi un texte est jugé artificiel.

## 4. Auto Verification ⭐⭐⭐⭐☆
Après humanisation, UnRobot relance automatiquement la détection et propose des ajustements si
nécessaire.

## 5. Prompt Library ⭐⭐⭐⭐⭐
Une bibliothèque de prompts versionnés, éditables sans modifier le code.

Ma recommandation
Si je devais choisir seulement cinq idées d'Eve à intégrer dans UnRobot, ce serait :
- Chargement dynamique de Skills (le meilleur apport)
- Architecture modulaire "One Folder = One Feature"
- Gestion centralisée des prompts et des instructions en Markdown
- Suite d'évaluation automatique (benchmarks et tests de régression)
- Rapports explicables avec justification des scores
Ces cinq concepts améliorent considérablement la maintenabilité, la qualité des résultats et la
facilité d'évolution de votre application, tout en conservant une architecture standalone légère, sans
introduire la complexité d'une plateforme cloud ou d'un système multi-agents.

