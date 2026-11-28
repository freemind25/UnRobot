export { type PlagiarismResult, type PlagiarismMatch, type PlagiarismConfig, type ReferenceDocument, type MatchingPassage, DEFAULT_CONFIG } from "./types";
export { type TfIdfVector, type CompositeSimilarity } from "./minhash";
export { tokenize, extractShingles, shingleSet, extractShinglesWithPositions, STOP_WORDS, multiGranularityShingles, charNgrams, stem, detectLanguage, stemmedTokenize, stemmedShingleSet } from "./shingles";
export { computeMinHashSignature, estimateJaccard, exactJaccard, generateHashParams, winnow, winnowSimilarity, buildTfIdfVector, cosineSimilarity, computeIdf, computeCompositeSimilarity } from "./minhash";
export { addReference, removeReference, getCorpus, clearCorpus, getCorpusSize, analyzePlagiarism, ensureCorpusLoaded } from "./engine";