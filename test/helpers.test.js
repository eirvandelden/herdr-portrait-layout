// Spec of test/helpers.js: the clone recipe, the layout reader and the import scan.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { cloneOf, layout, localImports } from "./helpers.js";

test("cloneOf applies renames and edits", () => {
  const source = "mods/a/x.svg and mods/a/y.svg\nold line\nkeep\n";
  const result = cloneOf(source, {
    header: "// header\n",
    renames: [["mods/a/", "mods/b/"]],
    edits: [["old line\n", ""], [/keep/, "kept"]],
  });

  assert.equal(result, "// header\nmods/b/x.svg and mods/b/y.svg\nkept\n");
});

test("cloneOf throws when an edit matches nothing", () => {
  const recipe = { header: "", renames: [], edits: [["missing", ""]] };

  assert.throws(() => cloneOf("text", recipe), /source changed/);
  assert.throws(() => cloneOf("text", { ...recipe, edits: [[/zzz/, ""]] }), /source changed/);
});

test("cloneOf refuses a global edit pattern", () => {
  assert.throws(() => cloneOf("aa", { header: "", renames: [], edits: [[/a/g, ""]] }), /g or y flag/);
});

test("layout reads the named layout", () => {
  assert.equal(layout("portrait").id, "root");
  assert.equal(layout().type, "column");
});

test("localImports finds static, export-from and dynamic imports", () => {
  const folder = mkdtempSync(join(process.env.TMPDIR ?? "/tmp", "hpl-imports"));
  try {
    const file = join(folder, "main.js");
    writeFileSync(
      file,
      [
        'import { a } from "./one.mjs";',
        'import two from "../two.js";',
        'import "./three.js";',
        'export { b } from "./four.js";',
        'export * from "./five.js";',
        'const six = await import("./six.js");',
        'import { View } from "gpui-kit";',
        'import * as fs from "fs/promises";',
        "",
      ].join("\n"),
    );

    assert.deepEqual(localImports(file).sort(), ["../two.js", "./five.js", "./four.js", "./one.mjs", "./six.js", "./three.js"]);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
