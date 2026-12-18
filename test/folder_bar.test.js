// Spec of mods/folder-bar: Miguel Chitiva Diaz's portrait-tree, renamed. Its files match the upstream fixture.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { cloneOf, git, modFile, modFolder, linkedModCheck, unlessHerdrApp, upstreamPath } from "./helpers.js";

const HEADER =
  "// Folder bar of the portrait layout. Copied from portrait-tree in miguelalexanderdiaz/herdr-portrait-layout\n" +
  "// (Apache-2.0, Copyright 2026 Miguel Chitiva Diaz, see LICENSE-APACHE and NOTICE); this copy is changed:\n" +
  "// renamed to folder-bar, so its asset paths follow the new folder name.\n";
const RENAMES = [["mods/portrait-tree/", "mods/folder-bar/"]];
const FIXTURE = upstreamPath("portrait-tree");
const upstream = (name) => readFileSync(join(FIXTURE, name), "utf8");
const fixtureFiles = () => readdirSync(FIXTURE).filter((name) => name !== "SOURCE").sort();

test("main.js starts with its licence header", () => {
  assert.ok(modFile("folder-bar", "main.js").startsWith(HEADER));
});

test("every file is upstream's after the header and the folder rename", () => {
  const expected = cloneOf(upstream("main.js"), { header: HEADER, renames: RENAMES, edits: [] });

  assert.equal(modFile("folder-bar", "main.js"), expected);
  for (const name of fixtureFiles().filter((file) => file !== "main.js")) {
    assert.deepEqual(readFileSync(join(modFolder("folder-bar"), name)), readFileSync(join(FIXTURE, name)), name);
  }
  assert.deepEqual(readdirSync(modFolder("folder-bar")).filter((name) => !name.endsWith(".d.ts") && name !== "jsconfig.json").sort(), fixtureFiles());
});

test("keeps no asset path of the old folder name", () => {
  assert.equal(modFile("folder-bar", "main.js").includes("mods/portrait-tree/"), false);
});

test("the fixture matches SOURCE's blob hashes", () => {
  const source = readFileSync(join(FIXTURE, "SOURCE"), "utf8");
  const recorded = Object.fromEntries([...source.matchAll(/^([0-9a-f]{40}) (\S+)$/gm)].map(([, hash, name]) => [name, hash]));
  const actual = Object.fromEntries(fixtureFiles().map((name) => [name, git("hash-object", join(FIXTURE, name)).stdout.trim()]));

  assert.match(source, /^commit: 8d64419a3a6934d3d2a0e26e8a7e139650b1985e$/m);
  assert.match(source, /^url: https:\/\/github\.com\/miguelalexanderdiaz\/herdr-portrait-layout$/m);
  assert.deepEqual(actual, recorded);
});

test("herdr-app loads it through a folder link", { skip: unlessHerdrApp }, () => {
  const { ok, output } = linkedModCheck("folder-bar");

  assert.ok(ok, output);
});
