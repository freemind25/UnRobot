#!/usr/bin/env tsx
/**
 * UnRobot API Server — Serveur REST léger pour l'analyse et l'humanisation de texte.
 *
 * Sécurité (durcissement PR S1) :
 *   - écoute UNIQUEMENT sur 127.0.0.1 (jamais 0.0.0.0)
 *   - taille de body limitée (1 Mo par défaut, UNROBOT_MAX_BODY_BYTES)
 *   - authentification optionnelle par token : si UNROBOT_API_TOKEN est défini,
 *     tous les endpoints exigent "Authorization: Bearer <token>"
 *
 * Utilisation :
 *   npx tsx src/api/server.ts
 *   PORT=4000 npx tsx src/api/server.ts
 *   UNROBOT_API_TOKEN=mon-secret npx tsx src/api/server.ts
 *
 * Endpoints :
 *   POST /api/analyze                — Analyse complète d'un texte
 *   POST /api/humanize               — Humanisation d'un texte
 *   POST /api/detect-humanization     — Détection d'humanisation
 *   POST /api/targeted-humanize       — Humanisation ciblée phrase par phrase (F4-F7)
 *   POST /api/targeted-humanize/apply — Appliquer une proposition spécifique
 *   GET  /api/targeted-humanize/versions/:id — Restaurer une version (F8)
 *   GET  /api/health                 — Vérification de l'état du serveur
 */

import * as http from "node:http";

const VERSION = "0.1.0";
const DEFAULT_PORT = 3456;
const port = parseInt(process.env.PORT ?? String(DEFAULT_PORT), 10);
const HOST = "127.0.0.1"; // durci : écoute locale uniquement
const API_TOKEN = process.env.UNROBOT_API_TOKEN ?? "";
const MAX_BODY_BYTES = parseInt(process.env.UNROBOT_MAX_BODY_BYTES ?? String(1024 * 1024), 10);

// ── Types ──────────────────────────────────────────────────────────

interface Route {
  method: string;
  pattern: RegExp;
  handler: (body: unknown, params: Record<string, string>) => Promise<ApiResponse>;
}

interface ApiResponse {
  status: number;
  body: unknown;
}

// ── Helpers HTTP ───────────────────────────────────────────────────

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "86400",
};

function jsonResponse(res: http.ServerResponse, status: number, data: unknown): void {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body, "utf-8"),
    ...CORS_HEADERS,
  });
  res.end(body);
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on("data", (chunk: Buffer) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(Object.assign(new Error(`Corps de requête trop volumineux (limite : ${MAX_BODY_BYTES} octets).`), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf-8")));
    req.on("error", reject);
  });
}

/**
 * Authentification minimale : si UNROBOT_API_TOKEN est défini, exige un Bearer
 * token valide sur toute route (sauf /api/health). Sinon, accès local libre —
 * le serveur n'écoute de toute façon que sur 127.0.0.1.
 */
function isAuthorized(req: http.IncomingMessage, pathname: string): boolean {
  if (!API_TOKEN || pathname === "/api/health") return true;
  const header = req.headers.authorization ?? "";
  return header === `Bearer ${API_TOKEN}`;
}

// ── Cache des modules dynamiques ───────────────────────────────────

let _analyzeText: ((text: string) => unknown) | null = null;
let _performHumanize: ((text: string, options: unknown) => unknown) | null = null;
let _detectHumanization: ((text: string, minScore: number) => unknown) | null = null;
let _performTargetedHumanize: ((text: string, options: unknown) => unknown) | null = null;
let _applyProposal: ((text: string, sentenceId: number, proposalIndex: number, result: unknown) => unknown) | null = null;

async function getAnalyzeText() {
  if (!_analyzeText) {
    const mod = await import("../lib/textAnalysis.js");
    _analyzeText = mod.analyzeText as (text: string) => unknown;
  }
  return _analyzeText!;
}

async function getPerformHumanize() {
  if (!_performHumanize) {
    const mod = await import("../lib/humanizer.js");
    _performHumanize = mod.performHumanize as (text: string, options: unknown) => unknown;
  }
  return _performHumanize!;
}

async function getDetectHumanization() {
  if (!_detectHumanization) {
    const mod = await import("../lib/humanizationDetector.js");
    _detectHumanization = mod.detectHumanization as (text: string, minScore: number) => unknown;
  }
  return _detectHumanization!;
}

async function getPerformTargetedHumanize() {
  if (!_performTargetedHumanize) {
    const mod = await import("../lib/targetedHumanizer.js");
    _performTargetedHumanize = mod.performTargetedHumanize as (text: string, options: unknown) => unknown;
  }
  return _performTargetedHumanize!;
}

async function getApplyProposal() {
  if (!_applyProposal) {
    const mod = await import("../lib/targetedHumanizer.js");
    _applyProposal = mod.applyProposal as (text: string, sentenceId: number, proposalIndex: number, result: unknown) => unknown;
  }
  return _applyProposal!;
}

// ── Route handlers ─────────────────────────────────────────────────

async function handleAnalyze(_body: unknown): Promise<ApiResponse> {
  const body = _body as Record<string, unknown>;
  const text = typeof body.text === "string" ? body.text : "";

  if (!text.trim()) {
    return { status: 400, body: { error: "Le champ 'text' est requis et ne doit pas être vide." } };
  }

  const analyzeText = await getAnalyzeText();
  const result = analyzeText(text);
  return { status: 200, body: result };
}

async function handleHumanize(_body: unknown): Promise<ApiResponse> {
  const body = _body as Record<string, unknown>;
  const text = typeof body.text === "string" ? body.text : "";

  if (!text.trim()) {
    return { status: 400, body: { error: "Le champ 'text' est requis et ne doit pas être vide." } };
  }

  const options: Record<string, unknown> = {};
  if (typeof body.intensity === "string") options.intensity = body.intensity;
  if (typeof body.mode === "string") options.mode = body.mode;
  if (typeof body.targetScore === "number") options.targetScore = body.targetScore;
  if (typeof body.maxPasses === "number") options.maxPasses = body.maxPasses;

  const performHumanize = await getPerformHumanize();
  const stats = performHumanize(text, options);

  return {
    status: 200,
    body: {
      humanizedText: (stats as Record<string, unknown>).humanizedText,
      scoreBefore: (stats as Record<string, unknown>).scoreBefore,
      scoreAfter: (stats as Record<string, unknown>).scoreAfter,
      modificationsCount: (stats as Record<string, unknown>).modificationsCount,
      passes: (stats as Record<string, unknown>).passes,
      mode: (stats as Record<string, unknown>).mode,
      intensity: (stats as Record<string, unknown>).intensity,
    },
  };
}

async function handleDetectHumanization(_body: unknown): Promise<ApiResponse> {
  const body = _body as Record<string, unknown>;
  const text = typeof body.text === "string" ? body.text : "";
  const minScore = typeof body.minScore === "number" ? body.minScore : 50;

  if (!text.trim()) {
    return { status: 400, body: { error: "Le champ 'text' est requis et ne doit pas être vide." } };
  }

  // D'abord obtenir le score IA pour le passer au détecteur
  const analyzeText = await getAnalyzeText();
  const analysis = analyzeText(text) as Record<string, unknown>;

  const detectHumanization = await getDetectHumanization();
  const result = detectHumanization(text, analysis.score as number);

  return { status: 200, body: result };
}

async function handleTargetedHumanize(_body: unknown): Promise<ApiResponse> {
  const body = _body as Record<string, unknown>;
  const text = typeof body.text === "string" ? body.text : "";

  if (!text.trim()) {
    return { status: 400, body: { error: "Le champ 'text' est requis et ne doit pas être vide." } };
  }

  const options: Record<string, unknown> = {};
  if (typeof body.rewriteThreshold === "number") options.rewriteThreshold = body.rewriteThreshold;
  if (typeof body.proposalCount === "number") options.proposalCount = body.proposalCount;
  if (typeof body.mode === "string") options.mode = body.mode;
  if (typeof body.forceIntensity === "string") options.forceIntensity = body.forceIntensity;
  if (Array.isArray(body.previousHistory)) options.previousHistory = body.previousHistory;

  const performTargetedHumanize = await getPerformTargetedHumanize();
  const result = performTargetedHumanize(text, options) as Record<string, unknown>;

  // Retourner le résultat complet mais sans le texte intégral des history snapshots (trop lourd)
  return {
    status: 200,
    body: {
      humanizedText: result.humanizedText,
      rewrittenCount: result.rewrittenCount,
      ignoredCount: result.ignoredCount,
      scoreBefore: result.scoreBefore,
      scoreAfter: result.scoreAfter,
      mode: result.mode,
      verification: result.verification,
      rewrites: (result.rewrites as Record<string, unknown>[]).map(rw => ({
        sentenceId: rw.sentenceId,
        originalText: rw.originalText,
        originalScore: rw.originalScore,
        selectedProposal: rw.selectedProposal,
        intensity: rw.intensity,
        proposals: (rw.proposals as Record<string, unknown>[]).map(p => ({
          version: p.version,
          text: p.text,
          estimatedScore: p.estimatedScore,
          changesCount: (p.changes as unknown[])?.length ?? 0,
        })),
      })),
      historyCount: (result.history as unknown[])?.length ?? 0,
      currentVersionId: (result.currentSnapshot as Record<string, unknown>)?.id,
    },
  };
}

async function handleTargetedApplyProposal(_body: unknown): Promise<ApiResponse> {
  const body = _body as Record<string, unknown>;
  const text = typeof body.text === "string" ? body.text : "";
  const sentenceId = typeof body.sentenceId === "number" ? body.sentenceId : -1;
  const proposalIndex = typeof body.proposalIndex === "number" ? body.proposalIndex : 0;

  if (!text.trim() || sentenceId < 0) {
    return { status: 400, body: { error: "Les champs 'text', 'sentenceId' et 'proposalIndex' sont requis." } };
  }
  if (!body.result) {
    return { status: 400, body: { error: "Le champ 'result' (TargetedHumanizeResult) est requis." } };
  }

  const applyProp = await getApplyProposal();
  const { text: newText, updatedResult } = applyProp(text, sentenceId, proposalIndex, body.result) as {
    text: string;
    updatedResult: Record<string, unknown>;
  };

  return {
    status: 200,
    body: {
      text: newText,
      scoreAfter: updatedResult.scoreAfter,
      verification: updatedResult.verification,
    },
  };
}

function handleHealth(): ApiResponse {
  return {
    status: 200,
    body: {
      status: "ok",
      version: VERSION,
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    },
  };
}

// ── Définition des routes ──────────────────────────────────────────

const routes: Route[] = [
  { method: "POST", pattern: /^\/api\/analyze$/, handler: handleAnalyze },
  { method: "POST", pattern: /^\/api\/humanize$/, handler: handleHumanize },
  { method: "POST", pattern: /^\/api\/detect-humanization$/, handler: handleDetectHumanization },
  { method: "POST", pattern: /^\/api\/targeted-humanize$/, handler: handleTargetedHumanize },
  { method: "POST", pattern: /^\/api\/targeted-humanize\/apply$/, handler: handleTargetedApplyProposal },
  { method: "GET", pattern: /^\/api\/health$/, handler: () => Promise.resolve(handleHealth()) },
];

// ── Serveur HTTP ───────────────────────────────────────────────────

const server = http.createServer(async (req, res) => {
  // CORS preflight
  if (req.method === "OPTIONS") {
    res.writeHead(204, CORS_HEADERS);
    res.end();
    return;
  }

  const url = new URL(req.url ?? "/", `http://localhost:${port}`);
  const pathname = url.pathname;
  const method = req.method ?? "GET";

  // Authentification (si UNROBOT_API_TOKEN est défini)
  if (!isAuthorized(req, pathname)) {
    res.writeHead(401, {
      "Content-Type": "application/json; charset=utf-8",
      "WWW-Authenticate": "Bearer",
      ...CORS_HEADERS,
    });
    res.end(JSON.stringify({ error: "Non autorisé : token manquant ou invalide." }));
    return;
  }

  // Recherche de la route correspondante
  const route = routes.find(
    (r) => r.method === method && r.pattern.test(pathname),
  );

  if (!route) {
    jsonResponse(res, 404, {
      error: "Endpoint non trouvé.",
      availableEndpoints: [
        "POST /api/analyze",
        "POST /api/humanize",
        "POST /api/detect-humanization",
        "POST /api/targeted-humanize",
        "POST /api/targeted-humanize/apply",
        "GET  /api/health",
      ],
    });
    return;
  }

  try {
    let body: unknown = {};
    if (method === "POST") {
      // Rejet rapide si Content-Length dépasse la limite (réponse 413 propre)
      const contentLength = parseInt(req.headers["content-length"] ?? "0", 10);
      if (contentLength > MAX_BODY_BYTES) {
        jsonResponse(res, 413, {
          error: `Corps de requête trop volumineux (limite : ${MAX_BODY_BYTES} octets).`,
        });
        return;
      }
      const raw = await readBody(req);
      if (raw.trim()) {
        body = JSON.parse(raw);
      }
    }

    const response = await route.handler(body, {});
    jsonResponse(res, response.status, response.body);
  } catch (err) {
    const statusCode = (err as { statusCode?: number }).statusCode;
    const status = statusCode ?? (err instanceof SyntaxError ? 400 : 500);
    const message = err instanceof Error ? err.message : "Erreur interne du serveur.";
    if (status === 500) {
      console.error("[server] Erreur interne:", err);
    }
    jsonResponse(res, status, { error: message });
  }
});

server.listen(port, HOST, () => {
  console.log(`
╔══════════════════════════════════════════════════════════════╗
║               UnRobot API Server v${VERSION.padEnd(5)}                  ║
╚══════════════════════════════════════════════════════════════╝

  Serveur démarré sur http://${HOST}:${port} (écoute locale uniquement)
  Authentification : ${API_TOKEN ? "token requis (UNROBOT_API_TOKEN)" : "désactivée (définir UNROBOT_API_TOKEN pour activer)"}
  Limite body      : ${MAX_BODY_BYTES} octets

  Endpoints disponibles :
    POST /api/analyze                — Analyse complète
    POST /api/humanize               — Humanisation de texte
    POST /api/detect-humanization     — Détection d'humanisation
    POST /api/targeted-humanize       — Humanisation ciblée (F4-F7)
    POST /api/targeted-humanize/apply — Appliquer une proposition (F5)
    GET  /api/health                 — État du serveur

  Exemple :
    curl -X POST http://${HOST}:${port}/api/analyze \\
      -H "Content-Type: application/json" \\
      -d '{"text":"Votre texte ici"}'
`);
});