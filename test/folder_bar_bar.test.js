// Spec of mods/folder-bar/bar.mjs: what the bar shows and what Etienne's actions change.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createBar } from "../mods/folder-bar/bar.mjs";
import { FILE_TEXT, fakeHost, fakeStorage, folderData, snapshot } from "./sandbox.js";

const keys = (arrangement) => arrangement.cells.map((cell) => cell.key);
const bandOf = (arrangement, key) => arrangement.cells.find((cell) => cell.key === key)?.band?.folder.name ?? null;

async function barWith(files = { "": FILE_TEXT(folderData()) }) {
  const host = fakeHost(files);
  const bar = createBar({ host, storage: fakeStorage() });
  await bar.refresh(snapshot().machines);
  return { bar, host };
}

test("groups Work, Home and the loose scratch in base order", async () => {
  const { bar } = await barWith();

  const arrangement = bar.view(snapshot());

  assert.deepEqual(keys(arrangement), ["space:api", "space:web", "space:nas", "space:scratch"]);
  assert.equal(bandOf(arrangement, "space:api"), "Work");
  assert.equal(bandOf(arrangement, "space:web"), "Work");
  assert.equal(bandOf(arrangement, "space:nas"), "Home");
  assert.equal(bandOf(arrangement, "space:scratch"), null);
});
