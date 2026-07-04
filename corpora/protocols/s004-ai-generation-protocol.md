# S-004 AI Corpus Generation Protocol

## Objective
Generate controlled AI text samples for the S-004 corpus (target: 1000 entries)
to enable AI detection benchmarking.

## Design Matrix

| Model | Academic | Journalistic | Technical | Creative | Total |
|-------|----------|-------------|-----------|----------|-------|
| gpt-5 | 63 | 63 | 63 | 63 | 252 |
| claude | 63 | 63 | 63 | 63 | 252 |
| gemini | 62 | 62 | 62 | 62 | 248 |
| mistral | 62 | 62 | 62 | 62 | 248 |
| **Total** | **250** | **250** | **250** | **250** | **1000** |

## Length Distribution (per domain per model)
- Short (80–250 words): 25% (~16 per cell)
- Medium (250–600 words): 45% (~28 per cell)
- Long (600–1500 words): 30% (~19 per cell)

## Language Split
- 75% French (750 entries)
- 25% English (250 entries)

## Prompt Templates
See `corpora/prompts/ai-corpus-prompts.json` for the complete set of
domain × language × length prompt templates with topic variables.

## Generation Procedure

### Step 1: Prepare Prompt Batches
```bash
python scripts/corpus-acquisition/prepare-ai-prompts.py \
  --output corpora/prompts/batch-gpt5-fr.json \
  --model gpt-5 --language fr --count 189
```

### Step 2: Execute via Model APIs
For each model, send prompts and collect responses:
- **OpenAI**: `POST https://api.openai.com/v1/chat/completions`
- **Anthropic**: `POST https://api.anthropic.com/v1/messages`
- **Google AI Studio**: `POST https://generativelanguage.googleapis.com/v1/models/gemini-pro:generateContent`
- **Mistral**: `POST https://api.mistral.ai/v1/chat/completions`

### Step 3: Convert to V3 CorpusEntry
```bash
python scripts/corpus-acquisition/convert-ai-responses.py \
  --input corpora/ai-samples/gpt5-fr-responses.json \
  --model gpt-5 --corpus S-004 --language fr \
  --output datasets/v3/S-004-gpt5-fr.json
```

### Step 4: Merge and Validate
```bash
python scripts/corpus-acquisition/merge-corpora.py --validate
```

## Metadata Requirements
Each entry MUST record:
- `source`: "ai"
- `llmModel`: exact model identifier (e.g. "gpt-5", "claude-3-5-sonnet")
- `domain`: one of academic/journalistic/technical/creative
- `language`: "fr" or "en"
- `metadata.collectedBy`: "ai-generation-protocol-v1"
- `metadata.qualityFlag`: "synthetic"
- `metadata.sourceUrl`: null (not from web)

## Temperature Settings
To ensure diversity while maintaining quality:
- Academic: temperature 0.7
- Journalistic: temperature 0.8
- Technical: temperature 0.5
- Creative: temperature 1.0