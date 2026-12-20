// Spec of space folds: which spaces Etienne folded survive a restart, even while the spaces are still loading.
import assert from "node:assert/strict";
import { test } from "node:test";
import PortraitTree from "../mods/folder-bar/main.js";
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
