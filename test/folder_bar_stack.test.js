// Unit tests of folder-bar's stack decisions: the entries, the edge markers and the follow. Pure, no host module.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createFollow, edgesOf, markerOf, stackEntries } from "../mods/folder-bar/stack.mjs";

const group = (id, name = id) => ({ key: `folder:${id}`, machine: null, folder: { id, name }, columns: [], agents: [] });
const cell = (name, { band = null, statuses = [], active = false, peeked = false } = {}) => ({
  key: `space:${name}`,
  shape: "column",
  band,
  active,
  peeked,
  item: { key: `space:${name}`, space: { id: name, name }, agents: statuses.map((status) => ({ status })) },
});
const heights = (...pairs) => new Map(pairs);
const view = (offset, viewport, content = 1000, bar = viewport + 56) => ({ offset, viewport, content, bar });

test("stackEntries puts a folder band before its first cell", () => {
  const work = group("work");
  const cells = [cell("api", { band: work }), cell("web", { band: work }), cell("nas")];

  const entries = stackEntries(cells, null);

  assert.deepEqual(entries.map((entry) => [entry.kind, entry.key]), [
    ["band", "folder:work"], ["cell", "space:api"], ["cell", "space:web"], ["cell", "space:nas"],
  ]);
  assert.equal(entries[0].band, work);
  assert.deepEqual(entries[1].cells, [cells[0]]);
});

test("a peeked folder's band and cells are one entry", () => {
  const work = group("work");
  const cells = [cell("api", { band: work, peeked: true }), cell("web", { band: work, peeked: true }), cell("nas")];

  const entries = stackEntries(cells, "folder:work");

  assert.deepEqual(entries.map((entry) => entry.kind), ["run", "cell"]);
  assert.equal(entries[0].band, work);
  assert.deepEqual(entries[0].cells, [cells[0], cells[1]]);
});

test("a peeked space inside a folder stays a cell entry under its band", () => {
  const work = group("work");
  const cells = [cell("api", { band: work }), cell("web", { band: work, peeked: true })];

  const entries = stackEntries(cells, "space:web");

  assert.deepEqual(entries.map((entry) => entry.kind), ["band", "cell", "cell"]);
});

test("stackEntries marks the last entry of an open folder's group, and a peeked run, as its end", () => {
  const work = group("work"), home = group("home");
  const cells = [cell("api", { band: work }), cell("web", { band: work }), cell("nas", { band: home, peeked: true }), cell("loose")];

  const entries = stackEntries(cells, "folder:home");

  assert.deepEqual(entries.map((entry) => [entry.key, entry.end]), [
    ["folder:work", false], ["space:api", false], ["space:web", true], ["run:folder:home", true], ["space:loose", false],
  ]);
});

test("edgesOf counts the cells wholly above and below", () => {
  const cells = ["a", "b", "c", "d", "e"].map((name) => cell(name));
  const entries = stackEntries(cells, null);
  const sizes = heights(...entries.map((entry) => [entry.key, 100]));

  const edges = edgesOf(entries, sizes, view(200, 100));

  assert.deepEqual(edges.above.map((hidden) => hidden.key), ["space:a", "space:b"]);
  assert.deepEqual(edges.below.map((hidden) => hidden.key), ["space:d", "space:e"]);
});

test("a half-hidden cell is in view", () => {
  const entries = stackEntries(["a", "b", "c"].map((name) => cell(name)), null);
  const sizes = heights(...entries.map((entry) => [entry.key, 100]));

  const edges = edgesOf(entries, sizes, view(50, 100));

  assert.deepEqual(edges.above, []);
  assert.deepEqual(edges.below.map((hidden) => hidden.key), ["space:c"]);
});

test("an entry not yet measured counts as in view", () => {
  const entries = stackEntries(["a", "b", "c"].map((name) => cell(name)), null);

  const edges = edgesOf(entries, heights(["space:a", 100]), view(150, 100));

  assert.deepEqual(edges.above.map((hidden) => hidden.key), ["space:a"]);
  assert.deepEqual(edges.below, []);
});

test("overflow is the same at every offset", () => {
  const entries = stackEntries(["a", "b"].map((name) => cell(name)), null);
  const sizes = heights(["space:a", 300], ["space:b", 300]);

  for (const offset of [0, 50, 200, 600]) {
    assert.equal(edgesOf(entries, sizes, { offset, viewport: 200, content: 600, bar: 400 }).overflow, true, `offset ${offset}`);
    assert.equal(edgesOf(entries, sizes, { offset, viewport: 200, content: 300, bar: 400 }).overflow, false, `offset ${offset}`);
  }
});

test("content between the bar height and the bar height less both markers overflows at every viewport", () => {
  const entries = stackEntries([cell("a")], null);
  const sizes = heights(["space:a", 380]);
  const bar = 400, markers = 2 * 20;

  for (const viewport of [bar, bar - 20, bar - markers]) {
    assert.equal(edgesOf(entries, sizes, { offset: 0, viewport, content: bar - 10, bar }).overflow, false, `viewport ${viewport}`);
    assert.equal(edgesOf(entries, sizes, { offset: 0, viewport, content: bar + 1, bar }).overflow, true, `viewport ${viewport}`);
  }
  assert.ok(bar - markers < bar - 10, "the content is taller than the viewport the markers leave");
});

test("▲ steps to the nearest wholly hidden cell above, ▼ to the nearest below", () => {
  const entries = stackEntries(["a", "b", "c", "d", "e"].map((name) => cell(name)), null);
  const sizes = heights(...entries.map((entry) => [entry.key, 100]));

  const edges = edgesOf(entries, sizes, view(200, 100));

  assert.equal(edges.up, 1);
  assert.equal(edges.down, 3);
});

test("a hidden first cell of a band steps to its band", () => {
  const work = group("work");
  const entries = stackEntries([cell("api", { band: work }), cell("web", { band: work }), cell("nas")], null);
  const sizes = heights(...entries.map((entry) => [entry.key, 100]));

  const above = edgesOf(entries, sizes, view(200, 200));

  assert.deepEqual(above.above.map((hidden) => hidden.key), ["space:api"]);
  assert.equal(above.up, 0, "the band is entry 0");
  const second = edgesOf(entries, sizes, view(300, 100));
  assert.equal(second.up, 2, "web is not the first cell of its band");
});

test("a run's cells count as one", () => {
  const work = group("work");
  const cells = [cell("api", { band: work, peeked: true }), cell("web", { band: work, peeked: true }), cell("nas")];
  const entries = stackEntries(cells, "folder:work");
  const sizes = heights(...entries.map((entry) => [entry.key, 300]));

  const edges = edgesOf(entries, sizes, view(300, 100));

  assert.equal(edges.above.length, 1);
  assert.equal(edges.above[0].item, work);
  assert.equal(edges.up, 0);
});

test("follow targets a new active space once", () => {
  const entries = stackEntries(["a", "b", "c"].map((name) => cell(name)), null);
  const follow = createFollow();

  assert.equal(follow.target(entries, "space:c"), 2);
  assert.equal(follow.target(entries, "space:c"), null);
  assert.equal(follow.target(entries, "space:a"), 0);
});

test("follow never targets a peek", () => {
  const work = group("work");
  const cells = [cell("api", { band: work, peeked: true, active: true }), cell("nas")];
  const peeked = stackEntries(cells, "folder:work");
  const follow = createFollow();

  assert.equal(follow.target(peeked, "space:api"), null);
  assert.equal(follow.target(stackEntries([cell("api", { peeked: true }), cell("nas")], "space:api"), "space:nas"), 1);
});

test("no target for an unchanged key", () => {
  const entries = stackEntries([cell("a")], null);
  const follow = createFollow();

  follow.target(entries, "space:a");

  assert.equal(follow.target(entries, "space:a"), null);
  assert.equal(follow.target(entries, null), null);
});

test("markerOf shows blocked over working", () => {
  const marker = markerOf([cell("a", { statuses: ["working"] }), cell("b", { statuses: ["idle", "blocked"] })]);

  assert.equal(marker.count, 2);
  assert.equal(marker.glyph, "blocked");
  assert.equal(marker.tip, "2 more: a, b");
});

test("markerOf shows working when nothing is blocked", () => {
  assert.equal(markerOf([cell("a", { statuses: ["idle", "working"] })]).glyph, "working");
});

test("markerOf shows no glyph for idle cells", () => {
  const marker = markerOf([cell("a", { statuses: ["idle", "done"] }), cell("b")]);

  assert.equal(marker.glyph, null);
  assert.equal(marker.count, 2);
});

test("markerOf names a folder by its folder", () => {
  assert.equal(markerOf([{ key: "folder:work", item: { ...group("work", "Work"), columns: [], agents: [] } }]).tip, "1 more: Work");
});
