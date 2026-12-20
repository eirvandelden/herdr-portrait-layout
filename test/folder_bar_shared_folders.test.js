// Spec of mods/folder-bar/shared-folders.mjs: each machine's shared folders in the space-folders format.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createSharedFolders } from "../mods/folder-bar/shared-folders.mjs";
import { FILE_TEXT, fakeHost, folderData, snapshot } from "./sandbox.js";

const [api, , , scratch] = snapshot().spaces;
const sharedFor = (host) => createSharedFolders(host);
const writes = (host) => host.calls.filter(([, args]) => !args[1].includes("cat "));

test("of gives empty folders before anything is read", () => {
  assert.deepEqual(sharedFor(fakeHost()).of(null), { list: [], of: {}, at: 0 });
});

test("refresh reads this computer and every ready machine", async () => {
  const lab = { ...folderData(), list: [{ id: "fl", name: "Lab", match: "" }], at: 7 };
  const host = fakeHost({ "": FILE_TEXT(folderData()), "vm-a": FILE_TEXT(lab) });
  const folders = sharedFor(host);

  assert.equal(await folders.refresh([null, "vm-a"]), true);

  assert.deepEqual(host.calls.map(([, , options]) => options.on), [null, "vm-a"]);
  assert.equal(folders.of(null).list.length, 2);
  assert.equal(folders.of("vm-a").list[0].name, "Lab");
});

test("a missing or broken file gives no folders and no write", async () => {
  const host = fakeHost({ "": "{broken", "vm-a": new Error("down") });
  const folders = sharedFor(host);

  assert.equal(await folders.refresh([null, "vm-a", "vm-b"]), false);
  folders.toggle(null, "fw");
  folders.place(scratch, "fw", []);

  assert.deepEqual(folders.of(null), { list: [], of: {}, at: 0 });
  assert.deepEqual(writes(host), []);
  assert.deepEqual(host.sets, []);
});

test("refresh ignores an equal or older at", async () => {
  const host = fakeHost({ "": FILE_TEXT({ ...folderData(), at: 5 }) });
  host.store.set("space-folders", { "": { ...folderData(), at: 5, of: { api: "fh" } } });
  const folders = sharedFor(host);

  assert.equal(await folders.refresh([null]), false);
  host.files[""] = FILE_TEXT({ ...folderData(), at: 4 });
  assert.equal(await folders.refresh([null]), false);
  host.files[""] = FILE_TEXT({ ...folderData(), at: 6 });
  assert.equal(await folders.refresh([null]), true);

  assert.deepEqual(folders.of(null).of, {});
});

test("a missing file never clears an entry", async () => {
  const host = fakeHost({});
  host.store.set("space-folders", { "": folderData() });
  const folders = sharedFor(host);

  await folders.refresh([null]);

  assert.equal(folders.of(null).list.length, 2);
});

test("a save writes only its machine with at above the base, through a temporary file", async () => {
  const host = fakeHost({ "": FILE_TEXT({ ...folderData(), at: 5000 }), "vm-a": FILE_TEXT(folderData()) });
  const folders = sharedFor(host);
  await folders.refresh([null, "vm-a"]);
  host.sets.length = 0;
  host.clock = 1000;

  folders.toggle(null, "fw");

  const [[key, value]] = host.sets;
  assert.equal(key, "space-folders");
  assert.equal(value[""].at, 5001);
  assert.equal(value[""].list[0].folded, true);
  assert.deepEqual(Object.keys(value[""]).sort(), ["at", "list", "of"]);
  assert.equal(value["vm-a"].list[0].folded, false);
  const [[command, args, options]] = writes(host);
  assert.equal(command, "sh");
  assert.deepEqual(args.slice(0, 2), [
    "-c",
    'F="$HOME/.config/herdr-space-folders.json"; mkdir -p "$HOME/.config" && printf "%s\\n" "$1" > "$F.tmp.$$" && mv "$F.tmp.$$" "$F"',
  ]);
  assert.equal(args[2], "sh");
  assert.deepEqual(JSON.parse(args[3]), value[""]);
  assert.deepEqual(options, { on: null });
});

test("a save takes the clock when it is ahead of the base", async () => {
  const host = fakeHost({ "": FILE_TEXT(folderData()) }, { now: 99999 });
  const folders = sharedFor(host);
  await folders.refresh([null]);

  folders.toggle(null, "fh");

  assert.equal(folders.of(null).at, 99999);
});

test("a fold on a machine whose read failed writes nothing, even with a persisted entry", () => {
  const host = fakeHost();
  host.store.set("space-folders", { "": folderData() });
  const folders = sharedFor(host);

  folders.toggle(null, "fw");

  assert.deepEqual(host.sets, []);
  assert.deepEqual(host.calls, []);
});

test("an edit that changes nothing writes nothing", async () => {
  const host = fakeHost({ "": FILE_TEXT(folderData()) });
  const folders = sharedFor(host);
  await folders.refresh([null]);
  host.sets.length = 0;

  folders.toggle(null, "nope");
  folders.reorder(null, "fw", "fw");

  assert.deepEqual(host.sets, []);
});

test("reorder and place write the folders of their machine", async () => {
  const host = fakeHost({ "": FILE_TEXT(folderData()) });
  const folders = sharedFor(host);
  await folders.refresh([null]);

  folders.reorder(null, "fh", "fw");
  folders.place(api, "fh", []);

  assert.deepEqual(folders.of(null).list.map((folder) => folder.id), ["fh", "fw"]);
  assert.equal(folders.of(null).of.api, "fh");
});
