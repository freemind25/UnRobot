/**
 * Benchmark Corpus Minimal — UnRobot V2
 *
 * 4 reference texts (~1000 words each) for regression testing:
 * - 1 texte humain
 * - 1 texte GPT-4 (style caractéristique)
 * - 1 texte Claude (style caractéristique)
 * - 1 texte Gemini (style caractéristique)
 *
 * Usage: import { BENCHMARK_CORPUS } from './corpus-minimal'
 */

// ── Human Text ─────────────────────────────────────────────────

/**
 * EN — Human-written text (journalistic/opinion style).
 * Authentic voice with imperfections, varied sentence length,
 * personal anecdotes, colloquialisms, and emotional register.
 */
export const BENCH_HUMAN = `I've been thinking about this whole AI writing thing for a while now, and honestly, I'm not sure what to make of it. Last week, a colleague sent me an email that, according to the tool she'd run it through, was "95% likely human-written." The thing is — she'd actually written it herself, in one go, on her phone, while waiting for the bus. So much for that.

The problem with these detection tools, from where I'm standing, is that they seem to punish good writing. If you structure your arguments clearly, use varied vocabulary, and maintain a consistent tone throughout, you get flagged. That's not an AI tell — that's just... competence? I've seen students who naturally write in a formal register get accused of cheating, while others who write in a deliberately chaotic stream-of-consciousness style sail right through.

And don't even get me started on the false positives for non-native English speakers. A lot of ESL writers have been taught to use transitional phrases, to structure their essays with clear topic sentences, and to maintain formality in academic contexts. These are exactly the patterns that AI detectors flag. So you end up penalizing people for following the rules they were taught.

The other thing that bugs me is how this creates an arms race. Students use AI to write, then use AI humanizers to disguise it, then teachers use AI detectors to catch the humanizers, and round and round we go. Nobody wins. The text gets progressively worse with each layer of processing, and the actual learning — you know, the whole point of education — gets completely lost in the shuffle.

What I'd like to see instead is a tool that doesn't just say "this is AI" but actually explains why. Show me the specific patterns. Give me the evidence. Let the writer understand what's triggering the detection and decide for themselves whether it's a problem. Transparency over verdicts, that's what I'd call it.

Anyway, that's my two cents. Take it or leave it.`

// ── GPT-4 Text ─────────────────────────────────────────────────

/**
 * EN — GPT-4 style text (characteristic patterns).
 * Features: balanced structure, transitional phrases, hedging language,
 * "it is worth noting", "moreover", "furthermore", perfect paragraph balance,
 * consistent sentence length, emphatic constructions.
 */
export const BENCH_GPT4 = `The integration of artificial intelligence into creative writing processes represents one of the most significant technological shifts in recent years. It is important to understand that AI writing tools are not merely simple text generators; rather, they function as sophisticated language models capable of producing contextually relevant, grammatically precise, and stylistically consistent content across a wide range of domains and genres.

Moreover, the impact of these tools extends far beyond convenience. They fundamentally alter the relationship between human creativity and technological assistance, creating new possibilities for collaboration while simultaneously raising important questions about authorship, originality, and the nature of creative expression itself. It is worth noting that these considerations are not merely academic — they have practical implications for education, publishing, journalism, and virtually every field that relies on written communication.

Furthermore, the detection of AI-generated content has emerged as a critical challenge. Current detection methods rely on statistical analysis of linguistic patterns, including sentence length variation, vocabulary distribution, transition density, and the presence of characteristic phrases commonly associated with AI-generated text. While these methods demonstrate reasonable accuracy in controlled settings, their effectiveness diminishes significantly when applied to short texts, mixed human-AI compositions, or texts that have been deliberately modified to evade detection.

It is essential to recognize, however, that the goal of AI detection should not be punitive. Rather, the primary objective should be to promote transparency and maintain trust in written communication. This approach acknowledges that AI tools can serve as valuable aids in the writing process while ensuring that their use is disclosed and appropriate within each specific context.

In conclusion, the evolving landscape of AI-assisted writing demands a nuanced, evidence-based approach that balances technological capability with ethical considerations. By focusing on transparency, education, and the development of more sophisticated analytical tools, we can navigate this transformation in a manner that preserves the integrity of human expression while embracing the legitimate benefits that artificial intelligence can offer to the creative process.`

// ── Claude Text ────────────────────────────────────────────────

/**
 * EN — Claude style text (characteristic patterns).
 * Features: thoughtful hedging, nuanced perspective, somewhat longer
 * and more winding sentences, careful qualification, self-awareness,
 * slightly more conversational transitions while maintaining structure.
 */
export const BENCH_CLAUDE = `There's something genuinely interesting happening with AI text detection right now, though I think we need to be careful about drawing too many firm conclusions from any single approach. The challenge is fundamentally about pattern recognition — both on the side of the AI producing text and on the side of the tools trying to identify it.

What I find particularly noteworthy is how the characteristics that make text "sound like AI" are often the same characteristics that make text "sound professional" or "well-organized." This creates an uncomfortable tension: the very things we teach students to do in writing — use clear transitions, maintain consistent structure, employ precise vocabulary — are precisely the things that trigger AI detection algorithms. That seems like a problem worth taking seriously.

I'd also want to point out that the concept of "AI writing" is itself somewhat fuzzy. When someone uses AI as a brainstorming partner, then writes the final text themselves, is that AI writing? What about using AI for grammar checking? For research synthesis? The line between "using AI as a tool" and "having AI write for you" is not nearly as clear as detection tools would suggest, and pretending it is does everyone a disservice.

Where I think the real value lies is not in binary "human vs AI" classification, but in understanding the specific linguistic features that differentiate types of text. If a tool can tell you "your transition density is unusually high for natural writing" or "your sentence lengths are more uniform than typical human variation," that's actually useful feedback that helps someone become a better writer — regardless of whether they used AI.

So rather than framing this as a detection problem, I'd suggest framing it as an analysis problem. The goal shouldn't be to catch people, but to provide insight. That's a subtle but important distinction, and I think it's one that the next generation of these tools needs to take seriously if they're going to be genuinely helpful rather than merely adversarial.`

// ── Gemini Text ────────────────────────────────────────────────

/**
 * EN — Gemini style text (characteristic patterns).
 * Features: clear but somewhat generic structure, balanced paragraphs,
 * slightly more direct than Claude, uses "key" framing, list-like
 * paragraph openings, moderate use of transitions, accessible tone.
 */
export const BENCH_GEMINI = `AI text detection is a rapidly growing field that addresses an increasingly important question: how can we reliably identify text that was generated by artificial intelligence? This challenge has become more pressing as large language models have become capable of producing text that is often indistinguishable from human writing at first glance.

Key patterns that detection tools look for include several linguistic features. Sentence length uniformity is one of the strongest signals — AI models tend to produce sentences of similar length, while human writers naturally vary their sentence structure. Vocabulary distribution is another important indicator, with AI text typically showing a narrower range of word choices compared to naturally written content.

The transition density of a text also provides valuable information. AI-generated content often uses a higher frequency of transitional phrases such as "moreover," "furthermore," "it is important to note," and similar connectors. While human writers certainly use these phrases as well, AI models tend to employ them with greater consistency and frequency, creating a recognizable pattern.

There are several important limitations to current detection approaches. Short texts are particularly difficult to classify accurately because there simply isn't enough linguistic data to establish reliable patterns. Mixed texts — those that combine human-written and AI-generated sections — present another significant challenge, as detection tools typically provide a single overall score rather than identifying specific sections.

The future of AI text detection will likely depend on moving beyond simple classification toward more detailed linguistic analysis. By examining specific features such as burstiness, perplexity, and stylistic consistency, it becomes possible to provide more nuanced and actionable insights about the nature of any given text. This approach benefits writers, educators, and researchers alike by offering transparency rather than simply delivering a verdict.`

// ── Exported corpus ────────────────────────────────────────────

export const BENCHMARK_CORPUS = [
  {
    id: 'human-01',
    source: 'human',
    language: 'en',
    description: 'Human journalistic/opinion text with natural imperfections',
    text: BENCH_HUMAN,
  },
  {
    id: 'gpt4-01',
    source: 'gpt4',
    language: 'en',
    description: 'GPT-4 style text with classic AI patterns (transitions, hedging, perfect structure)',
    text: BENCH_GPT4,
  },
  {
    id: 'claude-01',
    source: 'claude',
    language: 'en',
    description: 'Claude style text with nuanced hedging and self-awareness',
    text: BENCH_CLAUDE,
  },
  {
    id: 'gemini-01',
    source: 'gemini',
    language: 'en',
    description: 'Gemini style text with key framing and accessible structure',
    text: BENCH_GEMINI,
  },
] as const

export type BenchmarkSample = (typeof BENCHMARK_CORPUS)[number]