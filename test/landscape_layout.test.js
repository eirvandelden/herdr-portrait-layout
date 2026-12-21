// Spec of layouts/landscape.json: portrait's layout plus the landscape edits, and nothing else.
import assert from "node:assert/strict";
import { test } from "node:test";
import { childIds, findNode, layout } from "./helpers.js";

// The landscape edits: portrait.json becomes landscape.json. The object it receives is its own copy.
function withTheLandscapeEdits(root) {
  root.type = "row"; // 1: the work column left, the bar right
  const bar = findNode(root, "sidebar");
  bar.size = { px: 320 }; // 2: 320 px wide, resizable from 200 to 600
  bar.min = 200;
  bar.max = 600;
  return root;
}

test("landscape is portrait with the landscape edits", () => {
  assert.deepEqual(layout("landscape"), withTheLandscapeEdits(layout("portrait")));
});

test("landscape keeps portrait's key order", () => {
  const portrait = withTheLandscapeEdits(layout("portrait"));
  assert.equal(JSON.stringify(layout("landscape")), JSON.stringify(portrait));
});

test("the root puts the work column left and the bar right", () => {
  assert.equal(layout("landscape").type, "row");
  assert.deepEqual(childIds(layout("landscape")), ["work", "sidebar"]);
});

test("the work column keeps the tab strip under the sheet", () => {
  const ids = childIds(findNode(layout("landscape"), "work"));

  assert.deepEqual(ids, ["window-strip", "work-top", "work-body", "tabs"]);
});

test("the bar is 320 px, from 200 to 600", () => {
  const bar = findNode(layout("landscape"), "sidebar");

  assert.deepEqual(bar.size, { px: 320 });
  assert.equal(bar.min, 200);
  assert.equal(bar.max, 600);
});

test("the root divider is a 4 px lane that shows on hover", () => {
  const { divider } = layout("landscape");

  assert.ok(divider.width >= 4);
  assert.equal(divider.hover, "accent");
});

test("the bar has no props in either layout", () => {
  for (const name of ["portrait", "landscape"]) {
    const bar = findNode(layout(name), "bar");

    assert.deepEqual(bar.content, { mod: "folder-bar" }, name);
  }
});

test("landscape keeps portrait's three options", () => {
  assert.deepEqual(Object.keys(layout("landscape").options), ["pane_gaps", "sheet_margin", "window_strip"]);
  assert.deepEqual(layout("landscape").options, layout("portrait").options);
});
