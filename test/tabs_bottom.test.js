// Spec of mods/tabs-bottom: the tab strip under the sheet, cloned from Herdr's sheet-tabs mod. Its active tab
// keeps its rounded corners, flipped to the bottom, and has no feet.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { cloneOf, linkedModCheck, modFile, modFolder, shippedPath, unlessHerdrApp, unlessShipped } from "./helpers.js";

const HEADER =
  "// Tab strip of the portrait layout. Cloned from Herdr's sheet-tabs mod (Apache-2.0, see\n" +
  "// LICENSE-APACHE); this copy is changed: no panel code, window icons from its own folder, rounded\n" +
  "// bottom corners, no feet and no traffic-light gap.\n";
const RENAMES = [
  ["mods/sheet-tabs/", "mods/tabs-bottom/"],
  ["mods/tabs/win-", "mods/tabs-bottom/win-"],
  [".rounded_t(9)", ".rounded_b(9)"],
  ["self_end()", "self_start()"],
  ['.id("tab-scroll").h_full().items_end()', '.id("tab-scroll").h_full().items_start()'],
];
const EDITS = [
  [/^import \{ Button, h_flex.*\n/m, 'import { h_flex, ScrollHandle } from "gpui-base";\n'],
  [/^import \{ spaces, panes, checking.*\n/m, 'import { spaces, panes, run, openOverlay, props, theme, window, settings } from "herdr";\n'],
  [/^import \{ SIDEBAR.*\n/m, ""],
  [/^function shownPanel.*?(?=^export default class)/ms, ""],
  [/ {2}savePanel\(space, value\).*?(?= {2}\/\/ One tab per wheel notch)/s, ""],
  [/ {2}\/\/ The first space follows.*?(?= {2}render\(cx\) \{)/s, ""],
  [/ {4}const root = layout\(\), sidebar.*? {6}: 0;\n/s, "    const w = window();\n"],
  // No traffic-light gap: the strip sits at the bottom of the work column, away from the window buttons.
  [" - Math.max(11, lightsPadding) - 12 - captions", " - 11 - 12 - captions"],
  ["const left = Math.max(compact ? 4 : 11, lightsPadding);", "const left = compact ? 4 : 11;"],
  [/ {4}const enabled = shared.*\n/, ""],
  [/ {4}const restore = .*\n/, ""],
  [" - captions - restore - 28 < 90", " - captions - 28 < 90"],
  [" - right - restore - captionWidth - 28;", " - right - captionWidth - 28;"],
  [/ {4}\/\/ Keep room for the active tab.*?(?= {4}const tabWidth)/s, ""],
  ["const tabWidth = tabRoom - (panelLabels ? panelWidths : panelIcons ? iconWidths : 0);", "const tabWidth = tabRoom;"],
  [/ {4}const panel = findNode\(root, "panel"\).*?(?= {4}const windowIcon)/s, ""],
  [/ {6}\.when\(Boolean\(sidebar\?\.hidden\).*?(?= {6}\.when\(hiddenLeft\.length > 0, el => el\.child\(more\("left")/s, ""],
  [/ {8}\.when\(panelIcons && enabled\.includes\("files"\).*\n/, ""],
  [/ {8}\.when\(panelIcons && enabled\.includes\("changes"\).*\n/, ""],
  // No feet: the active tab keeps its own rounded corners and nothing joins it to the sheet.
  [/ {4}const foot = .*\n/, ""],
  [/\n {8}\.when\(c\.active && !compact, el => el\.child\(foot\("left"\)\.left\(0\)\)\)\n {8}\.when\(c\.active && !compact, el => el\.child\(foot\("right"\)\.right\(0\)\)\)/, ""],
];
const SHIPPED_TABS = "mods/sheet-tabs";
const SHIPPED_WINDOW_ICONS = "mods/tabs";
const NOT_ASSETS = ["main.js", "mod.json", "jsconfig.json", "sidebar.js", "preview.svg"];
const FEET = /^foot-.*\.svg$/;

const shipped = (path) => readFileSync(shippedPath(path), "utf8");
const sameBytes = (name, from, to) => assert.deepEqual(readFileSync(join(to, name)), readFileSync(join(from, name)), name);

test("main.js starts with its licence header", () => {
  assert.ok(modFile("tabs-bottom", "main.js").startsWith(HEADER));
});

test("rounds the active tab at the bottom and draws no feet", () => {
  const source = modFile("tabs-bottom", "main.js");

  assert.ok(source.includes(".rounded_b(9)"));
  assert.ok(source.includes('.id("tab-scroll").h_full().items_start()'));
  for (const term of ["foot", "rounded_t(", "self_end(", "items_end("]) {
    assert.equal(source.includes(term), false, term);
  }
  assert.deepEqual(readdirSync(modFolder("tabs-bottom")).filter((name) => FEET.test(name)), []);
});

test("keeps the more button on both sides", () => {
  const source = modFile("tabs-bottom", "main.js");

  assert.ok(source.includes('more("left", hiddenLeft)'));
  assert.ok(source.includes('more("right", hiddenRight)'));
});

test("keeps no traffic-light gap", () => {
  const source = modFile("tabs-bottom", "main.js");

  for (const term of ["traffic_lights", "lightsPadding"]) {
    assert.equal(source.includes(term), false, term);
  }
  assert.ok(source.includes("const left = compact ? 4 : 11;"));
});

test("keeps no panel or sidebar state", () => {
  const source = modFile("tabs-bottom", "main.js");

  for (const term of ["panel-body", "syncPanel", "workspace.panels", "panelButton", "localStorage", "sidebar.js"]) {
    assert.equal(source.includes(term), false, term);
  }
  assert.doesNotMatch(source, /\bshared\b/);
});

test(
  "against sheet-tabs: main.js is sheet-tabs after its clone recipe",
  { skip: unlessShipped(`${SHIPPED_TABS}/main.js`) },
  () => {
    const expected = cloneOf(shipped(`${SHIPPED_TABS}/main.js`), { header: HEADER, renames: RENAMES, edits: EDITS });

    assert.equal(modFile("tabs-bottom", "main.js"), expected);
  },
);

test(
  "against sheet-tabs: mod.json is sheet-tabs' plus cloned_from sheet-tabs and the title Tab strip",
  { skip: unlessShipped(`${SHIPPED_TABS}/mod.json`) },
  () => {
    const expected = {
      ...JSON.parse(shipped(`${SHIPPED_TABS}/mod.json`)),
      title: "Tab strip",
      cloned_from: { name: "sheet-tabs", version: "0.1.21" },
    };

    assert.deepEqual(JSON.parse(modFile("tabs-bottom", "mod.json")), expected);
  },
);

test(
  "against sheet-tabs: the other files are the tabs mod's window icons",
  { skip: unlessShipped(`${SHIPPED_TABS}/main.js`, SHIPPED_WINDOW_ICONS) },
  () => {
    const icons = readdirSync(shippedPath(SHIPPED_WINDOW_ICONS)).filter((name) => /^win-.*\.svg$/.test(name));
    const ours = readdirSync(modFolder("tabs-bottom")).filter((name) => !NOT_ASSETS.includes(name) && !name.endsWith(".d.ts"));

    assert.notEqual(icons.length, 0);
    assert.deepEqual(ours.sort(), [...icons].sort());
    for (const name of icons) {
      assert.ok(existsSync(join(modFolder("tabs-bottom"), name)), `no ${name}`);
      sameBytes(name, shippedPath(SHIPPED_WINDOW_ICONS), modFolder("tabs-bottom"));
    }
  },
);

test("herdr-app loads it through a folder link", { skip: unlessHerdrApp }, () => {
  const { ok, output } = linkedModCheck("tabs-bottom");

  assert.ok(ok, output);
});
