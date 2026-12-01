/**
 * Tests du pont de mise à jour Tauri (src/lib/tauri/updater.ts).
 *
 * `isTauri` et les plugins updater/dialog/process sont mockés : on vérifie
 * l'enchaînement (check → confirmation → installation → relance), chaque issue
 * (mise à jour acceptée, refusée, déjà à jour, erreur) et l'absence de tout
 * appel hors mode desktop.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const { isTauri, check, ask, message, downloadAndInstall, relaunch } = vi.hoisted(() => ({
  isTauri: vi.fn(),
  check: vi.fn(),
  ask: vi.fn(),
  message: vi.fn(),
  downloadAndInstall: vi.fn(),
  relaunch: vi.fn(),
}));

vi.mock("../index", () => ({ isTauri }));
vi.mock("@tauri-apps/plugin-updater", () => ({ check }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ ask, message }));
vi.mock("@tauri-apps/plugin-process", () => ({ relaunch }));

import { promptAndInstallUpdate } from "../updater";

/** Traduction de test : la clé (et ses paramètres) sert de texte affiché. */
const t = (key: string, params?: Record<string, string | number>): string =>
  params ? `${key} ${JSON.stringify(params)}` : key;

function availableUpdate(version = "2.4.0") {
  return { version, date: "2026-12-01", body: null, downloadAndInstall };
}

beforeEach(() => {
  vi.clearAllMocks();
  isTauri.mockReturnValue(true);
  ask.mockResolvedValue(true);
  message.mockResolvedValue(undefined);
  downloadAndInstall.mockResolvedValue(undefined);
  relaunch.mockResolvedValue(undefined);
});

describe("promptAndInstallUpdate", () => {
  it("installe puis relance quand l'utilisateur accepte", async () => {
    check.mockResolvedValue(availableUpdate());
    ask.mockResolvedValue(true);

    await promptAndInstallUpdate(t);

    expect(check).toHaveBeenCalledTimes(1);
    expect(ask).toHaveBeenCalledWith(
      expect.stringContaining("2.4.0"),
      expect.objectContaining({ okLabel: "updater.install", cancelLabel: "updater.later" }),
    );
    expect(downloadAndInstall).toHaveBeenCalledTimes(1);
    expect(relaunch).toHaveBeenCalledTimes(1);
    expect(message).not.toHaveBeenCalled();
  });

  it("n'installe rien quand l'utilisateur refuse", async () => {
    check.mockResolvedValue(availableUpdate());
    ask.mockResolvedValue(false);

    await promptAndInstallUpdate(t);

    expect(ask).toHaveBeenCalledTimes(1);
    expect(downloadAndInstall).not.toHaveBeenCalled();
    expect(relaunch).not.toHaveBeenCalled();
    expect(message).not.toHaveBeenCalled();
  });

  it("signale la dernière version sans rien demander quand aucune mise à jour n'existe", async () => {
    check.mockResolvedValue(null);

    await promptAndInstallUpdate(t);

    expect(message).toHaveBeenCalledWith("updater.upToDate", {
      title: "updater.title",
      kind: "info",
    });
    expect(ask).not.toHaveBeenCalled();
    expect(downloadAndInstall).not.toHaveBeenCalled();
  });

  it("remonte l'erreur dans un dialogue au lieu de rejeter", async () => {
    check.mockRejectedValue(new Error("réseau indisponible"));

    await expect(promptAndInstallUpdate(t)).resolves.toBeUndefined();

    expect(message).toHaveBeenCalledWith(
      expect.stringContaining("réseau indisponible"),
      expect.objectContaining({ kind: "error" }),
    );
    expect(ask).not.toHaveBeenCalled();
    expect(downloadAndInstall).not.toHaveBeenCalled();
  });

  it("ne touche à rien en mode web", async () => {
    isTauri.mockReturnValue(false);

    await promptAndInstallUpdate(t);

    expect(check).not.toHaveBeenCalled();
    expect(ask).not.toHaveBeenCalled();
    expect(message).not.toHaveBeenCalled();
  });
});
