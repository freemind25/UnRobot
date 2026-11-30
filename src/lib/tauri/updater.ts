/**
 * Auto-update bridge for the Tauri desktop build.
 *
 * Checks the configured updater endpoint (see `src-tauri/tauri.conf.json`
 * -> `plugins.updater.endpoints`) for a newer release, prompts the user and,
 * on acceptance, downloads, verifies (minisign) and installs it, then relaunches.
 *
 * No-op in web mode (no `__TAURI_INTERNALS__`).
 */

import { isTauri } from "./index";

export interface UpdateInfo {
  version: string;
  date?: string;
  body?: string;
}

export type UpdateStatus =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "available"; update: UpdateInfo }
  | { kind: "downloading"; downloaded: number; total: number }
  | { kind: "installed" }
  | { kind: "upToDate" }
  | { kind: "error"; message: string };

/**
 * Check for an available update without installing anything.
 * Returns the update metadata when one is available, otherwise `null`.
 */
export async function checkForUpdate(): Promise<UpdateInfo | null> {
  if (!isTauri()) return null;
  const { check } = await import("@tauri-apps/plugin-updater");
  const update = await check();
  if (!update) return null;
  return {
    version: update.version,
    date: update.date,
    body: update.body ?? undefined,
  };
}

/**
 * Download, verify and install an available update, then relaunch the app.
 * Resolves once the install step has completed (relaunch is fired).
 */
export async function downloadAndInstallUpdate(
  onProgress?: (downloaded: number, total: number) => void,
): Promise<void> {
  if (!isTauri()) return;
  const { check } = await import("@tauri-apps/plugin-updater");
  const { relaunch } = await import("@tauri-apps/plugin-process");
  const update = await check();
  if (!update) return;
  let downloaded = 0;
  let total = 0;
  await update.downloadAndInstall((event) => {
    switch (event.event) {
      case "Started":
        total = event.data.contentLength ?? 0;
        onProgress?.(0, total);
        break;
      case "Progress":
        downloaded += event.data.chunkLength;
        onProgress?.(downloaded, total);
        break;
      case "Finished":
        onProgress?.(total, total);
        break;
    }
  });
  await relaunch();
}

/**
 * Convenience helper: check, prompt via the native dialog, and install on
 * acceptance. Returns `true` if an update was installed.
 */
export async function promptAndInstallUpdate(): Promise<boolean> {
  if (!isTauri()) return false;
  const info = await checkForUpdate();
  if (!info) return false;
  const { ask, message } = await import("@tauri-apps/plugin-dialog");
  const ok = await ask(
    `Une mise à jour (${info.version}) est disponible.\n\n${info.body ?? ""}\n\nVoulez-vous la télécharger et l'installer maintenant ?`,
    { title: "Mise à jour disponible", kind: "info", okLabel: "Installer", cancelLabel: "Plus tard" },
  );
  if (!ok) return false;
  try {
    await downloadAndInstallUpdate();
    return true;
  } catch (err) {
    await message(`Échec de la mise à jour : ${String(err)}`, {
      title: "Mise à jour",
      kind: "error",
    });
    return false;
  }
}