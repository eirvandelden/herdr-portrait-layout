// Spec of mods/folder-bar: the repository's own code, started from Miguel Chitiva Diaz's portrait-tree.
import assert from "node:assert/strict";
import { test } from "node:test";
import { modFile, linkedModCheck, unlessHerdrApp } from "./helpers.js";

const HEADER =
  "// Folder bar of the portrait layout. Copied from portrait-tree in miguelalexanderdiaz/herdr-portrait-layout\n" +
  "// (Apache-2.0, Copyright 2026 Miguel Chitiva Diaz, see LICENSE-APACHE and NOTICE); this copy is changed:\n" +
  "// renamed to folder-bar, and rewritten by plan 2:";

test("main.js starts with its licence header", () => {
  assert.ok(modFile("folder-bar", "main.js").startsWith(HEADER));
});

test("logic.mjs says it is a changed copy under the same licence", () => {
  const start = modFile("folder-bar", "logic.mjs").split("\n").slice(0, 3).join("\n");

  assert.match(start, /Apache-2\.0, Copyright 2026 Miguel Chitiva Diaz/);
  assert.match(start, /changed/);
});

test("keeps no asset path of the old folder name", () => {
  for (const file of ["main.js", "logic.mjs"]) assert.equal(modFile("folder-bar", file).includes("mods/portrait-tree/"), false, file);
});

test("herdr-app loads it through a folder link", { skip: unlessHerdrApp }, () => {
  const { ok, output } = linkedModCheck("folder-bar");

  assert.ok(ok, output);
});
