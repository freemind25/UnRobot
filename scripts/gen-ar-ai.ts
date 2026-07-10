/**
 * Generate Arabic AI text for S-008 corpus using z-ai-web-dev-sdk.
 * Outputs JSON array to /home/z/my-project/datasets/_cache/s008/ar-ai-entries.json
 * Uses rate-limit delays (2s between calls) to avoid 429 errors.
 */

import ZAI from "/home/z/.bun/install/global/node_modules/z-ai-web-dev-sdk";
import fs from "fs";

const TARGET = parseInt(process.env.TARGET || "100", 10);
const OUT_PATH =
  "/home/z/my-project/datasets/_cache/s008/ar-ai-entries.json";
const DELAY_MS = 2500; // 2.5s between requests

const PROMPTS = [
  "اكتب خبراً صحفياً عن التكنولوجيا في العالم العربي. بين 40 و120 كلمة.",
  "اكتب مقالاً إخبارياً عن الاقتصاد والتجارة في الشرق الأوسط. بين 40 و120 كلمة.",
  "اكتب تقريراً إخبارياً عن التعليم في الدول العربية. بين 40 و120 كلمة.",
  "اكتب خبراً عن الرياضة في العالم العربي. بين 40 و120 كلمة.",
  "اكتب مقالاً عن الثقافة والفنون العربية المعاصرة. بين 40 و120 كلمة.",
  "اكتب تقريراً عن البيئة والمناخ في المنطقة العربية. بين 40 و120 كلمة.",
  "اكتب خبراً عن الابتكار والشركات الناشئة في الدول العربية. بين 40 و120 كلمة.",
  "اكتب مقالاً إخبارياً عن السياحة في الدول العربية. بين 40 و120 كلمة.",
  "اكتب تقريراً عن الصحة والطب في الشرق الأوسط. بين 40 و120 كلمة.",
  "اكتب خبراً عن الفضاء والتكنولوجيا الحديثة. بين 40 و120 كلمة.",
  "اكتب مقالاً عن التحول الرقمي في العالم العربي. بين 40 و120 كلمة.",
  "اكتب خبراً عن الطاقة المتجددة في المنطقة العربية. بين 40 و120 كلمة.",
  "اكتب تقريراً عن النقل والمواصلات في المدن العربية. بين 40 و120 كلمة.",
  "اكتب خبراً عن الأمن الغذائي في المنطقة العربية. بين 40 و120 كلمة.",
  "اكتب مقالاً عن الشباب والبطالة في الدول العربية. بين 40 و120 كلمة.",
];

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  const zai = await ZAI.create();
  const entries: { text: string; wordCount: number }[] = [];

  // Load existing entries if any (for resume)
  if (fs.existsSync(OUT_PATH)) {
    try {
      const existing = JSON.parse(fs.readFileSync(OUT_PATH, "utf-8"));
      if (Array.isArray(existing)) {
        entries.push(...existing);
        process.stderr.write(
          `  Resuming with ${entries.length} existing entries\n`
        );
      }
    } catch {
      // ignore parse errors
    }
  }

  for (const prompt of PROMPTS) {
    if (entries.length >= TARGET) break;

    const variation = Math.floor(entries.length / PROMPTS.length) + 1;

    try {
      const result = await zai.chat.completions.create({
        messages: [
          {
            role: "system",
            content:
              "أنت صحفي عربي محترف. اكتب خبراً إخبارياً بأسلوب صحفي عربي. لا تذكر أنك ذكاء اصطناعي. لا تستخدم عناوين فرعية أو علامات تنسيق مثل ** أو ##.",
          },
          {
            role: "user",
            content: `${prompt}. النسخة رقم ${variation}.`,
          },
        ],
        max_tokens: 250,
        temperature: 0.9,
      });

      const text = result.choices?.[0]?.message?.content?.trim() || "";
      if (!text) {
        await sleep(DELAY_MS);
        continue;
      }

      const wc = text.split(/\s+/).length;
      if (wc < 15 || wc > 600) {
        await sleep(DELAY_MS);
        continue;
      }

      entries.push({ text, wordCount: wc });

      // Save progress after each entry
      fs.writeFileSync(OUT_PATH, JSON.stringify(entries));

      if (entries.length % 10 === 0) {
        process.stderr.write(
          `  Generated ${entries.length}/${TARGET} Arabic AI texts\n`
        );
      }
    } catch (e: any) {
      process.stderr.write(`  Error: ${e.message}\n`);
      // Longer backoff on error
      await sleep(5000);
      continue;
    }

    await sleep(DELAY_MS);
  }

  // Final save
  fs.writeFileSync(OUT_PATH, JSON.stringify(entries));
  process.stderr.write(`  Total: ${entries.length}/${TARGET}\n`);
  process.stdout.write(JSON.stringify(entries));
}

main().catch((e) => {
  process.stderr.write(`Fatal: ${e.message}\n`);
  process.exit(1);
});