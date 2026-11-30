#!/usr/bin/env tsx
/**
 * UnRobot API Server — Serveur REST léger pour l'analyse et l'humanisation de texte.
 *
 * Sécurité (durcissement PR S1, renforcé PR S2) :
 *   - écoute UNIQUEMENT sur 127.0.0.1 (jamais 0.0.0.0)
 *   - contrôle du header Host (anti DNS-rebinding) : seules les formes
 *     127.0.0.1:<port>, localhost:<port> et [::1]:<port> sont acceptées
 *   - authentification OBLIGATOIRE : UNROBOT_API_TOKEN s'il est fourni, sinon un
 *     token aléatoire est généré au démarrage et affiché une seule fois.
 *     Échappatoire explicite pour le dev local : UNROBOT_ALLOW_UNAUTHENTICATED=1
 *     (non recommandé, journalisée au démarrage).
 *   - CORS fermé par défaut : aucune origine n'est autorisée sauf celles listées
 *     dans UNROBOT_CORS_ORIGINS (séparées par des virgules). Toute requête portant
 *     une origine non autorisée est refusée en 403.
 *   - taille de body limitée (1 Mo par défaut, UNROBOT_MAX_BODY_BYTES)
 *   - les erreurs 5xx ne renvoient jamais le message interne au client
 *
 * Utilisation :
 *   npx tsx src/api/server.ts
 *   PORT=4000 UNROBOT_API_TOKEN=mon-secret npx tsx src/api/server.ts
 *   UNROBOT_CORS_ORIGINS=http://localhost:5173 npx tsx src/api/server.ts
 *
 * Endpoints (source de vérité : le tableau `routes` plus bas — les endpoints
 * /api/targeted-humanize* qui figuraient ici n'ont jamais été implémentés et ont
 * été retirés de la documentation) :
 *   GET  /api/health                 — Vérification de l'état du serveur
 *   POST /api/analyze                — Analyse complète d'un texte
 *   POST /api/humanize               — Humanisation d'un texte
 *   POST /api/detect-humanization    — Détection d'humanisation
 */

import { randomBytes, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import * as http from "node:http";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** Version exposée par /api/health : lue depuis package.json (plus de constante figée). */
function readPackageVersion(): string {
  try {
    const raw = readFileSync(new URL("../../package.json", import.meta.url), "utf-8");
    const pkg = JSON.parse(raw) as { version?: unknown };
    return typeof pkg.version === "string" ? pkg.version : "0.0.0";
  } catch {
    return "0.0.0";
  }
}

const VERSION = readPackageVersion();
const DEFAULT_PORT = 3456;
const port = parseInt(process.env.PORT ?? String(DEFAULT_PORT), 10);
const HOST = "127.0.0.1"; // durci : écoute locale uniquement
const MAX_BODY_BYTES = parseInt(process.env.UNROBOT_MAX_BODY_BYTES ?? String(1024 * 1024), 10);

// Auth : token explicite > token éphémère généré > désactivation explicite.
const ALLOW_UNAUTHENTICATED = process.env.UNROBOT_ALLOW_UNAUTHENTICATED === "1";
const ENV_TOKEN = process.env.UNROBOT_API_TOKEN ?? "";
const EPHEMERAL_TOKEN = ENV_TOKEN === "" && !ALLOW_UNAUTHENTICATED;
const API_TOKEN = ENV_TOKEN !== ""
  ? ENV_TOKEN
  : EPHEMERAL_TOKEN
    ? randomBytes(32).toString("hex")
    : "";

/** Origines autorisées à appeler l'API depuis un navigateur (vide = aucune). */
const CORS_ORIGINS = (process.env.UNROBOT_CORS_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

/** Hosts acceptés : bloque les attaques par rebinding DNS sur un nom tiers. */
const ALLOWED_HOSTS = new Set([`127.0.0.1:${port}`, `localhost:${port}`, `[::1]:${port}`]);

// ── Types ──────────────────────────────────────────────────────────

interface Route {
  method: string;
  /** Chemin documenté — sert aussi à construire la liste des endpoints disponibles. */
  path: string;
  /** Description courte exposée dans le 404 et le banner de démarrage. */
  summary: string;
  pattern: RegExp;
  handler: (body: unknown, params: Record<string, string>) => Promise<ApiResponse>;
}

interface ApiResponse {
  status: number;
  body: unknown;
}

// ── Helpers HTTP ───────────────────────────────────────────────────

/**
 * En-têtes CORS pour l'origine demandée.
 * Retourne null si l'origine n'est pas dans UNROBOT_CORS_ORIGINS : l'appelant
 * doit alors refuser la requête. Sans header Origin (curl, script local), aucun
 * en-tête CORS n'est ajouté : le navigateur n'a donc aucun accès cross-origin.
 */
function resolveCorsHeaders(origin: string | undefined): Record<string, string> | null {
  if (!origin) return { Vary: "Origin" };
  if (!CORS_ORIGINS.includes(origin)) return null;
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "600",
    Vary: "Origin",
  };
}

function jsonResponse(
  res: http.ServerResponse,
  status: number,
  data: unknown,
  headers: Record<string, string> = {},
): void {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body, "utf-8"),
    ...headers,
  });
  res.end(body);
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    let tooLarge = false;
    req.on("data", (chunk: Buffer) => {
      if (tooLarge) return;
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        tooLarge = true;
        chunks.length = 0;
        // On cesse de consommer le corps mais on ne détruit PAS la socket ici :
        // il faut d'abord laisser le handler d'erreur écrire le 413, sinon le
        // client (corps chunked sans Content-Length) voit une connexion coupée.
        req.pause();
        reject(Object.assign(new Error(`Corps de requête trop volumineux (limite : ${MAX_BODY_BYTES} octets).`), { statusCode: 413 }));
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (!tooLarge) resolve(Buffer.concat(chunks).toString("utf-8"));
    });
    req.on("error", reject);
  });
}

/**
 * Réponse 413 : le corps de la requête n'est pas lu en entier, la connexion est
 * donc fermée après l'envoi de la réponse (sinon le client peut recevoir une
 * réinitialisation de connexion à la place du 413).
 */
function respondBodyTooLarge(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  headers: Record<string, string>,
): void {
  res.once("finish", () => req.destroy());
  jsonResponse(
    res,
    413,
    { error: `Corps de requête trop volumineux (limite : ${MAX_BODY_BYTES} octets).` },
    { Connection: "close", ...headers },
  );
}

/** Comparaison à temps constant (évite de fuiter le token par timing). */
function tokenMatches(provided: string): boolean {
  const a = Buffer.from(provided, "utf-8");
  const b = Buffer.from(API_TOKEN, "utf-8");
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Authentification : un Bearer token est exigé sur toute route (sauf /api/health,
 * laissé ouvert pour les sondes de liveness). Le token vaut UNROBOT_API_TOKEN,
 * ou un token éphémère généré au démarrage s'il n'est pas configuré. L'accès
 * libre n'existe que si UNROBOT_ALLOW_UNAUTHENTICATED=1.
 */
function isAuthorized(req: http.IncomingMessage, pathname: string): boolean {
  if (API_TOKEN === "" || pathname === "/api/health") return true;
  const header = req.headers.authorization ?? "";
  const prefix = "Bearer ";
  if (!header.startsWith(prefix)) return false;
  return tokenMatches(header.slice(prefix.length));
}

// ── Cache des modules dynamiques ───────────────────────────────────

let _analyzeText: ((text: string) => unknown) | null = null;
let _performHumanize: ((text: string, options: unknown) => unknown) | null = null;
let _detectHumanization: ((text: string, minScore: number) => unknown) | null = null;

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
  const stats = performHumanize(text, options) as Record<string, unknown>;

  return {
    status: 200,
    body: {
      humanizedText: stats.humanizedText,
      scoreBefore: stats.scoreBefore,
      scoreAfter: stats.scoreAfter,
      modificationsCount: stats.modificationsCount,
      passes: stats.passes,
      mode: stats.mode,
      intensity: stats.intensity,
      humanScoreTriColor: stats.humanScoreTriColor,
      semanticFidelity: stats.semanticFidelity,
      zipPyEntropy: stats.zipPyEntropy,
      wordDelta: stats.wordDelta,
      fiveGramBreakage: stats.fiveGramBreakage,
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
  { method: "GET", path: "/api/health", summary: "État du serveur", pattern: /^\/api\/health$/, handler: () => Promise.resolve(handleHealth()) },
  { method: "POST", path: "/api/analyze", summary: "Analyse complète", pattern: /^\/api\/analyze$/, handler: handleAnalyze },
  { method: "POST", path: "/api/humanize", summary: "Humanisation", pattern: /^\/api\/humanize$/, handler: handleHumanize },
  { method: "POST", path: "/api/detect-humanization", summary: "Détection d'humanisation", pattern: /^\/api\/detect-humanization$/, handler: handleDetectHumanization },
];

// ── Serveur HTTP ───────────────────────────────────────────────────

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://localhost:${port}`);
  const pathname = url.pathname;
  const method = req.method ?? "GET";

  // 1. Anti DNS-rebinding : le Host doit être une des formes locales attendues.
  const host = (req.headers.host ?? "").toLowerCase();
  if (!ALLOWED_HOSTS.has(host)) {
    jsonResponse(res, 421, {
      error: "Host non autorisé : le serveur n'accepte que 127.0.0.1 et localhost.",
    });
    return;
  }

  // 2. CORS : aucune origine autorisée par défaut.
  const corsHeaders = resolveCorsHeaders(req.headers.origin);
  if (corsHeaders === null) {
    jsonResponse(res, 403, {
      error: "Origine non autorisée : ajouter cette origine à UNROBOT_CORS_ORIGINS.",
    });
    return;
  }

  // 3. Préflight CORS
  if (method === "OPTIONS") {
    res.writeHead(204, corsHeaders);
    res.end();
    return;
  }

  // 4. Authentification
  if (!isAuthorized(req, pathname)) {
    res.writeHead(401, {
      "Content-Type": "application/json; charset=utf-8",
      "WWW-Authenticate": "Bearer",
      ...corsHeaders,
    });
    res.end(JSON.stringify({ error: "Non autorisé : token manquant ou invalide." }));
    return;
  }

  // Recherche de la route correspondante
  const route = routes.find(
    (r) => r.method === method && r.pattern.test(pathname),
  );

  if (!route) {
    // Liste dérivée du tableau `routes` : plus d'endpoint fantôme annoncé.
    jsonResponse(res, 404, {
      error: "Endpoint non trouvé.",
      availableEndpoints: routes.map((r) => `${r.method} ${r.path}`),
    }, corsHeaders);
    return;
  }

  try {
    let body: unknown = {};
    if (method === "POST") {
      // Rejet rapide si Content-Length dépasse la limite (réponse 413 propre)
      const contentLength = parseInt(req.headers["content-length"] ?? "0", 10);
      if (contentLength > MAX_BODY_BYTES) {
        respondBodyTooLarge(req, res, corsHeaders);
        return;
      }
      const raw = await readBody(req);
      if (raw.trim()) {
        body = JSON.parse(raw);
      }
    }

    const response = await route.handler(body, {});
    jsonResponse(res, response.status, response.body, corsHeaders);
  } catch (err) {
    const statusCode = (err as { statusCode?: number }).statusCode;
    const isParseError = err instanceof SyntaxError;
    const status = statusCode ?? (isParseError ? 400 : 500);

    if (status >= 500) {
      // Détail conservé dans les logs locaux, jamais renvoyé au client.
      console.error("[server] Erreur interne:", err);
      jsonResponse(res, status, { error: "Erreur interne du serveur." }, corsHeaders);
      return;
    }

    if (status === 413) {
      respondBodyTooLarge(req, res, corsHeaders);
      return;
    }

    const message = isParseError
      ? "Corps JSON invalide."
      : err instanceof Error
        ? err.message
        : "Requête invalide.";
    jsonResponse(res, status, { error: message }, corsHeaders);
  }
});

/**
 * Ouvre l'écoute HTTP. Séparé de l'import pour qu'un test puisse instancier
 * plusieurs configurations (auth, CORS, limites) sur des ports éphémères sans
 * qu'importer le module ouvre un port de lui-même.
 */
export function start(): void {
  server.listen(port, HOST, () => {
  const authMode = EPHEMERAL_TOKEN
    ? "token éphémère généré au démarrage"
    : API_TOKEN !== ""
      ? "token requis (UNROBOT_API_TOKEN)"
      : "DÉSACTIVÉE (UNROBOT_ALLOW_UNAUTHENTICATED=1) — non recommandé";
  const corsMode = CORS_ORIGINS.length > 0 ? CORS_ORIGINS.join(", ") : "aucune origine autorisée";

  console.log(`
╔══════════════════════════════════════════════════════════════╗
║               UnRobot API Server v${VERSION.padEnd(5)}                  ║
╚══════════════════════════════════════════════════════════════╝

  Serveur démarré sur http://${HOST}:${port} (écoute locale uniquement)
  Authentification : ${authMode}
  Origines CORS    : ${corsMode}
  Limite body      : ${MAX_BODY_BYTES} octets

  Endpoints disponibles :
${routes.map((r) => `    ${r.method.padEnd(4)} ${r.path.padEnd(26)} — ${r.summary}`).join("\n")}
`);

  if (EPHEMERAL_TOKEN) {
    console.log(`  Token de session (non journalisé ailleurs) :\n    ${API_TOKEN}\n  → export UNROBOT_API_TOKEN=${API_TOKEN}\n`);
  }

  console.log(`  Exemple :
    curl -X POST http://${HOST}:${port}/api/analyze \\
      -H "Authorization: Bearer $UNROBOT_API_TOKEN" \\
      -H "Content-Type: application/json" \\
      -d '{"text":"Votre texte ici"}'
`);
  });
}

export { server };

/** Vrai seulement si ce fichier est le script lancé (pas importé par un test). */
function isEntryPoint(): boolean {
  const entry = process.argv[1];
  if (entry === undefined) return false;
  try {
    return fileURLToPath(import.meta.url) === resolve(entry);
  } catch {
    return false;
  }
}

if (isEntryPoint()) start();