/**
 * UnRobot Plugin System — Public API
 *
 * Point d'entrée unique pour intéragir avec le système de plugins.
 * Ré-exporte tout ce qui est nécessaire et fournit des helpers de haut niveau.
 */

export { pluginManager, PluginManager } from "./engine";
export type {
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
  AnalysisHookContext,
  HumanizationHookContext,
  ExportHookContext,
  PluginAnalysisModule,
  PluginHumanizeRule,
  PluginApiEndpoint,
  PluginCliCommand,
} from "./types";

import { pluginManager } from "./engine";
import type {
  Plugin,
  PluginId,
  PluginInfo,
  PluginAnalysisModule,
  PluginHumanizeRule,
  PluginApiEndpoint,
  PluginCliCommand,
  PluginSource,
  HookPoint,
  HookContextMap,
} from "./types";

// ── High-level API ───────────────────────────────────────────────────

/** Charge un plugin inline (objet Plugin). */
export async function loadPlugin(plugin: Plugin): Promise<PluginId> {
  pluginManager.registerPlugin(plugin);
  await pluginManager.loadPlugin({ type: "inline" });
  await pluginManager.activatePlugin(plugin.manifest.id);
  return plugin.manifest.id;
}

/** Liste tous les plugins actifs. */
export function listPlugins(): PluginInfo[] {
  return pluginManager.listPlugins();
}

/** Récupère les modules d'analyse de tous les plugins actifs. */
export function getPluginAnalysisModules(): PluginAnalysisModule[] {
  return pluginManager.getAnalysisModules();
}

/** Récupère les règles d'humanisation de tous les plugins actifs. */
export function getPluginHumanizeRules(): PluginHumanizeRule[] {
  return pluginManager.getHumanizeRules();
}

/** Récupère les endpoints API des plugins. */
export function getPluginApiEndpoints(): PluginApiEndpoint[] {
  return pluginManager.getApiEndpoints();
}

/** Récupère les commandes CLI des plugins. */
export function getPluginCliCommands(): PluginCliCommand[] {
  return pluginManager.getCliCommands();
}

/** Déclenche un hook. */
export async function fireHook<P extends HookPoint>(
  hook: P,
  ctx: HookContextMap[P],
): Promise<HookContextMap[P]> {
  return pluginManager.fireHook(hook, ctx);
}

/** Version synchrone d'un hook. */
export function fireHookSync<P extends HookPoint>(
  hook: P,
  ctx: HookContextMap[P],
): HookContextMap[P] {
  return pluginManager.fireHookSync(hook, ctx);
}

/** Charge un plugin depuis une source (local path, etc.). */
export async function loadPluginFromSource(source: PluginSource): Promise<PluginId> {
  return pluginManager.loadPlugin(source);
}