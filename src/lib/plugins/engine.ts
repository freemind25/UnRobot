/**
 * UnRobot Plugin System — Core Engine
 *
 * Gestionnaire de cycle de vie des plugins, registre central, bus d'événements.
 * 100% local, zero dependencies externes.
 */

import type {
  Plugin,
  PluginAPI,
  PluginId,
  PluginInfo,
  PluginManifest,
  PluginState,
  PluginStorage,
  PluginSource,
  SemVer,
  HookPoint,
  HookContextMap,
  PluginAnalysisModule,
  PluginHumanizeRule,
  PluginApiEndpoint,
  PluginCliCommand,
} from "./types";

// ── App Version ──────────────────────────────────────────────────────

const APP_VERSION: SemVer = "0.1.0";

// ── SemVer utilities ────────────────────────────────────────────────

function parseSemVer(v: string): [number, number, number] {
  const parts = v.split(".").map(Number);
  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
}

function semVerGte(a: string, b: string): boolean {
  const [am, an, ap] = parseSemVer(a);
  const [bm, bn, bp] = parseSemVer(b);
  if (am !== bm) return am > bm;
  if (an !== bn) return an > bn;
  return ap >= bp;
}

function semVerLte(a: string, b: string): boolean {
  const [am, an, ap] = parseSemVer(a);
  const [bm, bn, bp] = parseSemVer(b);
  if (am !== bm) return am < bm;
  if (an !== bn) return an < bn;
  return ap <= bp;
}

// ── Hook Entry ───────────────────────────────────────────────────────

interface HookEntry<P extends HookPoint = HookPoint> {
  pluginId: PluginId;
  priority: number;
  handler: (ctx: HookContextMap[P]) => HookContextMap[P] | void;
}

// ── In-Memory Storage ───────────────────────────────────────────────

class MemoryPluginStorage implements PluginStorage {
  private data = new Map<string, unknown>();

  get<T = unknown>(key: string): T | undefined {
    return this.data.get(key) as T | undefined;
  }
  set<T = unknown>(key: string, value: T): void {
    this.data.set(key, value);
  }
  delete(key: string): void {
    this.data.delete(key);
  }
  keys(): string[] {
    return [...this.data.keys()];
  }
  clear(): void {
    this.data.clear();
  }
}

// ── Plugin Manager ──────────────────────────────────────────────────

export class PluginManager {
  private plugins = new Map<PluginId, Plugin>();
  private infos = new Map<PluginId, PluginInfo>();
  private states = new Map<PluginId, PluginState>();
  private errors = new Map<PluginId, string>();
  private storages = new Map<PluginId, PluginStorage>();

  // Extensions enregistrées par les plugins
  private hooks = new Map<string, HookEntry[]>();
  private analysisModules = new Map<string, { pluginId: PluginId; module: PluginAnalysisModule }>();
  private humanizeRules = new Map<string, { pluginId: PluginId; rule: PluginHumanizeRule }>();
  private apiEndpoints = new Map<string, { pluginId: PluginId; endpoint: PluginApiEndpoint }>();
  private cliCommands = new Map<string, { pluginId: PluginId; command: PluginCliCommand }>();

  // EventBus interne
  private eventListeners = new Map<string, Array<(data?: unknown) => void>>();

  /** Singleton. */
  private static _instance: PluginManager | null = null;
  static getInstance(): PluginManager {
    if (!PluginManager._instance) {
      PluginManager._instance = new PluginManager();
    }
    return PluginManager._instance;
  }

  private constructor() {}

  // ── Validation ────────────────────────────────────────────────────

  private validateManifest(manifest: PluginManifest): string | null {
    if (!manifest.id || typeof manifest.id !== "string") return "Plugin id requis";
    if (!manifest.name || typeof manifest.name !== "string") return "Plugin name requis";
    if (!manifest.version) return "Plugin version requise";
    if (!manifest.minAppVersion) return "Plugin minAppVersion requis";
    if (!semVerGte(APP_VERSION, manifest.minAppVersion)) {
      return `Version UnRobot ${APP_VERSION} < minimum requise ${manifest.minAppVersion}`;
    }
    if (manifest.maxAppVersion && !semVerLte(APP_VERSION, manifest.maxAppVersion)) {
      return `Version UnRobot ${APP_VERSION} > maximum supportée ${manifest.maxAppVersion}`;
    }
    return null;
  }

  // ── Registration ──────────────────────────────────────────────────

  /**
   * Enregistre un plugin inline (objet Plugin direct).
   * Utilisé pour les plugins embarqués et les tests.
   */
  registerPlugin(plugin: Plugin): void {
    const err = this.validateManifest(plugin.manifest);
    if (err) {
      this.states.set(plugin.manifest.id, "error");
      this.errors.set(plugin.manifest.id, err);
      this.infos.set(plugin.manifest.id, {
        manifest: plugin.manifest,
        state: "error",
        error: err,
        installedAt: Date.now(),
        hooksRegistered: 0,
        modulesRegistered: 0,
        rulesRegistered: 0,
      });
      console.error(`[PluginManager] ${plugin.manifest.id}: ${err}`);
      return;
    }

    if (this.plugins.has(plugin.manifest.id)) {
      // Déjà enregistré — désactiver l'ancien d'abord
      void this.deactivatePlugin(plugin.manifest.id);
    }

    this.plugins.set(plugin.manifest.id, plugin);
    this.storages.set(plugin.manifest.id, new MemoryPluginStorage());
    this.states.set(plugin.manifest.id, "unloaded");
    this.infos.set(plugin.manifest.id, {
      manifest: plugin.manifest,
      state: "unloaded",
      installedAt: Date.now(),
      hooksRegistered: 0,
      modulesRegistered: 0,
      rulesRegistered: 0,
    });
    this.emitEvent("plugin:registered", { id: plugin.manifest.id });
  }

  /**
   * Charge et active un plugin depuis une source.
   * Pour "inline", le plugin doit déjà être enregistré.
   */
  async loadPlugin(source: PluginSource): Promise<PluginId> {
    let plugin: Plugin;

    switch (source.type) {
      case "inline": {
        const existing = this.plugins.get(
          // Le code inline doit contenir un plugin enregistré — on cherche le dernier inscrit
          [...this.plugins.keys()].pop() ?? "",
        );
        if (!existing) throw new Error("Aucun plugin inline en attente");
        plugin = existing;
        break;
      }
      case "local": {
        // Dynamic import pour les plugins locaux
        const mod = await import(/* @vite-ignore */ source.path);
        plugin = (mod.default ?? mod.plugin ?? mod) as Plugin;
        this.registerPlugin(plugin);
        break;
      }
      case "npm": {
        // Pour le mode desktop/API — pas disponible dans le navigateur
        throw new Error("Les plugins npm ne sont pas supportés dans le navigateur. Utilisez le mode desktop ou API.");
      }
      case "url": {
        throw new Error("Les plugins URL ne sont pas encore supportés.");
      }
      default:
        throw new Error(`Type de source de plugin inconnu: ${(source as { type: string }).type}`);
    }

    // Phase 1: Load
    this.states.set(plugin.manifest.id, "loaded");
    try {
      await plugin.load?.();
    } catch (e) {
      this.states.set(plugin.manifest.id, "error");
      this.errors.set(plugin.manifest.id, (e as Error).message);
      throw e;
    }

    return plugin.manifest.id;
  }

  // ── Activation / Désactivation ────────────────────────────────────

  async activatePlugin(id: PluginId): Promise<void> {
    const plugin = this.plugins.get(id);
    if (!plugin) throw new Error(`Plugin "${id}" non trouvé`);
    const state = this.states.get(id);
    if (state === "active") return;
    if (state === "error") throw new Error(`Plugin "${id}" en état d'erreur: ${this.errors.get(id)}`);

    const api = this.createPluginAPI(id);

    try {
      await plugin.activate?.(api);
      this.states.set(id, "active");
      const info = this.infos.get(id)!;
      info.state = "active";
      info.activatedAt = Date.now();
      this.emitEvent("plugin:activated", { id });
    } catch (e) {
      this.states.set(id, "error");
      this.errors.set(id, (e as Error).message);
      const info = this.infos.get(id)!;
      info.state = "error";
      info.error = (e as Error).message;
      throw e;
    }
  }

  async deactivatePlugin(id: PluginId): Promise<void> {
    const plugin = this.plugins.get(id);
    if (!plugin) return;
    if (this.states.get(id) !== "active") return;

    try {
      await plugin.deactivate?.();
    } catch (e) {
      console.warn(`[PluginManager] Erreur lors de la désactivation de "${id}":`, e);
    }

    // Retirer tous les hooks, modules, rules, endpoints du plugin
    this.removePluginRegistrations(id);
    this.states.set(id, "loaded");
    const info = this.infos.get(id)!;
    info.state = "loaded";
    info.hooksRegistered = 0;
    info.modulesRegistered = 0;
    info.rulesRegistered = 0;
    this.emitEvent("plugin:deactivated", { id });
  }

  async unloadPlugin(id: PluginId): Promise<void> {
    await this.deactivatePlugin(id);
    const plugin = this.plugins.get(id);
    try {
      await plugin?.unload?.();
    } catch (e) {
      console.warn(`[PluginManager] Erreur lors du déchargement de "${id}":`, e);
    }
    this.plugins.delete(id);
    this.storages.delete(id);
    this.infos.delete(id);
    this.states.delete(id);
    this.errors.delete(id);
    this.emitEvent("plugin:unloaded", { id });
  }

  private removePluginRegistrations(id: PluginId): void {
    // Hooks
    for (const [hookPoint, entries] of this.hooks) {
      this.hooks.set(hookPoint, entries.filter((e) => e.pluginId !== id));
    }
    // Modules
    for (const [key, val] of this.analysisModules) {
      if (val.pluginId === id) this.analysisModules.delete(key);
    }
    // Rules
    for (const [key, val] of this.humanizeRules) {
      if (val.pluginId === id) this.humanizeRules.delete(key);
    }
    // API endpoints
    for (const [key, val] of this.apiEndpoints) {
      if (val.pluginId === id) this.apiEndpoints.delete(key);
    }
    // CLI commands
    for (const [key, val] of this.cliCommands) {
      if (val.pluginId === id) this.cliCommands.delete(key);
    }
  }

  // ── Plugin API Factory ────────────────────────────────────────────

  private createPluginAPI(pluginId: PluginId): PluginAPI {
    const self = this;

    return {
      get appVersion() {
        return APP_VERSION;
      },

      logger: {
        info(msg: string, ...args: unknown[]) { console.log(`[plugin:${pluginId}]`, msg, ...args); },
        warn(msg: string, ...args: unknown[]) { console.warn(`[plugin:${pluginId}]`, msg, ...args); },
        error(msg: string, ...args: unknown[]) { console.error(`[plugin:${pluginId}]`, msg, ...args); },
        debug(msg: string, ...args: unknown[]) { console.debug(`[plugin:${pluginId}]`, msg, ...args); },
      },

      on<P extends HookPoint>(hook: P, handler: HookEntry<P>["handler"], priority = 0): () => void {
        const entry: HookEntry<P> = { pluginId, priority, handler: handler as HookEntry["handler"] };
        const entries = self.hooks.get(hook) ?? [];
        entries.push(entry as HookEntry);
        // Trie par priorité descendante
        entries.sort((a, b) => b.priority - a.priority);
        self.hooks.set(hook, entries);

        // Met à jour les stats
        const info = self.infos.get(pluginId);
        if (info) info.hooksRegistered = (info.hooksRegistered ?? 0) + 1;

        // Retourne la fonction de désinscription
        return () => {
          const current = self.hooks.get(hook) ?? [];
          self.hooks.set(hook, current.filter((e) => e !== entry));
          const i = self.infos.get(pluginId);
          if (i) i.hooksRegistered = Math.max(0, (i.hooksRegistered ?? 0) - 1);
        };
      },

      registerAnalysisModule(mod: PluginAnalysisModule): () => void {
        self.analysisModules.set(mod.id, { pluginId, module: mod });
        const info = self.infos.get(pluginId);
        if (info) info.modulesRegistered = (info.modulesRegistered ?? 0) + 1;
        return () => { self.analysisModules.delete(mod.id); };
      },

      registerHumanizeRule(rule: PluginHumanizeRule): () => void {
        self.humanizeRules.set(rule.id, { pluginId, rule });
        const info = self.infos.get(pluginId);
        if (info) info.rulesRegistered = (info.rulesRegistered ?? 0) + 1;
        return () => { self.humanizeRules.delete(rule.id); };
      },

      registerApiEndpoint(endpoint: PluginApiEndpoint): () => void {
        const key = `${endpoint.method}:${endpoint.path}`;
        self.apiEndpoints.set(key, { pluginId, endpoint });
        return () => { self.apiEndpoints.delete(key); };
      },

      registerCliCommand(command: PluginCliCommand): () => void {
        self.cliCommands.set(command.name, { pluginId, command });
        return () => { self.cliCommands.delete(command.name); };
      },

      getKnowledge(): Readonly<Record<string, unknown>> {
        // Lazy import pour éviter les dépendances circulaires
        const { knowledge } = require("../knowledge/registry") as { knowledge: Record<string, unknown> };
        return knowledge as unknown as Readonly<Record<string, unknown>>;
      },

      emit(event: string, data?: unknown): void {
        self.emitEvent(event, data);
      },
    };
  }

  // ── Hook Execution ────────────────────────────────────────────────

  /**
   * Déclenche les hooks enregistrés sur un point d'extension.
   * Les handlers peuvent modifier le contexte (chaînage).
   * Le contexte modifié est passé au handler suivant.
   */
  async fireHook<P extends HookPoint>(hook: P, ctx: HookContextMap[P]): Promise<HookContextMap[P]> {
    const entries = this.hooks.get(hook) ?? [];
    let current = ctx as Record<string, unknown>;

    for (const entry of entries) {
      try {
        const result = entry.handler(current as HookContextMap[P]);
        if (result !== undefined) {
          current = result as Record<string, unknown>;
        }
      } catch (e) {
        console.error(`[PluginManager] Erreur dans le hook "${hook}" du plugin "${entry.pluginId}":`, e);
      }
    }

    return current as HookContextMap[P];
  }

  /**
   * Version synchrone pour les hooks qui n'ont pas besoin d'async.
   */
  fireHookSync<P extends HookPoint>(hook: P, ctx: HookContextMap[P]): HookContextMap[P] {
    const entries = this.hooks.get(hook) ?? [];
    let current = ctx as Record<string, unknown>;

    for (const entry of entries) {
      try {
        const result = entry.handler(current as HookContextMap[P]);
        if (result !== undefined) {
          current = result as Record<string, unknown>;
        }
      } catch (e) {
        console.error(`[PluginManager] Erreur dans le hook "${hook}" du plugin "${entry.pluginId}":`, e);
      }
    }

    return current as HookContextMap[P];
  }

  // ── Query ─────────────────────────────────────────────────────────

  /** Liste tous les plugins avec leurs infos. */
  listPlugins(): PluginInfo[] {
    return [...this.infos.values()];
  }

  /** Infos d'un plugin spécifique. */
  getPluginInfo(id: PluginId): PluginInfo | undefined {
    return this.infos.get(id);
  }

  /** État d'un plugin. */
  getPluginState(id: PluginId): PluginState | undefined {
    return this.states.get(id);
  }

  /** Tous les modules d'analyse enregistrés par les plugins. */
  getAnalysisModules(): PluginAnalysisModule[] {
    return [...this.analysisModules.values()].map((v) => v.module);
  }

  /** Toutes les règles d'humanisation enregistrées par les plugins. */
  getHumanizeRules(): PluginHumanizeRule[] {
    return [...this.humanizeRules.values()].map((v) => v.rule);
  }

  /** Tous les endpoints API enregistrés par les plugins. */
  getApiEndpoints(): PluginApiEndpoint[] {
    return [...this.apiEndpoints.values()].map((v) => v.endpoint);
  }

  /** Toutes les commandes CLI enregistrées par les plugins. */
  getCliCommands(): PluginCliCommand[] {
    return [...this.cliCommands.values()].map((v) => v.command);
  }

  /** Storage d'un plugin. */
  getStorage(id: PluginId): PluginStorage | undefined {
    return this.storages.get(id);
  }

  // ── EventBus ──────────────────────────────────────────────────────

  onEvent(event: string, listener: (data?: unknown) => void): () => void {
    const listeners = this.eventListeners.get(event) ?? [];
    listeners.push(listener);
    this.eventListeners.set(event, listeners);
    return () => {
      const current = this.eventListeners.get(event) ?? [];
      this.eventListeners.set(event, current.filter((l) => l !== listener));
    };
  }

  private emitEvent(event: string, data?: unknown): void {
    const listeners = this.eventListeners.get(event) ?? [];
    for (const listener of listeners) {
      try {
        listener(data);
      } catch (e) {
        console.error(`[PluginManager] Erreur dans l'event listener "${event}":`, e);
      }
    }
  }

  // ── Lifecycle helpers ─────────────────────────────────────────────

  /** Active tous les plugins chargés. */
  async activateAll(): Promise<void> {
    for (const [id, state] of this.states) {
      if (state === "loaded" || state === "unloaded") {
        try {
          await this.activatePlugin(id);
        } catch (e) {
          console.error(`[PluginManager] Impossible d'activer "${id}":`, e);
        }
      }
    }
  }

  /** Désactive et décharge tous les plugins. */
  async shutdown(): Promise<void> {
    for (const id of [...this.plugins.keys()]) {
      try {
        await this.unloadPlugin(id);
      } catch (e) {
        console.error(`[PluginManager] Erreur lors du shutdown de "${id}":`, e);
      }
    }
  }

  /** Compte les plugins par état. */
  getStats(): { total: number; active: number; loaded: number; error: number; hooks: number; modules: number } {
    let active = 0, loaded = 0, error = 0;
    for (const state of this.states.values()) {
      if (state === "active") active++;
      else if (state === "error") error++;
      else loaded++;
    }
    let hooks = 0;
    for (const entries of this.hooks.values()) hooks += entries.length;
    return {
      total: this.plugins.size,
      active,
      loaded,
      error,
      hooks,
      modules: this.analysisModules.size,
    };
  }
}

// ── Export singleton ─────────────────────────────────────────────────

export const pluginManager = PluginManager.getInstance();
export default pluginManager;