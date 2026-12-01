/**
 * Auto-update bridge for the Tauri desktop build.
 *
 * Checks the endpoint configured in `src-tauri/tauri.conf.json`
 * (`plugins.updater.endpoints`), asks the user, then downloads, verifies
 * (minisign) and installs the update before relaunching the app.
 *
 * No-op in web mode (no `__TAURI_INTERNALS__`).
 */

import { isTauri } from "./index";

type Translate = (key: string, params?: Record<string, string | number>) => string;

/**
 * Check for an update and install it if the user accepts, relaunching on
 * success. Outcomes (already up to date, failure) are reported natively.
 */
export async function promptAndInstallUpdate(t: Translate): Promise<void> {
  if (!isTauri()) return;
  const { ask, message } = await import("@tauri-apps/plugin-dialog");
  try {
    const { check } = await import("@tauri-apps/plugin-updater");
    const update = await check();
    if (!update) {
      await message(t("updater.upToDate"), { title: t("updater.title"), kind: "info" });
      return;
    }
    const accepted = await ask(t("updater.available", { version: update.version }), {
      title: t("updater.title"),
      kind: "info",
      okLabel: t("updater.install"),
      cancelLabel: t("updater.later"),
    });
    if (!accepted) return;
    await update.downloadAndInstall();
    const { relaunch } = await import("@tauri-apps/plugin-process");
    await relaunch();
  } catch (err) {
    await message(t("updater.failed", { error: String(err) }), {
      title: t("updater.title"),
      kind: "error",
    });
  }
}
