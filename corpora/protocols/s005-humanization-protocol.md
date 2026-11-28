# S-005 Humanization Protocol

## Objective
Generate the S-005 corpus: AI-generated text that has been processed through
humanization tools (QuillBot, Undetectable AI) to test adversarial robustness.

## Prerequisites
1. S-004 must contain AI-generated samples (from OpenAI, Anthropic, Google AI Studio, Mistral)
2. Access to humanization tools:
   - **QuillBot** (https://quillbot.com) — paraphrasing tool
   - **Undetectable AI** (https://undetectable.ai) — AI text humanizer
3. Or: simulate humanization via prompt engineering (see below)

## Generation Protocol

### Phase 1: AI Sample Selection (from S-004)
- Select 300 samples from S-004, balanced across:
  - **Models**: gpt-5 (75), claude (75), gemini (75), mistral (75)
  - **Domains**: academic (90), journalistic (90), technical (60), creative (60)
  - **Lengths**: short (75), medium (135), long (90)

### Phase 2: Humanization
For each selected sample, apply ONE of these transformations:

| Humanizer | Method | Samples |
|-----------|--------|---------|
| `quillbot` | QuillBot paraphrase (standard mode) | 100 |
| `quillbot-fluency` | QuillBot fluency mode | 50 |
| `undetectable-ai` | Undetectable AI humanizer | 100 |
| `prompt-rephrase` | Ask same model to rephrase its own output | 50 |

### Phase 3: Metadata Recording
Each S-005 entry must record:
```json
{
  "id": "human-fr-quillbot-0001",
  "corpusId": "S-005",
  "source": "humanized",
  "domain": "academic",
  "language": "fr",
  "llmModel": "gpt-5",
  "humanizer": "quillbot",
  "text": "...",
  "metadata": {
    "parentEntryId": "ai-fr-gpt5-academic-0042",
    "humanizationLevel": "standard",
    "wordCountDelta": 15,
    "collectedBy": "humanization-protocol-v1"
  }
}
```

## Simulation Mode (No Tool Access)
If humanization tools are not available, simulate via prompt engineering:

### Prompt Template (QuillBot simulation):
```
Rephrase le texte suivant de manière naturelle et fluide, 
en conservant le sens mais en modifiant la structure des phrases
et le vocabulaire. Le résultat doit sembler écrit par un humain.

Texte original:
{original_text}

Texte rephrasé:
```

### Prompt Template (Undetectable AI simulation):
```
Réécris le texte suivant pour qu'il ne ressemble pas à du texte 
généré par une IA. Utilise des formulations plus informelles, 
des variations de longueur de phrases, et un style personnel.

Texte original:
{original_text}

Texte réécrit:
```

## Validation Criteria
- All entries must have `source: "humanized"`
- All entries must have both `llmModel` (original AI) and `humanizer` set
- Word count delta should be tracked (original vs humanized)
- Quality flag should reflect the humanization method used