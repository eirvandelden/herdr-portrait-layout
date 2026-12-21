// Spec of mods/folder-bar/layout.mjs: the order of the bar's cells, what is folded, and what focus opens.
import assert from "node:assert/strict";
import { test } from "node:test";
import { bandRuns, createLayout, peekRegion } from "../mods/folder-bar/layout.mjs";
import { agent, folderData, snapshot } from "./sandbox.js";

function input(overrides = {}) {
  const base = snapshot();
  const data = overrides.data ?? folderData();
  const folded = overrides.folded ?? new Set();
  return { ...base, folders: () => data, spaceFolded: (id) => folded.has(id), ...overrides };
}
const keys = (arrangement) => arrangement.cells.map((cell) => cell.key);
const withAgents = (...agents) => input({ agents });
const foldedWork = () => { const data = folderData(); data.list[0].folded = true; return data; };

test("with every agent idle the order is Work, Home, scratch", () => {
  const arrangement = createLayout().arrange(withAgents(...["api", "web", "nas", "scratch"].map((id) => agent(id, "idle"))));

  assert.deepEqual(keys(arrangement), ["space:api", "space:web", "space:nas", "space:scratch"]);
});

test("a blocked loose space moves to the far left and back", () => {
  const layout = createLayout();
  const idle = ["api", "web", "nas", "scratch"].map((id) => agent(id, "idle"));
  const blocked = idle.map((a) => (a.space === "scratch" ? { ...a, status: "blocked" } : a));

  assert.equal(keys(layout.arrange(input({ agents: blocked })))[0], "space:scratch");
  assert.deepEqual(keys(layout.arrange(input({ agents: idle }))), ["space:api", "space:web", "space:nas", "space:scratch"]);
});

test("a done group sorts left of a working group", () => {
  const arrangement = createLayout().arrange(withAgents(agent("api", "working"), agent("nas", "done")));

  assert.deepEqual(keys(arrangement), ["space:nas", "space:api", "space:web", "space:scratch"]);
});

test("a blocked space moves left inside its folder", () => {
  const arrangement = createLayout().arrange(withAgents(agent("api", "idle"), agent("web", "blocked")));

  assert.deepEqual(keys(arrangement).slice(0, 2), ["space:web", "space:api"]);
});

test("equal ranks keep herdr's order", () => {
  const arrangement = createLayout().arrange(withAgents(agent("api", "working"), agent("web", "working")));

  assert.deepEqual(keys(arrangement).slice(0, 2), ["space:api", "space:web"]);
});

test("a group takes the rank of its most urgent space and an empty space ranks 0", () => {
  const arrangement = createLayout().arrange(withAgents(agent("web", "blocked"), agent("scratch", "idle")));

  assert.equal(arrangement.items.get("folder::fw").rank, 4);
  assert.equal(arrangement.items.get("space:api").rank, 0);
  assert.equal(arrangement.items.get("space:scratch").rank, 1);
});

test("a folded folder is one strip with its agents most urgent first", () => {
  const arrangement = createLayout().arrange(input({ data: foldedWork(), agents: [agent("api", "working"), agent("web", "blocked")] }));
  const [strip] = arrangement.cells;

  assert.equal(strip.key, "folder::fw");
  assert.equal(strip.shape, "strip");
  assert.equal(strip.width, 34);
  assert.deepEqual(strip.item.agents.map((a) => a.status), ["blocked", "working"]);
  assert.deepEqual(keys(arrangement), ["folder::fw", "space:nas", "space:scratch"]);
});

test("a folded group stays folded when its agent turns blocked", () => {
  const data = folderData();
  data.list[1].folded = true;
  const arrangement = createLayout().arrange(input({ data, agents: [agent("nas", "blocked")] }));

  assert.deepEqual(keys(arrangement)[0], "folder::fh");
  assert.equal(arrangement.cells[0].shape, "strip");
});

test("a folded space is a strip and keeps its place", () => {
  const arrangement = createLayout().arrange(input({ folded: new Set(["scratch"]) }));
  const last = arrangement.cells.at(-1);

  assert.equal(last.key, "space:scratch");
  assert.equal(last.shape, "strip");
  assert.equal(last.width, 34);
});

test("an empty folder is a strip", () => {
  const data = folderData();
  data.list.push({ id: "fg", name: "Games", match: "" });
  const arrangement = createLayout().arrange(input({ data }));
  const games = arrangement.cells.find((cell) => cell.key === "folder::fg");

  assert.equal(games.shape, "strip");
  assert.equal(games.item.columns.length, 0);
});

test("a remote space sorts into its own machine's folders and a machine without a file is loose", () => {
  const base = snapshot();
  const remote = { ...base.spaces[0], id: "vm-a/web", name: "remote", machine: "vm-a" };
  const other = { ...base.spaces[0], id: "vm-b/db", name: "db", machine: "vm-b" };
  const lab = { list: [{ id: "fl", name: "Lab", match: "" }], of: { web: "fl" }, at: 1 };
  const folders = (machine) => (machine === "vm-a" ? lab : machine === null ? folderData() : { list: [], of: {}, at: 0 });
  const arrangement = createLayout().arrange({ ...base, spaces: [...base.spaces, remote, other], folders, spaceFolded: () => false });

  assert.equal(arrangement.cells.find((cell) => cell.key === "space:vm-a/web").band.folder.name, "Lab");
  assert.equal(arrangement.cells.find((cell) => cell.key === "space:vm-b/db").band, null);
  assert.deepEqual(keys(arrangement).slice(-2), ["space:vm-a/web", "space:vm-b/db"]);
});

// A peek of `key` as main.js opens it: the frozen order and index of its group in the last arrangement.
const peekOf = (layoutInput, key) => peekRegion(createLayout().arrange(layoutInput), key);
const shapes = (arrangement) => arrangement.cells.map((cell) => [cell.key, cell.shape, cell.width, cell.band?.folder.name ?? null, Boolean(cell.peeked)]);

test("a peeked folder unfolds in place: its band over its columns, the cells to its right shift", () => {
  const frozen = peekOf(input({ data: foldedWork() }), "folder::fw");
  const arrangement = createLayout().arrange({ ...input({ data: foldedWork() }), frozen });

  assert.deepEqual(shapes(arrangement), [
    ["space:api", "column", 290, "Work", true],
    ["space:web", "column", 290, "Work", true],
    ["space:nas", "column", 290, "Home", false],
    ["space:scratch", "column", 290, null, false],
  ]);
});

test("a folded space inside a peeked folder stays a strip", () => {
  const folded = new Set(["web"]);
  const frozen = peekOf(input({ data: foldedWork(), folded }), "folder::fw");
  const arrangement = createLayout().arrange({ ...input({ data: foldedWork(), folded }), frozen });

  assert.deepEqual(shapes(arrangement).slice(0, 2), [["space:api", "column", 290, "Work", true], ["space:web", "strip", 34, "Work", true]]);
});

test("a peeked space key yields its open column in place", () => {
  const folded = new Set(["nas"]);
  const frozen = peekOf(input({ folded }), "space:nas");
  const arrangement = createLayout().arrange({ ...input({ folded }), frozen });

  assert.deepEqual(shapes(arrangement)[2], ["space:nas", "column", 290, "Home", true]);
});

test("a peeked group keeps the index it had when the peek opened while the live sort moves the others", () => {
  const frozen = peekOf(input({ data: foldedWork() }), "folder::fw");
  const blocked = { ...input({ data: foldedWork(), agents: [agent("scratch", "blocked")] }), frozen };

  const arrangement = createLayout().arrange(blocked);

  assert.equal(frozen.index, 0);
  assert.deepEqual(keys(arrangement), ["space:api", "space:web", "space:scratch", "space:nas"]);
});

test("a frozen order holds inside the peeked folder", () => {
  const frozen = peekOf(input({ data: foldedWork() }), "folder::fw");
  const layout = createLayout();

  const peeked = layout.arrange({ ...input({ data: foldedWork(), agents: [agent("web", "blocked")] }), frozen });
  const closed = layout.arrange(input({ data: foldedWork(), agents: [agent("web", "blocked")] }));

  assert.deepEqual(frozen.order, ["api", "web"]);
  assert.deepEqual(keys(peeked).slice(0, 2), ["space:api", "space:web"]);
  assert.deepEqual(closed.items.get("folder::fw").columns.map((c) => c.key), ["space:web", "space:api"]);
});

test("a peeked space inside an open folder keeps its folder's space order", () => {
  const folded = new Set(["web"]);
  const frozen = peekOf(input({ folded }), "space:web");

  const arrangement = createLayout().arrange({ ...input({ folded, agents: [agent("web", "blocked")] }), frozen });

  assert.deepEqual(frozen, { key: "space:web", order: ["api", "web"], index: 0, empty: false });
  assert.deepEqual(keys(arrangement).slice(0, 2), ["space:api", "space:web"]);
});

test("peekRegion marks an empty folder and knows no unknown key", () => {
  const data = folderData();
  data.list.push({ id: "fg", name: "Games", match: "" });
  const arrangement = createLayout().arrange(input({ data }));

  assert.deepEqual(peekRegion(arrangement, "folder::fg"), { key: "folder::fg", order: [], index: 2, empty: true });
  assert.equal(peekRegion(arrangement, "space:gone"), null);
});

test("a hover-unfolded cell counts as folded in the agent order", () => {
  const agents = [agent("api", "blocked"), agent("web", "idle"), agent("scratch", "idle")];
  const plain = createLayout().arrange(input({ data: foldedWork(), agents }));
  const frozen = peekRegion(plain, "folder::fw");

  const peeked = createLayout().arrange({ ...input({ data: foldedWork(), agents }), frozen });

  assert.deepEqual(peeked.agentOrder, ["scratch-agent", "api-agent", "web-agent"]);
  assert.deepEqual(peeked.agentOrder, plain.agentOrder);
});

test("a peeked folder's agents follow its frozen space order in the agent order", () => {
  const frozen = peekOf(input({ data: foldedWork(), agents: [agent("api", "idle"), agent("web", "idle")] }), "folder::fw");
  const agents = [agent("api", "idle"), agent("web", "blocked"), agent("scratch", "idle")];

  const peeked = createLayout().arrange({ ...input({ data: foldedWork(), agents }), frozen });

  assert.deepEqual(keys(peeked).slice(0, 2), ["space:api", "space:web"]);
  assert.deepEqual(peeked.agentOrder, ["scratch-agent", "api-agent", "web-agent"]);
});

test("agent order lists open cells first, then folded cells, in bar order", () => {
  const data = foldedWork();
  const arrangement = createLayout().arrange(input({ data, folded: new Set(["nas"]), agents: [agent("api", "blocked"), agent("nas", "done"), agent("scratch", "idle")] }));

  assert.deepEqual(arrangement.agentOrder, ["scratch-agent", "api-agent", "nas-agent"]);
});

test("a first render with no active space, then web active, opens nothing", () => {
  const layout = createLayout();
  const active = snapshot();
  active.spaces[1].active = true;

  layout.arrange(input({ data: foldedWork() }));
  const arrangement = layout.arrange({ ...input({ data: foldedWork() }), spaces: active.spaces });

  assert.equal(arrangement.cells[0].key, "folder::fw");
});

test("focus seen first at start opens nothing", () => {
  const layout = createLayout();
  const active = snapshot();
  active.spaces[1].active = true;
  const arrangement = layout.arrange({ ...input({ data: foldedWork() }), spaces: active.spaces });

  assert.equal(arrangement.cells[0].key, "folder::fw");
  assert.equal(arrangement.cells[0].shape, "strip");
});

test("focus waits for its machine to be ready before it counts as seen", () => {
  const layout = createLayout();
  const loading = snapshot();
  loading.spaces[0].active = true;
  loading.machines = [{ name: null, layout: "loading" }];
  const data = foldedWork();

  layout.arrange({ ...input({ data }), spaces: loading.spaces, machines: loading.machines });
  const later = snapshot();
  later.spaces[1].active = true;
  const arrangement = layout.arrange({ ...input({ data }), spaces: later.spaces });

  assert.equal(arrangement.cells[0].shape, "strip");
});

test("focus moving into a folded folder opens it, and moving out folds it again", () => {
  const layout = createLayout();
  const data = foldedWork();
  const at = (id) => { const s = snapshot(); s.spaces.find((space) => space.id === id).active = true; return s.spaces; };

  layout.arrange({ ...input({ data }), spaces: at("nas") });
  const opened = layout.arrange({ ...input({ data }), spaces: at("web") });
  const left = layout.arrange({ ...input({ data }), spaces: at("nas") });

  assert.deepEqual(keys(opened).slice(0, 2), ["space:api", "space:web"]);
  assert.equal(opened.cells[1].shape, "column");
  assert.equal(left.cells[0].key, "folder::fw");
});

test("forget ends a focus opening and tells whether there was one", () => {
  const layout = createLayout();
  const data = foldedWork();
  const at = (id) => { const s = snapshot(); s.spaces.find((space) => space.id === id).active = true; return s.spaces; };
  layout.arrange({ ...input({ data }), spaces: at("nas") });
  layout.arrange({ ...input({ data }), spaces: at("web") });

  assert.equal(layout.forget("folder::fw"), true);
  assert.equal(layout.forget("folder::fw"), false);
  assert.equal(layout.arrange({ ...input({ data }), spaces: at("web") }).cells[0].key, "folder::fw");
});

test("a focused agent opens a folded space too", () => {
  const layout = createLayout();
  const folded = new Set(["nas"]);
  layout.arrange(input({ folded, agents: [agent("api", "idle", { focused: true })] }));
  const arrangement = layout.arrange(input({ folded, agents: [agent("api", "idle"), agent("nas", "idle", { focused: true, address: "nas-2" })] }));

  assert.equal(arrangement.cells.find((cell) => cell.key === "space:nas").shape, "column");
});

test("bandRuns groups neighbouring cells of one band", () => {
  const arrangement = createLayout().arrange(input());
  const runs = bandRuns(arrangement.cells);

  assert.deepEqual(runs.map((run) => [run.band?.folder.name ?? null, run.cells.length]), [["Work", 2], ["Home", 1], [null, 1]]);
});
