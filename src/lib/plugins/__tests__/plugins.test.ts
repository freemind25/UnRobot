/**
 * Tests du système de plugins — Cycle de vie, hooks, modules, rules.
 */

import { describe, it, expect, beforeEach, vi } from "vitest";
import { PluginManager } from "../engine";
import type { Plugin, PluginAPI } from "../types";

// ── Helpers ──────────────────────────────────────────────────────────

function createTestPlugin(overrides: Partial<Plugin> = {}): Plugin {
  return {
    manifest: {
      id: "test.plugin",
      name: "Test Plugin",
      version: "1.0.0",
      description: "Plugin de test",
      author: "Test",
      minAppVersion: "0.1.0",
    },
    load: vi.fn().mockResolvedValue(undefined),
    activate: vi.fn(),
    deactivate: vi.fn(),
    unload: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

// ── Tests ────────────────────────────────────────────────────────────

describe("PluginManager", () => {
  let manager: PluginManager;

  beforeEach(() => {
    // @ts-expect-error accès au champ privé pour réinitialiser le singleton
    PluginManager._instance = null;
    manager = PluginManager.getInstance();
  });

  describe("Registration & Validation", () => {
    it("enregistre un plugin valide", () => {
      const plugin = createTestPlugin();
      manager.registerPlugin(plugin);

      const info = manager.getPluginInfo("test.plugin");
      expect(info).toBeDefined();
      expect(info!.state).toBe("unloaded");
      expect(info!.manifest.name).toBe("Test Plugin");
    });

    it("rejette un plugin sans id", () => {
      const plugin = createTestPlugin({
        manifest: { ...createTestPlugin().manifest, id: "" as any },
      });
      manager.registerPlugin(plugin);
      expect(manager.getPluginState("")).toBe("error");
    });

    it("rejette un plugin avec minAppVersion trop haute", () => {
      const plugin = createTestPlugin({
        manifest: { ...createTestPlugin().manifest, minAppVersion: "99.0.0" as any },
      });
      manager.registerPlugin(plugin);
      expect(manager.getPluginState("test.plugin")).toBe("error");
      expect(manager.getPluginInfo("test.plugin")!.error).toContain("minimum requise");
    });

    it("rejette un plugin avec maxAppVersion trop basse", () => {
      const plugin = createTestPlugin({
        manifest: {
          ...createTestPlugin().manifest,
          minAppVersion: "0.1.0" as any,
          maxAppVersion: "0.0.5" as any,
        },
      });
      manager.registerPlugin(plugin);
      expect(manager.getPluginState("test.plugin")).toBe("error");
    });

    it("liste tous les plugins enregistrés", () => {
      manager.registerPlugin(createTestPlugin());
      manager.registerPlugin(createTestPlugin({
        manifest: { ...createTestPlugin().manifest, id: "test.plugin2", name: "Test 2" },
      }));
      const list = manager.listPlugins();
      expect(list).toHaveLength(2);
    });
  });

  describe("Activation / Désactivation", () => {
    it("active un plugin et appelle activate()", async () => {
      const plugin = createTestPlugin();
      manager.registerPlugin(plugin);
      await manager.loadPlugin({ type: "inline" });
      await manager.activatePlugin("test.plugin");

      expect(plugin.activate).toHaveBeenCalled();
      expect(manager.getPluginState("test.plugin")).toBe("active");
    });

    it("désactive un plugin et appelle deactivate()", async () => {
      const plugin = createTestPlugin();
      manager.registerPlugin(plugin);
      await manager.loadPlugin({ type: "inline" });
      await manager.activatePlugin("test.plugin");
      await manager.deactivatePlugin("test.plugin");

      expect(plugin.deactivate).toHaveBeenCalled();
      expect(manager.getPluginState("test.plugin")).toBe("loaded");
    });

    it("décharge un plugin complètement", async () => {
      const plugin = createTestPlugin();
      manager.registerPlugin(plugin);
      await manager.loadPlugin({ type: "inline" });
      await manager.activatePlugin("test.plugin");
      await manager.unloadPlugin("test.plugin");

      expect(plugin.unload).toHaveBeenCalled();
      expect(manager.getPluginInfo("test.plugin")).toBeUndefined();
    });
  });

  describe("Hooks", () => {
    it("enregistre et déclenche un hook afterAnalysis", async () => {
      let hookCalled = false;
      const plugin: Plugin = {
        manifest: {
          id: "test.hook",
          name: "Hook Test",
          version: "1.0.0",
          description: "Test",
          author: "Test",
          minAppVersion: "0.1.0",
        },
        activate(api: PluginAPI) {
          api.on("afterAnalysis", (ctx) => {
            hookCalled = true;
            ctx.text = ctx.text.toUpperCase();
            return ctx;
          });
        },
      };

      manager.registerPlugin(plugin);
      await manager.loadPlugin({ type: "inline" });
      await manager.activatePlugin("test.hook");

      const result = await manager.fireHook("afterAnalysis", { text: "hello" });
      expect(hookCalled).toBe(true);
      expect(result.text).toBe("HELLO");
    });

    it("supporte plusieurs hooks avec priorité", async () => {
      const order: string[] = [];

      const p1: Plugin = {
        manifest: { id: "p1", name: "P1", version: "1.0.0", description: "", author: "", minAppVersion: "0.1.0" },
        activate(api) { api.on("afterAnalysis", () => { order.push("p1"); }, 1); },
      };

      const p2: Plugin = {
        manifest: { id: "p2", name: "P2", version: "1.0.0", description: "", author: "", minAppVersion: "0.1.0" },
        activate(api) { api.on("afterAnalysis", () => { order.push("p2"); }, 10); },
      };

      manager.registerPlugin(p1);
      manager.registerPlugin(p2);
      await manager.loadPlugin({ type: "inline" });
      await manager.activatePlugin("p1");
      await manager.activatePlugin("p2");

      await manager.fireHook("afterAnalysis", { text: "test" });
      expect(order).toEqual(["p2", "p1"]); // Priorité descendante
    });

    it("la désinscription de hook fonctionne", async () => {
      let count = 0;
      const plugin: Plugin = {
        manifest: { id: "test.unsub", name: "Unsub", version: "1.0.0", description: "", author: "", minAppVersion: "0.1.0" },
        activate(api) {
          const unsub = api.on("afterAnalysis", () => { count++; });
          unsub(); // Désinscrire immédiatement
        },
      };

      manager.registerPlugin(plugin);
      await manager.loadPlugin({ type: "inline" });
      await manager.activatePlugin("test.unsub");

      await manager.fireHook("afterAnalysis", { text: "test" });
      expect(count).toBe(0);
    });
  });

  describe("Analysis Modules", () => {
    it("enregistre un module d'analyse via plugin", async () => {
      const plugin: Plugin = {
        manifest: { id: "test.module", name: "Module Test", version: "1.0.0", description: "", author: "", minAppVersion: "0.1.0" },
        activate(api) {
          api.registerAnalysisModule({
            id: "custom-module-1",
            label: "Custom Module",
            weight: 0.05,
            execute(text) {
              return { score: text.length > 100 ? 80 : 20 };
            },
          });
        },
      };

      manager.registerPlugin(plugin);
      await manager.loadPlugin({ type: "inline" });
      await manager.activatePlugin("test.module");

      const modules = manager.getAnalysisModules();
      expect(modules).toHaveLength(1);
      expect(modules[0].id).toBe("custom-module-1");

      const result = modules[0].execute("Court", { sentences: [], words: [], sentenceLengths: [], wordFreq: new Map(), uniqueWords: new Set(), textLength: 5 });
      expect(result.score).toBe(20);
    });

    it("retire les modules à la désactivation", async () => {
      const plugin: Plugin = {
        manifest: { id: "test.module.remove", name: "Mod Remove", version: "1.0.0", description: "", author: "", minAppVersion: "0.1.0" },
        activate(api) {
          api.registerAnalysisModule({
            id: "temp-module", label: "Temp", weight: 0.01,
            execute() { return { score: 0 }; },
          });
        },
      };

      manager.registerPlugin(plugin);
      await manager.loadPlugin({ type: "inline" });
      await manager.activatePlugin("test.module.remove");
      expect(manager.getAnalysisModules()).toHaveLength(1);

      await manager.deactivatePlugin("test.module.remove");
      expect(manager.getAnalysisModules()).toHaveLength(0);
    });
  });

  describe("CLI & API Extensions", () => {
    it("enregistre des commandes CLI", async () => {
      const plugin: Plugin = {
        manifest: { id: "test.cli", name: "CLI Test", version: "1.0.0", description: "", author: "", minAppVersion: "0.1.0" },
        activate(api) {
          api.registerCliCommand({ name: "test-cmd", description: "Test", handler: async () => 0 });
        },
      };

      manager.registerPlugin(plugin);
      await manager.loadPlugin({ type: "inline" });
      await manager.activatePlugin("test.cli");

      const cmds = manager.getCliCommands();
      expect(cmds).toHaveLength(1);
      expect(cmds[0].name).toBe("test-cmd");
    });

    it("enregistre des endpoints API", async () => {
      const plugin: Plugin = {
        manifest: { id: "test.api", name: "API Test", version: "1.0.0", description: "", author: "", minAppVersion: "0.1.0" },
        activate(api) {
          api.registerApiEndpoint({ method: "GET", path: "/api/custom", handler: async () => ({ ok: true }) });
        },
      };

      manager.registerPlugin(plugin);
      await manager.loadPlugin({ type: "inline" });
      await manager.activatePlugin("test.api");

      const endpoints = manager.getApiEndpoints();
      expect(endpoints).toHaveLength(1);
      expect(endpoints[0].path).toBe("/api/custom");
    });
  });

  describe("Stats & Info", () => {
    it("retourne les stats correctes", async () => {
      const plugin: Plugin = {
        manifest: { id: "test.stats", name: "Stats", version: "1.0.0", description: "", author: "", minAppVersion: "0.1.0" },
        activate(api) {
          api.on("afterAnalysis", () => {});
          api.on("beforeAnalysis", () => {});
          api.registerAnalysisModule({
            id: "s-mod", label: "S", weight: 0.01,
            execute() { return { score: 0 }; },
          });
        },
      };

      manager.registerPlugin(plugin);
      await manager.loadPlugin({ type: "inline" });
      await manager.activatePlugin("test.stats");

      const stats = manager.getStats();
      expect(stats.total).toBe(1);
      expect(stats.active).toBe(1);
      expect(stats.hooks).toBe(2);
      expect(stats.modules).toBe(1);
    });
  });

  describe("EventBus", () => {
    it("émet et reçoit des événements", () => {
      const received: unknown[] = [];
      manager.onEvent("test-event", (data) => received.push(data));
      manager.emitEvent("test-event", { foo: "bar" });
      manager.emitEvent("other-event", { baz: 1 });

      expect(received).toHaveLength(1);
      expect(received[0]).toEqual({ foo: "bar" });
    });

    it("la désinscription d'événement fonctionne", () => {
      let count = 0;
      const unsub = manager.onEvent("test", () => count++);
      manager.emitEvent("test");
      unsub();
      manager.emitEvent("test");
      expect(count).toBe(1);
    });
  });

  describe("shutdown", () => {
    it("décharge tous les plugins", async () => {
      const plugin = createTestPlugin();
      manager.registerPlugin(plugin);
      await manager.loadPlugin({ type: "inline" });
      await manager.activatePlugin("test.plugin");

      await manager.shutdown();
      expect(manager.getStats().total).toBe(0);
    });
  });
});

// ── Builtin Plugins ──────────────────────────────────────────────────

describe("Builtin Plugins", () => {
  it("Sentiment: positif détecté", async () => {
    const { analyzeSentiment } = await import("../builtin/sentiment");
    const r = analyzeSentiment("C'est un excellent et merveilleux texte, vraiment brillant et inspirant.");
    expect(r.positiveCount).toBeGreaterThan(0);
    expect(r.polarity).toBeGreaterThan(0);
  });

  it("Sentiment: négatif détecté", async () => {
    const { analyzeSentiment } = await import("../builtin/sentiment");
    const r = analyzeSentiment("C'est terrible et horrible, médiocre et frustrant.");
    expect(r.negativeCount).toBeGreaterThan(0);
    expect(r.polarity).toBeLessThan(0);
  });

  it("Readability: Flesch Reading Ease", async () => {
    const { fleschReadingEase } = await import("../builtin/readability");
    const score = fleschReadingEase("Le chat mange la souris. Le chien court dans le jardin.");
    expect(typeof score).toBe("number");
    expect(score).toBeGreaterThan(0);
  });

  it("Readability: texte complexe = Fog plus élevé", async () => {
    const { gunningFogIndex } = await import("../builtin/readability");
    const simple = gunningFogIndex("Le chat mange. Le chien dort.");
    const complex = gunningFogIndex(
      "L'administration gouvernementale constitutionnellement établie a simultanément encouragé le développement de la programmation informatique technologiquement avancée et multidimensionnelle."
    );
    expect(complex).toBeGreaterThan(simple);
  });
});