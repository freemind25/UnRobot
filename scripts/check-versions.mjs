#!/usr/bin/env node
/**
 * Vérifie la cohérence des versions de l'application et des paquets Tauri.
 *
 * Sources : package.json (version applicative), src-tauri/tauri.conf.json,
 * src-tauri/Cargo.toml et l'entrée unrobot-desktop de src-tauri/Cargo.lock.
 * Vérifie aussi que @tauri-apps/api, @tauri-apps/cli et le crate Rust tauri
 * partagent le même minor (exigence du CLI Tauri), et, sur un tag v* en CI,
 * que la version du tag correspond à package.json.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFileSync(join(root, path), "utf8");

const pkg = JSON.parse(read("package.json"));
const tauriConfig = JSON.parse(read("src-tauri/tauri.conf.json"));
const cargoToml = read("src-tauri/Cargo.toml");
const cargoLock = read("src-tauri/Cargo.lock");
const lock = JSON.parse(read("package-lock.json"));

function cargoPackageVersion(name) {
  const match = cargoLock.match(
    new RegExp(`\\[\\[package\\]\\]\\r?\\nname = "${name}"\\r?\\nversion = "([^"]+)"`),
  );
  return match?.[1];
}

const appVersion = pkg.version;
const tauriVersion = tauriConfig.version;
const cargoTomlVersion = cargoToml.match(/^\[package\][\s\S]*?^version = "([^"]+)"/m)?.[1];
const cargoLockDesktopVersion = cargoPackageVersion("unrobot-desktop");

const apiVersion = lock.packages?.["node_modules/@tauri-apps/api"]?.version;
const cliVersion = lock.packages?.["node_modules/@tauri-apps/cli"]?.version;
const rustTauriVersion = cargoPackageVersion("tauri");

const errors = [];
const expected = [
  ["package.json", appVersion],
  ["src-tauri/tauri.conf.json", tauriVersion],
  ["src-tauri/Cargo.toml", cargoTomlVersion],
  ["src-tauri/Cargo.lock (unrobot-desktop)", cargoLockDesktopVersion],
];
for (const [file, version] of expected) {
  if (!version) errors.push(`${file} : version introuvable`);
  else if (version !== appVersion) errors.push(`${file} : ${version} (attendu ${appVersion})`);
}

const minor = (version) => (version ? version.split(".").slice(0, 2).join(".") : null);
if (!apiVersion) errors.push("package-lock.json : @tauri-apps/api introuvable");
if (!cliVersion) errors.push("package-lock.json : @tauri-apps/cli introuvable");
if (!rustTauriVersion) errors.push("src-tauri/Cargo.lock : crate tauri introuvable");
const rustMinor = minor(rustTauriVersion);
for (const [name, version] of [["@tauri-apps/api", apiVersion], ["@tauri-apps/cli", cliVersion]]) {
  if (version && rustMinor && minor(version) !== rustMinor) {
    errors.push(`${name} ${version} (${minor(version)}) != crate tauri ${rustTauriVersion} (${rustMinor})`);
  }
}

const refType = process.env.GITHUB_REF_TYPE;
const refName = process.env.GITHUB_REF_NAME;
if (refType === "tag" && refName) {
  const tagVersion = refName.replace(/^v/, "");
  if (tagVersion !== appVersion) {
    errors.push(`tag ${refName} : ${tagVersion} (attendu ${appVersion})`);
  }
}

console.log(`Version applicative : ${appVersion}`);
console.log(`  package.json                        ${appVersion}`);
console.log(`  src-tauri/tauri.conf.json           ${tauriVersion}`);
console.log(`  src-tauri/Cargo.toml                ${cargoTomlVersion}`);
console.log(`  src-tauri/Cargo.lock (desktop)      ${cargoLockDesktopVersion}`);
console.log(`Tauri : @tauri-apps/api ${apiVersion} | @tauri-apps/cli ${cliVersion} | crate tauri ${rustTauriVersion}`);

if (errors.length) {
  console.error("\nVersions incohérentes :");
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}
console.log("\n✔ Versions cohérentes.");
