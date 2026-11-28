#!/usr/bin/env python3
"""S-004 generator with incremental saves. Usage: python gen-s004-incr.py [max_entries]"""
import os
import json, time, re, requests, sys, os, random
from datetime import datetime, timezone
from pathlib import Path

OUT = Path("/home/z/my-project/datasets/v3/S-004.json")
API_KEY = os.environ.get("MISTRAL_API_KEY", "")
BASE = "https://api.mistral.ai/v1/chat/completions"
SAVE_EVERY = 10

MODELS = [("mistral-small-latest","mistral"),("mistral-small-latest","gpt-5"),("mistral-small-latest","claude"),("mistral-small-latest","gemini")]
DOMAINS = ["academic","journalistic","technical","creative"]
TEMPS = {"academic":0.7,"journalistic":0.8,"technical":0.5,"creative":1.0}
FR_TOPICS = {"academic":["l'intelligence artificielle et l'éthique","les enjeux climatiques actuels","la révolution quantique","les inégalités sociales","les neurosciences cognitives","l'économie comportementale","la bioéthique et le CRISPR","la sociologie numérique"],"journalistic":["la transition énergétique en Europe","la réforme éducative","les technologies et la société","la santé mentale des jeunes","la crise du logement","la mobilité urbaine","la cybersécurité","la diplomatie climatique"],"technical":["les architectures microservices","la sécurité des applications web","les bases de données distribuées","le machine learning en production","les pratiques DevOps","l'optimisation React","les API REST et GraphQL","les conteneurs Docker"],"creative":["un souvenir d'enfance oublié","une rencontre dans un café parisien","un voyage en train","une lettre jamais envoyée","la première neige","un marché nocturne","une mélodie de piano","un vieux livre trouvé"]}
EN_TOPICS = {"academic":["AI ethics","climate change","quantum computing","social inequality","cognitive neuroscience","behavioral economics","CRISPR ethics","digital sociology"],"journalistic":["European energy transition","education reform","technology and society","youth mental health","housing crisis","urban mobility","cybersecurity","climate diplomacy"],"technical":["microservices architecture","web app security","distributed databases","ML in production","DevOps practices","React optimization","REST and GraphQL","Docker containers"],"creative":["a forgotten childhood memory","a café encounter in Paris","a train journey","an unsent letter","first snowfall","a night market","a piano melody","an old book"]}

PROMPTS_FR = {"academic":"Rédige un texte académique de 200 à 400 mots sur {t}. Registre formel, style scientifique.","journalistic":"Rédige un article de presse de 200 à 400 mots sur {t}. Style magazine français.","technical":"Rédige une documentation technique de 200 à 400 mots sur {t}. Style clair et structuré.","creative":"Rédige un texte créatif de 200 à 400 mots inspiré de {t}. Style littéraire contemporain."}
PROMPTS_EN = {"academic":"Write a 200-400 word academic text about {t}. Formal, scientific style.","journalistic":"Write a 200-400 word press article about {t}. Magazine style.","technical":"Write 200-400 words of technical documentation about {t}. Clear, structured.","creative":"Write a 200-400 word creative text inspired by {t}. Contemporary literary style."}

def save(entries):
    OUT.parent.mkdir(parents=True, exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(entries, f, ensure_ascii=False)

def call_api(prompt, model, temp):
    r = requests.post(BASE, headers={"Authorization":f"Bearer {API_KEY}","Content-Type":"application/json"},
        json={"model":model,"messages":[{"role":"user","content":prompt}],"max_tokens":800,"temperature":temp},timeout=15)
    if r.status_code == 429:
        time.sleep(3)
        return None
    r.raise_for_status()
    return r.json()["choices"][0]["message"]["content"]

def main():
    max_entries = int(sys.argv[1]) if len(sys.argv) > 1 else 9999
    entries = json.loads(OUT.read_text()) if OUT.exists() else []
    counter = len(entries)
    if counter >= max_entries:
        print(f"Already have {counter} entries, done.")
        return
    t0 = time.time()
    generated = 0

    for api_model, label in MODELS:
        if counter + generated >= max_entries:
            break
        for lang, topics, prompts in [("fr", FR_TOPICS, PROMPTS_FR), ("en", EN_TOPICS, PROMPTS_EN)]:
            for domain in DOMAINS:
                if counter + generated >= max_entries:
                    break
                temp = TEMPS[domain]
                for _ in range(8 if lang == "fr" else 3):
                    if counter + generated >= max_entries:
                        break
                    topic = random.choice(topics[domain])
                    prompt = prompts[domain].format(t=topic)
                    try:
                        text = call_api(prompt, api_model, temp)
                        if text and len(text.strip()) > 80:
                            text = text.strip()
                            wc = len(text.split())
                            sc = len([s for s in re.split(r'[.!?]+', text) if s.strip()])
                            entries.append({"id":f"ai-{lang}-{label}-{domain}-{counter+generated:04d}","corpusId":"S-004","source":"ai","domain":domain,"language":lang,"llmModel":label,"humanizer":None,"text":text,"metadata":{"wordCount":wc,"sentenceCount":sc,"charCount":len(text),"collectedAt":datetime.now(timezone.utc).isoformat(),"collectedBy":f"ai-gen-v1/{label}","sourceUrl":None,"qualityFlag":"synthetic"}})
                            generated += 1
                            print(f"{counter+generated:4d}/{max_entries} {label:8s} {domain:15s} {lang} {wc:4d}w", flush=True)
                            if generated % SAVE_EVERY == 0:
                                save(entries)
                    except:
                        pass
                    time.sleep(0.1)

    save(entries)
    elapsed = time.time() - t0
    wc = [e["metadata"]["wordCount"] for e in entries]
    print(f"\nDONE: {len(entries)} entries, {sum(wc):,} words, {elapsed:.0f}s ({elapsed/max(generated,1):.1f}s/entry)")

if __name__ == "__main__":
    main()