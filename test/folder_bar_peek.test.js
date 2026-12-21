// Spec of mods/folder-bar/peek.mjs: which folded cell is unfolded in place by a hover, and when it folds back.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createPeek } from "../mods/folder-bar/peek.mjs";

const work = { key: "folder::fw", order: ["api", "web"], index: 0 };
const home = { key: "folder::fh", order: ["nas"], index: 1 };

test("nothing is peeked until the pointer is on a folded cell", () => {
  const peek = createPeek();

  assert.equal(peek.shown(0), null);
  assert.equal(peek.wakeIn(0), null);
});

test("a hover opens the peek with its order and index", () => {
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

test("moving from the strip to the unfolded cell keeps it open, in either event order", () => {
  const peek = createPeek();
  peek.hover(work, true, 0);

  peek.hoverOpen(work.key, true, 10);
  peek.hover(work, false, 10);
  assert.notEqual(peek.shown(5000), null);

  peek.hoverOpen(work.key, false, 6000);
  assert.notEqual(peek.shown(6399), null);
  assert.equal(peek.shown(6400), null);

  peek.hover(home, true, 7000);
  peek.hover(home, false, 7010);
  peek.hoverOpen(home.key, true, 7020);
  assert.notEqual(peek.shown(9000), null);
});

test("the unfolded cell replaces the strip, which is no longer drawn to report the pointer leaving", () => {
  const peek = createPeek();
  peek.hover(work, true, 0);
  peek.hoverOpen(work.key, true, 10);

  peek.hoverOpen(work.key, false, 1000);

  assert.notEqual(peek.shown(1399), null);
  assert.equal(peek.shown(1400), null);
});

test("a switch whose unfolded cell lands away from the pointer folds back 400 ms after the cell reports the pointer off it", () => {
  const peek = createPeek();
  peek.hover(work, true, 0);
  peek.hoverOpen(work.key, true, 1);
  peek.hover(home, true, 100);
  peek.hoverOpen(work.key, false, 100);

  peek.hoverOpen(home.key, false, 150);

  assert.deepEqual(peek.shown(549), home);
  assert.equal(peek.wakeIn(549), 1);
  assert.equal(peek.shown(550), null);
});

test("coming back before the timeout cancels the close", () => {
  const peek = createPeek();
  peek.hover(work, true, 0);
  peek.hover(work, false, 100);

  peek.hover(work, true, 300);

  assert.notEqual(peek.shown(10000), null);
  assert.equal(peek.wakeIn(10000), null);
});

test("keeps its order and index while its key stays", () => {
  const peek = createPeek();
  peek.hover(work, true, 0);

  peek.hover({ ...work, order: ["web", "api"], index: 3 }, true, 5);

  assert.deepEqual(peek.shown(6), work);
});

test("another folded cell gets its own order and index", () => {
  const peek = createPeek();
  peek.hover(work, true, 0);
  peek.hoverOpen(work.key, true, 1);

  peek.hover(home, true, 5);
  peek.hoverOpen(work.key, false, 6);
  peek.hover(work, false, 6);

  assert.deepEqual(peek.shown(500), home);
});

test("an empty folder never opens a peek nor replaces a shown one", () => {
  const peek = createPeek();
  const empty = { key: "folder::fe", order: [], index: 4, empty: true };

  peek.hover(empty, true, 0);
  assert.equal(peek.shown(1), null);

  peek.hover(work, true, 2);
  peek.hover(empty, true, 3);
  peek.hover(empty, false, 4);
  assert.deepEqual(peek.shown(5), work);
  assert.equal(peek.wakeIn(5), null);
});

test("close ends the peek at once", () => {
  const peek = createPeek();
  peek.hover(work, true, 0);

  peek.close();

  assert.equal(peek.shown(1), null);
});

test("an unfolded-cell event with no peek, or of another key, does nothing", () => {
  const peek = createPeek();

  peek.hoverOpen(work.key, true, 0);
  assert.equal(peek.shown(1), null);

  peek.hover(home, true, 2);
  peek.hoverOpen(work.key, true, 3);
  peek.hover(home, false, 4);
  assert.equal(peek.shown(404), null);
});
