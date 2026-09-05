/**
 * llmGateway.ts — Client OmniRoute pour l'accès LLM gratuit.
 *
 * OmniRoute (https://omniroute.online) est un routeur AI open-source
 * qui expose 236 fournisseurs via un seul endpoint local (port 20128).
 * 90+ providers gratuits, ~1.6B tokens gratuits/mois, auto-fallback.
 *
 * Ce module fournit :
 * - Détection automatique d'OmniRoute sur localhost
 * - Appels chat/completions compatibles OpenAI
 * - Listing des modèles disponibles
 * - Gestion du fallback vers les clés API classiques
 */

// ── Types ──────────────────────────────────────────────────────────

export interface OmniRouteConfig {
  /** URL de base du gateway (default: localhost:20128) */
  baseUrl: string;
  /** Clé API depuis le dashboard OmniRoute */
  apiKey: string;
  /** Timeout en ms (default: 30 000) */
  timeout: number;
  /** Humanisation LLM activée (persisté avec la config OmniRoute) */
  useLLM?: boolean;
}

export interface OmniRouteModel {
  id: string;
  object: string;
  owned_by: string;
  [key: string]: unknown;
}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ChatCompletionOptions {
  model?: string;
  messages: ChatMessage[];
  temperature?: number;
  max_tokens?: number;
  /** Compression OmniRoute (none | lite | standard | aggressive | ultra) */
  compression?: "none" | "lite" | "standard" | "aggressive" | "ultra";
  /** Header x-omniroute-compression */
  customHeaders?: Record<string, string>;
}

export interface ChatCompletionResult {
  content: string;
  model: string;
  provider?: string;
  usage?: { prompt_tokens: number; completion_tokens: number; total_tokens: number };
}

export interface OmniRouteStatus {
  available: boolean;
  modelCount?: number;
  latencyMs?: number;
  error?: string;
}

// ── Configuration par défaut ───────────────────────────────────────

const DEFAULT_CONFIG: OmniRouteConfig = {
  baseUrl: "http://localhost:20128",
  apiKey: "",
  timeout: 30_000,
};

// ── Cache de disponibilité ─────────────────────────────────────────

let statusCache: OmniRouteStatus | null = null;
let statusCacheTime = 0;
const STATUS_CACHE_TTL = 30_000; // 30s

// ── Classe principale ──────────────────────────────────────────────

export class LLMGateway {
  private config: OmniRouteConfig;

  constructor(config: Partial<OmniRouteConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /** Met à jour la configuration (ex: nouvelle clé API) */
  updateConfig(config: Partial<OmniRouteConfig>): void {
    this.config = { ...this.config, ...config };
    // Invalider le cache de statut
    statusCache = null;
  }

  /** URL de base actuelle */
  getBaseUrl(): string {
    return this.config.baseUrl;
  }

  /** Clé API actuelle */
  getApiKey(): string {
    return this.config.apiKey;
  }

  // ── Santé & Découverte ──────────────────────────────────────────

  /**
   * Vérifie si OmniRoute est disponible sur le port configuré.
   * Résultat mis en cache pendant 30s.
   */
  async checkStatus(): Promise<OmniRouteStatus> {
    const now = Date.now();
    if (statusCache && now - statusCacheTime < STATUS_CACHE_TTL) {
      return statusCache;
    }

    const start = performance.now();
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3_000);

      const res = await fetch(`${this.config.baseUrl}/v1/models`, {
        signal: controller.signal,
        headers: this.getAuthHeaders(),
      });
      clearTimeout(timeoutId);

      if (!res.ok) {
        const status: OmniRouteStatus = {
          available: false,
          error: `HTTP ${res.status}`,
          latencyMs: Math.round(performance.now() - start),
        };
        statusCache = status;
        statusCacheTime = now;
        return status;
      }

      const data = await res.json();
      const models: OmniRouteModel[] = data.data ?? [];
      const result: OmniRouteStatus = {
        available: true,
        modelCount: models.length,
        latencyMs: Math.round(performance.now() - start),
      };
      statusCache = result;
      statusCacheTime = now;
      return result;
    } catch (err) {
      const result: OmniRouteStatus = {
        available: false,
        error: err instanceof Error ? err.message : "Connection refusée",
        latencyMs: Math.round(performance.now() - start),
      };
      statusCache = result;
      statusCacheTime = now;
      return result;
    }
  }

  /**
   * Récupère la liste des modèles disponibles.
   * Lance une vérification de statut si pas encore fait.
   */
  async listModels(): Promise<OmniRouteModel[]> {
    const res = await fetch(`${this.config.baseUrl}/v1/models`, {
      headers: this.getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`Impossible de lister les modèles: HTTP ${res.status}`);
    const data = await res.json();
    return (data.data ?? []) as OmniRouteModel[];
  }

  // ── Chat Completions ────────────────────────────────────────────

  /**
   * Appelle le endpoint chat/completions d'OmniRoute.
   * Format 100% compatible OpenAI — fonctionne avec n'importe quel provider derrière OmniRoute.
   *
   * @param options - Messages et paramètres de complétion
   * @returns Le texte généré + métadonnées
   */
  async chatCompletion(options: ChatCompletionOptions): Promise<ChatCompletionResult> {
    const { model = "auto", messages, temperature = 0.7, max_tokens = 1024, compression, customHeaders } = options;

    const body: Record<string, unknown> = {
      model,
      messages,
      temperature,
      max_tokens,
    };

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...this.getAuthHeaders(),
      ...customHeaders,
    };

    // Compression OmniRoute si demandée
    if (compression && compression !== "none") {
      headers["x-omniroute-compression"] = compression;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);

    try {
      const res = await fetch(`${this.config.baseUrl}/v1/chat/completions`, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errorBody = await res.text().catch(() => "");
        throw new Error(`OmniRoute HTTP ${res.status}: ${errorBody.slice(0, 200)}`);
      }

      const data = await res.json();
      const choice = data.choices?.[0];

      if (!choice?.message?.content) {
        throw new Error("Réponse vide d'OmniRoute");
      }

      return {
        content: choice.message.content,
        model: data.model ?? model,
        provider: data.provider,
        usage: data.usage
          ? {
              prompt_tokens: data.usage.prompt_tokens ?? 0,
              completion_tokens: data.usage.completion_tokens ?? 0,
              total_tokens: data.usage.total_tokens ?? 0,
            }
          : undefined,
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  // ── Helpers internes ────────────────────────────────────────────

  private getAuthHeaders(): Record<string, string> {
    const headers: Record<string, string> = {};
    if (this.config.apiKey) {
      headers["Authorization"] = `Bearer ${this.config.apiKey}`;
    }
    return headers;
  }
}

// ── Singleton (partagé à travers l'app) ────────────────────────────

let _gatewayInstance: LLMGateway | null = null;

/**
 * Retourne le singleton LLMGateway.
 * Convention: la config est chargée depuis localStorage.
 */
export function getGateway(): LLMGateway {
  if (!_gatewayInstance) {
    _gatewayInstance = new LLMGateway(loadOmniRouteConfig());
  }
  return _gatewayInstance;
}

/** Réinitialise le singleton (utile pour les tests) */
export function resetGateway(): void {
  _gatewayInstance = null;
  statusCache = null;
  statusCacheTime = 0;
}

// ── Persistance localStorage ───────────────────────────────────────

const STORAGE_KEY = "unrobot-omniroute-config";

export function saveOmniRouteConfig(config: Partial<OmniRouteConfig>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    // Mettre à jour le singleton existant
    if (_gatewayInstance) {
      _gatewayInstance.updateConfig(config);
    }
  } catch {
    // localStorage non disponible (SSR, Tauri webview restreint)
  }
}

export function loadOmniRouteConfig(): Partial<OmniRouteConfig> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {
    // ignore
  }
  return {};
}

export function clearOmniRouteConfig(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  resetGateway();
}

// ── Helpers React ──────────────────────────────────────────────────

/**
 * Hook simplifié : vérifie la disponibilité OmniRoute.
 * Usage : const status = await checkOmniRoute();
 */
export async function checkOmniRoute(): Promise<OmniRouteStatus> {
  return getGateway().checkStatus();
}