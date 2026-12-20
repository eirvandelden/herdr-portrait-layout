// Spec of space folds: which spaces Etienne folded survive a restart, even while the spaces are still loading.
import assert from "node:assert/strict";
import { test } from "node:test";
import PortraitTree from "../mods/folder-bar/main.js";
import { createSpaceFolds } from "../mods/folder-bar/space-folds.mjs";
import { fakeStorage } from "./sandbox.js";

const cx = { timer: { every() {} } };
const local = { name: null, layout: "ready" };
const loaded = (...ids) => ids.map((id) => ({ id, name: id, active: false }));

function start(storage) {
  globalThis.localStorage = storage;
  const view = new PortraitTree();
  view.init({}, cx);
  return view;
}

test("a fold survives a restart while the spaces are still loading", () => {
  const storage = fakeStorage({ folded: JSON.stringify(["charlie"]) });

  start(storage).reveal([], loaded("alpha", "bravo"), [local]);
  const restarted = start(storage);

  assert.deepEqual([...restarted.folded], ["charlie"]);
});

test("has reads the folds and the spaces plan 1 kept as peeked", () => {
  const folds = createSpaceFolds(fakeStorage({ folded: JSON.stringify(["a"]), peeked: JSON.stringify(["b"]) }));

  assert.deepEqual(["a", "b", "c"].map(folds.has), [true, true, false]);
});

test("toggle writes folded, clears peeked and never prunes", () => {
  const storage = fakeStorage({ folded: JSON.stringify(["gone"]), peeked: JSON.stringify(["b"]) });
  const folds = createSpaceFolds(storage);

  folds.toggle("a");
  folds.toggle("b");

  assert.deepEqual(JSON.parse(storage.getItem("folded")), ["gone", "a"]);
  assert.deepEqual(JSON.parse(storage.getItem("peeked")), []);
  assert.equal(folds.has("b"), false);
});

test("a fold survives a restart over the same storage", () => {
  const storage = fakeStorage({ folded: JSON.stringify(["charlie"]) });
  const first = createSpaceFolds(storage);

  first.toggle("alpha");

  assert.equal(createSpaceFolds(storage).has("charlie"), true);
  assert.equal(createSpaceFolds(storage).has("alpha"), true);
});
