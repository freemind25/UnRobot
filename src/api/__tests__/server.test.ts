// @vitest-environment node
/**
 * Tests du serveur REST local (src/api/server.ts).
 *
 * Chaque scénario relit le module avec son propre environnement (auth, CORS,
 * limite de corps), car la configuration est lue à l'import. Le serveur écoute
 * sur un port éphémère et les requêtes passent par le vrai protocole HTTP :
 * ce sont les garanties annoncées dans l'en-tête du fichier qui sont vérifiées
 * ici (token obligatoire, Host local uniquement, CORS fermé, 413, pas de fuite
 * des erreurs internes).
 */
import { createServer, request as httpRequest } from "node:http";
import type { IncomingHttpHeaders } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import pkg from "../../../package.json";

const ENV_KEYS = [
  "PORT",
  "UNROBOT_API_TOKEN",
  "UNROBOT_ALLOW_UNAUTHENTICATED",
  "UNROBOT_CORS_ORIGINS",
  "UNROBOT_MAX_BODY_BYTES",
] as const;

const ORIGINAL_ENV: Record<string, string | undefined> = Object.fromEntries(
  ENV_KEYS.map((key) => [key, process.env[key]]),
);

const TOKEN = "jeton-de-test";
const TEXT = "Le chat dort sur le canapé. Il rêve peut-être de la mer.";

const closers: Array<() => Promise<void>> = [];

function restoreEnv(): void {
  for (const key of ENV_KEYS) {
    const value = ORIGINAL_ENV[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

async function freePort(): Promise<number> {
  const probe = createServer();
  await new Promise<void>((resolve) => probe.listen(0, "127.0.0.1", () => resolve()));
  const { port } = probe.address() as AddressInfo;
  await new Promise<void>((resolve) => probe.close(() => resolve()));
  return port;
}

interface RunningServer {
  base: string;
  port: number;
}

/** Importe le module avec un environnement donné et démarre l'écoute. */
async function startServer(env: Record<string, string> = {}): Promise<RunningServer> {
  restoreEnv();
  const port = await freePort();
  process.env.PORT = String(port);
  for (const [key, value] of Object.entries(env)) process.env[key] = value;

  // Le démarrage imprime un banner : on le tait pour garder la sortie lisible.
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.resetModules();
  const mod = await import("../server");

  await new Promise<void>((resolve, reject) => {
    mod.server.once("error", reject);
    mod.server.once("listening", () => resolve());
    mod.start();
  });

  closers.push(
    () =>
      new Promise<void>((resolve) => {
        mod.server.closeAllConnections?.();
        mod.server.close(() => resolve());
      }),
  );

  return { base: `http://127.0.0.1:${port}`, port };
}

function post(base: string, path: string, body: unknown, headers: Record<string, string> = {}) {
  return fetch(`${base}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function auth(): Record<string, string> {
  return { Authorization: `Bearer ${TOKEN}` };
}

/** Requête HTTP bas niveau : permet de forcer le header Host. */
function rawRequest(
  port: number,
  path: string,
  headers: Record<string, string>,
): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const req = httpRequest({ host: "127.0.0.1", port, path, method: "GET", headers }, (res) => {
      let body = "";
      res.setEncoding("utf-8");
      res.on("data", (chunk: string) => {
        body += chunk;
      });
      res.on("end", () => resolve({ status: res.statusCode ?? 0, body }));
    });
    req.on("error", reject);
    req.end();
  });
}

/**
 * POST sans Content-Length : Node envoie alors Transfer-Encoding: chunked, ce qui
 * fait passer la requête par la lecture incrémentale du corps (et non par le
 * rejet rapide sur l'en-tête Content-Length).
 */
function chunkedRequest(
  port: number,
  path: string,
  chunks: string[],
  headers: Record<string, string>,
): Promise<{ status: number; headers: IncomingHttpHeaders; body: string }> {
  return new Promise((resolve, reject) => {
    let settled = false;
    let status = 0;
    let responseHeaders: IncomingHttpHeaders = {};
    let body = "";

    const finish = (): void => {
      if (settled) return;
      settled = true;
      resolve({ status, headers: responseHeaders, body });
    };

    const req = httpRequest(
      {
        host: "127.0.0.1",
        port,
        path,
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
      },
      (res) => {
        status = res.statusCode ?? 0;
        responseHeaders = res.headers;
        res.setEncoding("utf-8");
        res.on("data", (chunk: string) => {
          body += chunk;
        });
        res.on("end", finish);
        // Le serveur détruit la socket après le 413 : la fin peut arriver en close.
        res.on("close", finish);
      },
    );

    req.on("error", (err) => {
      // Une socket coupée après réception de la réponse n'est pas un échec du test.
      if (status !== 0) finish();
      else reject(err);
    });

    for (const chunk of chunks) req.write(chunk);
    req.end();
  });
}

afterEach(async () => {
  await Promise.all(closers.splice(0).map((close) => close()));
  restoreEnv();
  vi.doUnmock("@/lib/textAnalysis.js");
  vi.restoreAllMocks();
});

describe("GET /api/health", () => {
  it("répond sans token et expose la version du package", async () => {
    const { base } = await startServer({ UNROBOT_API_TOKEN: TOKEN });

    const res = await fetch(`${base}/api/health`);

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/json; charset=utf-8");
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.status).toBe("ok");
    expect(body.version).toBe(pkg.version);
    expect(typeof body.uptime).toBe("number");
    expect(typeof body.timestamp).toBe("string");
  });
});

describe("authentification", () => {
  it("refuse une requête sans Bearer token", async () => {
    const { base } = await startServer({ UNROBOT_API_TOKEN: TOKEN });

    const res = await post(base, "/api/analyze", { text: TEXT });

    expect(res.status).toBe(401);
    expect(res.headers.get("www-authenticate")).toBe("Bearer");
    expect(await res.json()).toEqual({ error: "Non autorisé : token manquant ou invalide." });
  });

  it("refuse un token incorrect", async () => {
    const { base } = await startServer({ UNROBOT_API_TOKEN: TOKEN });

    const res = await post(base, "/api/analyze", { text: TEXT }, {
      Authorization: "Bearer pas-le-bon-jeton",
    });

    expect(res.status).toBe(401);
  });

  it("exige aussi un token quand aucun UNROBOT_API_TOKEN n'est configuré", async () => {
    // Sans variable, le serveur génère un token éphémère : l'accès n'est pas
    // ouvert pour autant, et le token n'est pas devinable depuis l'extérieur.
    const { base } = await startServer();

    const res = await post(base, "/api/analyze", { text: TEXT });

    expect(res.status).toBe(401);
  });

  it("accepte la requête avec le bon token et exécute l'analyse", async () => {
    const { base } = await startServer({ UNROBOT_API_TOKEN: TOKEN });

    const res = await post(base, "/api/analyze", { text: TEXT }, auth());

    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(typeof body.score).toBe("number");
  });

  it("n'exige pas de token si UNROBOT_ALLOW_UNAUTHENTICATED=1", async () => {
    const { base } = await startServer({ UNROBOT_ALLOW_UNAUTHENTICATED: "1" });

    const res = await post(base, "/api/analyze", { text: TEXT });

    expect(res.status).toBe(200);
  });
});

describe("anti DNS-rebinding", () => {
  it("refuse un Host qui n'est pas local", async () => {
    const { base, port } = await startServer({ UNROBOT_API_TOKEN: TOKEN });

    const res = await rawRequest(port, "/api/health", { Host: `attaquant.example:${port}` });

    expect(res.status).toBe(421);
    expect(JSON.parse(res.body)).toEqual({
      error: "Host non autorisé : le serveur n'accepte que 127.0.0.1 et localhost.",
    });
    expect(base).toContain("127.0.0.1");
  });
});

describe("CORS", () => {
  it("refuse une origine non déclarée", async () => {
    const { base } = await startServer({ UNROBOT_API_TOKEN: TOKEN });

    const res = await post(base, "/api/analyze", { text: TEXT }, {
      ...auth(),
      Origin: "https://attaquant.example",
    });

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({
      error: "Origine non autorisée : ajouter cette origine à UNROBOT_CORS_ORIGINS.",
    });
  });

  it("autorise une origine déclarée et répond au préflight", async () => {
    const { base } = await startServer({
      UNROBOT_API_TOKEN: TOKEN,
      UNROBOT_CORS_ORIGINS: "https://app.example",
    });

    const analyse = await post(base, "/api/analyze", { text: TEXT }, {
      ...auth(),
      Origin: "https://app.example",
    });
    expect(analyse.status).toBe(200);
    expect(analyse.headers.get("access-control-allow-origin")).toBe("https://app.example");

    const preflight = await fetch(`${base}/api/analyze`, {
      method: "OPTIONS",
      headers: { Origin: "https://app.example" },
    });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("access-control-allow-methods")).toBe("GET, POST, OPTIONS");
  });
});

describe("limite de corps", () => {
  it("répond 413 quand Content-Length dépasse la limite", async () => {
    const { base } = await startServer({ UNROBOT_API_TOKEN: TOKEN, UNROBOT_MAX_BODY_BYTES: "64" });

    const res = await post(base, "/api/analyze", { text: "x".repeat(200) }, auth());

    expect(res.status).toBe(413);
    expect(res.headers.get("connection")).toBe("close");
    expect(await res.json()).toEqual({
      error: "Corps de requête trop volumineux (limite : 64 octets).",
    });
  });

  it("répond 413 pour un corps chunked sans Content-Length", async () => {
    const { port } = await startServer({ UNROBOT_API_TOKEN: TOKEN, UNROBOT_MAX_BODY_BYTES: "64" });

    // 3 × 50 octets sans Content-Length : la limite de 64 n'est franchie qu'en
    // cours de lecture, donc par le chemin `readBody` (pas par le rejet rapide).
    const res = await chunkedRequest(
      port,
      "/api/analyze",
      ["x".repeat(50), "x".repeat(50), "x".repeat(50)],
      auth(),
    );

    expect(res.status).toBe(413);
    expect(res.headers.connection).toBe("close");
    expect(JSON.parse(res.body)).toEqual({
      error: "Corps de requête trop volumineux (limite : 64 octets).",
    });
  });
});

describe("erreurs internes", () => {
  it("répond 500 sans exposer le message interne au client", async () => {
    const internal = new Error("interne : sk-live-secret-ne-doit-pas-sortir");
    // Le module d'analyse est importé dynamiquement par le serveur : on le
    // remplace par une version qui échoue, pour exercer le chemin 500.
    vi.doMock("@/lib/textAnalysis.js", () => ({
      analyzeText: () => {
        throw internal;
      },
    }));
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    const { base } = await startServer({ UNROBOT_API_TOKEN: TOKEN });

    const res = await post(base, "/api/analyze", { text: TEXT }, auth());
    const body = (await res.json()) as Record<string, unknown>;

    expect(res.status).toBe(500);
    expect(body).toEqual({ error: "Erreur interne du serveur." });
    expect(JSON.stringify(body)).not.toContain("sk-live-secret");
    // Le détail, lui, reste dans les logs locaux (sinon il serait perdu).
    expect(errorLog).toHaveBeenCalled();
    const logged = errorLog.mock.calls.map((call) => call.map(String).join(" ")).join("\n");
    expect(logged).toContain("sk-live-secret-ne-doit-pas-sortir");
  });
});

describe("validation et erreurs", () => {
  it("répond 400 sur un corps JSON invalide", async () => {
    const { base } = await startServer({ UNROBOT_API_TOKEN: TOKEN });

    const res = await post(base, "/api/analyze", "{\"text\":", auth());

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Corps JSON invalide." });
  });

  it("répond 400 quand le texte est vide", async () => {
    const { base } = await startServer({ UNROBOT_API_TOKEN: TOKEN });

    const res = await post(base, "/api/analyze", { text: "   " }, auth());

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      error: "Le champ 'text' est requis et ne doit pas être vide.",
    });
  });

  it("répond 404 avec la liste des endpoints réels", async () => {
    const { base } = await startServer({ UNROBOT_API_TOKEN: TOKEN });

    const res = await fetch(`${base}/api/inexistant`, { headers: auth() });

    expect(res.status).toBe(404);
    const body = (await res.json()) as { error: string; availableEndpoints: string[] };
    expect(body.error).toBe("Endpoint non trouvé.");
    expect(body.availableEndpoints).toEqual([
      "GET /api/health",
      "POST /api/analyze",
      "POST /api/humanize",
      "POST /api/detect-humanization",
    ]);
  });
});

describe("routes métier", () => {
  it("transmet l'intensité demandée à /api/humanize", async () => {
    const { base } = await startServer({ UNROBOT_API_TOKEN: TOKEN });

    const res = await post(base, "/api/humanize", { text: TEXT, intensity: "light" }, auth());

    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.intensity).toBe("light");
    expect(typeof body.humanizedText).toBe("string");
    expect(typeof body.modificationsCount).toBe("number");
  });

  it("répond sur /api/detect-humanization", async () => {
    const { base } = await startServer({ UNROBOT_API_TOKEN: TOKEN });

    const res = await post(base, "/api/detect-humanization", { text: TEXT }, auth());

    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(typeof body.humanizationProbability).toBe("number");
    expect(typeof body.classificationLabel).toBe("string");
  });
});
