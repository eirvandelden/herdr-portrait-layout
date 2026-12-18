// Shared test helpers: this repository's files, herdr-app's shipped files, the upstream fixture, a layout
// tree walker, the clone recipe, and the tools the tests run (herdr-app and git).
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** @type {string} */
export const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SHIPPED = join(homedir(), ".config/herdr-app");
const UPSTREAM = join(ROOT, "test/upstream");

/** @type {(name: string) => object} */
export function layout(name = "portrait") {
  return JSON.parse(readFileSync(join(ROOT, "layouts", `${name}.json`), "utf8"));
}

/** @type {(tree: unknown, id: string) => object | undefined} */
export function findNode(tree, id) {
  if (Array.isArray(tree)) {
    for (const item of tree) {
      const found = findNode(item, id);
      if (found) return found;
    }
  } else if (tree && typeof tree === "object") {
    if (tree.id === id) return tree;
    for (const value of Object.values(tree)) {
      const found = findNode(value, id);
      if (found) return found;
    }
  }
  return undefined;
}

/** @type {(node: object) => string[]} */
export function childIds(node) {
  return node.children.map((child) => child.id);
}

/** @type {(tree: unknown) => string[]} */
export function nodeIds(tree) {
  if (Array.isArray(tree)) return tree.flatMap(nodeIds);
  if (!tree || typeof tree !== "object") return [];
  const own = "id" in tree && tree.id != null ? [tree.id] : [];
  return own.concat(Object.values(tree).flatMap(nodeIds));
}

/** @type {(tree: unknown) => string[]} */
export function modsIn(tree) {
  if (Array.isArray(tree)) return tree.flatMap(modsIn);
  if (!tree || typeof tree !== "object") return [];
  const own = typeof tree.mod === "string" ? [tree.mod] : [];
  return own.concat(Object.values(tree).flatMap(modsIn));
}

/** @type {(mod: string) => string} */
export function modFolder(mod) {
  return join(ROOT, "mods", mod);
}

/** @type {(mod: string, name: string) => string} */
export function modFile(mod, name) {
  const path = join(modFolder(mod), name);
  if (!existsSync(path)) throw new Error(`no ${path}`);
  return readFileSync(path, "utf8");
}

/** @type {(path: string) => string} */
export function shippedPath(path) {
  return join(SHIPPED, path);
}

/** @type {(path: string) => string} */
export function upstreamPath(path) {
  return join(UPSTREAM, path);
}

/** @type {(...paths: string[]) => false | string} */
export function unlessShipped(...paths) {
  const missing = paths.map(shippedPath).find((path) => !existsSync(path));
  return missing ? `no shipped ${missing}` : false;
}

const installed = spawnSync("sh", ["-c", "command -v herdr-app"]).status === 0;

/** @type {false | string} */
export const unlessHerdrApp = installed ? false : "herdr-app is not installed";

/** @type {(folder: string) => { ok: boolean, output: string }} */
export function herdrAppCheck(folder) {
  // A short path: herdr-app keeps a socket in its home, and macOS limits a socket path to 104 bytes.
  const home = mkdtempSync("/tmp/hpl");
  try {
    const run = spawnSync("herdr-app", ["check", folder], {
      env: { ...process.env, HERDR_APP_HOME: home },
      encoding: "utf8",
    });
    return { ok: run.status === 0, output: `${run.stdout}${run.stderr}` };
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}

/** @type {(mod: string) => { ok: boolean, output: string }} */
export function linkedModCheck(mod) {
  // The mod folder as one link inside a short home: how the installer links a mod folder.
  const home = mkdtempSync("/tmp/hpl");
  try {
    mkdirSync(join(home, "mods"));
    const folder = join(home, "mods", mod);
    symlinkSync(modFolder(mod), folder);
    return herdrAppCheck(folder);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}

/** @type {(source: string, recipe: { header: string, renames: [string, string][], edits: [string | RegExp, string][] }) => string} */
export function cloneOf(source, { header, renames, edits }) {
  const renamed = renames.reduce((text, [from, to]) => text.replaceAll(from, to), source);
  const edited = edits.reduce((text, [pattern, replacement]) => {
    if (pattern instanceof RegExp && (pattern.global || pattern.sticky)) {
      throw new Error(`edit pattern ${pattern} carries a g or y flag`);
    }
    const found = typeof pattern === "string" ? text.includes(pattern) : pattern.test(text);
    if (!found) throw new Error(`the source changed ${pattern}: re-clone it`);
    return text.replace(pattern, () => replacement);
  }, renamed);
  return header + edited;
}

const STATIC_IMPORT = /\b(?:import|export)\s+(?:[^"'()]*?\bfrom\s*)?["']([^"']+)["']/g;
const DYNAMIC_IMPORT = /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g;

/** @type {(file: string) => string[]} */
export function importSpecifiers(file) {
  const text = readFileSync(file, "utf8");
  return [...text.matchAll(STATIC_IMPORT), ...text.matchAll(DYNAMIC_IMPORT)].map((match) => match[1]);
}

/** @type {(file: string) => string[]} */
export function localImports(file) {
  return importSpecifiers(file).filter((specifier) => /^\.{0,2}\//.test(specifier));
}

/** @type {(file: string, specifier: string) => string} */
export function resolveImport(file, specifier) {
  return resolve(dirname(file), specifier);
}

/** @type {(...args: string[]) => { status: number, stdout: string }} */
export function git(...args) {
  // Neither the machine's nor the user's git config may decide what counts as ignored.
  const run = spawnSync("git", args, {
    cwd: ROOT,
    env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_SYSTEM: "/dev/null" },
    encoding: "utf8",
  });
  return { status: run.status, stdout: run.stdout };
}
