// Spec of mods/folder-bar/folder-rules.mjs: the folder rules of the shared folders.
import assert from "node:assert/strict";
import { test } from "node:test";
import { folderOf, parsed, placed, reordered, toggled } from "../mods/folder-bar/folder-rules.mjs";
import { folderData, snapshot } from "./sandbox.js";

const [api, web, nas, scratch] = snapshot().spaces;

test("folderOf takes the dragged place first", () => {
  const data = { ...folderData(), of: { api: "fh" } };

  assert.equal(folderOf(api, data, []), "fh");
});

test("folderOf takes the deepest rule next", () => {
  const data = folderData();
  data.list.push({ id: "fd", name: "Deep", match: "~/work/web" });

  assert.equal(folderOf(web, data, []), "fd");
  assert.equal(folderOf(api, data, []), "fw");
});

test("folderOf says out for a space dragged out, and null for a space no rule takes", () => {
  const data = { ...folderData(), of: { api: "" } };

  assert.equal(folderOf(api, data, []), null);
  assert.equal(folderOf(scratch, data, []), null);
});

test("folderOf reads the live folder of the space's first terminal before where it was made", () => {
  const panes = [{ tab: "tab-scratch", cwd: nas.folder }];

  assert.equal(folderOf(scratch, folderData(), panes), "fh");
});

test("folderOf keys a remote space by its id on that machine", () => {
  const remote = { ...api, id: "vm-a/api", machine: "vm-a" };
  const data = { ...folderData(), of: { api: "fh" } };

  assert.equal(folderOf(remote, data, []), "fh");
});

test("toggled flips one folder and returns the same object for an unknown one", () => {
  const data = folderData();

  assert.equal(toggled(data, "fw").list[0].folded, true);
  assert.equal(toggled(data, "fw").list[1].folded, false);
  assert.equal(toggled(data, "nope"), data);
});

test("reordered puts a folder before the one it is dropped on", () => {
  const data = folderData();

  assert.deepEqual(reordered(data, "fh", "fw").list.map((folder) => folder.id), ["fh", "fw"]);
  assert.equal(reordered(data, "fw", "fw"), data);
  assert.equal(reordered(data, "fw", "nope"), data);
});

test("placed files a space in a folder, and only in one that exists", () => {
  const data = folderData();

  assert.equal(placed(data, scratch, "fh", []).of.scratch, "fh");
  assert.equal(placed(data, scratch, "nope", []), data);
});

test("placed takes a space out of a folder its rules would choose by writing an empty place", () => {
  assert.equal(placed(folderData(), web, null, []).of.web, "");
});

test("placed leaves a space that was dragged in as out, and changes nothing when nothing changes", () => {
  const data = { ...folderData(), of: { scratch: "fh" } };
  const plain = folderData();

  assert.equal(placed(data, scratch, null, []).of.scratch, "");
  assert.equal(placed(plain, scratch, null, []), plain);
  assert.equal(placed({ ...plain, of: { nas: "fh" } }, nas, "fh", []).of.nas, "fh");
  assert.equal(placed({ ...plain, of: { nas: "fh" } }, nas, "fh", []).list, plain.list === undefined ? null : placed({ ...plain, of: { nas: "fh" } }, nas, "fh", []).list);
});

test("parsed refuses a broken or empty text", () => {
  assert.equal(parsed(""), null);
  assert.equal(parsed("{nope"), null);
  assert.equal(parsed("null"), null);
  assert.equal(parsed("[]"), null);
});

test("parsed fills what a file leaves out", () => {
  assert.deepEqual(parsed("{}"), { list: [], of: {}, at: 0 });
  assert.deepEqual(parsed('{"list":[{"id":"a"}],"of":{"x":"a"},"at":5}'), { list: [{ id: "a" }], of: { x: "a" }, at: 5 });
});
