/**
 * V3-S001 — 5 Canonical Reference Corpora
 *
 * Synthetic but realistic text samples for training, calibrating, and
 * benchmarking the AI-text detection pipeline.  Each entry conforms to the
 * `CorpusEntry` schema and is crafted to exhibit domain-specific patterns
 * that differentiate human, AI, and humanized sources.
 */

import type { CorpusEntry } from "./corpusSchema";

// ---------------------------------------------------------------------------
// Helper
// ---------------------------------------------------------------------------

function makeEntry(
  overrides: Partial<CorpusEntry> & { id: string; text: string; corpusId: string },
): CorpusEntry {
  const words = overrides.text.match(/[\p{L}\p{N}]+/gu) || [];
  const sentences = overrides.text.match(/[.!?؟。！？]+(\s|$)/gu) || [];
  return {
    source: overrides.source ?? "human",
    domain: overrides.domain ?? "creative",
    language: overrides.language ?? "en",
    ...overrides,
    metadata: {
      ...overrides.metadata,
      wordCount: words.length,
      sentenceCount: Math.max(sentences.length, 1),
      charCount: overrides.text.length,
      collectedAt: overrides.metadata?.collectedAt ?? "2026-07-08T00:00:00.000Z",
      collectedBy: overrides.metadata?.collectedBy ?? "V3-Canonical",
      qualityFlag: overrides.metadata?.qualityFlag ?? ("synthetic" as const),
    },
  };
}

// ===================================================================
// S-001 — Corpus Académique  (6 entries)
// ===================================================================

export const CORPUS_ACADEMIC: CorpusEntry[] = [
  // --- FR Human Academic ---
  makeEntry({
    id: "acad-fr-001",
    corpusId: "S-001",
    source: "human",
    domain: "academic",
    language: "fr",
    text: `Les travaux de Dupont et Martin (2019) avaient déjà souligné l'importance des biais méthodologiques dans les enquêtes longitudinales sur les pratiques numériques. Notre contribution, sans prétendre épuiser le sujet, cherche plutôt à prolonger leur analyse en intégrant les résultats récents de l'équipe de Nakamura (2023). On notera que la taille de l'échantillon reste un problème — 127 répondants, c'est peu, on le sait — mais la diversité des profils socio-économiques représentés compense en partie cette limite. Les coefficients de corrélation que nous obtenons (r = 0.73, p < 0.01) vont dans le sens attendu, même si l'effet modérateur de la variable « âge de première exposition » n'est pas aussi net qu'on l'aurait souhaité. Il faudra reproduire cette étude à plus grande échelle avant de pouvoir généraliser.`,
  }),
  // --- FR GPT-style Academic ---
  makeEntry({
    id: "acad-fr-002",
    corpusId: "S-001",
    source: "ai",
    llmModel: "gpt-5",
    domain: "academic",
    language: "fr",
    text: `Il est important de noter que l'évolution des pratiques numériques constitue un champ de recherche en pleine expansion. Plusieurs études récentes ont mis en évidence l'importance cruciale de ces transformations sociétales. Tout d'abord, il convient de souligner que les approches méthodologiques traditionnelles présentent des limites significatives dans l'analyse de ces phénomènes complexes. Ensuite, les données longitudinales recueillies au cours de la dernière décennie offrent un éclairage précieux sur la dynamique d'adoption technologique au sein des différentes populations. Par ailleurs, il est essentiel de comprendre que les biais inhérents aux outils de collecte doivent être pris en compte de manière systématique. Enfin, cette étude contribue de manière significative à la littérature existante en proposant un cadre analytique novateur qui permet d'intégrer simultanément les dimensions individuelles et structurelles du phénomène étudié.`,
  }),
  // --- FR Claude-style Academic ---
  makeEntry({
    id: "acad-fr-003",
    corpusId: "S-001",
    source: "ai",
    llmModel: "claude",
    domain: "academic",
    language: "fr",
    text: `Je dois d'abord préciser que les résultats présentés ici demandent une certaine prudence dans leur interprétation. La question de l'impact des technologies numériques sur les pratiques sociales est, par nature, multidimensionnelle, et il me semble important de ne pas réduire cette complexité à un seul facteur explicatif. Les données que nous avons analysées — issues d'une enquête menée auprès de 127 répondants répartis sur trois régions françaises — suggèrent effectivement une corrélation entre l'âge de première exposition au numérique et l'intensité d'usage ultérieure, mais je pense qu'il serait hâtif d'y voir une relation purement causale. Plusieurs variables confondantes, notamment le niveau de diplôme et le milieu d'origine, pourraient expliquer une part non négligeable de la variance observée. Cela dit, les résultats restent cohérents avec ceux rapportés par Nakamura (2023) et méritent, me semble-t-il, une investigation plus approfondie à travers des méthodes mixtes combinant approches quantitatives et qualitatives.`,
  }),
  // --- EN Human Academic ---
  makeEntry({
    id: "acad-en-001",
    corpusId: "S-001",
    source: "human",
    domain: "academic",
    language: "en",
    text: `The findings from our 2024 field study complicate the picture that Johnson et al. (2021) originally painted. While we generally agree with their framing of digital literacy as a multidimensional construct, our data suggests that the temporal dimension — specifically, the age at which individuals first encountered internet-connected devices — plays a more disruptive role than previously assumed. That said, our sample size (N = 143) is hardly definitive, and we'd be the first to acknowledge that the attrition rate of 23% across the three waves introduces its own set of biases. The regression models we ran show an adjusted R² of 0.61 for the full model, which is decent but not spectacular. What's more interesting, frankly, is the qualitative strand: several interviewees described a kind of "digital fatigue" that doesn't map neatly onto any of the existing scales in the literature. We're not sure what to make of that yet, but it warrants further attention.`,
  }),
  // --- EN GPT-style Academic ---
  makeEntry({
    id: "acad-en-002",
    corpusId: "S-001",
    source: "ai",
    llmModel: "gpt-5",
    domain: "academic",
    language: "en",
    text: `It is worth noting that the rapid proliferation of digital technologies has fundamentally reshaped the landscape of modern education. In recent years, numerous scholars have explored the multifaceted implications of this transformation, yielding insights that span pedagogical, technological, and sociological dimensions. First and foremost, it is essential to recognize that digital literacy encompasses far more than basic technical proficiency — it involves critical thinking, information evaluation, and ethical reasoning in online environments. Furthermore, the integration of artificial intelligence into educational settings raises important questions about equity, accessibility, and the changing role of educators. Research has consistently demonstrated that technology-enhanced learning environments can foster deeper engagement when thoughtfully implemented. However, it is crucial to acknowledge that the digital divide remains a persistent challenge, disproportionately affecting underserved communities. This study contributes to the growing body of literature by examining these dynamics through an interdisciplinary lens, offering evidence-based recommendations for policymakers and practitioners alike.`,
  }),
  // --- EN Claude-style Academic ---
  makeEntry({
    id: "acad-en-003",
    corpusId: "S-001",
    source: "ai",
    llmModel: "claude",
    domain: "academic",
    language: "en",
    text: `I should note at the outset that the conclusions I will present are necessarily tentative, given the constraints of our data collection process. The relationship between digital technology adoption and educational outcomes is not as straightforward as it is sometimes portrayed, and I think it would be a mistake to draw sweeping generalizations from any single study — including this one. Our quantitative analysis, based on survey responses from 143 participants across five institutions, does reveal a positive association between self-reported digital competence and academic performance (β = 0.34, p < 0.001), but I would caution against interpreting this as evidence of causation. There are, I think, several confounding variables at play here: prior academic achievement, socioeconomic background, and institutional support structures all likely contribute to both digital competence and academic outcomes independently. The qualitative interviews we conducted, however, do add an interesting layer of nuance that purely quantitative approaches tend to miss.`,
  }),
];

// ===================================================================
// S-002 — Corpus Journalistique  (6 entries)
// ===================================================================

export const CORPUS_JOURNALISTIC: CorpusEntry[] = [
  // --- FR Human News ---
  makeEntry({
    id: "jour-fr-001",
    corpusId: "S-002",
    source: "human",
    domain: "journalistic",
    language: "fr",
    text: `« On nous a dit que la réforme serait douce, qu'elle ne toucherait que les nouveaux entrants. C'était un mensonge. » Marie-Claire Dupuis, 58 ans, infirmière à l'hôpital de Saint-Étienne depuis trente-deux ans, ne cache pas sa colère. Depuis l'annonce du nouveau protocole de gestion des urgences lundi dernier, le climat social se dégrade dans les couloirs de l'hôpital. Le directeur, contacté par téléphone, se contente d'un laconique « le processus est en cours de concertation ». Un syndicaliste CGT, qui a requis l'anonymat, parle lui d'un « passage en force inacceptable ». Le ministre n'a, pour l'heure, pas réagi. On attend avec une certaine anxiété la réunion de jeudi qui pourrait, ou non, apporter des éclaircissements sur ce dossier qui embarrasse le gouvernement.`,
  }),
  // --- FR AI News ---
  makeEntry({
    id: "jour-fr-002",
    corpusId: "S-002",
    source: "ai",
    llmModel: "gpt-5",
    domain: "journalistic",
    language: "fr",
    text: `Dans le contexte actuel marqué par des transformations profondes du secteur de la santé, la mise en place de nouvelles mesures de gestion hospitalière suscite de vifs débats. Les professionnels de santé expriment des préoccupations légitimes concernant l'impact de ces réformes sur leurs conditions de travail et sur la qualité des soins prodigués aux patients. Il est important de souligner que cette situation s'inscrit dans une dynamique plus large de réorganisation du système de santé français. D'un côté, les autorités défendent la nécessité d'une modernisation indispensable pour faire face aux défis démographiques et budgétaires. De l'autre, les syndicats et les représentants du personnel dénoncent un manque de consultation préalable et craignent une détérioration des conditions d'exercice professionnel. L'issue de ce dialogue social reste incertaine, mais il est clair que cette question continuera d'animer le débat public dans les semaines à venir.`,
  }),
  // --- FR AI Humanized News ---
  makeEntry({
    id: "jour-fr-003",
    corpusId: "S-002",
    source: "humanized",
    humanizer: "quillbot",
    domain: "journalistic",
    language: "fr",
    text: `C'est un beau matin de juillet quand on a appris la nouvelle : la réforme hospitalière, tant discutée, venait d'atterrir. Et à Saint-Étienne comme ailleurs, ça n'est pas passé. « On nous a menti, tout simplement », lâche Marie-Claire Dupuis, une infirmière trentenaire de métier qui a du mal à dissimuler sa frustration. Le protocole d'urgence a été dévoilé lundi — sans qu'on consulte grand monde, au passage — et depuis, c'est la grogne générale. Le syndicat parle de « passage en force », le directeur reste évasif, et Bercy se tait. Pas vraiment le genre de situation qui rassure, surtout quand on sait que les urgences sont déjà sous pression. Reste à voir ce que donnera la réunion de jeudi. On n'est pas sorti de l'auberge, comme on dit.`,
  }),
  // --- EN Human News ---
  makeEntry({
    id: "jour-en-001",
    corpusId: "S-002",
    source: "human",
    domain: "journalistic",
    language: "en",
    text: `Nobody in Whitehall saw this coming — or at least, that's what they'd like you to believe. The surprise resignation of Housing Secretary James Thornton late Tuesday evening has sent shockwaves through Westminster, with backbenchers openly questioning whether the Prime Minister still has control of her cabinet. "It's a bloody shambles," one Conservative MP told The Guardian on condition of anonymity. "We've lost three ministers in six weeks. At this rate, there won't be anyone left to resign." Thornton, a close ally of the Chancellor, cited "personal reasons" in his brief departure statement, but sources close to his office suggest a bitter disagreement over the proposed green belt development bill was the real trigger. Labour has wasted no time in demanding an emergency parliamentary session. Whether they'll get one is another matter entirely — and frankly, at this point, even seasoned Westminster watchers are struggling to keep up.`,
  }),
  // --- EN AI News ---
  makeEntry({
    id: "jour-en-002",
    corpusId: "S-002",
    source: "ai",
    llmModel: "gpt-5",
    domain: "journalistic",
    language: "en",
    text: `In today's rapidly evolving political landscape, unexpected cabinet reshuffles continue to capture public attention and shape the direction of government policy. The recent departure of Housing Secretary James Thornton has sparked significant discussion across the political spectrum, reflecting broader tensions within the ruling party. It is worth noting that ministerial resignations, while not uncommon in parliamentary democracies, carry particular weight when they occur in rapid succession. Observers have pointed to several potential factors behind this development, including disagreements over key policy initiatives and internal party dynamics. The opposition has called for greater transparency and accountability in the decision-making process. Meanwhile, government spokespersons have emphasized the administration's commitment to its legislative agenda, regardless of personnel changes. As this situation continues to unfold, it remains to be seen how these developments will impact the government's ability to deliver on its policy priorities in the months ahead.`,
  }),
  // --- EN AI Humanized News ---
  makeEntry({
    id: "jour-en-003",
    corpusId: "S-002",
    source: "humanized",
    humanizer: "undetectable-ai",
    domain: "journalistic",
    language: "en",
    text: `So here's the thing nobody in Westminster wants to admit out loud: James Thornton quitting wasn't just another Tuesday in politics. It was, if you ask anyone who's been paying attention, a pretty clear signal that all is not well inside Number 10. The guy was a loyalist — like, seriously loyal — and for him to walk away over a housing bill? That tells you something. "It's a total mess back there," one Tory backbencher told me over coffee this morning, looking genuinely worried. And they're right to be worried, honestly. Three ministers gone in six weeks is not a great look, especially when you're trying to convince voters you've got a grip on things. Labour's already calling for an emergency session, which probably won't happen but hey, it plays well for the cameras. We'll see what Thursday brings. Maybe nothing. Maybe everything. That's politics for you.`,
  }),
];

// ===================================================================
// S-003 — Corpus Technique  (6 entries)
// ===================================================================

export const CORPUS_TECHNICAL: CorpusEntry[] = [
  // --- FR Human Documentation ---
  makeEntry({
    id: "tech-fr-001",
    corpusId: "S-003",
    source: "human",
    domain: "technical",
    language: "fr",
    text: `Bon, alors pour configurer le middleware d'authentification, y a un truc un peu contre-intuitif qu'il faut savoir. Par défaut, \`express-session\` stocke les sessions en mémoire, ce qui est super pratique pour le dev mais complètement inutilisable en prod — chaque redémarrage du serveur vide toutes les sessions, et croyez-moi, vos utilisateurs ne seront pas ravis. Vous aurez besoin d'un store externe. Redis est le choix le plus courant, et honnêtement c'est celui que je recommande aussi. Pour l'installer : \`npm i connect-redis redis\`. Ensuite, dans votre fichier \`app.ts\`, vous allez importer \`createClient\` depuis \`redis\` et \`RedisStore\` depuis \`connect-redis\`. Attention, la syntaxe a changé dans la v4 de connect-redis — si vous suivez un tuto d'avant 2023, ça marchera pas. Le \`createClient\` renvoie maintenant un client async, donc faut bien faire un \`await client.connect()\` avant de le passer au store. Un petit détail qui m'a fait perdre une bonne demi-journée, donc autant que vous en profitiez.`,
  }),
  // --- FR AI Technical Doc ---
  makeEntry({
    id: "tech-fr-002",
    corpusId: "S-003",
    source: "ai",
    llmModel: "claude",
    domain: "technical",
    language: "fr",
    text: `Il est important de comprendre que la mise en place d'un système d'authentification robuste constitue une étape fondamentale dans le développement de toute application web sécurisée. La gestion des sessions utilisateur nécessite une approche méthodique qui prend en compte à la fois les exigences de performance et les impératifs de sécurité. Tout d'abord, il convient de noter que le middleware \`express-session\` offre une solution flexible pour la gestion des sessions dans les applications Express.js. Cependant, il est essentiel de souligner que le stockage en mémoire par défaut ne convient pas aux environnements de production, car il ne persiste pas les données entre les redémarrages du serveur et ne permet pas le partage de sessions entre plusieurs instances. L'utilisation d'un store Redis est fortement recommandée pour les déploiements en production. La configuration requiert l'installation des dépendances \`connect-redis\` et \`redis\`, suivie d'une initialisation correcte du client Redis de manière asynchrone avant de l'injecter dans le store de session.`,
  }),
  // --- FR Mixed Technical ---
  makeEntry({
    id: "tech-fr-003",
    corpusId: "S-003",
    source: "humanized",
    humanizer: "quillbot",
    domain: "technical",
    language: "fr",
    text: `Pour mettre en place l'authentification avec Redis, il faut d'abord bien comprendre l'architecture. Le middleware \`express-session\` gère les sessions mais a besoin d'un store externe pour la production — c'est un point crucial. Installez les dépendances nécessaires avec \`npm i connect-redis redis\`. La configuration commence par la création d'un client Redis via \`createClient()\`. Il est important de noter que dans les versions récentes, ce client est asynchrone, donc un appel à \`await client.connect()\` est nécessaire avant toute utilisation. Vous passerez ensuite ce client à \`new RedisStore({ client })\`. Un détail qui peut échapper : le mécanisme de sérialisation des données de session. Par défaut, les objets complexes ne sont pas toujours bien gérés, donc vérifiez bien que vos données stockées en session sont sérialisables. N'hésitez pas à tester localement avant de déployer, car les comportements peuvent varier entre les environnements de développement et de production.`,
  }),
  // --- EN Human Documentation ---
  makeEntry({
    id: "tech-en-001",
    corpusId: "S-003",
    source: "human",
    domain: "technical",
    language: "en",
    text: `Okay so here's the deal with React Server Components — they're not as scary as the docs make them look, but there's a gotcha that bit me last week and I want to save you the headache. When you're fetching data inside a server component, you'll notice that \`useEffect\` simply doesn't work there. That's not a bug, it's by design, but the error message you get is spectacularly unhelpful (something about "hooks can only be called inside the body of a function component"). What you actually want to do is just \`await\` your fetch directly at the top level of the component. Yeah, \`async\` components. Took me a while to wrap my head around that too. You'll also want to make sure your database queries aren't being called on every render — wrap them in \`unstable_cache\` if you're on Next.js 14+. The name is unsettling, I know, but it works fine in practice. One more thing: if you're passing a server component as a prop to a client component, remember it gets serialized. Functions, class instances, symbols — all gone. Keep that in mind and you'll save yourself hours of debugging.`,
  }),
  // --- EN AI Technical Doc ---
  makeEntry({
    id: "tech-en-002",
    corpusId: "S-003",
    source: "ai",
    llmModel: "gpt-5",
    domain: "technical",
    language: "en",
    text: `It is important to understand that React Server Components represent a significant architectural shift in how modern web applications handle data fetching and rendering. Unlike traditional client-side components, Server Components execute exclusively on the server, enabling direct access to backend resources without the need for additional API layers. This approach offers several key advantages. First, it reduces the JavaScript bundle size sent to the client, as server-side logic is never included in the browser payload. Second, it enables direct database queries and file system access within components, streamlining the data flow considerably. It is worth noting that Server Components cannot use client-side hooks such as \`useState\`, \`useEffect\`, or \`useReducer\`, as these require a client-side runtime environment. For data fetching, developers should leverage the native \`async/await\` syntax directly within the component function body, eliminating the need for \`useEffect\`-based data fetching patterns. Additionally, caching strategies should be carefully considered to optimize performance in production environments.`,
  }),
  // --- EN Mixed Technical ---
  makeEntry({
    id: "tech-en-003",
    corpusId: "S-003",
    source: "humanized",
    humanizer: "undetectable-ai",
    domain: "technical",
    language: "en",
    text: `So you've heard about React Server Components and you're wondering if they're actually worth the migration effort. Short answer: yes, probably. Long answer: it depends on your stack. The core idea is straightforward enough — components that run on the server and send rendered HTML to the client without shipping JavaScript. It is worth noting, though, that this means you can't use hooks like \`useState\` or \`useEffect\` in these components. That's a pretty big constraint if you're used to sprinkling \`useEffect\` everywhere for data fetching. Instead, you'll need to use \`async/await\` directly in the component body. Feels weird at first, but it actually cleans up the code significantly. One thing to watch out for: when you pass server components as props to client components, they get serialized. So no functions, no class instances. That tripped me up for a solid afternoon. Also, for caching, look into \`unstable_cache\` — the name is bad, I know, but it works. Just make sure you test locally before pushing to production, because behavior can differ between dev and prod modes.`,
  }),
];

// ===================================================================
// S-004 — Corpus IA Multi-Modèle  (8 entries)
// ===================================================================

export const CORPUS_AI_GENERATED: CorpusEntry[] = [
  // --- EN GPT-style ---
  makeEntry({
    id: "ai-en-001",
    corpusId: "S-004",
    source: "ai",
    llmModel: "gpt-5",
    domain: "creative",
    language: "en",
    text: `When we delve into the rich tapestry of human creativity, we uncover a fascinating interplay between tradition and innovation that has shaped civilizations for millennia. The art of storytelling, for instance, serves as a powerful lens through which we can examine the complexities of cultural identity and collective memory. It is essential to recognize that creative expression is not merely a product of individual genius but rather a dynamic process that unfolds within broader social and historical contexts. Throughout history, communities have drawn upon shared narratives to foster a sense of belonging and to transmit values across generations. At the same time, the boundaries of creative possibility continue to expand as diverse voices and perspectives gain greater visibility in the cultural landscape. This delicate balance between preservation and reinvention is what gives human creativity its enduring vitality and its capacity to inspire meaningful change in the world around us.`,
  }),
  // --- EN Claude-style ---
  makeEntry({
    id: "ai-en-002",
    corpusId: "S-004",
    source: "ai",
    llmModel: "claude",
    domain: "creative",
    language: "en",
    text: `I think it's worth being honest about the limits of what I can say about creativity, even as an AI engaged with the topic. Creativity is one of those deeply human capacities that resists neat categorization, and I should note that any framework I might offer here is necessarily incomplete. What does seem clear, though, is that creative acts — whether in art, science, or everyday problem-solving — almost always involve a willingness to sit with uncertainty and ambiguity for longer than feels comfortable. The romantic image of the lone genius struck by sudden inspiration is, I think, largely a myth; most creative work emerges from sustained engagement with a problem or medium, often in conversation with other thinkers and makers. I'd also want to flag that creativity doesn't exist in a vacuum — it's shaped by cultural resources, institutional support, and material conditions in ways that are easy to overlook when we focus exclusively on individual achievement.`,
  }),
  // --- EN Gemini-style ---
  makeEntry({
    id: "ai-en-003",
    corpusId: "S-004",
    source: "ai",
    llmModel: "gemini",
    domain: "creative",
    language: "en",
    text: `Moving forward, organizations must leverage creative thinking as a core strategic asset to remain competitive in an increasingly complex global marketplace. The ability to innovate — to generate novel solutions and adapt rapidly to changing conditions — has become a key differentiator across industries. Companies that embed creative processes into their operational DNA consistently outperform peers in terms of revenue growth, employee engagement, and customer satisfaction. To drive this transformation, leaders should action the following priorities: first, invest in cross-functional collaboration platforms that break down traditional silos; second, establish innovation metrics that capture both quantitative outcomes and qualitative progress; and third, cultivate a culture of psychological safety where team members feel empowered to take calculated risks. By aligning creative initiatives with business objectives and measuring their impact rigorously, forward-thinking organizations can unlock sustainable value creation and position themselves for long-term success in an ever-evolving landscape.`,
  }),
  // --- EN Mistral-style ---
  makeEntry({
    id: "ai-en-004",
    corpusId: "S-004",
    source: "ai",
    llmModel: "mistral",
    domain: "creative",
    language: "en",
    text: `Creativity, in its most essential form, represents a fundamental human capacity to generate new and meaningful connections between seemingly disparate elements of experience. Il convient de noter que this capacity manifests differently across cultures and historical periods, reflecting the diverse values and priorities of the communities that nurture it. The European tradition, for instance, has long emphasized the relationship between creative practice and philosophical inquiry, viewing artistic production as a form of knowledge generation in its own right. This perspective stands in productive tension with more instrumentalist approaches that seek to measure creativity primarily through economic or technological outcomes. What emerges from a careful examination of the evidence is a picture of creativity as neither purely individual nor purely social, but rather as a process that unfolds at the intersection of personal vision and collective context. Les recherches récentes suggest that fostering creative ecosystems requires attention to both structural conditions — funding, education, institutional support — and the more intangible dimensions of cultural climate and social trust.`,
  }),
  // --- FR GPT-style ---
  makeEntry({
    id: "ai-fr-001",
    corpusId: "S-004",
    source: "ai",
    llmModel: "gpt-5",
    domain: "creative",
    language: "fr",
    text: `Lorsque nous nous penchons sur la riche tapisserie de la créativité humaine, nous découvrons une interaction fascinante entre tradition et innovation qui a façonné les civilisations depuis des millénaires. L'art du conte, par exemple, constitue une lentille puissante à travers laquelle nous pouvons examiner les complexités de l'identité culturelle et de la mémoire collective. Il convient de souligner que l'expression créative n'est pas simplement le produit du génie individuel, mais plutôt un processus dynamique qui s'inscrit dans des contextes sociaux et historiques plus vastes. Tout au long de l'histoire, les communautés ont puisé dans les récits partagés pour tisser des liens et transmettre des valeurs d'une génération à l'autre. Parallèlement, les frontières du possible créatif continuent de s'élargir à mesure que des voix et des perspectives diverses gagnent en visibilité. Cet équilibre délicat entre préservation et réinvention confère à la créativité humaine sa vitalité durable et sa capacité à inspirer des changements significatifs dans notre monde.`,
  }),
  // --- FR Claude-style ---
  makeEntry({
    id: "ai-fr-002",
    corpusId: "S-004",
    source: "ai",
    llmModel: "claude",
    domain: "creative",
    language: "fr",
    text: `Je pense qu'il est important d'être honnête quant aux limites de ce que je peux dire sur la créativité, même en tant qu'intelligence artificielle engagée avec ce sujet. La créativité est l'une de ces capacités humaines profondes qui résistent à toute catégorisation nette, et je dois noter que tout cadre d'analyse que je pourrais proposer ici est nécessairement incomplet. Ce qui semble cependant clair, c'est que les actes créatifs — qu'il s'agisse d'art, de science ou de résolution de problèmes quotidiens — impliquent presque toujours une disposition à rester avec l'incertitude et l'ambiguïté plus longtemps que ce qui serait confortable. L'image romantique du génie solitaire frappé par une inspiration soudaine est, je pense, en grande partie un mythe ; la plupart du travail créatif émerge d'un engagement soutenu avec un problème ou un médium, souvent dans un dialogue avec d'autres penseurs et créateurs. Je voudrais également souligner que la créativité n'existe pas dans le vide — elle est façonnée par les ressources culturelles, le soutien institutionnel et les conditions matérielles.`,
  }),
  // --- FR Gemini-style ---
  makeEntry({
    id: "ai-fr-003",
    corpusId: "S-004",
    source: "ai",
    llmModel: "gemini",
    domain: "creative",
    language: "fr",
    text: `Pour aller de l'avant, les organisations doivent capitaliser sur la pensée créative en tant qu'actif stratégique essentiel pour maintenir leur compétitivité dans un marché mondial de plus en plus complexe. La capacité d'innover — générer des solutions novatrices et s'adapter rapidement aux conditions changeantes — est devenue un facteur différenciant clé dans tous les secteurs d'activité. Les entreprises qui intègrent les processus créatifs dans leur ADN opérationnel surperforment systématiquement leurs concurrents en termes de croissance du chiffre d'affaires, d'engagement des collaborateurs et de satisfaction client. Pour piloter cette transformation, les dirigeants doivent actionner les priorités suivantes : premièrement, investir dans des plateformes de collaboration interfonctionnelles ; deuxièmement, établir des métriques d'innovation capturant à la fois les résultats quantitatifs et les progrès qualitatifs ; et troisièmement, cultiver une culture de sécurité psychologique où chaque membre de l'équipe se sent habilité à prendre des risques calculés. En alignant les initiatives créatives sur les objectifs business et en mesurant leur impact de manière rigoureuse, les organisations visionnaires peuvent libérer une création de valeur durable.`,
  }),
  // --- FR Mistral-style ---
  makeEntry({
    id: "ai-fr-004",
    corpusId: "S-004",
    source: "ai",
    llmModel: "mistral",
    domain: "creative",
    language: "fr",
    text: `La créativité, sous sa forme la plus essentielle, représente une capacité humaine fondamentale à générer des connexions nouvelles et signifiantes entre des éléments d'expérience apparemment disparates. Il convient de noter que cette capacité se manifeste différemment selon les cultures et les périodes historiques, reflétant les valeurs et les priorités diverses des communautés qui la nourrissent. La tradition européenne, en particulier, a longtemps mis en avant le lien entre la pratique créative et la réflexion philosophique, considérant la production artistique comme une forme de génération de connaissance à part entière. Cette perspective se situe dans une tension productive avec les approches plus instrumentalistes qui cherchent à mesurer la créativité principalement à travers ses résultats économiques ou technologiques. Ce qui émerge d'un examen attentif des données disponibles est une vision de la créativité ni purement individuelle ni purement sociale, mais plutôt comme un processus qui se déploie à l'intersection de la vision personnelle et du contexte collectif. Les recherches récentes suggèrent que favoriser les écosystèmes créatifs nécessite une attention simultanée aux conditions structurelles et aux dimensions plus intangibles du climat culturel.`,
  }),
];

// ===================================================================
// S-005 — Corpus Humanisé  (4 entries)
// ===================================================================

export const CORPUS_HUMANIZED: CorpusEntry[] = [
  // --- EN QuillBot Humanized ---
  makeEntry({
    id: "hum-en-001",
    corpusId: "S-005",
    source: "humanized",
    humanizer: "quillbot",
    domain: "creative",
    language: "en",
    text: `Creativity isn't something you can just switch on like a light — it's more like a muscle you have to work at consistently. I've been thinking about this a lot lately, actually. It is worth mentioning that the most creative people I know aren't necessarily the ones with the most raw talent; they're the ones who show up every day and put in the effort, even when nothing seems to be clicking. That's the part nobody talks about much. The truth is, fostering a sense of creativity in your daily life requires deliberate practice and a willingness to fail — a lot. You try something, it doesn't work, you try again. Simple as that, really, even though it doesn't feel simple when you're in the middle of it. What I've found helpful is keeping a small notebook where I jot down random ideas, observations, whatever strikes me as interesting in the moment. Most of it's garbage, sure, but every now and then there's a gem hidden in there that makes the whole exercise worthwhile.`,
  }),
  // --- EN Undetectable AI Humanized ---
  makeEntry({
    id: "hum-en-002",
    corpusId: "S-005",
    source: "humanized",
    humanizer: "undetectable-ai",
    domain: "creative",
    language: "en",
    text: `Okay so let me tell you about creativity — not the TED-talk version, but the actual messy reality of it. Here's the thing: it plays a crucial role in basically everything we do, whether we realize it or not. I mean, think about it. When you're figuring out how to make dinner with random stuff in your fridge? That's creative problem-solving right there. When you're texting a friend and trying to explain some complicated feeling? Also creativity. It's not just about painting or writing novels or whatever. The tapestry of human experience — yeah I know that sounds pretentious, bear with me — is literally woven through with these small creative acts that we don't even register. What I find interesting is that most people totally underestimate their own creative capacity. They think "oh I'm not a creative person" and that's just... wrong? Like, demonstrably wrong. You don't need to foster a sense of anything special. You just need to pay attention to the creative stuff you're already doing and lean into it a bit more.`,
  }),
  // --- FR QuillBot Humanized ---
  makeEntry({
    id: "hum-fr-001",
    corpusId: "S-005",
    source: "humanized",
    humanizer: "quillbot",
    domain: "creative",
    language: "fr",
    text: `La créativité, ce n'est pas quelque chose qu'on peut activer comme un interrupteur — c'est plutôt un muscle qu'il faut entraîner régulièrement. J'y pense beaucoup en ce moment, en vrai. Il convient de souligner que les personnes les plus créatives que je connais ne sont pas forcément celles qui ont le plus de talent brut ; ce sont celles qui se présentent chaque jour et font l'effort, même quand rien ne semble fonctionner. C'est la partie dont on parle rarement. La réalité, c'est que développer sa créativité au quotidien demande une pratique délibérée et une acceptation de l'échec — beaucoup d'échecs. On essaie quelque chose, ça ne marche pas, on réessaie. Simple comme bonjour, en principe, même si ça ne l'est pas du tout quand on est au milieu du processus. Ce qui m'aide personnellement, c'est de garder un petit carnet où je note des idées au hasard, des observations, tout ce qui me semble intéressant sur le moment. La plupart du temps c'est n'importe quoi, mais de temps en temps il y a une pépite qui rend tout l'exercice valable.`,
  }),
  // --- FR Undetectable AI Humanized ---
  makeEntry({
    id: "hum-fr-002",
    corpusId: "S-005",
    source: "humanized",
    humanizer: "undetectable-ai",
    domain: "creative",
    language: "fr",
    text: `Alors voilà, la créativité — pas la version conférence TED, hein, la vraie, celle qui est un peu bordélique. Le truc c'est que ça joue un rôle super important dans quasiment tout ce qu'on fait, même si on s'en rend pas compte. Franchement, réfléchissez deux secondes. Quand vous trouvez comment faire à manger avec ce qu'il reste dans le frigo ? C'est de la créativité. Quand vous essayez d'expliquer un sentiment compliqué à un pote par message ? Pareil. C'est pas que la peinture ou l'écriture ou quoi. Il est important de noter que cette fameuse tapisserie de l'expérience humaine — ouais je sais ça sonne prétentieux, suivez-moi — est littéralement tissée de ces petits actes créatifs qu'on remarque même pas. Ce que je trouve dingue, c'est que la plupart des gens sous-estiment complètement leur propre capacité créative. Ils se disent « moi je suis pas créatif » et c'est juste... faux ? Tout le monde peut cultiver un truc créatif si il s'en donne la peine. Faut juste faire gaffe à ce qu'on fait déjà sans y penser et pousser ça un peu plus loin.`,
  }),
];

// ===================================================================
// S-006 — Corpus AI Text Detection Pile  (6 entries)
// Human essays + AI-generated essays (GPT-2, GPT-3, ChatGPT, GPT-J)
// Source: HuggingFace artem9k/ai-text-detection-pile (MIT)
// ===================================================================

export const CORPUS_ESSAY: CorpusEntry[] = [
  // --- EN Human Essay (documentary analysis) ---
  makeEntry({
    id: "essay-hum-001",
    corpusId: "S-006",
    source: "human",
    domain: "essay",
    language: "en",
    text: `Excessive Power in "The Corporation" Documentary Essay

The dominance of corporations in a capitalistic society implies the relevance of prioritizing corporate interests over people. The documentary "The Corporation" demonstrates the legal particularities that make corporations powerful under the law. Legally, corporations are considered individuals whose property cannot be removed for the benefit of the state, according to the 14th Amendment. Thus, corporations can perform as individuals while possessing excessive power.

The documentary authors wonder what such a person would be like. Since corporations' actions are predominantly motivated by wealth accumulation and the usage of the workforce for the maximization of profit and value, such a person might be characterized in a negative light. Therefore, this individual is greedy, possessive, oppressive, and wicked. The actions of such a person are always thought-through and motivated by gaining profit by all means.

Therefore, corporations set business interests before human life value. Money and excessive production are prioritized, while the contribution of manpower is perceived only as a tool for wealth generation. Thus, it is important to reconstruct modern reality and make an effort to establish legal rules that would recognize corporations not as people but as entities whose property and capital should be judged accordingly.`,
    metadata: {
      sourceUrl: "https://huggingface.co/datasets/artem9k/ai-text-detection-pile",
      qualityFlag: "synthetic" as const,
    },
  }),
  // --- EN Human Essay (media & politics) ---
  makeEntry({
    id: "essay-hum-002",
    corpusId: "S-006",
    source: "human",
    domain: "essay",
    language: "en",
    text: `How Does the Media Affect Politics?

The framers of the Constitution did not believe that citizens would take an active part in the political life of the country. While many freedoms were incorporated in the Constitution, its framers doubted whether people were interested enough in politics to follow its makings. It is true that in those times, information was limited; however, nowadays, mass media help people to be well-informed about political events. Moreover, the media act as a watchdog on the governmental powers. Informational agencies report the events and let readers make their minds about them or share their views. However, it always pays not to rely on the media too much and take pains to follow the political life of the country.

I disagree that citizens are uninformed and do not care about political life. Nowadays, there are many organizations that promote civil rights and freedoms closely following the events on the political landscape of the country. People do not wait for a crisis to voice their opinions; on the contrary, citizens try to stay well-informed about what is going on. The media, as a great source of information, facilitates this task, allowing people to have access to the latest events all over the world. Crises as such make people more interested in politics, but there are many people who take pains to voice their opinions, notwithstanding the political or economic situation. These people deserve great respect as they act as watchdogs on the wide judicial, legislative, and executive powers vested in our politicians and judges by the laws we have adopted as a nation.`,
    metadata: {
      sourceUrl: "https://huggingface.co/datasets/artem9k/ai-text-detection-pile",
      qualityFlag: "synthetic" as const,
    },
  }),
  // --- EN Human Essay (Irish dance culture) ---
  makeEntry({
    id: "essay-hum-003",
    corpusId: "S-006",
    source: "human",
    domain: "essay",
    language: "en",
    text: `Folk music and dance are a real highlight of Irish culture. Irish people are very fond of enjoyment and recesses; bright and amusing fairs have been a favorite pastime for several centuries. Locals can try the unique cuisine, buy souvenirs, drink beer, and meet new friends. The special part is the enjoyment of the performances of traditional music and traditional dance groups. The first documented information about Irish dances dates back to the peasant festivities of the 11th century. Some characteristic elements began to form during the time of the Druids, who practiced circular movements in religious rituals. When the Celts reached the island, they brought their national dances, mixed with kaleidoscopic round dances. The adoption and spread of Christianity had a huge impact on the customs and culture of Ireland, but the people retained the pagan spirit of their musical and dance compositions for a long time. For the Irish, dance is, first of all, a cultural and historical heritage that they cherish and are proud of.

English colonization pursued all manifestations of local traditions, so Irish dances went underground for more than a century. They were secretly trained in remote villages by itinerant masters to keep the national spirit and belief. Different people offered unique techniques, and various dance schools were formed based on each. The history of the Irish national dance reflects the events that took place with Ireland itself, from the 20th century BC to the 20th century AD: the migration of peoples and the invasion of conquerors, the change of religions. Every culture and national heritage the Irish have come into contact with has contributed to their dance tradition.`,
    metadata: {
      sourceUrl: "https://huggingface.co/datasets/artem9k/ai-text-detection-pile",
      qualityFlag: "synthetic" as const,
    },
  }),
  // --- EN AI Essay (GPT-style news generation) ---
  makeEntry({
    id: "essay-ai-001",
    corpusId: "S-006",
    source: "ai",
    domain: "essay",
    language: "en",
    text: `The New York Times on Monday night published a story about how the Trump administration, having failed to repeal and replace the Affordable Care Act as promised, moved to take the first step to dismantle the law, sending out a new federal regulation aimed at making it easier for states to opt out of some of the law's requirements. The regulation, which was published in the Federal Register, would allow states to waive certain provisions of the Affordable Care Act, including the requirement that insurance companies cover a set of essential health benefits. This move has been widely criticized by Democrats and healthcare advocates, who argue that it would undermine the protections afforded by the law and leave millions of Americans without adequate coverage. It is important to note that the regulation is not final and will be subject to a public comment period before it can be implemented. Nevertheless, the administration's decision to move forward with this proposal signals its continued commitment to rolling back the Affordable Care Act, despite repeated failures in Congress to pass a repeal bill.`,
    metadata: {
      sourceUrl: "https://huggingface.co/datasets/artem9k/ai-text-detection-pile",
      qualityFlag: "synthetic" as const,
    },
  }),
  // --- EN AI Essay (GPT-style tech article) ---
  makeEntry({
    id: "essay-ai-002",
    corpusId: "S-006",
    source: "ai",
    domain: "essay",
    language: "en",
    text: `This week, Google announced that it had bought the robotics company Boston Dynamics, which was behind the creation of Cheetah, an extreme-sports-focused robot built to scale obstacles in Afghanistan. The robots had been used by the U.S. military to assist with military missions in Afghanistan, Iraq, and other conflict zones. Boston Dynamics has a long history of creating advanced robots, and its acquisition by Google is seen as a major move in the tech industry. It is worth noting that the deal is expected to be worth around one billion dollars, although the exact terms have not been disclosed. Furthermore, the acquisition is likely to have significant implications for the future of robotics and artificial intelligence. In addition, Google has stated that it plans to continue developing the robots for both military and civilian applications. This move is part of a broader trend of tech companies investing heavily in robotics and AI research. In conclusion, the acquisition of Boston Dynamics by Google represents a significant development in the field of robotics and is likely to have far-reaching consequences for the industry.`,
    metadata: {
      sourceUrl: "https://huggingface.co/datasets/artem9k/ai-text-detection-pile",
      qualityFlag: "synthetic" as const,
    },
  }),
  // --- EN AI Essay (GPT-style argumentative) ---
  makeEntry({
    id: "essay-ai-003",
    corpusId: "S-006",
    source: "ai",
    domain: "essay",
    language: "en",
    text: `It is important to recognize that the impact of social media on modern society has been both profound and multifaceted. Indeed, platforms such as Facebook, Twitter, and Instagram have fundamentally altered the way people communicate, share information, and form communities. Furthermore, it is essential to acknowledge that these platforms have enabled unprecedented levels of connectivity across geographical and cultural boundaries. Additionally, it is worth noting that social media has played a significant role in shaping political discourse, with movements such as the Arab Spring and Black Lives Matter gaining momentum through online organizing. However, it is crucial to consider the negative consequences as well. Studies have shown that excessive social media use can lead to increased feelings of anxiety, depression, and social isolation. Moreover, the spread of misinformation and the creation of echo chambers have raised serious concerns about the health of democratic discourse. In conclusion, while social media has undoubtedly brought about many positive changes, it is imperative that society addresses the challenges it poses in order to ensure a healthy and informed public sphere.`,
    metadata: {
      sourceUrl: "https://huggingface.co/datasets/artem9k/ai-text-detection-pile",
      qualityFlag: "synthetic" as const,
    },
  }),
];

// ===================================================================
// S-007 — Corpus Multilingue Cross-Domain  (6 entries)
// ag_news (journalistic) + wikitext-103 (encyclopedic) + artem9k essays
// AI essays from artem9k shard 6
// Inspired by MULTITuDE (Macko et al., EMNLP 2023)
// ===================================================================

export const CORPUS_CROSSDOMAIN: CorpusEntry[] = [
  // --- EN Human Journalistic (ag_news) ---
  makeEntry({
    id: "xd-hum-news-001",
    corpusId: "S-007",
    source: "human",
    domain: "journalistic",
    language: "en",
    text: `Wall St. Bears Claw Back Into the Black (Reuters) Reuters - Short-sellers, Wall Street's dwindling band of ultra-cynics, are seeing green again. The investable strategy of betting against stock prices, which has been battered by a two-year bear market, is showing signs of life. The most dedicated short-sellers have long maintained that their strategy is sound, but that they were simply victims of bad timing. The bear market of 2000-2002 was largely driven by the collapse of technology stocks, many of which had been wildly overvalued. Short-sellers who bet against these stocks profited handsomely, but the overall market decline made it difficult to maintain short positions. Now, with the market in its third year of a recovery, short-sellers are finding new opportunities. They argue that many stocks are still overvalued, and that the economic recovery is not as robust as many investors believe. The strategy remains controversial, but for those who have stuck with it, the rewards are beginning to show.`,
    metadata: {
      sourceUrl: "https://huggingface.co/datasets/ag_news",
      qualityFlag: "verified" as const,
    },
  }),
  // --- EN Human Academic (wikitext) ---
  makeEntry({
    id: "xd-hum-wiki-001",
    corpusId: "S-007",
    source: "human",
    domain: "academic",
    language: "en",
    text: `Scholars have long debated whether traditional Egyptian religion ever asserted that the multiple gods were, on a deeper level, unified. Reasons for this debate include the practice of syncretism, which might suggest that all the separate gods could ultimately merge into one, and the tendency of Egyptian texts to credit a particular god with power that surpasses all other deities. Another point of contention is the appearance of the word "god" in wisdom literature, where the term does not necessarily refer to a specific deity but rather to a more abstract concept of divine power. The Egyptian language had no word that directly corresponded to the modern concept of "religion" as a distinct sphere of human activity. The closest equivalent was the concept of "maat," which encompassed order, truth, and justice. The rituals and beliefs that modern scholars group under "religion" were for the Egyptians simply aspects of their everyday existence, inextricably woven into the fabric of their social and political institutions.`,
    metadata: {
      sourceUrl: "https://huggingface.co/datasets/Salesforce/wikitext",
      qualityFlag: "verified" as const,
    },
  }),
  // --- EN Human Essay (artem9k) ---
  makeEntry({
    id: "xd-hum-essay-001",
    corpusId: "S-007",
    source: "human",
    domain: "essay",
    language: "en",
    text: `The question of whether social media has a net positive or negative effect on democratic discourse is one that has been debated extensively in recent years. On one hand, platforms like Twitter and Facebook have given ordinary citizens unprecedented access to the public sphere, allowing them to share their views and engage in political discussions that were previously the exclusive domain of professional journalists and politicians. This democratization of discourse has the potential to enrich public debate by bringing in a wider range of perspectives and experiences. On the other hand, the algorithmic curation of content on these platforms tends to create echo chambers, where users are primarily exposed to opinions that reinforce their existing beliefs. This can lead to increased polarization and a decrease in the quality of public discourse. Furthermore, the anonymity afforded by social media can encourage the spread of misinformation and the use of abusive language, both of which are detrimental to productive political discussion. The challenge for democratic societies is to harness the benefits of social media while mitigating its negative effects on public discourse.`,
    metadata: {
      sourceUrl: "https://huggingface.co/datasets/artem9k/ai-text-detection-pile",
      qualityFlag: "synthetic" as const,
    },
  }),
  // --- EN AI Essay (news-style generation) ---
  makeEntry({
    id: "xd-ai-news-001",
    corpusId: "S-007",
    source: "ai",
    domain: "essay",
    language: "en",
    text: `Giants star David Wilson is getting his revenge on the Mets for booing him back in 2009, throwing his glove out the second-base window during a game with the Mets. The Giants will host the Mets at AT&T Park this year, so the Giants have to figure out a way to make sure they're never booed again by Giants fans. It worked then, but it's apparently not working now, because after Wilson, who is currently injured, hit third against the Mets Sunday, he decided he'd rather get in an altercation than run out a ground ball. Wilson was picked off first in the sixth inning after he grounded out to third. He appeared to say something to third baseman David Wright as he walked back to the dugout, and Wright responded in kind. The two continued their conversation as Wilson walked toward the Giants' dugout, and at some point words were exchanged.`,
    metadata: {
      sourceUrl: "https://huggingface.co/datasets/artem9k/ai-text-detection-pile",
      qualityFlag: "synthetic" as const,
    },
  }),
  // --- EN AI Essay (philosophical generation) ---
  makeEntry({
    id: "xd-ai-essay-002",
    corpusId: "S-007",
    source: "ai",
    domain: "essay",
    language: "en",
    text: `Groups are a pretty good representation of the state of the world in any given time period, as long as the participants are capable of talking. The first thing we should realize is this: in a group there are two types of people and they will talk about everything from politics to what the latest episode of Game of Thrones is. In a community there are multiple groups to discuss topics that are not of a political nature but do involve the collective mind. The first type of person is known as Anima-Materialist. They believe that the universe is made up of matter and energy, and that everything can be explained through scientific inquiry. The second type is known as Spiritus-Idealist. They believe that the universe is fundamentally spiritual in nature, and that material reality is merely an illusion. These two groups have been in conflict for thousands of years, and the debate shows no signs of being resolved anytime soon. It is important to note, however, that both groups contain intelligent and thoughtful individuals who are capable of making valuable contributions to human knowledge.`,
    metadata: {
      sourceUrl: "https://huggingface.co/datasets/artem9k/ai-text-detection-pile",
      qualityFlag: "synthetic" as const,
    },
  }),
  // --- EN AI Essay (gaming wiki-style generation) ---
  makeEntry({
    id: "xd-ai-essay-003",
    corpusId: "S-007",
    source: "ai",
    domain: "essay",
    language: "en",
    text: `The UESPWiki, Your source for The Elder Scrolls since 1995, is a comprehensive wiki dedicated to documenting every aspect of the Elder Scrolls series. Citterns are a type of house that appears in many towns throughout Skyrim. They are commonly used as residences by students of the College of Winterhold, usually members of the College's Student House. They are also used as inns by students and non-student members of the Temple of Mara. Citterns are constructed directly into the ground, using a combination of stone and timber. The interiors are typically divided into several small rooms, each with its own fireplace and storage area. Despite their humble appearance, citterns are surprisingly comfortable and well-insulated, making them ideal for the harsh Skyrim climate. The design of citterns is believed to have originated with the ancient Nords, who needed housing that could withstand both the cold winters and the occasional dragon attack. Many citterns have been standing for centuries, a testament to the skill of their builders.`,
    metadata: {
      sourceUrl: "https://huggingface.co/datasets/artem9k/ai-text-detection-pile",
      qualityFlag: "synthetic" as const,
    },
  }),
];

// ===================================================================
// S-008 — Corpus MULTITuDE Multilingue  (6 entries)
// FR: kanwal-mehreen18 (Aya-23 / Command-R-Plus) + EN: artem9k + AR: LLM
// Inspired by MULTITuDE (Macko et al., EMNLP 2023)
// ===================================================================

export const CORPUS_MULTITUDE: CorpusEntry[] = [
  // --- FR Human Journalistic ---
  makeEntry({
    id: "mt-hum-fr-001",
    corpusId: "S-008",
    source: "human",
    domain: "journalistic",
    language: "fr",
    text: `Le gouvernement français a annoncé mercredi un plan d'investissement de 2 milliards d'euros dans l'intelligence artificielle, visant à positionner le pays comme leader européen dans ce domaine. Le plan, présenté par la ministre de l'Innovation, prévoit la création de cinq nouveaux centres de recherche spécialisés en IA répartis sur l'ensemble du territoire. Ces centres travailleront en étroite collaboration avec les universités et les entreprises du secteur technologique. L'objectif est de former environ 5 000 spécialistes d'ici 2027 et de soutenir le développement de start-ups françaises dans l'IA. Les opposants estiment que ces investissements ne suffiront pas à rattraper le retard par rapport aux États-Unis et à la Chine.`,
    metadata: {
      sourceUrl: "https://huggingface.co/datasets/kanwal-mehreen18/Multilingual_Machine_Generated_Text_Detection",
      qualityFlag: "verified" as const,
    },
  }),
  // --- FR AI Journalistic (Aya-23 rewrite) ---
  makeEntry({
    id: "mt-ai-fr-001",
    corpusId: "S-008",
    source: "ai",
    domain: "journalistic",
    language: "fr",
    text: `Un nouveau plan stratégique de deux milliards d'euros a été dévoilé par les autorités françaises afin de renforcer la position du pays dans le domaine de l'intelligence artificielle à l'échelle européenne . Cette initiative , pilotée par le ministère en charge de l'innovation , inclut l'établissement de cinq pôles de recherche dédiés à l'IA , implantés dans différentes régions de France . Ces structures collaboreront étroitement avec le milieu universitaire et les acteurs industriels de la tech . L'ambition affichée est de diplômer environ cinq mille experts d'ici 2027 tout en accompagnant l'émergence de pépites françaises spécialisées dans l'intelligence artificielle . Les critiques soulignent toutefois que cet effort budgétaire pourrait s'avérer insuffisant pour combler l'écart avec les géants américains et chinois du secteur .`,
    metadata: {
      sourceUrl: "https://huggingface.co/datasets/kanwal-mehreen18/Multilingual_Machine_Generated_Text_Detection",
      qualityFlag: "synthetic" as const,
      aiModel: "Aya-23",
    },
  }),
  // --- EN Human Essay ---
  makeEntry({
    id: "mt-hum-en-001",
    corpusId: "S-008",
    source: "human",
    domain: "essay",
    language: "en",
    text: `The concept of identity has fascinated philosophers and psychologists for centuries. At its core, identity represents the collection of beliefs, values, and experiences that define who we are as individuals. Unlike a fingerprint or DNA sequence, identity is not fixed or static; it evolves over time through our interactions with the world around us. Cultural identity plays a particularly important role in shaping our worldview. The traditions we inherit from our families, the languages we speak, and the communities we belong to all contribute to a sense of self that is deeply rooted in our cultural background. However, in an increasingly globalized world, many people find themselves navigating multiple cultural identities simultaneously. This can create both richness and tension in one's sense of self, as different cultural expectations may sometimes conflict with one another.`,
    metadata: {
      sourceUrl: "https://huggingface.co/datasets/artem9k/ai-text-detection-pile",
      qualityFlag: "verified" as const,
    },
  }),
  // --- EN AI Essay ---
  makeEntry({
    id: "mt-ai-en-001",
    corpusId: "S-008",
    source: "ai",
    domain: "essay",
    language: "en",
    text: `The concept of identity has long been a subject of intense philosophical and psychological inquiry, spanning centuries of intellectual discourse. At its fundamental level, identity encompasses the intricate web of beliefs, values, and lived experiences that collectively define an individual's sense of self. Unlike biological markers such as fingerprints or genetic codes, identity remains remarkably fluid and dynamic, continuously reshaped through our ongoing interactions with the surrounding world. Cultural identity, in particular, serves as a powerful force in molding our perception of reality. The ancestral traditions passed down through generations, the languages we learn to speak, and the communities we choose to identify with all weave together to form a self-concept that is deeply embedded within our cultural heritage. Yet in today's increasingly interconnected global society, countless individuals find themselves simultaneously navigating multiple cultural identities, creating both extraordinary richness and occasional internal tension.`,
    metadata: {
      sourceUrl: "https://huggingface.co/datasets/artem9k/ai-text-detection-pile",
      qualityFlag: "synthetic" as const,
      aiModel: "ai",
    },
  }),
  // --- AR Human Journalistic ---
  makeEntry({
    id: "mt-hum-ar-001",
    corpusId: "S-008",
    source: "human",
    domain: "journalistic",
    language: "ar",
    text: `أعلنت الإمارات العربية المتحدة عن إطلاق مبادرة وطنية طموحة لتطوير قطاع التكنولوجيا المتقدمة خلال السنوات الخمس القادمة. تهدف هذه المبادرة إلى تعزيز الابتكار في مجالات الذكاء الاصطناعي والحوسبة السحابية وأمن البيانات. وشملت المبادرة تأسيس صندوق استثماري بقيمة عشرة مليارات درهم لدعم الشركات الناشئة في مجال التكنولوجيا. كما تضمنت خططا لتدريب أكثر من خمسين ألف متخصص في القطاع التقني بالتعاون مع الجامعات المحلية والدولية.`,
    metadata: {
      sourceUrl: "https://huggingface.co/datasets/arbml/Arabic_News",
      qualityFlag: "verified" as const,
    },
  }),
  // --- AR AI Journalistic (z-ai LLM) ---
  makeEntry({
    id: "mt-ai-ar-001",
    corpusId: "S-008",
    source: "ai",
    domain: "journalistic",
    language: "ar",
    text: `كشفت دراسة حديثة أجرتها منظمة التعاون الاقتصادي والتنمية عن تزايد ملحوظ في حجم الاستثمارات الأجنبية المباشرة في الدول العربية خلال العام المنصرم. وأوضحت الدراسة أن الدول العربية استقطبت استثمارات بقيمة تسعين مليار دولار، بزيادة نسبتها خمسة عشر بالمئة مقارنة بالعام السابق. ويعزى هذا النمو إلى الإصلاحات الاقتصادية التي تبنتها عدة دول عربية، بالإضافة إلى التحسن في البنية التحتية والبيئة التشريعية. وأشار الخبراء إلى أن قطاعات التكنولوجيا والطاقة المتجددة والسياحة كانت الأكثر جذبا للاستثمارات الأجنبية.`,
    metadata: {
      sourceUrl: "https://z.ai",
      qualityFlag: "synthetic" as const,
      aiModel: "z-ai-llm-inference",
    },
  }),
];

// ===================================================================
// Aggregate export
// ===================================================================

export const ALL_CANONICAL_CORPORA: CorpusEntry[] = [
  ...CORPUS_ACADEMIC,
  ...CORPUS_JOURNALISTIC,
  ...CORPUS_TECHNICAL,
  ...CORPUS_AI_GENERATED,
  ...CORPUS_HUMANIZED,
  ...CORPUS_ESSAY,
  ...CORPUS_CROSSDOMAIN,
  ...CORPUS_MULTITUDE,
];