// Spec of mods/folder-bar/bar.mjs: what the bar shows and what Etienne's actions change.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createBar } from "../mods/folder-bar/bar.mjs";
import { MARKER, MIN_COL, planColumns } from "../mods/folder-bar/logic.mjs";
import { FILE_TEXT, agent, fakeHost, fakeStorage, folderData, snapshot, space } from "./sandbox.js";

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

test("folding Work writes folded true for that machine only", async () => {
  const { bar, host } = await barWith({ "": FILE_TEXT(folderData()), "vm-a": FILE_TEXT(folderData()) });
  await bar.refresh([{ name: "vm-a", layout: "ready" }]);
  bar.view(snapshot());
  host.sets.length = 0;

  bar.toggle("folder::fw");

  const [[, value]] = host.sets;
  assert.equal(value[""].list[0].folded, true);
  assert.equal(value["vm-a"].list[0].folded, false);
  assert.equal(JSON.parse(host.files[""]).list[0].folded, true);
  assert.equal(host.files["vm-a"], FILE_TEXT(folderData()));
});

test("a folder folded in the shared value shows as a folder strip", async () => {
  const { bar, host } = await barWith();
  host.store.set("space-folders", { "": { ...folderData(), list: folderData().list.map((f) => ({ ...f, folded: f.id === "fw" })), at: 99 } });

  const arrangement = bar.view(snapshot());

  assert.deepEqual(keys(arrangement), ["folder::fw", "space:nas", "space:scratch"]);
});

test("a space fold is stored in the bar's own storage", async () => {
  const host = fakeHost({ "": FILE_TEXT(folderData()) });
  const storage = fakeStorage();
  const bar = createBar({ host, storage });
  await bar.refresh(snapshot().machines);
  bar.view(snapshot());

  bar.toggle("space:scratch");

  assert.deepEqual(JSON.parse(storage.getItem("folded")), ["scratch"]);
  assert.equal(bar.view(snapshot()).cells.at(-1).shape, "strip");
});

test("agent focus opens a folded folder until focus leaves, without a write", async () => {
  const data = { ...folderData(), list: folderData().list.map((f) => ({ ...f, folded: f.id === "fw" })) };
  const { bar, host } = await barWith({ "": FILE_TEXT(data) });
  const at = (focused) => ({ ...snapshot(), agents: [{ address: "a1", space: "api", status: "idle", focused: focused === "api" }, { address: "n1", space: "nas", status: "idle", focused: focused === "nas" }, { address: "w1", space: "web", status: "idle", focused: focused === "web" }] });
  const writes = host.calls.length;
  host.sets.length = 0;

  bar.view(at("nas"));
  const opened = bar.view(at("web"));
  const closed = bar.view(at("nas"));

  assert.deepEqual(keys(opened).slice(0, 2), ["space:api", "space:web"]);
  assert.equal(closed.cells[0].key, "folder::fw");
  assert.equal(host.calls.length, writes);
  assert.deepEqual(host.sets, []);
});

test("toggling a cell that focus holds open only folds it back, without a write", async () => {
  const data = { ...folderData(), list: folderData().list.map((f) => ({ ...f, folded: f.id === "fw" })) };
  const { bar, host } = await barWith({ "": FILE_TEXT(data) });
  const at = (id) => { const s = snapshot(); s.spaces.find((space) => space.id === id).active = true; return s; };
  bar.view(at("nas"));
  bar.view(at("web"));
  host.sets.length = 0;

  bar.toggle("folder::fw");

  assert.deepEqual(host.sets, []);
  assert.equal(bar.view(at("web")).cells[0].key, "folder::fw");
});

test("a peek leaves every cell's width and order outside its key unchanged", async () => {
  const data = { ...folderData(), list: folderData().list.map((f) => ({ ...f, folded: f.id === "fw" })) };
  const { bar } = await barWith({ "": FILE_TEXT(data) });
  const shape = (arrangement) => arrangement.cells.map((cell) => [cell.key, cell.shape, cell.width]);
  const plain = bar.view(snapshot());

  const peeked = bar.view(snapshot(), { key: "folder::fw", order: ["web", "api"] });

  assert.deepEqual(shape(peeked), shape(plain));
  assert.deepEqual(peeked.peek.map((cell) => cell.key), ["space:web", "space:api"]);
});

test("a peek wider than the bar windows its columns most urgent first", async () => {
  const names = ["s1", "s2", "s3", "s4", "s5", "s6"];
  const data = { list: [{ id: "fx", name: "Many", match: "/many" }], of: {}, at: 1 };
  const { bar } = await barWith({ "": FILE_TEXT(data) });
  const spaces = names.map((name) => space(name, `/many/${name}`));
  const agents = [agent("s5", "blocked"), agent("s2", "working")];

  const { peek } = bar.view({ ...snapshot(), spaces, agents }, { key: "folder::fx", order: [] });
  const plan = planColumns({ widths: peek.map((cell) => cell.width), width: 3 * MIN_COL + 34 + 2 * MARKER });

  assert.deepEqual(peek.map((cell) => cell.key).slice(0, 2), ["space:s5", "space:s2"]);
  assert.equal(plan.windowed, true);
  assert.equal(plan.end - plan.start, 3);
});

test("a space dropped on a band or a space in a folder goes in that folder", async () => {
  const { bar, host } = await barWith();
  const bandDrop = () => { bar.view(snapshot()); host.sets.length = 0; };

  bandDrop();
  bar.drop("space:scratch", "folder::fh", []);
  assert.equal(host.sets[0][1][""].of.scratch, "fh");

  bandDrop();
  bar.drop("space:scratch", "space:api", []);
  assert.equal(host.sets.at(-1)[1][""].of.scratch, "fw");
});

test("a space dropped on a loose space leaves its folder", async () => {
  const { bar, host } = await barWith();
  bar.view(snapshot());

  bar.drop("space:web", "space:scratch", []);

  assert.equal(host.sets.at(-1)[1][""].of.web, "");
  assert.deepEqual(host.runs, []);
});

test("a space dropped on a space of its own group moves in herdr's order", async () => {
  const { bar, host } = await barWith();
  bar.view(snapshot());

  bar.drop("space:web", "space:api", []);

  assert.deepEqual(host.runs, [["space.move", { id: "web", index: 1 }]]);
});

test("a loose space dropped on a loose space of the same machine moves it", async () => {
  const { bar, host } = await barWith();
  const spaces = [...snapshot().spaces, space("tmp2", "/tmp/two")];
  bar.view({ ...snapshot(), spaces });

  bar.drop("space:tmp2", "space:scratch", []);

  assert.deepEqual(host.runs, [["space.move", { id: "tmp2", index: 4 }]]);
});

test("a band dropped on a band reorders the folders", async () => {
  const { bar, host } = await barWith();
  bar.view(snapshot());

  bar.drop("folder::fh", "folder::fw", []);

  assert.deepEqual(host.sets.at(-1)[1][""].list.map((folder) => folder.id), ["fh", "fw"]);
  assert.deepEqual(keys(bar.view(snapshot())), ["space:nas", "space:api", "space:web", "space:scratch"]);
});

test("an empty folder takes a dropped space", async () => {
  const data = { ...folderData(), list: [...folderData().list, { id: "fg", name: "Games", match: "" }] };
  const { bar, host } = await barWith({ "": FILE_TEXT(data) });
  bar.view(snapshot());

  bar.drop("space:scratch", "folder::fg", []);

  assert.equal(host.sets.at(-1)[1][""].of.scratch, "fg");
});

test("a drop across machines does nothing", async () => {
  const { bar, host } = await barWith({ "": FILE_TEXT(folderData()), "vm-a": FILE_TEXT({ list: [{ id: "fl", name: "Lab", match: "" }], of: {}, at: 1 }) });
  await bar.refresh([{ name: "vm-a", layout: "ready" }]);
  const remote = space("db", "/x", { id: "vm-a/db", machine: "vm-a" });
  bar.view({ ...snapshot(), spaces: [...snapshot().spaces, remote] });
  host.sets.length = 0;

  bar.drop("space:vm-a/db", "space:scratch", []);
  bar.drop("space:scratch", "space:vm-a/db", []);
  bar.drop("space:scratch", "folder:vm-a:fl", []);
  bar.drop("folder:vm-a:fl", "folder::fw", []);

  assert.deepEqual(host.sets, []);
  assert.deepEqual(host.runs, []);
});

test("a drop on itself or on an unknown key does nothing", async () => {
  const { bar, host } = await barWith();
  bar.view(snapshot());
  host.sets.length = 0;

  bar.drop("space:api", "space:api", []);
  bar.drop("space:api", "nope", []);

  assert.deepEqual(host.sets, []);
  assert.deepEqual(host.runs, []);
});

test("refresh reads this computer and every ready machine", async () => {
  const host = fakeHost({ "": FILE_TEXT(folderData()), "vm-a": FILE_TEXT(folderData()), "vm-b": FILE_TEXT(folderData()) });
  const bar = createBar({ host, storage: fakeStorage() });

  await bar.refresh([{ name: null, layout: "ready" }, { name: "vm-a", layout: "ready" }, { name: "vm-b", layout: "loading" }]);

  assert.deepEqual(host.calls.map(([, , options]) => options.on), [null, "vm-a"]);
});

test("adopt files the first new space in the marked folder and clears the marker", async () => {
  const { bar, host } = await barWith();
  host.store.set("space-folders.new", { machine: null, id: "fh", before: snapshot().spaces.map((s) => s.id), until: 5000 });

  bar.adopt([...snapshot().spaces, space("fresh", "/elsewhere")], 1000);

  assert.equal(host.store.get("space-folders")[""].of.fresh, "fh");
  assert.equal(host.store.get("space-folders.new"), null);
});

test("adopt waits while no new space has come, and gives up when the marker expires", async () => {
  const { bar, host } = await barWith();
  const marker = { machine: null, id: "fh", before: snapshot().spaces.map((s) => s.id), until: 5000 };
  host.store.set("space-folders.new", marker);
  host.sets.length = 0;

  bar.adopt(snapshot().spaces, 1000);
  assert.deepEqual(host.sets, []);
  bar.adopt(snapshot().spaces, 5001);

  assert.equal(host.store.get("space-folders.new"), null);
  assert.equal(host.store.get("space-folders")[""].of.fresh, undefined);
});

test("adopt does nothing without a marker", async () => {
  const { bar, host } = await barWith();
  host.sets.length = 0;

  bar.adopt(snapshot().spaces, 1000);

  assert.deepEqual(host.sets, []);
});

test("a render sequence writes nothing", async () => {
  const host = fakeHost({ "": FILE_TEXT(folderData()) });
  const storage = fakeStorage();
  const bar = createBar({ host, storage });
  await bar.refresh(snapshot().machines);
  const calls = host.calls.length;
  host.sets.length = 0;

  for (const status of ["idle", "blocked", "working", "done"]) bar.view({ ...snapshot(), agents: [agent("web", status, { focused: status === "done" })] }, { key: "folder::fw", order: [] });

  assert.equal(storage.writes, 0);
  assert.deepEqual(host.sets, []);
  assert.equal(host.calls.length, calls);
  assert.deepEqual(host.runs, []);
});
