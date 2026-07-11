/**
 * Linguistic Intelligence Core (LIC) — AI Patterns Arabic.
 *
 * Patterns de détection IA pour le texte arabe.
 * Catégories couvertes : emphase, vocabulaire IA, connecteurs génériques,
 * formulations stéréotypées, artefacts de chatbot, conclusions vides.
 *
 * Conventions :
 *   - Les regex utilisent le flag 'gi' (insensible à la casse, global).
 *   - L'arabe n'a pas de majuscules/minuscules, mais le flag 'i' ne nuit pas.
 *   - Les espaces arabes (U+0020) et les espaces larges (U+00A0) sont gérés.
 *
 * Sprint N — Arabic Support.
 */

import type { PatternDef } from "./types";

export const AR_PATTERNS: readonly PatternDef[] = [
  // ── 1. Emphase artificielle ───────────────────────────────────────────
  {
    category: "emphase-artificielle",
    severity: "high",
    points: 8,
    regex: /يلعب (دوراً (محمورياً|هاماً|بارزاً|كبيراً)|دور (محوري|هام|بارز|كبير))/gi,
    issue: "Emphase artificielle sur l'importance d'un sujet",
    suggestion: "Privilégiez une formulation plus nuancée et moins dramatique.",
  },
  {
    category: "emphase-artificielle",
    severity: "high",
    points: 8,
    regex: /يعكس (اتجاهاً (أوسع|أكبر)|واقعاً (أعمق|أشمل)|تطوراً (ملحوظاً|كبيرا))/gi,
    issue: "Formule emphatique « يعكس اتجاهاً أوسع »",
    suggestion: "Remplacez par une description plus concrète de l'impact.",
  },
  {
    category: "emphase-artificielle",
    severity: "medium",
    points: 5,
    regex: /يُعد (من (الأهمية|الضرورة|الأولوية) (بمكان|الكبرى)|ركيزة (أساسية|محورية|رئيسية))/gi,
    issue: "Emphase sur le caractère essentiel",
    suggestion: "Montrez plutôt pourquoi c'est important avec des faits concrets.",
  },

  // ── 2. Vocabulaire IA arabe ──────────────────────────────────────────
  {
    category: "vocabulaire-ia",
    severity: "high",
    points: 7,
    regex: /من (الجدير (بالدكر|بالذكر)|المهم (الإشارة|أن (نذكر|نلاحظ|نلاحظ)))ن?/gi,
    issue: "Formule typique de l'IA « من الجدير بالذكر »",
    suggestion: "Supprimez cette formule d'introduction et allez directement au fait.",
  },
  {
    category: "vocabulaire-ia",
    severity: "high",
    points: 7,
    regex: /في (هذا (السياق|الإطار|المتغير)|ظل (هذا (التطور|التقدم))|عصر (التكنولوجيا|التحول (الرقمي|الرقمي)))ن?/gi,
    issue: "Ouverture stéréotypée arabe",
    suggestion: "Commencez directement par un fait ou une observation concrète.",
  },
  {
    category: "vocabulaire-ia",
    severity: "high",
    points: 6,
    regex: /يسهم (في (تحسين|تعزيز|تطوير|رفع) (المستوى|الأداء|النتائج|الكفاءة))/gi,
    issue: "Formule paraphrase IA « يسهم في تحسين »",
    suggestion: "Utilisez un verbe plus précis et concret.",
  },
  {
    category: "vocabulaire-ia",
    severity: "medium",
    points: 5,
    regex: /تتطلب (هذه (القضية|المسألة|التحديات) (تدخلاً (سريعاً|فورياً)|اهتماماً (خاصاً|مباشراً)|تعاوناً (وثيقاً|فعالاً)))n?/gi,
    issue: "Formule d'appel à l'action générique",
    suggestion: "Décrivez les actions concrètes nécessaires plutôt que d'utiliser des formules vagues.",
  },
  {
    category: "vocabulaire-ia",
    severity: "medium",
    points: 5,
    regex: /بشكل (عام|كبير|واسع|ملحوظ) ن?/gi,
    issue: "Adverbe vague « بشكل عام »",
    suggestion: "Précisez votre propos au lieu d'utiliser des adverbes vagues.",
  },
  {
    category: "vocabulaire-ia",
    severity: "medium",
    points: 4,
    regex: /في (هذا (الصدد|السياق)|الوقت (الحالي|الراهن)|الوقت (ذاته|عينه))n?/gi,
    issue: "Locution de remplissage arabe",
    suggestion: "Supprimez ces locutions et allez directement au contenu.",
  },

  // ── 3. Connecteurs fort risque ──────────────────────────────────────
  {
    category: "connecteurs-fort",
    severity: "high",
    points: 7,
    regex: /بالإضافة (إلى (ذلك|هذا)|لذلك|لهذا)/gi,
    issue: "Connecteur IA à haut risque « بالإضافة إلى ذلك »",
    suggestion: "Utilisez « كذلك » ou « إلى جانب ذلك » de façon plus naturelle.",
  },
  {
    category: "connecteurs-fort",
    severity: "high",
    points: 7,
    regex: /علاوة (على (ذلك|هذا)|عليه)/gi,
    issue: "Connecteur IA « علاوة على ذلك »",
    suggestion: "Variez les transitions ou supprimez ce connecteur redondant.",
  },
  {
    category: "connecteurs-fort",
    severity: "medium",
    points: 5,
    regex: /ومن (هذا (المنطلق|المبدأ)|هنا)|ومن ثم|وبالتالي|كنتيجة (لذلك|لهذا)/gi,
    issue: "Connecteur logique répétitif",
    suggestion: "Utilisez des transitions plus variées et naturelles.",
  },
  {
    category: "connecteurs-fort",
    severity: "medium",
    points: 5,
    regex: /في (الواقع|الحقيقة)|(ومع (ذلك|هذا))|(غير أنه)|(لكن في (الوقت|نفس) (ذاته|الوقت))/gi,
    issue: "Connecteur de contraste générique",
    suggestion: "Privilégiez des transitions plus originales.",
  },

  // ── 4. Formulations stéréotypées ────────────────────────────────────
  {
    category: "squelette-stéréotypé",
    severity: "high",
    points: 8,
    regex: /تواجه (هذه (المؤسسة|المنظمة|الجهة|الدولة) (تحديات|صعوبات) (كبيرة|كثيرة|عدة|متعددة))/gi,
    issue: "Squelette stéréotypé « تواجه هذه المؤسسة تحديات »",
    suggestion: "Décrivez les défis spécifiques au lieu d'utiliser cette formule.",
  },
  {
    category: "squelette-stéréotypé",
    severity: "high",
    points: 8,
    regex: /تسعى (إلى (تحقيق|تطوير|تعزيز|رفع) (أهداف|مستويات|نتائج) (محددة|معينة|أعلى))/gi,
    issue: "Squelette ambition générique « تسعى إلى تحقيق »",
    suggestion: "Précisez les actions concrètes plutôt que les ambitions vagues.",
  },
  {
    category: "squelette-stéréotypé",
    severity: "high",
    points: 8,
    regex: /تُظهر (الدراسات|الأبحاث|البيانات|الإحصائيات) (أن|ما يلي)/gi,
    issue: "Attribution vague « تظهر الدراسات أن »",
    suggestion: "Citez la source spécifique ou reformulez avec plus de précision.",
  },
  {
    category: "squelette-stéréotypé",
    severity: "medium",
    points: 5,
    regex: /لا (يمكن (إنكار|تجاهل)|يُمكن (إنكار|تجاهل)) (أن|حقيقة) /gi,
    issue: "Formule rhétorique « لا يمكن إنكار أن »",
    suggestion: "Énoncez directement votre point au lieu d'utiliser cette négation rhétorique.",
  },

  // ── 5. Équilibre forcé ──────────────────────────────────────────────
  {
    category: "équilibre-forcé",
    severity: "high",
    points: 8,
    regex: /من (ناحية (أخرى|أخرى) ?،? ?(?:من|و) ?(?:ناحية أخرى))/gi,
    issue: "Équilibre forcé « من ناحية... ومن ناحية أخرى »",
    suggestion: "Évitez les constructions symétriques artificielles.",
  },
  {
    category: "équilibre-forcé",
    severity: "medium",
    points: 5,
    regex: /رغم (ذلك|هذا|كل ما سبق) (إلا أن|إلا أنه)/gi,
    issue: "Concession stéréotypée « رغم ذلك إلا أن »",
    suggestion: "Variez vos structures de concession.",
  },

  // ── 6. Artefacts de chatbot ─────────────────────────────────────────
  {
    category: "artefacts-chatbot",
    severity: "high",
    points: 10,
    regex: /(أتمنى أن (يكون (هذا (الجواب|الشرح)|هذا) (مفيداً|مساعداً|مفيدا لكم))|آمل أن (يكون|تكون) (هذا (الجواب|الموضوع)|الجواب) (شاملاً|مفيداً))/gi,
    issue: "Artefact de chatbot arabe « أتمنى أن يكون هذا مفيداً »",
    suggestion: "Supprimez cette formule de clôture typique des assistants IA.",
  },
  {
    category: "artefacts-chatbot",
    severity: "high",
    points: 10,
    regex: /(بالتأكيد!|طبعاً!|بكل (تأكيد|تأكيد)!|صحيح!)/gi,
    issue: "Ton servile arabe « بالتأكيد! »",
    suggestion: "Supprimez les validations enthousiastes inutiles.",
  },
  {
    category: "artefacts-chatbot",
    severity: "medium",
    points: 5,
    regex: /(سؤال (جيد|ممتاز|مهم)|نقطة (جيدة|ممتازة|مهمة|هامة) (جداً))n?/gi,
    issue: "Flatterie du questionneur « سؤال جيد »",
    suggestion: "Répondez directement sans flatter l'utilisateur.",
  },

  // ── 7. Conclusions vides ────────────────────────────────────────────
  {
    category: "conclusion-générique",
    severity: "high",
    points: 8,
    regex: /(في (الختام|نهاية (المطاف|الأمر)|خلاصة (القول|الأمر))|وفي (النهاية|الختام)|إلى ذلك نصل)/gi,
    issue: "Conclusion générique arabe",
    suggestion: "Terminez par une observation spécifique ou une ouverture, pas par une formule.",
  },
  {
    category: "conclusion-générique",
    severity: "high",
    points: 8,
    regex: /المستقبل (يحمل (لنا|في طياته) (آفاقاً (واسعة|جديدة)|تحديات (كبيرة|جديدة))|سيشهد (تطورات (كبيرة|مهمة)|تقدماً (ملحوظاً|كبيرا)))/gi,
    issue: "Conclusion visionnaire vide « المستقبل يحمل لنا آفاقاً واسعة »",
    suggestion: "Précisez vos perspectives au lieu d'utiliser des formules vagues.",
  },
  {
    category: "conclusion-générique",
    severity: "medium",
    points: 5,
    regex: /(ختاماً (نقول|يمكن القول)|والخلاصة (أن|هي)|باختصار)/gi,
    issue: "Formule de conclusion « ختاماً نقول »",
    suggestion: "Évitez les formules de conclusion et terminez naturellement.",
  },

  // ── 8. Vocabulaire promotionnel ─────────────────────────────────────
  {
    category: "vocabulaire-promotionnel",
    severity: "high",
    points: 7,
    regex: /(ثورة|تحول (جذري|كبير)|نهضة|قفزة (نوعية|كبيرة)|طفرة (نوعية|كبيرة))/gi,
    issue: "Langage promotionnel arabe",
    suggestion: "Utilisez un vocabulaire plus mesuré et factuel.",
  },
  {
    category: "vocabulaire-promotionnel",
    severity: "medium",
    points: 5,
    regex: /(مبتكر|رائد|فريد (من (نوعه|بمثله))|استثنائي|مذهل)/gi,
    issue: "Superlatif promotionnel",
    suggestion: "Justifiez vos qualificatifs avec des données concrètes.",
  },

  // ── 9. Jargon corporate arabe ───────────────────────────────────────
  {
    category: "jargon-corporate",
    severity: "medium",
    points: 4,
    regex: /(استراتيجية (شاملة|متكاملة)|منهجية (متكاملة|شاملة)|إطار (شامل|متكامل) (لعملية|لإدارة))/gi,
    issue: "Jargon corporate arabe « استراتيجية شاملة »",
    suggestion: "Précisez concrètement votre approche au lieu d'utiliser du jargon.",
  },
  {
    category: "jargon-corporate",
    severity: "low",
    points: 2,
    regex: /(تطوير (القدرات|المهارات|الكفاءات)|(تعزيز|تحسين) (الأداء|الكفاءة|الإنتاجية)|(تحقيق (التكامل|التميز)))/gi,
    issue: "Expression corporate arabe",
    suggestion: "Reformulez avec un langage plus concret.",
  },

  // ── 10. Langage vague ───────────────────────────────────────────────
  {
    category: "langage-vague",
    severity: "low",
    points: 3,
    regex: /العديد (من|الـ)|الكثير (من|الـ)|عدد (كبير|كثير) (من|الـ)/gi,
    issue: "Quantificateur vague arabe",
    suggestion: "Précisez les chiffres ou les proportions quand c'est possible.",
  },
  {
    category: "langage-vague",
    severity: "low",
    points: 3,
    regex: /(تحسنات (كبيرة|ملحوظة)|تطورات (مهمة|كبيرة)|تأثيرات (إيجابية|واضحة))/gi,
    issue: "Résultat vague sans données",
    suggestion: "Donnez des chiffres ou des exemples concrets.",
  },

  // ── 11. Atténuation excessive ───────────────────────────────────────
  {
    category: "atténuation-excessive",
    severity: "medium",
    points: 5,
    regex: /(قد (يكون|تكون|نكون) (من (المفيد|المناسب|الأفضل))|ربما (يكون|نكون|يمكن))n?/gi,
    issue: "Atténuation excessive « قد يكون من المفيد »",
    suggestion: "Affirmez votre position au lieu de l'atténuer.",
  },
  {
    category: "atténuation-excessive",
    severity: "medium",
    points: 4,
    regex: /يبدو (أن|أنه) /gi,
    issue: "Atténuation « يبدو أن »",
    suggestion: "Préférez une formulation affirmative.",
  },

  // ── 12. Paraphrase IA ───────────────────────────────────────────────
  {
    category: "paraphrase-ia",
    severity: "medium",
    points: 5,
    regex: /(يسهم (في|بـ)|يساهم (في|بـ)|يساعد (في|على)|تساعد (في|على)) (تحسين|تعزيز|تطوير|رفع|تحقيق)/gi,
    issue: "Signal de paraphrase IA (verbe faible + objectif vague)",
    suggestion: "Utilisez un verbe d'action plus précis.",
  },
  {
    category: "paraphrase-ia",
    severity: "medium",
    points: 4,
    regex: /بعبارة (أخرى)|أي بعبارة أخرى|بمعنى آخر/gi,
    issue: "Reformulation explicite « بعبارة أخرى »",
    suggestion: "Intégrez la reformulation naturellement sans l'annoncer.",
  },

  // ── 13. Questions rhétoriques arabe ─────────────────────────────────
  {
    category: "questions-rhétoriques",
    severity: "high",
    points: 8,
    regex: /(لماذا (يُعد|يعد) (هذا (الموضوع|الأمر|الجانب)) (مهماً|ضرورياً|أساسياً)\?)|(ما الذي (يجعل|يحول) (هذا (الموضوع|الأمر)) (مهماً|فريداً)\?)/gi,
    issue: "Question rhétorique stéréotypée arabe",
    suggestion: "Remplacez par une affirmation directe.",
  },

  // ── 14. Marqueurs de liste / énumération ────────────────────────────
  {
    category: "structure-énumérative",
    severity: "high",
    points: 7,
    regex: /أولاً[ً]?[،,]\s*(ثانياً[ً]?)?[،,]?\s*(ثالثاً[ً]?)?[،,]?\s*(رابعاً[ً]?)?[،,]?\s*(أخيراً[ً]?)/gi,
    issue: "Énumération stéréotypée en arabe",
    suggestion: "Variez vos transitions au lieu d'utiliser une liste ordonnée rigide.",
  },

  // ── 15. Headers structuraux arabe ───────────────────────────────────
  {
    category: "squelette-rigide",
    severity: "high",
    points: 8,
    regex: /^##\s*(مقدمة|خاتمة|خلاصة|الخلاصة|المقدمة|النتائج|المنهجية|الإطار (النظري|العام)|النتائج (والتوصيات|والمناقشة))/gim,
    issue: "Structure rigide avec en-têtes stéréotypés arabe",
    suggestion: "Utilisez des titres plus originaux et reflétant votre contenu spécifique.",
  },
];