// Spec of mods/pane-header: the pane header of the portrait layout, cloned from Herdr's pane mod.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { programInk } from "../mods/pane-header/main.js";
import { cloneOf, linkedModCheck, modFile, modFolder, shippedPath, unlessHerdrApp, unlessShipped } from "./helpers.js";

const HEADER =
  "// Pane header of the portrait layout. Cloned from Herdr's pane mod (Apache-2.0, see\n" +
  "// LICENSE-APACHE); this copy is changed: program ink, no fill or line under a program.\n";
const THEME = { foreground: "#586e75", border: "#93a1a1", accent: "#268bd2" };
const SHIPPED_PANE_FILL = ".bg(t.background)";
const SHIPPED_PANE_LINE = "      .when(!bottom, el => el.border_b(1))\n";
const SHIPPED_PANE_READ = "    const t = theme();\n    const p = this.me();\n    if (!p) return div();\n";
const PANE_READ =
  "    const p = this.me();\n    if (!p) return div();\n" +
  "    const background = p.program_background;\n" +
  "    const t = background ? programInk(theme(), background) : theme();\n";
const SHIPPED_FILES = ["pane/main.js", "sheet-pane/main.js"].map((path) => `mods/${path}`);

// The shipped sheet-pane's programInk, exported.
const programInkOf = (sheetPaneSource) =>
  sheetPaneSource.match(/^function programInk.*?^}\n/ms)[0].replace("function programInk", "export function programInk");

// The shipped pane mod as `herdr-app do mod.clone` writes it, with the licence header and four hand edits:
// programInk, the pane read before the theme, no fill under a program background, and no line beneath the header.
function clonedPane(shippedPane, shippedSheetPane) {
  return cloneOf(shippedPane, {
    header: HEADER,
    renames: [["mods/pane/", "mods/pane-header/"]],
    edits: [
      ["export default class Pane", `${programInkOf(shippedSheetPane)}\nexport default class Pane`],
      [SHIPPED_PANE_READ, PANE_READ],
      [SHIPPED_PANE_FILL, ".when(!background, el => el.bg(t.background))"],
      [SHIPPED_PANE_LINE, ""],
    ],
  });
}

const shipped = (path) => readFileSync(shippedPath(path), "utf8");

test("main.js starts with its licence header", () => {
  assert.ok(modFile("pane-header", "main.js").startsWith(HEADER));
});

test("drops its fill and its line under a program", () => {
  const source = modFile("pane-header", "main.js");

  assert.ok(source.includes(".when(!background, el => el.bg(t.background))"));
  assert.equal(source.includes(".bg(t.background)\n"), false);
  assert.equal(source.includes("border_b("), false);
});

test("programInk writes white on a dark program background", () => {
  assert.equal(programInk(THEME, "#002b36").foreground, "#ffffff");
});

test("programInk writes black on a light program background", () => {
  assert.equal(programInk(THEME, "#fdf6e3").foreground, "#000000");
});

test("programInk keeps the theme colors it does not replace", () => {
  assert.equal(programInk(THEME, "#002b36").border, "#93a1a1");
});

test(
  "against pane: main.js is pane with the rename, the header and the four hand edits",
  { skip: unlessShipped(...SHIPPED_FILES) },
  () => {
    const expected = clonedPane(shipped("mods/pane/main.js"), shipped("mods/sheet-pane/main.js"));

    assert.equal(modFile("pane-header", "main.js"), expected);
  },
);

test("against pane: mod.json is pane's plus cloned_from pane 0.1.20", { skip: unlessShipped("mods/pane/mod.json") }, () => {
  const expected = { ...JSON.parse(shipped("mods/pane/mod.json")), cloned_from: { name: "pane", version: "0.1.20" } };

  assert.deepEqual(JSON.parse(modFile("pane-header", "mod.json")), expected);
});

test("against pane: the other files are pane's", { skip: unlessShipped("mods/pane/main.js") }, () => {
  const folder = shippedPath("mods/pane");
  const names = readdirSync(folder).filter(
    (name) => !["main.js", "mod.json", "jsconfig.json", "sidebar.js", "preview.svg"].includes(name) && !name.endsWith(".d.ts"),
  );

  assert.notEqual(names.length, 0);
  for (const name of names) {
    assert.ok(existsSync(join(modFolder("pane-header"), name)), `no ${name}`);
    assert.deepEqual(readFileSync(join(modFolder("pane-header"), name)), readFileSync(join(folder, name)), name);
  }
});

test("herdr-app loads it through a folder link", { skip: unlessHerdrApp }, () => {
  const { ok, output } = linkedModCheck("pane-header");

  assert.ok(ok, output);
});
