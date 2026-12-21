// Spec of mods/folder-bar/peek.mjs: which folded cell is peeked, where, and when it closes.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createPeek, peekBox } from "../mods/folder-bar/peek.mjs";

const work = { key: "folder::fw", anchor: 120, order: ["api", "web"] };
const home = { key: "folder::fh", anchor: 154, order: ["nas"] };

test("nothing is peeked until the pointer is on a folded cell", () => {
  const peek = createPeek();

  assert.equal(peek.shown(0), null);
  assert.equal(peek.wakeIn(0), null);
});

test("a hover opens the peek with its anchor and order", () => {
  const peek = createPeek();

  peek.hover(work, true, 0);

  assert.deepEqual(peek.shown(1), work);
  assert.equal(peek.wakeIn(1), null);
});

test("closes 400 ms after the last region is left", () => {
  const peek = createPeek();
  peek.hover(work, true, 0);

  peek.hover(work, false, 1000);

  assert.notEqual(peek.shown(1399), null);
  assert.equal(peek.wakeIn(1399), 1);
  assert.equal(peek.shown(1400), null);
});

test("moving from the cell to the layer keeps it open, in either event order", () => {
  const peek = createPeek();
  peek.hover(work, true, 0);

  peek.hover("layer", true, 10);
  peek.hover(work, false, 10);
  assert.notEqual(peek.shown(5000), null);

  peek.hover("layer", false, 6000);
  assert.notEqual(peek.shown(6399), null);
  assert.equal(peek.shown(6400), null);
});

test("coming back before the timeout cancels the close", () => {
  const peek = createPeek();
  peek.hover(work, true, 0);
  peek.hover(work, false, 100);

  peek.hover(work, true, 300);

  assert.notEqual(peek.shown(10000), null);
  assert.equal(peek.wakeIn(10000), null);
});

test("keeps its anchor and order while its key stays", () => {
  const peek = createPeek();
  peek.hover(work, true, 0);

  peek.hover({ ...work, anchor: 0, order: ["web", "api"] }, true, 5);

  assert.deepEqual(peek.shown(6), work);
});

test("another folded cell gets its own anchor and order", () => {
  const peek = createPeek();
  peek.hover(work, true, 0);

  peek.hover(home, true, 5);
  peek.hover(work, false, 6);

  assert.deepEqual(peek.shown(500), home);
});

test("a hover on a cell under the drawn layer leaves the peek as it is", () => {
  const peek = createPeek();
  peek.hover(work, true, 0);
  peek.place({ left: 120, width: 400 });
  peek.hover("layer", true, 10);
  peek.hover(work, false, 10);

  peek.hover({ ...home, width: 34 }, true, 20);
  peek.hover({ ...home, width: 34 }, false, 30);

  assert.deepEqual(peek.shown(5000), work);
  assert.equal(peek.wakeIn(5000), null);
});

test("a cell only partly under the layer, or beside it, still switches the peek", () => {
  const peek = createPeek();
  peek.hover(work, true, 0);
  peek.place({ left: 120, width: 50 });

  peek.hover({ ...home, width: 34 }, true, 5);
  assert.deepEqual(peek.shown(6), home);

  peek.place({ left: 154, width: 400 });
  peek.hover({ ...work, width: 34 }, true, 7);
  assert.deepEqual(peek.shown(8), work);
});

test("an empty folder never opens a peek nor replaces a shown one", () => {
  const peek = createPeek();
  const empty = { key: "folder::fe", anchor: 600, width: 34, order: [], empty: true };

  peek.hover(empty, true, 0);
  assert.equal(peek.shown(1), null);

  peek.hover(work, true, 2);
  peek.hover(empty, true, 3);
  peek.hover(empty, false, 4);
  assert.deepEqual(peek.shown(5), work);
  assert.equal(peek.wakeIn(5), null);
});

test("a new key or a close forgets the drawn layer", () => {
  const peek = createPeek();
  const far = { key: "space:far", anchor: 600, width: 34, order: [] };
  peek.hover(work, true, 0);
  peek.place({ left: 120, width: 400 });

  peek.hover(far, true, 5);
  peek.hover({ ...home, width: 34 }, true, 6);
  assert.deepEqual(peek.shown(7), home);

  peek.place({ left: 100, width: 400 });
  peek.close();
  peek.hover({ ...work, width: 34 }, true, 8);
  assert.deepEqual(peek.shown(9), work);
});

test("close ends the peek at once", () => {
  const peek = createPeek();
  peek.hover(work, true, 0);

  peek.close();

  assert.equal(peek.shown(1), null);
});

test("a layer event with no peek does nothing", () => {
  const peek = createPeek();

  peek.hover("layer", false, 0);

  assert.equal(peek.shown(1000), null);
});

test("peekBox starts at the anchor unless the bar's right edge stops it", () => {
  assert.deepEqual(peekBox({ anchor: 100, content: 400, bar: 1000 }), { left: 100, width: 400 });
  assert.deepEqual(peekBox({ anchor: 800, content: 400, bar: 1000 }), { left: 600, width: 400 });
});

test("peekBox keeps the layer inside the bar", () => {
  for (const anchor of [0, 50, 500, 999, 5000, -30]) {
    for (const content of [10, 400, 999, 3000]) {
      const { left, width } = peekBox({ anchor, content, bar: 1000 });

      assert.ok(left >= 0 && left + width <= 1000, `${anchor} ${content}`);
    }
  }
  assert.equal(peekBox({ anchor: 10, content: 3000, bar: 1000 }).width, 1000);
});
