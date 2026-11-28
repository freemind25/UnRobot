# Phase 0 — ADR des Modules LIC (Linguistic Intelligence Core)

> **Version** : 1.0
> **Date** : 2025
> **Statut** : Validé

---

## Vue d'ensemble de l'architecture des modules

Tous les modules LIC implémentent le contrat `AnalysisModule` défini dans `AnalysisModule.ts`. Chaque module expose un `id`, un `label`, un `weight` et une méthode `execute(text, ctx)` pure et déterministe. L'orchestrateur `textAnalysis.ts` pré-calcule un `AnalysisContext` partagé (phrases, mots, fréquences, longueurs) et l'injecte dans chaque module.

Les modules sont enregistrés dans `analysisRegistry.ts` qui fournit `runModule(id, text, ctx)` et `runAllModules(text, ctx)`. Tous les paramètres numériques (seuils, poids, multiplicateurs) proviennent du LIC via `knowledge.metric(id)` — aucun magic number ne subsiste dans le code des modules (migration Sprint 5).

Les modules sont classés en deux catégories :
- **Métriques composites** (`weight > 0`) : contribuent au score IA global (burstiness, vocabulary, transition, perfection, voice, perplexity, depth, structure, semanticRepetition, personalization, paraphrase, style, zipf, passiveVoice).
- **Métriques observationnelles** (`weight = 0`) : produisent un score et des détails mais ne pèsent pas dans le composite (paragraphBalance, entropy, compressionRatio).

---

## ADR-LIC-01 : SentenceVariation (Burstiness)

**Statut** : Accepté

**Contexte** : L'IA génère des phrases de longueur remarquablement uniforme, produisant un texte « plat » sans les variations rythmiques naturelles de l'écriture humaine. L'humain alterne naturellement entre phrases courtes et longues, créant un profil de « burstiness » mesurable via le coefficient de variation (CV).

**Decision** : Le module mesure la variation à deux niveaux combinés :
1. **Between-sentence CV** (70 %) : coefficient de variation des longueurs de phrases (mots par phrase).
2. **Within-sentence CV** (30 %) : coefficient de variation moyen des longueurs de mots à l'intérieur de chaque phrase. L'IA produit non seulement des phrases uniformes, mais aussi des mots de longueur uniforme dans chaque phrase.

Chaque CV est normalisé (`1 - CV × normFactor`) puis les deux signaux sont combinés avec les poids LIC. Un score élevé = faible variation = signal IA.

**Paramètres/thresholds clés** (LIC) :
- `betweenWeight: 0.7` / `withinWeight: 0.3` — pondération inter/intra-phrase
- `betweenNorm: 2.0` / `withinNorm: 2.5` — facteurs de normalisation
- `minWordsPerSentence: 3` — phrases trop courtes exclues du calcul intra
- `fallbackWithinCV: 0.5` — valeur par défaut si aucune phrase valide
- Weight composite : **0.12** (3ᵉ poids le plus élevé)

**Dependencies** : `AnalysisContext` (sentenceLengths, sentences), `knowledge` (LIC), `clampScore` (utils)

**Invariants** :
- Score toujours dans [0, 100]
- Retourne 0 si aucune phrase n'est fournie
- Le CV inter-phrases est toujours calculé (même avec 1 phrase, où il vaut 0)

**Extension points** :
- Les poids between/within et les facteurs de normalisation sont modifiables via le LIC
- Le ratio 70/30 peut être ajusté pour accorder plus d'importance à l'un des signaux
- Le `minWordsPerSentence` permet de filtrer le bruit des phrases très courtes

**Limitations connues** :
- Le CV inter-phrases avec une seule phrase vaut 0, ce qui donne un score artificiellement élevé (IA)
- Le within-CV est une moyenne des within-CV par phrase, ce qui peut masquer des variations locales importantes
- Le texte poétique ou très stylisé (phrases volontairement régulières) peut être faussement flaggé

---

## ADR-LIC-02 : LexicalRichness (Vocabulary)

**Statut** : Accepté

**Contexte** : L'IA tend à utiliser un vocabulaire plus restreint que les humains, réutilisant les mêmes mots et expressions. La richesse lexicale est un signal classique en stylométrie, mesurable par le Type-Token Ratio (TTR).

**Decision** : Le module calcule le TTR = (mots uniques / mots totaux) × 100. Le score est inversé : un TTR faible (peu de diversité) produit un score élevé (signal IA). Score = `100 - TTR`. C'est le module le plus simple de l'architecture.

**Paramètres/thresholds clés** (LIC) :
- Aucun paramètre ni seuil spécifique (seul le weight est configuré)
- Weight composite : **0.08**

**Dependencies** : `AnalysisContext` (words, uniqueWords), `knowledge` (LIC), `clampScore` (utils)

**Invariants** :
- Score toujours dans [0, 100]
- Retourne 0 si aucun mot n'est fourni
- TTR est naturellement biaisé par la longueur du texte (texts courts → TTR élevé)

**Extension points** :
- Le TTR pourrait être remplacé par un MTLD (Measure of Textual Lexical Diversity) ou un HD-D pour corriger le biais de longueur
- Des listes de stop words pourraient être exclues du calcul

**Limitations connues** :
- Le TTR n'est pas normalisé par la longueur du texte : un texte court a naturellement un TTR élevé
- Les textes académiques ou techniques (vocabulaire spécialisé mais répétitif) peuvent être faussement flaggés
- Les textes non-ascii avec des mots composés peuvent fausser le comptage

---

## ADR-LIC-03 : Repetition (SemanticRepetition)

**Statut** : Accepté

**Contexte** : L'IA a tendance à reformuler la même idée de manière légèrement différente d'une phrase à l'autre, créant une répétition sémantique. Ce phénomène est différent de la répétition lexicale exacte : les mots changent mais le sens est redondant.

**Decision** : Le module utilise le chevauchement de bigrammes comme proxy local pour la similarité sémantique entre phrases consécutives. Pour chaque paire de phrases adjacentes, il calcule l'indice de Jaccard des bigrammes (`intersection / union`). Si la similarité dépasse un seuil LIC, la paire est comptée comme suspecte. Le score final = ratio de paires suspectes × multiplicateur LIC.

**Paramètres/thresholds clés** (LIC) :
- `bigramSimilarity: 0.4` — seuil de similarité Jaccard pour flagger une paire
- `minWordsPerSentence: 3` — minimum de mots par phrase pour la comparaison
- `multiplier: 500` — amplification du ratio en score 0-100
- Weight composite : **0.04**

**Dependencies** : `AnalysisContext` (sentences), `knowledge` (LIC), `clampScore` (utils)

**Invariants** :
- Ne compare que les phrases consécutives (fenêtre glissante de taille 2)
- Retourne { ratio: 0, pairs: 0 } si moins de 2 phrases
- Le ratio est borné par construction entre 0 et 1 avant multiplication

**Extension points** :
- Le seuil de similarité bigramme est configurable via le LIC
- La fenêtre de comparaison pourrait être élargie (phrases non-consécutives)
- Une future version pourrait utiliser des embeddings pour une vraie similarité sémantique

**Limitations connues** :
- Le bigramme Jaccard est un proxy grossier de la similarité sémantique — il ne capte pas les synonymes
- Ne détecte que les répétitions entre phrases immédiatement consécutives
- Les listes à puces ou les énumérations légitimes peuvent produire des faux positifs

---

## ADR-LIC-04 : ParagraphBalance

**Statut** : Accepté

**Contexte** : L'IA produit des paragraphes de taille très uniforme, reflétant une instruction implicite de « structuration équilibrée ». Les humains varient naturellement la longueur des paragraphes en fonction du contenu et du rythme narratif.

**Decision** : Le module calcule le coefficient de variation (CV) des longueurs de paragraphes (en mots). Le scoring utilise une courbe en 4 paliers définie dans le LIC :
- CV < 0.15 → score critique (~90)
- CV 0.15–0.25 → zone d'alerte (50–80)
- CV 0.25–0.40 → zone normale (20–40)
- CV > 0.40 → zone naturelle (décroissance linéaire)

**Paramètres/thresholds clés** (LIC) :
- `cvCritical: 0.15` / `cvWarning: 0.25` / `cvNormal: 0.40` — seuils de la courbe de scoring
- `criticalScore: 90` / `warningBase: 50` / `warningRange: 30` / `normalBase: 20` / `normalRange: 20` / `naturalBase: 15` / `naturalSlope: 20`
- Weight composite : **0.0** (observationnel)

**Dependencies** : Le texte brut (non ctx), `knowledge` (LIC), `clampScore` (utils)

**Invariants** :
- Retourne score 0 avec paragraphCount: 0 si moins de 2 paragraphes
- Le CV est calculé sur les mots, pas les caractères
- Les paragraphes vides sont filtrés avant le calcul

**Extension points** :
- Tous les seuils et points de la courbe sont configurables via le LIC
- La logique de découpe des paragraphes (`\n\s*\n`) pourrait être paramétrée

**Limitations connues** :
- Métrique observationnelle (weight = 0) : n'entre pas dans le score composite
- Le découpeur de paragraphes ne gère pas les retours à la ligne simples (markdown `<br>`)
- Un texte avec un seul paragraphe long ne peut pas être évalué

---

## ADR-LIC-05 : TransitionDensity

**Statut** : Accepté

**Contexte** : L'IA surutilise les connecteurs logiques (« en outre », « par conséquent », « moreover ») pour créer une cohésion artificielle. Les humains utilisent des transitions plus variées et parfois implicites (enchaînement thématique, pronominalisation).

**Decision** : Le module parcourt la liste des connecteurs pondérés du LIC (`knowledge.connectors()`). Chaque connecteur est cherché dans le texte (regex insensible à la casse), et sa fréquence est multipliée par son poids de risque IA. La densité finale = somme des comptes pondérés / nombre de phrases. Score = densité × multiplicateur LIC.

**Paramètres/thresholds clés** (LIC) :
- `multiplier: 150` — conversion densité → score 0-100
- La liste des connecteurs et leurs poids proviennent de `knowledge/connectors()` (fichier `phrases.ts`)
- Weight composite : **0.08**

**Dependencies** : `AnalysisContext` (sentences), `knowledge` (LIC — connectors, multiplier, global.maxExamples), `clampScore` (utils)

**Invariants** :
- Les connecteurs sont cherchés dans le texte brut (pas seulement en début de phrase)
- Les résultats sont limités à `maxExamples` pour l'affichage
- Score = 0 si aucune phrase

**Extension points** :
- La liste des connecteurs et leurs poids est entièrement dans le LIC (phrases.ts) — modifiable sans toucher le code
- De nouvelles langues peuvent être ajoutées en étendant la liste des connecteurs

**Limitations connues** :
- Les connecteurs courts (« et », « mais ») peuvent produire des faux positifs s'ils sont trop fortement pondérés
- La regex échappe les caractères spéciaux mais ne gère pas les variations morphologiques (conjugaisons)
- Le comptage est global (texte entier), pas local (densité par section)

---

## ADR-LIC-06 : Entropy

**Statut** : Accepté

**Contexte** : L'entropie de Shannon mesure le caractère imprévisible d'une distribution. Les textes IA tendent à avoir une distribution de mots plus prévisible (entropie normalisée plus faible) car les modèles génératifs optimisent la probabilité des séquences.

**Decision** : Le module calcule l'entropie de Shannon H = -Σ p(w) × log₂(p(w)) puis la normalise par l'entropie maximale H_max = log₂(V) où V est la taille du vocabulaire. Le score est inversé : H_norm faible = texte prévisible = IA. Score = `(1 - H_norm) × 100`.

**Paramètres/thresholds clés** (LIC) :
- `minWords: 10` — minimum de mots pour lancer le calcul
- `minUniqueWords: 5` — minimum de mots uniques
- Weight composite : **0.0** (observationnel)

**Dependencies** : `AnalysisContext` (words, wordFreq, uniqueWords), `knowledge` (LIC), `clampScore` (utils)

**Invariants** :
- Retourne score 0 si les seuils minimaux ne sont pas atteints
- L'entropie normalisée est toujours dans [0, 1] par construction mathématique
- Le score est dans [0, 100] après inversion et clamp

**Extension points** :
- Les seuils minimaux sont configurables via le LIC
- Des variantes (entropie conditionnelle, entropie de bigrammes) pourraient être ajoutées

**Limitations connues** :
- Métrique observationnelle (weight = 0) : n'entre pas dans le score composite
- L'entropie de Shannon sur les unigrammes est une approximation grossière de la « prévisibilité »
- Les textes très courts ont une entropie non représentative
- Le log₂ peut produire des résultats instables avec des vocabulaires très petits

---

## ADR-LIC-07 : CompressionRatio

**Statut** : Accepté

**Contexte** : Les textes générés par IA sont statistiquement plus compressibles que les textes humains. Leurs n-grammes sont plus redondants car le modèle génératif optimise la probabilité des séquences, créant des patterns répétitifs. Ce module fournit un proxy de compressibilité sans recourir à un algorithme de compression réel.

**Decision** : Le module calcule la redondance des bigrammes et trigrammes : `redundancy = 1 - (n-grammes uniques / n-grammes totaux)`. Les deux redondances sont combinées avec un poids LIC (60 % bigrammes, 40 % trigrammes). Le score final = redondance combinée × facteur de normalisation LIC.

**Paramètres/thresholds clés** (LIC) :
- `bigramWeight: 0.6` / `trigramWeight: 0.4` — pondération des n-grammes
- `norm: 200` — facteur de normalisation pour convertir en score 0-100
- `minWords: 10` — minimum de mots
- Weight composite : **0.0** (observationnel)

**Dependencies** : `AnalysisContext` (words), `knowledge` (LIC), `clampScore` (utils)

**Invariants** :
- Retourne score 0 si moins de `minWords`
- La redondance est par construction dans [0, 1]
- Les bigrammes/trigrammes sont joints avec `|` comme séparateur

**Extension points** :
- Les poids bigramme/trigramme et le facteur de normalisation sont dans le LIC
- Des n-grammes d'ordre supérieur (4-grammes, 5-grammes) pourraient être ajoutés

**Limitations connues** :
- Métrique observationnelle (weight = 0) : n'entre pas dans le score composite
- Proxy grossier : la vraie compressibilité nécessiterait un algorithme (LZ77, gzip)
- Les textes très courts ont peu de n-grammes, rendant la mesure instable
- Les textes avec beaucoup de formules figées (juridique, administratif) ont naturellement une redondance élevée

---

## ADR-LIC-08 : Zipf

**Statut** : Accepté

**Contexte** : La loi de Zipf stipule que la fréquence d'un mot est inversement proportionnelle à son rang. Les textes IA suivent cette loi de manière « trop parfaitement », avec un R² plus élevé que les textes humains qui présentent des irrégularités naturelles (hapax, mots rares inattendus).

**Decision** : Le module trie les mots par fréquence décroissante (limité à `maxRank`), puis calcule le coefficient de détermination R² entre log(fréquence réelle) et log(C/k) où C est la fréquence du mot le plus courant et k le rang. Un R² élevé = adhésion trop parfaite à Zipf = signal IA. Score = `R² × 100`.

**Paramètres/thresholds clés** (LIC) :
- `maxRank: 100` — nombre maximum de mots considérés dans le calcul
- `minSorted: 5` — minimum de mots triés pour lancer le calcul
- `minUniqueWords: 10` — minimum de mots uniques
- Weight composite : **0.02**

**Dependencies** : `AnalysisContext` (wordFreq, uniqueWords), `knowledge` (LIC), `clampScore` (utils)

**Invariants** :
- Retourne score 0 si les seuils minimaux ne sont pas atteints
- R² est par construction dans [0, 1]
- Le calcul utilise le log naturel pour la régression

**Extension points** :
- `maxRank` et `minSorted` sont configurables via le LIC
- L'exposant de Zipf pourrait être estimé (régression linéaire sur log-log) au lieu du simple R²

**Limitations connues** :
- Le R² sur log-log est sensible aux outliers (mots très fréquents)
- Le seuil de `maxRank: 100` peut tronquer des distributions riches
- Les textes avec un vocabulaire très restreint (< 10 mots uniques) ne sont pas évalués
- Le modèle log(C/k) suppose un exposant de Zipf exactement égal à 1, ce qui est une simplification

---

## ADR-LIC-09 : PassiveVoice

**Statut** : Accepté

**Contexte** : L'IA utilise excessivement la voix passive, particulièrement en anglais (« is considered », « has been shown »). Ce biais vient des données d'entraînement (textes académiques, Wikipedia) et de la tendance du modèle à produire un ton « neutre » et impersonnel.

**Decision** : Le module implémente une détection de langue rapide (FR vs EN basée sur des marqueurs fréquents), puis cherche les auxiliaires de la voix passive suivis d'un participe passé dans une fenêtre de proximité de N mots. Le score = densité (constructions passives / phrases) × multiplicateur LIC.

Les patterns sont :
- **FR** : auxiliaires (est, était, sera, ont été, etc.) + participe passé (é, ée, és, ées, is, it, u, ue, etc.)
- **EN** : auxiliaires (is, are, was, were, has been, etc.) + past participle (ed, en, t, wn)

**Paramètres/thresholds clés** (LIC) :
- `proximityWindow: 5` — nombre de mots max entre l'auxiliaire et le participe
- `minWords: 15` — minimum de mots pour lancer la détection
- `multiplier: 300` — conversion densité → score 0-100
- Weight composite : **0.08**

**Dependencies** : Le texte brut (text, words via ctx), `knowledge` (LIC), `clampScore` (utils)

**Invariants** :
- Retourne score 0 si moins de `minWords`
- La détection de langue est déterministe (comptage de marqueurs FR vs EN)
- Chaque auxiliaire ne peut produire qu'un seul comptage par occurrence

**Extension points** :
- La fenêtre de proximité est configurable via le LIC
- De nouvelles langues peuvent être ajoutées en étendant les patterns
- Les listes d'auxiliaires et de participes pourraient être externalisées dans le LIC

**Limitations connues** :
- La détection de langue est simpliste (ratio de marqueurs fréquents) et peut échouer sur les textes mixtes
- Le `text.indexOf(auxMatch, 0)` pour les auxiliaires composés peut matcher la mauvaise occurrence
- Les faux positifs sont fréquents : « a été » peut être suivi d'un adjectif (pas un participe passé)
- La voix passive est légitime dans les textes académiques et scientifiques

---

## ADR-LIC-10 : Perfection (Oralité)

**Statut** : Accepté

**Contexte** : L'IA produit un style « trop lisse », sans les imperfections naturelles de l'écriture humaine : hésitations, interjections, ellipses, tournures familières. L'absence de ces marqueurs d'oralité est un signal fort de génération.

**Decision** : Le module détecte la langue dominante du texte (FR/EN/mixed) puis compte 8 catégories de marqueurs d'oralité :
1. Mots informels (FR : « bah », « du coup », « genre » ; EN : « well », « like », « kinda »)
2. Ellipses (`...`)
3. tirets longs avec pause (`—...—`)
4. Hésitations (« euh », « hum »)
5. Interjections (« ah », « oh », « zut »)
6. Questions orales rhétoriques
7. Incises (`—` en début)
8. Formules d'engagement (« c'est vrai que », « j'avoue que »)

Score = `100 - (densité orale × multiplicateur)`. Peu de marqueurs = score élevé (IA).

**Paramètres/thresholds clés** (LIC) :
- `multiplier: 180` — conversion densité orale → score
- Weight composite : **0.01**

**Dependencies** : `AnalysisContext` (sentences), le texte brut, `knowledge` (LIC), `clampScore` (utils)

**Invariants** :
- Retourne score 0 si aucune phrase
- La détection de langue est basée sur le ratio de mots fréquents FR/EN
- Les 8 catégories sont comptabilisées indépendamment

**Extension points** :
- Les listes de marqueurs sont hardcoded dans le module — pourraient être migrées vers le LIC
- De nouvelles catégories d'oralité peuvent être ajoutées
- Le multiplicateur est configurable via le LIC

**Limitations connues** :
- Les marqueurs sont hardcoded et non configurables via le LIC (contrairement à la philosophie Sprint 5)
- Les textes formels légitimes (académiques, juridiques) seront toujours notés comme « parfaits »
- Les listes FR/EN ne couvrent pas toutes les langues
- Un texte avec beaucoup de dialogue (roman, interview) aura un score très bas (humain) même s'il est généré par IA

---

## ADR-LIC-11 : Voice (Generic Voice)

**Statut** : Accepté

**Contexte** : Les LLM surutilisent des formules passe-partout caractéristiques : « il est important de », « delve into », « plays a crucial role », « en conclusion ». Ces phrases stéréotypées sont des signatures linguistiques de la génération IA.

**Decision** : Le module maintient une liste statique de 14 phrases génériques bilingues (FR + EN) et les cherche dans le texte via des regexes insensibles à la casse. Le score = (nombre total de matchs / nombre de phrases) × multiplicateur LIC.

**Paramètres/thresholds clés** (LIC) :
- `multiplier: 350` — conversion densité → score 0-100 (le plus élevé de tous les modules)
- Weight composite : **0.12** (partagé avec burstiness comme 3ᵉ plus élevé)
- Liste de 14 phrases génériques (hardcoded)

**Dependencies** : `AnalysisContext` (sentences), le texte brut, `knowledge` (LIC), `clampScore` (utils)

**Invariants** :
- Retourne score 0 si aucune phrase
- Chaque occurrence est comptée (pas de déduplication par phrase)
- Les phrases trouvées sont retournées dans `data.foundJson`

**Extension points** :
- La liste des phrases génériques est extensible (ajout dans le tableau `GENERIC_PHRASES`)
- Le multiplicateur est configurable via le LIC
- La liste pourrait être migrée vers le LIC pour une modification sans changement de code

**Limitations connues** :
- La liste de 14 phrases est courte et pourrait être contournée facilement par un LLM
- Les phrases sont bilingues mais non extensibles à d'autres langues sans modification du code
- Un seul match de « en conclusion » dans un long texte n'aura presque pas d'impact (densité diluée)
- Les humains utilisent aussi ces phrases — le signal est dans la densité, pas la présence

---

## ADR-LIC-12 : Perplexity

**Statut** : Accepté

**Contexte** : La perplexité mesure à quel point un texte est « surprenant » pour un modèle de langage. Les textes IA ont une perplexité intrinsèquement plus faible (ils sont générés pour être « probables »). Sans accès à un vrai modèle de langage (contrainte offline-first), une approximation est nécessaire.

**Decision** : Le module utilise un proxy basé sur le ratio de mots très courants (une liste statique de 25 mots : articles, prépositions, pronoms FR et EN). Un ratio élevé de mots courants = vocabulaire prévisible = faible perplexité = signal IA. Score = `ratio de mots courants (%) × multiplicateur LIC`.

**Paramètres/thresholds clés** (LIC) :
- `multiplier: 1.8` — conversion ratio → score
- Liste statique de 25 mots courants (hardcoded)
- Weight composite : **0.10**

**Dependencies** : `AnalysisContext` (words), `knowledge` (LIC), `clampScore` (utils)

**Invariants** :
- Retourne score 0 si aucun mot
- La liste de mots courants est fixe et bilingue (FR + EN)
- Le ratio est un pourcentage (0-100) avant multiplication

**Extension points** :
- Le multiplicateur est configurable via le LIC
- La liste de mots courants pourrait être étendue ou déplacée dans le LIC
- Une future version pourrait utiliser un modèle n-gramme local pour une vraie perplexité

**Limitations connues** :
- Le proxy est extrêmement grossier — les 25 mots couvrent une fraction minimale du vocabulaire courant
- Les textes avec beaucoup de déterminants et prépositions (description, narratif) auront un ratio élevé indépendamment de l'IA
- Ne capture pas la « surprise » lexicale (mots rares, néologismes)
- Les textes en langues autres que FR/EN ne sont pas bien couverts

---

## ADR-LIC-13 : Depth

**Statut** : Accepté

**Contexte** : L'IA produit des textes avec peu de données factuelles concrètes : chiffres, noms propres, dates, pourcentages. Les humains ancrent naturellement leur écriture dans des références spécifiques. Ce manque de profondeur factuelle est un signal révélateur.

**Decision** : Le module compte les chiffres (digits) et les noms propres (mot commençant par une majuscule, 3+ lettres) dans le texte. La densité concrète = (chiffres + noms propres) / mots totaux. Score inversé : `100 - densité × multiplicateur LIC`. Peu de détails concrets = score élevé (IA).

**Paramètres/thresholds clés** (LIC) :
- `multiplier: 900` — le plus grand multiplicateur de tous les modules
- Weight composite : **0.03**
- Regex : `DIGIT_RE = /\d/g` et `PROPER_NOUN_RE = /(?<=\s)[A-ZÀ-Ý][a-zà-ÿ]{2,}/g`

**Dependencies** : `AnalysisContext` (words), le texte brut, `knowledge` (LIC), `clampScore` (utils)

**Invariants** :
- Retourne score 0 si aucun mot
- Les noms propres nécessitent un espace avant (lookbehind `(?<=\s)`)
- Les chiffres sont comptés individuellement (pas par nombre)

**Extension points** :
- Le multiplicateur est configurable via le LIC
- Le regex des noms propres pourrait être étendu (gérer les tirets, les noms composés)
- D'autres types de détails (dates, URLs, citations) pourraient être ajoutés

**Limitations connues** :
- Le regex des noms propres capte aussi les mots en début de phrase (faux positifs)
- Les chiffres sont comptés par digit, pas par nombre : « 2024 » compte pour 4
- Un texte philosophique ou théorique légitime sans chiffres sera faussement flaggé
- Les noms propres dans d'autres alphabets (cyrillique, arabe) ne sont pas détectés

---

## ADR-LIC-14 : Structure

**Statut** : Accepté

**Contexte** : L'IA produit des structures textuelles trop parfaites : plans rigides avec énumérations, symétrie des paragraphes, headers génériques (« Introduction », « Conclusion »), et connecteurs systématiques en début de phrase. Ces patterns structurels sont des signatures de la génération.

**Decision** : Le module accumule des « points de structure » à partir de 4 sous-détecteurs :
1. **Énumération ordonnée** : « premièrement », « deuxièmement », « ensuite », « enfin »
2. **Symétrie des paragraphes** : CV des longueurs de paragraphes < seuils LIC
3. **Headers génériques** : titres markdown correspondant à des noms standards
4. **Connecteurs en début de phrase** : ratio de phrases commençant par un connecteur

Chaque sous-détecteur ajoute des points configurables via le LIC. Score = somme des points (clampé à 100).

**Paramètres/thresholds clés** (LIC) :
- `paraCVLow: 0.2` / `paraCVMid: 0.3` — seuils de symétrie
- `connectorHigh: 0.4` / `connectorMid: 0.25` — seuils de connecteurs en début de phrase
- `enumPoints: 8` / `headerPoints: 8` / `symmetryHighPoints: 15` / `symmetryMidPoints: 8` / `connectorHighPoints: 12` / `connectorMidPoints: 6`
- Weight composite : **0.08**

**Dependencies** : `AnalysisContext` (sentences), le texte brut, `knowledge` (LIC), `clampScore` (utils)

**Invariants** :
- Retourne score 0 si aucune phrase
- La symétrie n'est évaluée que si ≥ 3 paragraphes
- Chaque sous-détecteur est indépendant (les points s'additionnent)

**Extension points** :
- Tous les seuils et points sont configurables via le LIC
- De nouveaux sous-détecteurs peuvent être ajoutés
- Les listes d'énumérations, headers et connecteurs sont extensibles

**Limitations connues** :
- Le sous-détecteur de symétrie recalcule le CV des paragraphes (redondance avec paragraphBalance)
- Les headers sont limités aux formats markdown (`##`)
- Les énumérations légitimes (articles académiques, rapports) produiront des faux positifs
- Le module ne détecte pas les structures en liste à puces

---

## ADR-LIC-15 : Personalization

**Statut** : Accepté

**Contexte** : Les textes humains contiennent des marques de personnalisation : références personnelles (« nous avons », « j'ai »), exemples concrets, citations d'auteurs. L'IA évite ces marqueurs pour rester « neutre » et « objectif ».

**Decision** : Le module compte les occurrences de 5 catégories de marqueurs de personnalisation via des regex :
1. Noms propres (mots commençant par une majuscule)
2. Chiffres avec unités (%, euros, ans, personnes, etc.)
3. Marques d'expérience personnelle (« nous avons », « notre équipe », « dans notre étude »)
4. Exemples introducteurs (« par exemple », « tel que », « notamment »)
5. Citations et références (« selon », « d'après », « comme le montre »)

Score inversé : `100 - densité × multiplicateur`. Peu de personnalisation = score élevé (IA).

**Paramètres/thresholds clés** (LIC) :
- `multiplier: 25` — conversion densité → score
- Weight composite : **0.03**
- 5 catégories de regex (hardcoded)

**Dependencies** : `AnalysisContext` (sentences), le texte brut, `knowledge` (LIC), `clampScore` (utils)

**Invariants** :
- Retourne score 0 si aucune phrase
- La densité = totalHits / nombre de phrases
- Chaque catégorie est comptée indépendamment

**Extension points** :
- Le multiplicateur est configurable via le LIC
- Les regex des marqueurs sont extensible dans le tableau `MARKERS`
- De nouvelles catégories peuvent être ajoutées

**Limitations connues** :
- Le multiplicateur (25) est relativement faible — le module a un impact limité
- Les regex sont FR-centric (les marqueurs EN sont absents)
- Les noms propres en début de phrase sont comptés comme personnalisation (faux positifs)
- Un texte académique formel avec citations aura un score bas même s'il est généré par IA

---

## ADR-LIC-16 : Paraphrase

**Statut** : Accepté

**Contexte** : L'IA utilise fréquemment des tours paraphrasés artificiels : nominalisations (« la mise en œuvre » au lieu de « mettre en œuvre »), verbes faibles (« contribuer à », « permettre de »), et formules de reformulation explicites (« autrement dit », « en d'autres termes »). Ces patterns sont des signatures de la réécriture IA.

**Decision** : Le module compte les occurrences de 3 catégories de signaux de paraphrase via des regex :
1. Nominalisations (« la mise en œuvre », « la prise en charge », « l'optimisation de »)
2. Verbes faibles + compléments abstraits (« contribuer à », « viser à », « avoir pour objectif »)
3. Formules de reformulation (« autrement dit », « en d'autres termes », « c'est-à-dire »)

Score = (densité de signaux / phrases) × multiplicateur LIC.

**Paramètres/thresholds clés** (LIC) :
- `multiplier: 250` — conversion densité → score
- Weight composite : **0.04**
- 3 catégories de regex (hardcoded)

**Dependencies** : `AnalysisContext` (sentences), le texte brut, `knowledge` (LIC), `clampScore` (utils)

**Invariants** :
- Retourne score 0 si aucune phrase
- La densité = signalCount / nombre de phrases
- Toutes les regex sont insensibles à la casse

**Extension points** :
- Le multiplicateur est configurable via le LIC
- Les catégories de signaux sont extensibles
- Les regex pourraient être migrées vers le LIC

**Limitations connues** :
- Les regex sont FR-centric (aucun signal EN n'est défini)
- Les nominalisations et verbes faibles sont aussi utilisés par les humains dans un registre formel
- Le module ne détecte pas la paraphrase sémantique (seulement les marqueurs lexicaux)
- Un texte administratif ou juridique légitime sera faussement flaggé

---

## ADR-LIC-17 : Style (Style Fingerprint)

**Statut** : Accepté

**Contexte** : Le style d'écriture d'un LLM est caractérisé par une combinaison de propriétés statistiques : phrases de longueur moyenne, connecteurs fréquents, faible présence de pronoms personnels, vocabulaire modérément divers. Ce module crée une empreinte de style multidimensionnelle et la compare à un profil LLM typique.

**Decision** : Le module calcule 6 dimensions du style :
1. **sentenceLength** : mots par phrase en moyenne
2. **vocabularyDensity** : TTR (mots uniques / mots totaux)
3. **connectorRate** : connecteurs / mots totaux (liste locale de 20 connecteurs)
4. **repetitionRate** : 1 - (hapax legomena / mots totaux)
5. **complexity** : longueur moyenne des mots
6. **personalMarkers** : pronoms personnels / phrases

Le fingerprint est sérialisé en JSON et retourné dans `data`. Le score est calculé par seuils LIC : chaque dimension qui tombe dans la zone « typique LLM » ajoute des points.

**Paramètres/thresholds clés** (LIC) :
- `sentLenMin: 15` / `sentLenMax: 30` — zone typique LLM pour la longueur de phrase
- `connectorRateMin: 0.01` — seuil minimum de connecteurs
- `personalMarkersMax: 0.05` — seuil maximum de pronoms personnels
- `vocabDensityMax: 0.65` — seuil maximum de TTR
- `sentLenPoints: 30` / `connectorPoints: 25` / `personalPoints: 25` / `vocabPoints: 20`
- Weight composite : **0.06**

**Dependencies** : `AnalysisContext` (words, sentences, wordFreq, uniqueWords), le texte brut, `knowledge` (LIC), `clampScore` (utils), `StyleFingerprint` (type depuis textAnalysis.ts)

**Invariants** :
- Retourne un fingerprint vide si aucun mot ou aucune phrase
- Le fingerprint est toujours sérialisé en JSON
- Le score est la somme de 4 sous-scores (pas de score basé sur complexity ni repetitionRate directement)

**Extension points** :
- Tous les seuils et points sont configurables via le LIC
- De nouvelles dimensions peuvent être ajoutées au fingerprint
- La liste locale de connecteurs (copie de celle du LIC pour éviter les imports circulaires) devrait être synchronisée

**Limitations connues** :
- Le module maintient une copie locale des connecteurs pour éviter un import circulaire avec textAnalysis.ts — risque de désynchronisation
- Le scoring ne couvre que 4 des 6 dimensions du fingerprint (complexity et repetitionRate ne contribuent pas au score)
- Les seuils sont fixés et ne s'adaptent pas au domaine du texte
- Le TTR dans le fingerprint est redondant avec le module LexicalRichness

---

> *Ces 17 ADRs documentent l'ensemble des modules LIC d'UnRobot V2. Tout écart par rapport aux décisions documentées doit faire l'objet d'un nouvel ADR.*