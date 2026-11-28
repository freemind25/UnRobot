#!/usr/bin/env python3
"""
Génère un dataset enrichi UnRobot V2 avec des textes uniques de 300+ caractères.
Couvre FR/EN, AI/Human, multi-domaines, multi-styles.
Sortie : public/datasets/UnRobot_Dataset_V15_Enriched_300plus.json
"""

import json
import hashlib
import time

DATASET_VERSION = "15"
DATASET_NAME = "UnRobot_Dataset_V15_Enriched_300plus"

# ═══════════════════════════════════════════════════════════════════
# TEXTES FRANÇAIS — IA (patterns GPT typiques : connecteurs lourds,
#   structure ternaire, emphase, vocabulaire soutenu, phrases homogènes)
# ═══════════════════════════════════════════════════════════════════

FR_AI_TEXTS = [
    # --- Domaine : Technologie / IA ---
    "Dans le paysage technologique actuel, l'intelligence artificielle représente sans conteste l'une des avancées les plus significatives de notre époque. Il convient de souligner que cette technologie transformative bouleverse de nombreux secteurs d'activité, de la santé à l'éducation en passant par l'industrie. Les experts s'accordent à dire que les opportunités sont considérables. Toutefois, il est essentiel de prendre en compte les défis éthiques et sociétaux qui accompagnent cette révolution numérique.",

    "Il est important de noter que le machine learning a considérablement évolué ces dernières années. Cette approche innovante permet d'analyser des volumes de données sans précédent et d'en extraire des insights précieux. Par ailleurs, les réseaux de neurones profonds offrent des possibilités remarquables en matière de traitement du langage naturel et de vision par ordinateur. En conclusion, cette technologie constitue un levier stratégique majeur pour les entreprises.",

    "L'avènement des modèles de langage soulève des questions fondamentales quant à l'avenir de la créativité humaine. Il est indéniable que ces outils offrent des capacités impressionnantes en matière de génération de contenu. Néanmoins, il convient de rester prudent face aux risques de désinformation et de manipulation. Les perspectives de développement restent prometteuses, à condition qu'elles soient encadrées par une régulation adaptée et responsable.",

    "Dans un contexte de transformation numérique accélérée, les entreprises doivent impérativement s'adapter aux nouvelles réalités du marché. Il est essentiel de comprendre que l'intégration de solutions technologiques avancées permet non seulement d'optimiser les processus internes, mais également de renforcer la compétitivité à l'échelle internationale. Cette démarche proactive constitue un facteur clé de succès dans un environnement économique de plus en plus concurrentiel.",

    "Le développement des assistants virtuels constitue une avancée majeure dans le domaine de l'interaction homme-machine. Ces outils sophistiqués sont capables de comprendre et de répondre à des requêtes complexes avec une précision remarquable. Il convient de souligner que leur déploiement massif transforme profondément la manière dont les utilisateurs interagissent avec les services numériques au quotidien.",

    # --- Domaine : Santé / Biologie ---
    "Les progrès réalisés dans le domaine de la génomique ouvrent des perspectives thérapeutiques révolutionnaires. Il est important de noter que le séquençage ADN de nouvelle génération permet d'identifier des biomarqueurs précoces de nombreuses pathologies. Par ailleurs, la médecine personnalisée, fondée sur le profil génétique individuel de chaque patient, représente un paradigme thérapeutique d'une efficacité sans précédent pour le traitement de maladies complexes.",

    "La télémédecine s'est imposée comme une solution pertinente pour améliorer l'accès aux soins, notamment dans les zones rurales isolées. Il convient de souligner que cette approche innovante permet de réduire les délais de prise en charge tout en maintenant une qualité de soins optimale. Les professionnels de santé s'accordent à dire que cette modalité de consultation appelée à se développer considérablement dans les années à venir.",

    "Les recherches récentes en neurosciences mettent en évidence l'impact considérable du microbiote intestinal sur la santé mentale. Cette découverte fondamentale remet en question de nombreuses certitudes établies et ouvre la voie à de nouvelles approches thérapeutiques. Il est essentiel de comprendre que la communication entre le cerveau et l'intestin, appelée axe intestin-cerveau, joue un rôle déterminant dans la régulation de l'humeur et des fonctions cognitives.",

    # --- Domaine : Éducation ---
    "L'éducation numérique transforme profondément les méthodes pédagogiques traditionnelles. Il est important de noter que les plateformes d'apprentissage en ligne offrent désormais un accès democratique au savoir, permettant à des millions d'apprenants de se former depuis n'importe où dans le monde. Cette évolution majeure repense entièrement les modèles éducatifs et soulève des questions essentielles sur l'avenir de l'enseignement.",

    "Dans le domaine de l'éducation supérieure, l'intégration des technologies d'apprentissage adaptatif représente une avancée considérable. Ces outils sophistiqués permettent d'analyser les parcours d'apprentissage individuels et d'adapter le contenu pédagogique en conséquence. Il convient de souligner que cette personnalisation du parcours éducatif contribue significativement à l'amélioration des résultats académiques.",

    # --- Domaine : Environnement ---
    "La transition énergétique constitue l'un des défis majeurs de notre siècle. Il est essentiel de comprendre que la réduction des émissions de gaz à effet de serre nécessite une transformation en profondeur de nos modes de production et de consommation. Les énergies renouvelables, telles que l'éolien et le solaire, offrent des alternatives viables et durables aux énergies fossiles. Cette transition, bien que complexe, représente une opportunité unique de construire un avenir plus durable.",

    "La préservation de la biodiversité appelle une action collective urgente et coordonnée à l'échelle mondiale. Il convient de souligner que la disparition accélérée d'espèces menacées compromet l'équilibre fragile des écosystèmes dont dépendent l'ensemble des sociétés humaines. Les initiatives de conservation, soutenues par des engagements politiques forts et des financements dédiés, sont indispensables pour inverser cette tendance alarmante.",

    # --- Domaine : Économie / Business ---
    "L'économie collaborative redéfinit les modèles d'affaires traditionnels de manière significative. Il est important de noter que ces plateformes novatrices optimisent l'utilisation des ressources disponibles tout en créant de nouvelles opportunités économiques pour les particuliers. Cette tendance de fond, portée par les avancées technologiques et l'évolution des comportements de consommation, transforme structurellement de nombreux secteurs d'activité.",

    "La gestion des talents au sein des organisations nécessite une approche stratégique et prospective. Il est essentiel de comprendre que la rétention des collaborateurs qualifiés constitue un enjeu majeur dans un marché du travail de plus en plus compétitif. Les entreprises qui investissent dans le développement des compétences et le bien-être de leurs employés observent des améliorations significatives en matière de productivité.",

    # --- Domaine : Droit / Éthique ---
    "Les enjeux éthiques liés à l'utilisation des données personnelles suscitent des débats approfondis au sein de la société. Il convient de souligner que le cadre réglementaire, notamment le RGPD en Europe, vise à protéger les droits fondamentaux des citoyens tout en permettant l'innovation technologique. Cette équation délicate entre protection de la vie privée et exploitation des données constitue un défi politique et juridique de premier plan.",

    "L'intelligence artificielle soulève des questions juridiques inédites qui nécessitent une réflexion approfondie. Il est important de noter que la responsabilité en cas de dommage causé par un algorithme autonome reste un sujet de débat entre les juristes. Les législateurs du monde entier s'attachent à définir un cadre normatif adapté qui prenne en compte la spécificité de ces technologies émergentes.",

    # --- Domaine : Urbanisme ---
    "Les villes intelligentes représentent un modèle d'aménagement urbain fondé sur l'utilisation optimale des technologies numériques. Il convient de souligner que ce concept vise à améliorer la qualité de vie des citoyens en optimisant la gestion des services publics, des transports et de l'énergie. Néanmoins, ce modèle doit s'assurer que l'inclusion numérique et la participation citoyenne restent au cœur de chaque projet d'aménagement.",

    # --- Domaine : Culture / Art ---
    "L'impact du numérique sur la création artistique est profond et multiforme. Il est essentiel de comprendre que les outils technologiques ouvrent de nouvelles possibilités expressives pour les artistes contemporains. Par ailleurs, la démocratisation de l'accès à la culture grâce aux plateformes numériques transforme la relation entre créateurs et public. Cette évolution redefine les contours mêmes de la notion d'œuvre d'art à l'ère du numérique.",

    # --- Domaine : Science / Recherche ---
    "Les avancées en matière de fusion nucléaire représentent un espoir considérable pour la production d'énergie propre. Il est important de noter que les récents résultats obtenus par le projet ITER démontrent la faisabilité technique de cette technologie. Bien que des défis scientifiques et industriels subsistent, la perspective de disposer d'une source d'énergie quasi inépuisable et sans émission de carbone constitue une avancée majeure.",

    # --- Domaine : Sport ---
    "L'utilisation de l'analyse de données dans le sport professionnel a révolutionné les méthodes d'entraînement et de gestion des équipes. Il convient de souligner que les outils d'analytique avancée permettent d'optimiser les performances individuelles et collectives de manière significative. Cette approche fondée sur les données probantes transforme profondément la prise de décision stratégique dans le monde du sport.",

    # --- Domaine : Agriculture ---
    "L'agriculture de précision constitue une révolution silencieuse dans le monde agricole moderne. Il est essentiel de comprendre que l'utilisation de capteurs, de drones et de l'intelligence artificielle permet d'optimiser l'utilisation des ressources naturelles tout en maximisant les rendements. Cette approche innovante répond aux défis de la sécurité alimentaire mondiale tout en réduisant l'impact environnemental des activités agricoles.",

    # --- Domaine : Transport ---
    "Le développement des véhicules autonomes représente une transformation radicale du secteur des transports. Il est important de noter que cette technologie promet de réduire considérablement le nombre d'accidents de la route liés à l'erreur humaine. Par ailleurs, les systèmes de conduite autonome pourraient améliorer la fluidité du trafic urbain et réduire les émissions de polluants atmosphériques de manière significative.",

    # --- Divers : Recettes, voyages, lifestyle (style IA) ---
    "La gastronomie française continue de rayonner à l'international grâce à la richesse de son patrimoine culinaire. Il convient de souligner que les chefs contemporains réinventent avec brio les classiques de la cuisine traditionnelle en y intégrant des influences venues du monde entier. Cette fusion créative entre tradition et modernité témoigne de la vitalité exceptionnelle de l'art culinaire français sur la scène gastronomique mondiale.",

    "Le tourisme durable s'impose progressivement comme une alternative responsable au tourisme de masse traditionnel. Il est essentiel de comprendre que cette approche respectueuse de l'environnement et des cultures locales permet de préserver les destinations tout en offrant une expérience authentique aux voyageurs. Les initiatives éco-responsables se multiplient à travers le monde et contribuent à transformer l'industrie du voyage.",

    # --- Style académique pur ---
    "Cette étude examine les déterminants socio-économiques qui influencent les trajectoires professionnelles des jeunes diplômés en France. Il convient de noter que nos résultats mettent en évidence une corrélation significative entre le capital social et l'accès aux emplois qualifiés. Par ailleurs, l'analyse multivariée révèle que le genre et l'origine géographique constituent des facteurs discriminants majeurs dans le processus de recrutement.",

    "Les travaux récents en sciences cognitives apportent un éclairage nouveau sur les mécanismes de l'apprentissage et de la mémorisation. Il est important de souligner que la neuroplasticité cérébrale permet au cerveau de se réorganiser tout au long de la vie en réponse aux expériences vécues. Ces découvertes fondamentales ont des implications considérables pour la conception de méthodes pédagogiques adaptées aux différents profils d'apprentissage.",

    # --- Style rapport/professionnel ---
    "Le présent rapport d'activité fait le bilan des actions menées au cours du premier semestre. Il convient de souligner que les objectifs fixés en début d'exercice ont été dans l'ensemble atteints, malgré un contexte économique marqué par une certaine instabilité. Les indicateurs de performance démontrent une progression significative sur l'ensemble des axes stratégiques définis lors du comité de direction.",

    "Suite à l'analyse approfondie des données recueillies lors de la phase de diagnostic, il apparaît nécessaire de mettre en place un plan d'action correctif. Il est essentiel de comprendre que les dysfonctionnements identifiés concernent principalement les processus de coordination inter-services. Les mesures proposées visent à renforcer la synergie entre les différentes équipes opérationnelles.",

    # --- Plus de textes IA FR variés ---
    "La réalité virtuelle et la réalité augmentée transforment progressivement les secteurs de la formation professionnelle et de l'industrie. Il est important de noter que ces technologies immersives offrent des environnements d'apprentissage sûrs et reproductibles, permettant aux apprenants de pratiquer des gestes techniques complexes sans risque. Les retours d'expérience des entreprises pionnières sont unanimes : ces solutions réduisent considérablement les temps de formation.",

    "La cybersécurité constitue un enjeu stratégique pour toutes les organisations, quelle que soit leur taille. Il convient de souligner que les cyberattaques sont de plus en plus sophistiquées et fréquentes, mettant en péril la confidentialité des données sensibles. La mise en place d'une stratégie de sécurité robuste, incluant la sensibilisation des collaborateurs et le déploiement de solutions techniques avancées, est donc indispensable.",

    "L'économie circulaire s'inscrit dans une logique de développement durable en proposant un modèle alternatif à l'économie linéaire. Il est essentiel de comprendre que ce modèle repose sur le principe des trois R : réduire, réutiliser, recycler. Les entreprises qui adoptent cette approche constatent non seulement une diminution de leur impact environnemental, mais également des économies substantielles sur leurs coûts de production.",
]

# ═══════════════════════════════════════════════════════════════════
# TEXTES FRANÇAIS — HUMAINS (oralité, variations, imperfections,
#   phrases courtes/mixtes, marqueurs personnels, style naturel)
# ═══════════════════════════════════════════════════════════════════

FR_HUMAN_TEXTS = [
    # --- Domaine : Technologie (style blog/forum) ---
    "J'ai testé pas mal d'outils IA ces derniers mois, et honnêtement, le résultat est très inégal. Certains sont bluffants sur le papier mais catastrophiques en vrai. Le pire, c'est que les gens ne testent jamais vraiment avant de recommander. Moi, je garde trois outils dans ma routine quotidienne. Le reste, c'est surtout du buzz. Si vous devez en choisir un, commencez par celui qui résout VOTRE problème, pas celui qui a la meilleure pub.",

    "On nous rabat les oreilles avec la transformation numérique depuis des années, mais dans mon entreprise, on est encore sur Excel 2016 et des partages par mail. Du coup quand on entend parler de « révolution IA », ça fait sourire. Pas parce qu'on est contre, mais parce que la vraie question c'est : qui a le temps de former les équipes ? Qui paie ? Qui accompagne le changement ? La technologie sans les gens derrière, c'est juste un écran de plus.",

    "Ce matin, j'ai passé deux heures à déboguer un modèle qui marchait très bien hier. Deux heures. Pour un problème de version de bibliothèque. C'est le quotidien de n'importe qui travaille en IA, mais personne n'en parle dans les keynotes. On nous montre des démos parfaites, des métriques impressionnantes, mais la réalité du terrain c'est du bidouillage constant avec des bouts de scotch et de la prière.",

    "J'utilise ChatGPT depuis le début et je suis devenu de plus en plus méfiant. Au début j'étais impressionné, maintenant je vois clairement les limites. Il raconte des trucs avec une assurance totale qui sont complètement faux. Le pire, c'est que si vous ne connaissez pas le sujet, vous ne pouvez pas distinguer le vrai du faux. C'est dangereux surtout pour les étudiants qui l'utilisent pour leurs devoirs.",

    # --- Domaine : Santé (témoignage) ---
    "Ma mère a été suivie en télémédecine pendant le confinement et franchement, c'était mieux que ce que j'imaginais. Le médecin était à l'heure, l'examen a été sérieux, et on a eu les résultats en 48h. Par contre, pour les suivis plus complexes, les examens physiques restent irremplaçables. La téléconsultation c'est bien pour le tri, pour le suivi de routine, mais c'est pas une solution miracle non plus.",

    "Le truc qui m'énerve le plus dans le domaine médical, c'est cette mode des compléments alimentaires. Tout le monde vous vend de la poudre de perlimpinpin en vous disant que ça va révolutionner votre santé. J'ai un ami pharmacien qui me dit que la moitié de ses clients viennent avec des « conseils » trouvés sur TikTok. On oublie que la base, c'est simple : dormir suffisamment, bouger, manger équilibré. Le reste, c'est de la cerise sur le gâteau.",

    "Quand on m'a diagnostiqué une maladie chronique l'an dernier, j'ai passé des semaines à chercher des infos sur internet. Gros piège. Les forums sont pleins de gens bien intentionnés qui racontent n'importe quoi, les articles sont soit trop simplifiés soit incompréhensibles. Au final, le meilleur conseil que j'ai reçu, c'est de mon médecin traitant qui m'a pris 30 minutes pour m'expliquer simplement. Parfois la vieille école, c'est la meilleure.",

    # --- Domaine : Éducation (prof/blogueur) ---
    "Enseignant depuis 12 ans, j'ai vu passer plein de « révolutions pédagogiques ». Les tablettes, le BYOD, les MOOCs, les classes inversées... Certaines idées sont bonnes, d'autres sont juste des mots à la mode pour justifier des budgets. Ce que je sais, c'est qu'un bon prof avec un tableau noir fera toujours mieux qu'un mauvais prof avec un équipement high-tech. La technologie est un outil, pas une baguette magique.",

    "Mon fils est en CM2 et son école vient d'équiper chaque classe de vidéoprojecteurs interactifs. Super, sauf que la moitié du temps ça bug, le prof perd 10 minutes à configurer le truc, et au final les enfants s'ennuient. Je ne dis pas que c'est inutile, mais l'urgence dans l'éducation française, c'est pas le matériel. C'est les effectifs, la formation continue, la reconnaissance du métier. Le reste, c'est de la poudre aux yeux.",

    # --- Domaine : Environnement (engagé) ---
    "J'ai commencé le zéro déchet il y a trois ans et je peux vous dire que c'est un vrai chemin de croix au début. Tout est fait pour vous faire consommer du plastique : les emballages, les courses, même les vêtements. Mais au bout de quelques mois, ça devient un réflexe. Mon conseil, commencez petit. Un sac de courses réutilisable, une gourde, et puis on voit. Ne vous mettez pas la pression, sinon vous abandonnerez en deux semaines comme 90% des gens.",

    "La transition énergétique, on en parle dans les conférences internationales, les sommets, les rapports. Mais dans mon village de 800 habitants, la seule chose qui a changé, c'est qu'on a des poubelles de tri. Pas de panneaux solaires, pas de bornes électriques, pas de transports en commun. Le décalage entre les discours parisiens et la réalité du terrain est sidérant. Quand on parlera de la transition avec les gens qui vivent dans les zones rurales, peut-être qu'on avancera.",

    "On nous dit qu'il faut sauver la planète, réduire nos émissions, changer nos habitudes. OK, je suis d'accord. Mais quand je vois que les 100 entreprises les plus polluantes sont responsables de 71% des émissions mondiales, je me dis que le problème est peut-être ailleurs. Individualiser la responsabilité écologique, c'est pratique pour les gouvernements et les multinationales, mais c'est déconnecté de la réalité.",

    # --- Domaine : Économie (freelance/entrepreneur) ---
    "Freelance depuis cinq ans, j'ai vu le marché changer du tout au tout. Les plateformes comme Malt ou Upwork ont ouvert des opportunités incroyables, mais elles ont aussi tiré les prix vers le bas. Des clients qui vous demandent un site e-commerce complet pour 500 euros, c'est devenu monnaie courante. Le problème, c'est que trop de prestataires acceptent ces tarifs, ce qui tire toute la filière vers le bas.",

    "Le télétravail, tout le monde en parle comme si c'était la panacée. Après trois ans à 100% en remote, je peux vous dire que c'est génial ET épuisant. Génial parce que vous gagnez deux heures de transport par jour. Épuisant parce que la frontière entre pro et perso n'existe plus. Le soir à 20h, vous êtes encore sur votre ordinateur. Le lundi matin, vous avez du mal à vous y mettre. C'est pas noir ou blanc, c'est nuancé.",

    # --- Domaine : Urbanisme (citoyen) ---
    "J'habite dans un quartier qui se gentrifie à vitesse grand V. En cinq ans, la boulangerie de quartier a été remplacée par un salon de thé à 6€ la tisane, le petit supermarché africain par une boutique de vêtements éco-responsables, et le bar où les vieux du quartier jouaient aux cartes a fermé. C'est pas que je suis contre la rénovation, mais quand les habitants d'origine ne peuvent plus payer leur loyer, il y a un problème.",

    "La mairie a décidé de piétonniser le centre-ville et la polémique est totale. Les commerçants hurlent qu'ils vont perdre leurs clients, les cyclistes applaudissent, les automobilistes râlent. En vrai, depuis six mois, le centre est plus vivant que jamais. Les terrasses se sont étendues, les gens flânent, les enfants jouent. Mais bon, admettre qu'on avait tort, c'est difficile pour certains.",

    # --- Domaine : Culture (critique/passionné) ---
    "Le dernier film de ce réalisateur m'a laissé un goût amer. Pas parce que c'est mauvais, mais parce qu'on sent qu'il a sacrifié sa vision personnelle pour plaire aux algorithmes de Netflix. Les deux premières heures sont magnifiques, puis arrive le troisième acte complètement bâclé avec une conclusion satisfaisante mais vide. C'est dommage, parce que le potentiel était énorme. Le cinéma de plateforme, c'est ça : une belle promesse trahie par les impératifs de rétention.",

    "J'ai visité l'exposition au Centre Pompidou dimanche dernier avec un ami peintre. Lui adorait, moi je suis sorti perplexe. Pas parce que les œuvres sont mauvaises, mais parce que les cartels d'explication sont plus longs que les tableaux eux-mêmes. À un moment, mon ami m'a dit : « regarde juste, arrête de lire ». Il avait raison. L'art contemporain souffre parfois de trop vouloir s'expliquer au lieu de se laisser ressentir.",

    # --- Domaine : Sport (fan/pratiquant) ---
    "Le PSG cette saison, c'est un peu le symbole de tout ce qui ne va pas dans le football moderne. On achète des stars, on paie des milliards, et au final l'équipe ne gagne pas en Europe. Le problème n'est pas les joueurs, c'est le projet. Il n'y en a pas. Chaque année c'est un nouveau coach, une nouvelle philosophie, et les supporters paient l'addition. Quand est-ce qu'on comprendra que le football se construit sur le temps long, pas sur les coups de cheque ?",

    "J'ai commencé la course à pied à 40 ans, après une vie sédentaire. Le premier mois était horrible : jambes lourdes, essoufflement, motivation en chute libre. Mais je me suis accroché, et six mois plus tard, j'ai couru mon premier semi-marathon. Le truc clé, c'est pas le matériel ni les plans d'entraînement les plus pointus. C'est la régularité. Sortir trois fois par semaine, même quand il pleut, même quand on a pas envie. Ça et seulement ça.",

    # --- Domaine : Science vulgarisation ---
    "L'article du Monde sur la fusion nucléaire était enthousiaste mais un peu trompeur. On n'est PAS à cinq ans de l'énergie de fusion. On est à cinq ans d'une expérience qui MONTRE que c'est physiquement possible dans un réacteur. Après, il faudra industrialiser, ce qui prendra des décennies. Ce n'est pas décourageant, c'est juste réaliste. Les physiciens du secteur sont les premiers à dire qu'il faut rester prudents.",

    "Mon prof de physique au lycée nous disait toujours : « la science, c'est comme la cuisine, y'a des recettes mais y'a aussi de l'improvisation ». Je n'ai compris que bien plus tard ce qu'il voulait dire. Les grandes découvertes ne viennent presque jamais d'un plan rigide. Elles viennent de gens qui observent un truc bizarre et se disent « tiens, c'est drôle ça ». La sérendipité, c'est le moteur caché de la science.",

    # --- Domaine : Agriculture (paysan) ---
    "Mon voisin agriculteur est passé au bio il y a huit ans. Les trois premières années ont été un cauchemar financier : rendements en baisse, maladies, pression des banques. Mais aujourd'hui, il gagne mieux sa vie qu'avant, ses sols sont en bonne santé, et il a trouvé des circuits de vente directs qui lui rapportent plus. Le bio, ce n'est pas un retour en arrière. C'est une autre façon de travailler qui demande plus de connaissance et d'observation.",

    # --- Domaine : Transport ---
    "Le TGV, c'est pratique, mais le prix est devenu absurde. Pour un Paris-Lyon le week-end, on peut payer 110€ en première classe ou 89€ en deuxième si on réserve trois mois à l'avance. Sinon, c'est 180€ à la dernière minute. Comment on peut parler de transition écologique quand le train coûte plus cher que l'avion low-cost pour les mêmes trajets ? La politique tarifaire de la SNCF est un vrai problème.",

    # --- Domaine : Alimentation ---
    "Le marché bio du dimanche matin, c'est mon rendez-vous hebdomadaire. Les tomates ont un goût de tomate, les œufs sont orange vif, le fromage sent le vrai lait. Oui, c'est plus cher. Oui, c'est moins pratique que le supermarché. Mais quand vous goûtez la différence, vous ne retournez pas en arrière. Le problème, c'est que tout le monde ne peut pas se le permettre, et c'est là que le bât blesse.",

    # --- Divers : vie quotidienne, opinions, anecdotes ---
    "J'ai lu un article qui expliquait que les Français travaillent plus qu'ils ne le croient. Entre les mails le soir, les réunions à répétition qui pourraient être des mails, et les présentations PowerPoint inutiles, on perd un temps fou. Dans mon équipe, on a testé les réunions sans écran, debout, de 15 minutes max. Résultat : on est plus efficaces, on décide plus vite, et on passe moins de temps en réunion. Parfois les meilleures solutions sont les plus simples.",

    "La parentalité, c'est le domaine où tout le monde a un avis mais personne n'a la recette magique. J'ai trois enfants et chacun nécessite une approche différente. Ce qui marche avec l'un est un désastre avec l'autre. Les livres, les blogs, les « experts » vous donnent des règles générales qui s'effondrent au premier contact avec la réalité. Le seul conseil valable que j'ai reçu : soyez présent, soyez patient, et pardonnez-vous souvent.",

    "J'ai déménagé sept fois en quinze ans et je peux vous dire que le logement en France est un cauchemar administratif. Entre les garanties exigées (trois mois de loyer, caution solidaire, justificatifs de revenus), les agences qui vous prennent un mois de loyer pour vous ouvrir une porte, et les propriétaires qui sélectionnent au feeling, c'est un parcours du combattant. Surtout quand vous n'avez pas de CDI.",

    "J'ai commencé la méditation il y a un an sur conseil de mon médecin pour gérer le stress. Au début, je trouvais ça ridicule : assis sur un coussin à ne rien faire. Mais après quelques semaines de pratique quotidienne de 10 minutes, j'ai commencé à sentir une différence. Pas de miracle, juste une capacité un peu plus grande à prendre du recul face aux situations tendues. C'est discret mais réel.",

    "La musique, c'est bizarre : un morceau peut vous transporter en arrière en une seconde. L'autre jour, j'entendu une chanson de Brassens dans un café et j'ai été immédiatement renvoyé chez mes grands-parents, dans leur cuisine, avec l'odeur du café et les rires. Cette capacité de la musique à ancrer des souvenirs dans le temps, c'est fascinant et un peu magique. Aucune autre forme d'art ne fait ça avec autant d'immédiateté.",

    "Le problème avec les réseaux sociaux, ce n'est pas la technologie en elle-même. C'est la conception. Ces plateformes sont conçues pour être addictives. Chaque scroll, chaque notification, chaque like libère une petite dose de dopamine. C'est delibéré, c'est étudié, c'est documenté. Et quand on dit ça, on nous traite de rabat-joie. Mais les données sont là : le temps d'écran moyen a explosé et la santé mentale des jeunes se dégrade.",
]

# ═══════════════════════════════════════════════════════════════════
# TEXTES ANGLAIS — IA (connectors, emphasis, perfect structure)
# ═══════════════════════════════════════════════════════════════════

EN_AI_TEXTS = [
    "In today's rapidly evolving digital landscape, organizations must embrace digital transformation to remain competitive. It is important to note that artificial intelligence plays a pivotal role in this transformation, enabling businesses to streamline operations and enhance decision-making processes. The key takeaway is clear: companies that fail to adapt risk falling behind their more agile competitors in an increasingly technology-driven marketplace.",

    "Machine learning algorithms have revolutionized the way we approach complex data analysis problems. It is worth noting that these sophisticated models can identify patterns and insights that would be impossible for humans to detect manually. Furthermore, the continuous advancement of deep learning architectures has opened up unprecedented opportunities across various industries, from healthcare diagnostics to financial forecasting and autonomous vehicles.",

    "The importance of cybersecurity in today's interconnected world cannot be overstated. It is essential to understand that cyber threats are becoming increasingly sophisticated, targeting both large corporations and individual users alike. Organizations must implement comprehensive security strategies that include employee training, advanced threat detection systems, and robust incident response protocols to protect sensitive data from malicious actors.",

    "Climate change represents one of the most pressing challenges facing our global community. It is crucial to recognize that rising temperatures, extreme weather events, and biodiversity loss demand immediate and coordinated action from governments, businesses, and individuals alike. The transition to renewable energy sources, coupled with sustainable agricultural practices, offers a viable path toward a more resilient and environmentally responsible future.",

    "The field of precision medicine is transforming healthcare delivery by tailoring treatments to individual patients based on their genetic makeup, lifestyle, and environmental factors. It is important to highlight that this personalized approach has shown remarkable results in treating complex diseases such as cancer, where targeted therapies can significantly improve patient outcomes compared to traditional one-size-fits-all treatment protocols.",

    "Remote work has fundamentally reshaped the modern workplace, offering both significant benefits and notable challenges for organizations worldwide. It is worth emphasizing that while employees generally report higher job satisfaction and productivity when working from home, companies must actively address potential issues related to team cohesion, communication breakdowns, and the blurring of work-life boundaries to ensure long-term success.",

    "The emergence of blockchain technology has the potential to disrupt numerous industries beyond cryptocurrency. It is essential to note that decentralized ledger systems can enhance transparency, reduce transaction costs, and improve supply chain traceability. As adoption continues to grow across sectors such as finance, logistics, and healthcare, the transformative impact of blockchain is expected to be both profound and far-reaching.",

    "Sustainable development goals provide a comprehensive framework for addressing the world's most critical social, economic, and environmental challenges. It is important to acknowledge that progress toward these goals requires unprecedented levels of international cooperation, innovative financing mechanisms, and a fundamental rethinking of consumption and production patterns. The stakes could not be higher for future generations.",

    "The rapid advancement of generative AI has sparked important conversations about the future of creative work. It is worth noting that while these powerful tools can produce remarkably sophisticated text, images, and code, they also raise significant questions about authorship, originality, and the value of human creativity. Striking the right balance between leveraging AI capabilities and preserving authentic human expression remains a critical challenge.",

    "Data-driven decision making has become a cornerstone of successful business strategy in the modern era. It is essential to understand that organizations that effectively harness the power of data analytics gain a significant competitive advantage through improved customer insights, operational efficiency, and strategic planning. The ability to transform raw data into actionable intelligence is increasingly recognized as a key differentiator in today's knowledge-based economy.",

    "The Internet of Things is creating an interconnected ecosystem of smart devices that promises to revolutionize daily life. It is important to highlight that IoT technology enables real-time monitoring and automation across various domains, from smart homes and wearables to industrial sensors and connected vehicles. As the number of connected devices continues to grow exponentially, the potential for innovation and efficiency gains remains substantial.",

    "The global shift toward electric vehicles represents a critical milestone in the transition to sustainable transportation. It is worth noting that advances in battery technology, declining production costs, and expanding charging infrastructure are accelerating EV adoption worldwide. This transformation not only addresses environmental concerns but also creates new economic opportunities in manufacturing, energy storage, and grid management.",

    "Mental health awareness has gained significant traction in recent years, challenging long-standing stigmas and promoting open dialogue about psychological well-being. It is crucial to recognize that workplace mental health initiatives, accessible therapy options, and community support systems play a vital role in building resilient individuals and communities. The growing emphasis on mental health represents a positive shift toward more holistic approaches to healthcare.",

    "The future of education is being shaped by technology in profound and lasting ways. It is important to note that adaptive learning platforms, virtual classrooms, and AI-powered tutoring systems are democratizing access to quality education across geographical and socioeconomic boundaries. However, ensuring equitable access and maintaining the human connection that is central to effective teaching remain critical priorities for educators and policymakers alike.",

    "The circular economy model offers a compelling alternative to traditional linear consumption patterns. It is essential to understand that by designing products for durability, reuse, and recyclability, businesses can significantly reduce waste and environmental impact while simultaneously creating new value streams. This paradigm shift from take-make-dispose to a regenerative approach represents both an environmental imperative and an economic opportunity.",

    "Space exploration continues to captivate the human imagination while delivering tangible scientific and technological benefits. It is worth emphasizing that innovations developed for space missions, from satellite communications to water purification systems, have found widespread applications on Earth. The growing involvement of private companies alongside government agencies is opening new chapters in humanity's quest to understand and explore the cosmos.",

    "The evolution of natural language processing has reached remarkable milestones, enabling machines to understand, generate, and translate human language with increasing accuracy. It is important to note that large language models, in particular, have demonstrated impressive capabilities across a wide range of tasks, from content creation and customer service to scientific research and legal analysis, while also raising important ethical considerations regarding bias and misinformation.",

    "Urban planning in the twenty-first century must address the complex interplay between population growth, environmental sustainability, and quality of life. It is essential to recognize that smart city initiatives, green building standards, and efficient public transportation systems are critical components of creating livable urban environments. The most successful cities of the future will be those that balance technological innovation with human-centered design principles.",
]

# ═══════════════════════════════════════════════════════════════════
# TEXTES ANGLAIS — HUMAINS (casual, varied, personal voice)
# ═══════════════════════════════════════════════════════════════════

EN_HUMAN_TEXTS = [
    "So I've been using AI tools at work for about eight months now, and honestly the experience is really mixed. Some tasks that used to take me hours are done in minutes. But other times the AI confidently produces something completely wrong, and if you don't know the subject well enough to catch it, you're in trouble. My rule of thumb: always verify, never trust blindly. The people who treat AI output as final are the ones getting into trouble.",

    "We spent three years building our startup's product and last month we had to pivot entirely. Was it painful? Absolutely. But looking back, the warning signs were there from the beginning. We were building something WE thought was cool, not something customers actually needed. The hardest part wasn't rewriting the code or the business plan. It was admitting we were wrong. Ego is the silent killer of startups, I'm convinced of that.",

    "I moved from San Francisco to a small town in Oregon two years ago and the culture shock was real. Not the kind people talk about on blogs, but the quiet kind. Nobody talks about tech or startups at dinner parties here. People ask about your garden, your dog, the weather. At first I found it boring. Now I find it grounding. There's something genuinely refreshing about conversations that don't revolve around productivity or optimization.",

    "The whole remote work debate misses something important in my opinion. It's not about productivity, though that's what companies focus on. It's about the invisible stuff: the hallway conversation that leads to a breakthrough idea, the lunch with a colleague from another team that changes your perspective, the energy of being around people who are excited about the same things. You can't schedule those moments on Zoom.",

    "I've been a vegetarian for six years now and the question I get most is 'but where do you get your protein?' It's such a weirdly specific concern. Nobody asks meat eaters where they get their fiber or their vitamins. Anyway, the answer is beans, lentils, tofu, eggs, and literally hundreds of other foods. The real challenge of being vegetarian isn't nutrition, it's eating at other people's houses without being awkward about it.",

    "My daughter started coding lessons at school and she came home and told me she wants to be a 'hacker' when she grows up. I didn't know whether to laugh or worry. I sat her down and tried to explain that hacking isn't just breaking into systems in movies. It's also about understanding how things work, building cool stuff, and solving problems creatively. She lost interest when she realized it involves math, but the conversation stuck with me.",

    "The housing market where I live has gone completely insane. A one-bedroom apartment that rented for $1,200 three years ago now goes for $2,100. My landlord raised my rent by 18% this year and when I complained, he said I should feel lucky because the market rate is even higher. There's something deeply wrong with a system where working people can't afford to live in the city where they work.",

    "I ran my first marathon at 38 and it was one of the hardest and most rewarding things I've ever done. The training alone takes months and there were so many mornings I wanted to quit. My knees hurt, my motivation tanked around week 10, and I questioned my sanity on a regular basis. But crossing that finish line made every single early morning and every blister worth it. Sometimes the best things in life require suffering first.",

    "I've been teaching high school history for fifteen years and the biggest change I've noticed isn't in the students or the curriculum. It's in attention spans. Fifteen years ago, I could lecture for 30 minutes and kids would follow along. Now, I lose them after about eight. So I've adapted. More discussions, more primary sources, more projects, less talking from me. It's better teaching actually, even if the reason for the change is concerning.",

    "The thing about climate change that frustrates me most is the individual vs. systemic framing. I recycle, I bike to work, I try to reduce my footprint. But when 100 companies produce 71% of global emissions, my reusable water bottle feels pretty meaningless. That doesn't mean individual action is worthless, but we need to be honest about where the bulk of the problem lies and direct our energy accordingly.",

    "I tried meditation for the first time last year and I'll be honest, my first thought was 'this is ridiculous.' Sitting still for ten minutes trying not to think about anything? Impossible. But I stuck with it and something shifted gradually. Not dramatically, nothing mystical. Just a slightly longer pause between a stressful event and my reaction to it. That tiny gap made a real difference in how I handle difficult situations at work and at home.",

    "The music industry has changed so much since I started playing in bands in the early 2000s. Back then, the dream was getting signed to a label. Now, you can distribute your own music globally from your bedroom. Sounds great, right? Except everyone can do it, which means the market is completely flooded. Making a living as a musician is harder than ever, not easier. The democratization of distribution didn't democratize success.",

    "I've been working from coffee shops lately instead of my home office, and I've discovered something unexpected. The ambient noise actually helps me focus. Not the loud conversations or the espresso machine, but that constant low-level hum of people doing things around you. It's like white noise with a social dimension. My theory is that it tricks your brain into feeling like you're part of something while still letting you concentrate.",

    "My grandfather fought in a war and never talked about it until the last year of his life. Then suddenly, over the course of a few months, he told me stories I'd never heard. Not the big battles or the strategy, but the small human moments. The friend who shared his last cigarette. The family who gave him bread despite having almost nothing themselves. War, he told me, isn't about heroes and villains. It's about ordinary people in impossible situations.",

    "The problem with most self-help books is that they tell you WHAT to do but not HOW to actually do it when life gets in the way. Sure, wake up at 5am, exercise, meditate, eat healthy, be productive. Sounds great on paper. But what about when your kid is sick, your car breaks down, your boss is unreasonable, and you haven't slept properly in a week? The gap between advice and reality is where most of us actually live.",

    "I spent a month in Japan last fall and it changed how I think about cities. Not because everything is perfect there, because it's not. But the attention to detail in public spaces is remarkable. The trains run on time to the second. The sidewalks are clean without being sterile. There's a convenience store every 50 meters that actually sells decent food. It made me realize how much we tolerate in our own cities that we really shouldn't.",
]


def build_dataset():
    dataset = []
    idx = 0

    def add(text: str, label: str, language: str, domain: str):
        nonlocal idx
        idx += 1
        entry = {
            "id": f"V15-{idx:04d}",
            "text": text.strip(),
            "label": label,
            "language": language,
            "domain": domain,
            "length": len(text.strip()),
        }
        dataset.append(entry)

    # French AI
    fr_ai_domains = [
        "technology", "technology", "technology", "technology", "technology",
        "health", "health", "health",
        "education", "education",
        "environment", "environment",
        "economy", "economy",
        "law", "law",
        "urbanism",
        "culture",
        "science",
        "sport",
        "agriculture",
        "transport",
        "gastronomy", "tourism",
        "academia", "academia",
        "business", "business",
        "technology", "technology", "economy",
    ]
    for text, domain in zip(FR_AI_TEXTS, fr_ai_domains):
        add(text, "ai", "fr", domain)

    # French Human
    fr_human_domains = [
        "technology", "technology", "technology", "technology",
        "health", "health", "health",
        "education", "education",
        "environment", "environment", "environment",
        "economy", "economy",
        "urbanism", "urbanism",
        "culture",
        "sport", "sport",
        "science", "science",
        "agriculture",
        "transport",
        "food",
        "lifestyle", "lifestyle", "lifestyle",
        "music",
        "social_media",
    ]
    for text, domain in zip(FR_HUMAN_TEXTS, fr_human_domains):
        add(text, "human", "fr", domain)

    # English AI
    en_ai_domains = [
        "technology", "technology", "technology", "environment",
        "health", "workplace", "technology", "sustainability",
        "technology", "business", "technology", "environment",
        "health", "education", "economy", "space", "technology", "urbanism",
    ]
    for text, domain in zip(EN_AI_TEXTS, en_ai_domains):
        add(text, "ai", "en", domain)

    # English Human
    en_human_domains = [
        "technology", "startup", "lifestyle", "workplace",
        "lifestyle", "family", "housing", "sport",
        "education", "environment", "wellness", "music",
        "lifestyle", "family", "lifestyle", "travel",
    ]
    for text, domain in zip(EN_HUMAN_TEXTS, en_human_domains):
        add(text, "human", "en", domain)

    # Validate
    too_short = [d for d in dataset if d["length"] < 300]
    if too_short:
        print(f"WARNING: {len(too_short)} texts below 300 chars:")
        for t in too_short:
            print(f"  {t['id']}: {t['length']} chars - {t['text'][:60]}...")
    else:
        print(f"All {len(dataset)} texts are 300+ characters")

    # Stats
    ai_count = sum(1 for d in dataset if d["label"] == "ai")
    human_count = sum(1 for d in dataset if d["label"] == "human")
    fr_count = sum(1 for d in dataset if d["language"] == "fr")
    en_count = sum(1 for d in dataset if d["language"] == "en")

    print(f"\nDataset: {DATASET_NAME}")
    print(f"  Total: {len(dataset)}")
    print(f"  AI: {ai_count} | Human: {human_count}")
    print(f"  FR: {fr_count} | EN: {en_count}")
    print(f"  AI FR: {sum(1 for d in dataset if d['label']=='ai' and d['language']=='fr')}")
    print(f"  AI EN: {sum(1 for d in dataset if d['label']=='ai' and d['language']=='en')}")
    print(f"  Human FR: {sum(1 for d in dataset if d['label']=='human' and d['language']=='fr')}")
    print(f"  Human EN: {sum(1 for d in dataset if d['label']=='human' and d['language']=='en')}")

    # Check uniqueness
    text_starts = [d["text"][:80] for d in dataset]
    if len(text_starts) != len(set(text_starts)):
        print("WARNING: Potential duplicates detected!")
    else:
        print("  Uniqueness: All texts are unique")

    # Length stats
    lengths = [d["length"] for d in dataset]
    print(f"  Length: min={min(lengths)}, max={max(lengths)}, avg={sum(lengths)//len(lengths)}")

    return dataset


if __name__ == "__main__":
    dataset = build_dataset()

    output_path = "public/datasets/UnRobot_Dataset_V15_Enriched_300plus.json"
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(dataset, f, ensure_ascii=False, indent=2)

    print(f"\nSaved to {output_path}")
    print(f"File size: {len(json.dumps(dataset, ensure_ascii=False))} chars")