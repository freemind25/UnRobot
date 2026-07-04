/**
 * UnRobot Plugin System — Types & Interfaces
 *
 * Architecture extensible permettant d'ajouter :
 *   - Des modules d'analyse personnalisés (AnalysisModule-like)
 *   - Des transformations d'humanisation personnalisées
 *   - Des rapports/exports personnalisés
 *   - Des commandes Tauri personnalisées (bridge)
 *
 * Lifecycle : load() → activate() → [hooks fired] → deactivate() → unload()
 *
 * Convention de versioning sémantique : le plugin déclare sa compatibilité.
 */

// ── Plugin Identity ─────────────────────────────────────────────────

/** Identifiant de plugin : reverse-domain style. */
export type PluginId = string;

/** Version sémantique. */
export type SemVer = `${number}.${number}.${number}`;

// ── Plugin Manifest ─────────────────────────────────────────────────

export interface PluginManifest {
  /** Identifiant unique du plugin. */
  id: PluginId;
  /** Nom lisible. */
  name: string;
  /** Version du plugin. */
  version: SemVer;
  /** Description courte. */
  description: string;
  /** Auteur(s). */
  author: string;
  /** Licence. */
  license?: string;
  /** Version minimale d'UnRobot requise. */
  minAppVersion: SemVer;
  /** Version maximale d'UnRobot supportée (optionnel). */
  maxAppVersion?: SemVer;
  /** Tags pour le marketplace. */
  tags?: string[];
  /** Icône (nom de fichier dans le dossier du plugin ou URL data:). */
  icon?: string;
  /** Dossier principal (relatif au plugin root). */
  main?: string;
  /** Clé de hachage pour l'intégrité (SHA-256 du manifest). */
  hash?: string;
}

// ── Hook Points ─────────────────────────────────────────────────────

/** Points d'extension où un plugin peut se brancher. */
export type HookPoint =
  | "afterAnalysis"
  | "beforeAnalysis"
  | "afterHumanization"
  | "beforeHumanization"
  | "customReport"
  | "customExport"
  | "forensicsExtension"
  | "knowledgeUpdate"
  | "batchStart"
  | "batchEnd"
  | "tauriCommand"
  | "apiEndpoint"
  | "cliCommand"
  | string;

// ── Context passed to hooks ─────────────────────────────────────────

export interface AnalysisHookContext {
  text: string;
  result?: import("../textAnalysis").AIAnalysisResult;
  modifiedText?: string;
}

export interface HumanizationHookContext {
  originalText: string;
  humanizedText?: string;
  options?: Record<string, unknown>;
  stats?: Record<string, unknown>;
}

export interface ExportHookContext {
  format: string;
  data: Record<string, unknown>;
  outputPath?: string;
}

export interface HookContextMap {
  afterAnalysis: AnalysisHookContext;
  beforeAnalysis: AnalysisHookContext;
  afterHumanization: HumanizationHookContext;
  beforeHumanization: HumanizationHookContext;
  customReport: ExportHookContext;
  customExport: ExportHookContext;
  forensicsExtension: { text: string; indicators: Record<string, unknown> };
  knowledgeUpdate: { key: string; value: unknown };
  batchStart: { files: string[]; options?: Record<string, unknown> };
  batchEnd: { results: Record<string, unknown>[]; duration: number };
}

// ── Plugin Module Types ─────────────────────────────────────────────

/** Module d'analyse personnalisé fourni par un plugin. */
export interface PluginAnalysisModule {
  id: string;
  label: string;
  weight: number;
  description?: string;
  execute(text: string, ctx: import("../AnalysisModule").AnalysisContext): {
    score: number;
    data?: Record<string, number | string | boolean>;
  };
}

/** Règle d'humanisation personnalisée fournie par un plugin. */
export interface PluginHumanizeRule {
  id: string;
  type: string;
  reason: string;
  regex: RegExp;
  to: string | string[] | ((match: string, ...groups: string[]) => string);
  minIntensity?: "light" | "moderate" | "aggressive";
  modes?: string[];
}

/** Endpoint API personnalisé fourni par un plugin. */
export interface PluginApiEndpoint {
  method: "GET" | "POST" | "PUT" | "DELETE";
  path: string;
  handler: (body: unknown, params: Record<string, string>) => Promise<unknown>;
}

/** Commande CLI personnalisée fournie par un plugin. */
export interface PluginCliCommand {
  name: string;
  description: string;
  handler: (args: string[], stdin?: string) => Promise<number | void>;
}

// ── Plugin Instance ─────────────────────────────────────────────────

/** Interface que chaque plugin doit implémenter. */
export interface Plugin {
  /** Manifest du plugin (lecture seule après activation). */
  manifest: PluginManifest;
  /** Appelé lors du chargement du plugin. Initialisation lourde ici. */
  load?(): Promise<void>;
  /** Appelé lors de l'activation. Enregistrement des hooks. */
  activate?(api: PluginAPI): void;
  /** Appelé lors de la désactivation. Nettoyage. */
  deactivate?(): void;
  /** Appelé lors du déchargement. Libération des ressources. */
  unload?(): Promise<void>;
}

// ── Plugin API (exposé aux plugins) ─────────────────────────────────

export interface PluginAPI {
  /** Enregistre un hook sur un point d'extension. */
  on<P extends HookPoint>(
    hook: P,
    handler: (ctx: HookContextMap[P]) => HookContextMap[P] | void,
    priority?: number,
  ): () => void;

  /** Enregistre un module d'analyse personnalisé. */
  registerAnalysisModule(module: PluginAnalysisModule): () => void;

  /** Enregistre une règle d'humanisation personnalisée. */
  registerHumanizeRule(rule: PluginHumanizeRule): () => void;

  /** Enregistre un endpoint API REST personnalisé. */
  registerApiEndpoint(endpoint: PluginApiEndpoint): () => void;

  /** Enregistre une commande CLI personnalisée. */
  registerCliCommand(command: PluginCliCommand): () => void;

  /** Accès en lecture au registre de connaissances. */
  getKnowledge(): Readonly<Record<string, unknown>>;

  /** Émet un événement dans le bus interne. */
  emit(event: string, data?: unknown): void;

  /** Version d'UnRobot qui héberge le plugin. */
  readonly appVersion: SemVer;

  /** Logger namespace pour le plugin. */
  readonly logger: {
    info(msg: string, ...args: unknown[]): void;
    warn(msg: string, ...args: unknown[]): void;
    error(msg: string, ...args: unknown[]): void;
    debug(msg: string, ...args: unknown[]): void;
  };
}

// ── Plugin State ────────────────────────────────────────────────────

export type PluginState = "unloaded" | "loaded" | "active" | "error";

export interface PluginInfo {
  manifest: PluginManifest;
  state: PluginState;
  error?: string;
  installedAt: number;
  activatedAt?: number;
  hooksRegistered: number;
  modulesRegistered: number;
  rulesRegistered: number;
}

// ── Plugin Storage ──────────────────────────────────────────────────

/** Stockage persistant par plugin (clé-valeur, JSON-serializable). */
export interface PluginStorage {
  get<T = unknown>(key: string): T | undefined;
  set<T = unknown>(key: string, value: T): void;
  delete(key: string): void;
  keys(): string[];
  clear(): void;
}

// ── Plugin Source ───────────────────────────────────────────────────

export type PluginSource =
  | { type: "local"; path: string }
  | { type: "npm"; packageName: string; version?: string }
  | { type: "url"; url: string; hash?: string }
  | { type: "inline"; code: string };