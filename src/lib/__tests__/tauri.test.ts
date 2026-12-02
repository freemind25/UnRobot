import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

const invoke = vi.hoisted(() => vi.fn(async (cmd: string, args?: Record<string, unknown>) => ({ cmd, args })));
const open = vi.hoisted(() => vi.fn());

vi.mock("@tauri-apps/api/core", () => ({ invoke }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open }));

import {
  isTauri,
  readDocument,
  batchReadDocuments,
  scanDirectory,
  saveDocument,
  pickFiles,
  pickFolder,
} from "../tauri/index";

function setTauriMode(enabled: boolean) {
  if (enabled) {
    Object.defineProperty(window, "__TAURI_INTERNALS__", { value: {}, configurable: true });
  } else {
    Reflect.deleteProperty(window, "__TAURI_INTERNALS__");
  }
}

afterEach(() => {
  setTauriMode(false);
  vi.clearAllMocks();
});

describe("tauri bridge", () => {
  describe("web mode", () => {
    beforeEach(() => setTauriMode(false));

    it("reports that it is not running in Tauri", () => {
      expect(isTauri()).toBe(false);
    });

    it("rejects command invocations", async () => {
      await expect(readDocument("a.txt")).rejects.toThrow('Tauri command "read_document" called in web mode');
      await expect(saveDocument("a.txt", "x")).rejects.toThrow("called in web mode");
      expect(invoke).not.toHaveBeenCalled();
    });

    it("returns empty picker results", async () => {
      await expect(pickFiles()).resolves.toEqual([]);
      await expect(pickFolder()).resolves.toBeNull();
      expect(open).not.toHaveBeenCalled();
    });
  });

  describe("desktop mode", () => {
    beforeEach(() => setTauriMode(true));

    it("detects Tauri", () => {
      expect(isTauri()).toBe(true);
    });

    it("forwards commands and args", async () => {
      await readDocument("a.txt");
      expect(invoke).toHaveBeenLastCalledWith("read_document", { path: "a.txt" });

      await batchReadDocuments(["a.txt", "b.txt"]);
      expect(invoke).toHaveBeenLastCalledWith("batch_read_documents", { paths: ["a.txt", "b.txt"] });

      await scanDirectory("/docs");
      expect(invoke).toHaveBeenLastCalledWith("scan_directory", { path: "/docs" });

      await saveDocument("a.txt", "contenu");
      expect(invoke).toHaveBeenLastCalledWith("save_document", { path: "a.txt", content: "contenu" });
    });

    it("returns the command result", async () => {
      await expect(readDocument("a.txt")).resolves.toEqual({
        cmd: "read_document",
        args: { path: "a.txt" },
      });
    });

    it("normalises file picker results", async () => {
      open.mockResolvedValueOnce(null);
      await expect(pickFiles()).resolves.toEqual([]);

      open.mockResolvedValueOnce("/tmp/a.txt");
      await expect(pickFiles(true)).resolves.toEqual(["/tmp/a.txt"]);
      expect(open).toHaveBeenLastCalledWith(expect.objectContaining({ multiple: true }));

      open.mockResolvedValueOnce(["/tmp/a.txt", "/tmp/b.txt"]);
      await expect(pickFiles()).resolves.toEqual(["/tmp/a.txt", "/tmp/b.txt"]);
    });

    it("returns the selected folder", async () => {
      open.mockResolvedValueOnce("/tmp/docs");
      await expect(pickFolder()).resolves.toBe("/tmp/docs");
      expect(open).toHaveBeenLastCalledWith({ directory: true });

      open.mockResolvedValueOnce(null);
      await expect(pickFolder()).resolves.toBeNull();
    });
  });
});
