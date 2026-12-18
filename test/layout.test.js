// Spec of layouts/portrait.json: the work column over the bar, the sheet, the option patches, and the mirror
// edits that tell it apart from herdr-app's shipped main layout.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { childIds, findNode, layout, modsIn, nodeIds, shippedPath, unlessShipped } from "./helpers.js";

const SHIPPED_MAIN = "layouts/main.json";
const MARGINS = ["sheet-left-margin", "sheet-right-margin", "work-top"];
const REPOSITORY_MODS = ["folder-bar", "pane-header", "tabs-bottom"];
const SHEET = {
  background: "background",
  corners: { radii: [11, 11, 11, 11], outside: "chrome" },
  divider: { width: 1, color: "border" },
};
const MAIN_BLOCK = {
  background: "border",
  content: {
    tab: "active",
    pane: {
      gap: 1,
      background: "background",
      border: { width: 1, color: "background" },
      focus: { width: 1, color: "accent" },
      focus_lone: false,
      veil: 0.15,
      lone: true,
      header: { content: { mod: "pane-header" }, program_background: true, height: 32 },
    },
  },
};

const slice = (object, ...keys) => Object.fromEntries(keys.filter((key) => key in object).map((key) => [key, object[key]]));
const shippedMain = () => JSON.parse(readFileSync(shippedPath(SHIPPED_MAIN), "utf8"));
const patchedIds = () =>
  Object.values(layout().options).flatMap((option) => Object.values(option.set).flatMap(Object.keys));

// The thirteen mirror edits: shipped main.json becomes portrait.json. The object it receives is its own copy.
// The bar (`sidebar`), `cloned_from` and `sheet_margin` are authored here, so they come from the layout itself.
function withTheMirrorEdits(root) {
  const work = root.children.find((child) => child.id === "work");
  root.type = "column"; // 1
  root.children = [withTheWorkEdits(work), findNode(layout(), "sidebar")]; // 2
  delete root.preview; // 3
  Object.assign(root, slice(layout(), "cloned_from")); // 4
  const { sheet_margin, window_strip } = layout().options;
  root.options = { pane_gaps: root.options.pane_gaps, sheet_margin, window_strip }; // 5 and 13
  for (const patch of Object.values(root.options.pane_gaps.set)) delete patch.panel; // 6
  root.divider = layout().divider; // 12: the grab lane above the bar
  return root;
}

function withTheWorkEdits(work) {
  const body = findNode(work, "work-body");
  const sheet = findNode(work, "sheet");
  sheet.children = sheet.children.filter((child) => child.id !== "panel"); // 7
  delete body.children[0].hidden; // 8
  const top = work.children.find((child) => child.id === "work-bottom");
  top.id = "work-top"; // 9: first, and the tab strip moves last
  const tabs = work.children.find((child) => child.id === "tabs");
  work.children = [findNode(layout(), "window-strip"), top, ...work.children.filter((child) => child !== top && child !== tabs), tabs]; // 13: the window strip
  findNode(work, "tabs").content = { mod: "tabs-bottom" }; // 10
  findNode(work, "main").content.pane.header.content.mod = "pane-header"; // 11
  return work;
}

// The keys two matching objects share keep one relative order; array elements pair up by id. The bar is
// authored here, not mirrored, so it is left out.
function assertSameKeyOrder(shipped, ours, path) {
  if (shipped?.id === "sidebar") return;
  if (Array.isArray(shipped) && Array.isArray(ours)) {
    shipped.forEach((item, index) => {
      const match = item?.id ? ours.find((other) => other?.id === item.id) : ours[index];
      if (match) assertSameKeyOrder(item, match, `${path}[${item?.id ?? index}]`);
    });
  } else if (shipped && ours && typeof shipped === "object" && typeof ours === "object") {
    const shared = Object.keys(shipped).filter((key) => key in ours);
    const inOurOrder = Object.keys(ours).filter((key) => key in shipped);
    assert.deepEqual(inOurOrder, shared, `${path}: key order differs from the shipped layout`);
    for (const key of shared) assertSameKeyOrder(shipped[key], ours[key], `${path}.${key}`);
  }
}

test("the root stacks the work column over the bar", () => {
  assert.equal(layout().type, "column");
  assert.deepEqual(childIds(layout()), ["work", "sidebar"]);
});

test("the root sets no theme, no status line and no preview", () => {
  assert.equal("theme" in layout(), false);
  assert.equal("preview" in layout(), false);
});

test("the root paints chrome with main's terminal padding", () => {
  assert.equal(layout().background, "chrome");
  assert.deepEqual(layout().terminal_padding, [6, 18]);
});

test("the boundary above the bar has a grab lane that shows only on hover", () => {
  const { divider } = layout();

  assert.ok(divider.width >= 4, "a boundary with no width has nothing to drag");
  assert.equal(divider.color, "chrome");
  assert.equal(divider.hover, "accent");
});

test("titlebar, traffic lights and window drag stay as shipped", () => {
  assert.equal(layout().titlebar, "none");
  assert.deepEqual(layout().traffic_lights, [12, 16]);
  assert.equal(findNode(layout(), "tabs").window_drag, true);
  assert.equal(findNode(layout(), "work").resizable, false);
});

test("the work column holds the window strip, work-top, work-body, then tabs", () => {
  assert.deepEqual(childIds(findNode(layout(), "work")), ["window-strip", "work-top", "work-body", "tabs"]);
  assert.equal(findNode(layout(), "tabs").size.px, 46);
  assert.equal(JSON.stringify(findNode(layout(), "work")).includes("sidebar"), false, "the work column names nothing of the bar");
});

test("the window strip clears the traffic lights and drags the window", () => {
  const strip = findNode(layout(), "window-strip");
  const [, lightsY] = layout().traffic_lights;

  assert.equal(strip.window_drag, true);
  assert.ok(strip.size.px >= lightsY + 16, "the strip must reach below the traffic lights");
  assert.deepEqual(strip.children, []);
  assert.equal(layout().options.window_strip.default, "on");
  assert.deepEqual(layout().options.window_strip.set, { off: { "window-strip": { hidden: true } } });
});

test("the tab strip shows tabs-bottom", () => {
  assert.equal(findNode(layout(), "tabs")?.content?.mod, "tabs-bottom");
});

test("the sheet holds only the main block", () => {
  assert.deepEqual(childIds(findNode(layout(), "work-body")), ["sheet-left-margin", "sheet", "sheet-right-margin"]);
  assert.deepEqual(childIds(findNode(layout(), "sheet")), ["main"]);
  assert.equal(findNode(layout(), "panel"), undefined);
});

test("the sheet holds the ported look", () => {
  assert.deepEqual(slice(findNode(layout(), "sheet"), "background", "corners", "divider"), SHEET);
  assert.deepEqual(slice(findNode(layout(), "main"), "background", "content"), MAIN_BLOCK);
});

test("the bar's node is sidebar", () => {
  const bar = findNode(layout(), "sidebar");

  assert.equal(bar?.type, "column");
  assert.equal(layout().children.at(-1).id, bar.id);
});

test("the bar shows folder-bar with no props", () => {
  const bar = findNode(layout(), "sidebar");

  assert.deepEqual(childIds(bar), ["bar"]);
  assert.deepEqual(findNode(bar, "bar"), { id: "bar", type: "block", content: { mod: "folder-bar" } });
});

test("the bar starts 240 px high within 90 to 800 and the root boundary drags", () => {
  const bar = findNode(layout(), "sidebar");

  assert.deepEqual(bar.size, { px: 240 });
  assert.equal(bar.min, 90);
  assert.equal(bar.max, 800);
  assert.equal("resizable" in layout(), false, "the root keeps the default, so its boundary drags");
  assert.equal("resizable" in bar, false);
});

test("names only the three repository mods and no panel, status line or theme", () => {
  assert.deepEqual([...new Set(modsIn(layout()))].sort(), REPOSITORY_MODS);
  for (const id of nodeIds(layout())) assert.doesNotMatch(id, /panel|status|footer|brand/, id);
  assert.equal(JSON.stringify(layout()).includes('"theme"'), false);
});

test("sheet_margin sets the three margins", () => {
  const option = layout().options.sheet_margin;
  const patches = option.set;
  const asMargins = (patch) => Object.fromEntries(MARGINS.map((id) => [id, patch]));

  assert.deepEqual(option.choices.map((choice) => choice.value), ["0", "4", "8", "12"]);
  assert.deepEqual(Object.keys(patches), ["0", "4", "12"]);
  assert.deepEqual(patches["0"], asMargins({ hidden: true }));
  for (const value of ["4", "12"]) assert.deepEqual(patches[value], asMargins({ size: { px: Number(value) } }));
});

test("the authored margins match the default", () => {
  const option = layout().options.sheet_margin;

  assert.equal(option.default, "8");
  for (const id of MARGINS) {
    assert.deepEqual(findNode(layout(), id).size, { px: 8 }, id);
    assert.equal("hidden" in findNode(layout(), id), false, id);
  }
});

test("pane_gaps rounds each pane instead of the sheet", () => {
  const patches = layout().options.pane_gaps.set;

  assert.deepEqual(Object.keys(patches), ["4", "8", "12"]);
  for (const [value, patch] of Object.entries(patches)) {
    assert.equal(patch.sheet.corners, null, value);
    assert.equal(patch.main.content.pane.gap, Number(value), value);
    assert.deepEqual(patch.main.content.pane.corners.radii, [11, 11, 11, 11], value);
    assert.equal("panel" in patch, false, value);
  }
});

test("every option patch targets an existing node", () => {
  const counts = new Map();
  for (const id of nodeIds(layout())) counts.set(id, (counts.get(id) ?? 0) + 1);

  for (const id of patchedIds()) {
    assert.notEqual(findNode(layout(), id), undefined, `an option patches ${id}, which portrait.json lacks`);
    assert.equal(counts.get(id), 1, `${id} must occur exactly once in portrait.json`);
  }
  assert.deepEqual([...counts].filter(([, count]) => count > 1).map(([id]) => id), [], "portrait.json repeats node ids");
});

test("the two options patch disjoint nodes", () => {
  const byOption = Object.fromEntries(
    Object.entries(layout().options).map(([name, option]) => [
      name,
      [...new Set(Object.values(option.set).flatMap(Object.keys))],
    ]),
  );
  const [first, second] = Object.values(byOption);

  assert.deepEqual(Object.keys(byOption), ["pane_gaps", "sheet_margin", "window_strip"]);
  assert.deepEqual(first.filter((id) => second.includes(id)), []);
  assert.deepEqual(Object.values(byOption).flat().filter((id, index, all) => all.indexOf(id) !== index), []);
});

test(
  "against shipped main.json: equals it after the mirror edits",
  { skip: unlessShipped(SHIPPED_MAIN) },
  () => {
    assert.deepEqual(layout(), withTheMirrorEdits(shippedMain()));
  },
);

test("against shipped main.json: keeps its key order", { skip: unlessShipped(SHIPPED_MAIN) }, () => {
  assertSameKeyOrder(shippedMain(), layout(), "root");
});
