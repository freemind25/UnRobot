/**
 * Couverture ciblée du tokenizer et des shingles :
 *   1. multi-granularité et n-grammes de caractères
 *   2. gardes de bord (texte vide, n invalide, texte trop court)
 *   3. détection de langue (fr / en / es / de / auto)
 *   4. stemming EN et FR (règles de suffixe, longueur minimale, garde « ss »)
 */

import { describe, it, expect } from "vitest";
import {
  tokenize,
  extractShingles,
  shingleSet,
  extractShinglesWithPositions,
  multiGranularityShingles,
  charNgrams,
  detectLanguage,
  stem,
  stemmedTokenize,
  stemmedShingleSet,
} from "../shingles";

describe("extractShingles", () => {
  it("tokenise en minuscules sans ponctuation", () => {
    expect(tokenize("Le Chat, DORT !")).toEqual(["le", "chat", "dort"]);
  });

  it("renvoie un tableau vide quand le texte n'a aucun mot", () => {
    expect(tokenize("… !!! «»")).toEqual([]);
    expect(extractShingles("… !!! «»")).toEqual([]);
  });

  it("refuse un n invalide", () => {
    expect(extractShingles("un deux trois", 0)).toEqual([]);
    expect(extractShingles("un deux trois", -2)).toEqual([]);
  });

  it("refuse un texte plus court que n", () => {
    expect(extractShingles("un deux", 3)).toEqual([]);
    expect(shingleSet("un deux", 3).size).toBe(0);
  });

  it("produit des shingles espacés d'un espace insécable", () => {
    expect(extractShingles("un deux trois quatre", 3)).toEqual([
      "un\u00A0deux\u00A0trois",
      "deux\u00A0trois\u00A0quatre",
    ]);
  });
});

describe("extractShinglesWithPositions", () => {
  it("renvoie un tableau vide quand le texte est trop court", () => {
    expect(extractShinglesWithPositions("un deux", 3)).toEqual([]);
  });

  it("donne des offsets cohérents avec le texte source", () => {
    const text = "Le chat dort sur le tapis";
    const [first] = extractShinglesWithPositions(text, 3);
    expect(first.shingle).toBe("le\u00A0chat\u00A0dort");
    expect(text.slice(first.startOffset, first.endOffset)).toBe("Le chat dort");
  });
});

describe("multiGranularityShingles", () => {
  const text = "the quick brown fox jumps";

  it("extrait n, n+1 et n+2 par défaut", () => {
    const result = multiGranularityShingles(text);

    expect([...result.keys()]).toEqual([3, 4, 5]);
    // 5 tokens : 3 trigrammes, 2 quadrigrammes, 1 quinquigramme
    expect(result.get(3)!.size).toBe(3);
    expect(result.get(4)!.size).toBe(2);
    expect(result.get(5)!.size).toBe(1);
    expect(result.get(3)!.has("the\u00A0quick\u00A0brown")).toBe(true);
  });

  it("respecte une base et un nombre de niveaux explicites", () => {
    const result = multiGranularityShingles(text, 2, 2);

    expect([...result.keys()]).toEqual([2, 3]);
    expect(result.get(2)!.size).toBe(4);
  });

  it("renvoie des ensembles vides sur un texte vide", () => {
    const result = multiGranularityShingles("");
    for (const set of result.values()) expect(set.size).toBe(0);
  });
});

describe("charNgrams", () => {
  it("renvoie un ensemble vide quand le texte est plus court que n", () => {
    expect(charNgrams("abc", 5).size).toBe(0);
  });

  it("normalise espaces et casse avant de découper", () => {
    const grams = charNgrams("  Bonjour   le monde  ", 3);
    expect(grams.has("bon")).toBe(true);
    expect(grams.has(" le")).toBe(true);
    expect(grams.has("  ")).toBe(false);
  });
});

describe("detectLanguage", () => {
  it("renvoie « auto » sous 5 mots", () => {
    expect(detectLanguage("bonjour")).toBe("auto");
    expect(detectLanguage("le la les")).toBe("auto");
  });

  it("renvoie « auto » sur un texte sans aucun mot", () => {
    expect(detectLanguage("!!! «» …")).toBe("auto");
  });

  it("détecte le français", () => {
    expect(detectLanguage("le la les de des un une et")).toBe("fr");
  });

  it("détecte l'anglais", () => {
    expect(detectLanguage("the of and to in is it that")).toBe("en");
  });

  it("détecte l'espagnol", () => {
    expect(detectLanguage("el los las del una por con")).toBe("es");
  });

  it("détecte l'allemand", () => {
    expect(detectLanguage("der die das und ist von den dem")).toBe("de");
  });

  it("renvoie « auto » quand aucun mot-outil n'apparaît", () => {
    expect(detectLanguage("alpha beta gamma delta epsilon")).toBe("auto");
  });
});

describe("stem", () => {
  it("laisse les mots de trois lettres ou moins intacts", () => {
    expect(stem("les", "fr")).toBe("les");
    expect(stem("the", "en")).toBe("the");
  });

  it("applique les règles anglaises", () => {
    expect(stem("tables", "en")).toBe("table");
    expect(stem("happiness", "en")).toBe("happi");
    // Racine trop courte après retrait de -ing : le mot reste intact
    expect(stem("running", "en")).toBe("running");
    // Base vide après retrait de -tion : aucune règle ne s'applique
    expect(stem("tion", "en")).toBe("tion");
    // Garde « ss » : ne pas réduire « class » à « clas »
    expect(stem("class", "en")).toBe("class");
  });

  it("applique les règles françaises", () => {
    expect(stem("nationalisation", "fr")).toBe("nationaliser");
    expect(stem("rapidement", "fr")).toBe("rapid");
    expect(stem("chevaux", "fr")).toBe("cheval");
    // -ment avec une racine trop courte : le mot reste intact
    expect(stem("vraiment", "fr")).toBe("vraiment");
    expect(stem("tion", "fr")).toBe("tion");
  });

  it("replie les pluriels français réguliers en -s", () => {
    expect(stem("voitures", "fr")).toBe("voiture");
    expect(stem("maisons", "fr")).toBe("maison");
    // Les règles spécifiques restent prioritaires sur le pluriel
    expect(stem("nationalisations", "fr")).toBe("nationaliser");
    expect(stem("chevaux", "fr")).toBe("cheval");
    // Racine trop courte après retrait du -s : le mot reste intact
    expect(stem("pins", "fr")).toBe("pins");
  });

  it("laisse intacts les mots invariables finissant par -s", () => {
    // Sans la garde, la règle de pluriel donnerait « temp », « poid », « moi »
    expect(stem("temps", "fr")).toBe("temps");
    expect(stem("poids", "fr")).toBe("poids");
    expect(stem("mois", "fr")).toBe("mois");
    expect(stem("corps", "fr")).toBe("corps");
    expect(stem("pays", "fr")).toBe("pays");
    expect(stem("tapis", "fr")).toBe("tapis");
    // Les pluriels réguliers restent racinisés
    expect(stem("voitures", "fr")).toBe("voiture");
  });

  it("laisse intact un mot d'une langue non gérée", () => {
    expect(stem("palabras", "es")).toBe("palabras");
    expect(stem("palabras", "de")).toBe("palabras");
  });
});

describe("stemmedTokenize", () => {
  it("utilise la langue fournie", () => {
    // « ations » → « er » : la règle française s'applique bien ici
    expect(stemmedTokenize("les nationalisations", "fr")).toEqual([
      "nationaliser",
    ]);
  });

  it("replie une détection « auto » sur l'anglais", () => {
    // Aucun mot-outil → detectLanguage renvoie "auto" → repli "en"
    expect(stemmedTokenize("xyzzy plugh foobar")).toEqual([
      "xyzzy",
      "plugh",
      "foobar",
    ]);
  });

  it("détecte la langue quand elle n'est pas fournie", () => {
    expect(stemmedTokenize("the tables are broken")).toEqual([
      "table",
      "broken",
    ]);
  });

  it("aligne singulier et pluriel sur la même racine", () => {
    expect(stemmedTokenize("la voiture", "fr")).toEqual(["voiture"]);
    expect(stemmedTokenize("les voitures", "fr")).toEqual(["voiture"]);
  });

  it("garde les mots-outils filtrés malgré le retrait du -s", () => {
    // « elles » → « elle » et « leurs » → « leur » : deux mots-outils
    expect(stemmedTokenize("elles leurs", "fr")).toEqual([]);
  });

  it("garde les invariables entiers dans les shingles racinisés", () => {
    expect(stemmedTokenize("les mois de janvier", "fr")).toEqual([
      "mois",
      "janvier",
    ]);
    expect(stemmedShingleSet("le temps des mois", 2, "fr")).toEqual(
      new Set(["temps\u00A0mois"]),
    );
  });

  it("produit des shingles identiques au singulier et au pluriel", () => {
    expect(stemmedShingleSet("les voitures rapides", 2, "fr")).toEqual(
      stemmedShingleSet("la voiture rapide", 2, "fr"),
    );
  });

  it("produit des shingles de tokens racinisés", () => {
    expect(stemmedShingleSet("les chevaux", 1, "fr")).toEqual(
      new Set(["cheval"]),
    );
    expect(stemmedShingleSet("les chevaux", 3, "fr").size).toBe(0);
  });
});

describe("stemmedTokenize — détection réelle", () => {
  it("repli sur la langue détectée quand elle n'est pas auto", () => {
    expect(
      stemmedTokenize("the tables are broken and the chairs are gone from the room")
    ).toContain("table");
  });
});
