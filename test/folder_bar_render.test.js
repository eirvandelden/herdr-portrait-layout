// Renders mods/folder-bar/main.js in node with fake host modules: the sandbox example end to end, from the shared
// file to the elements drawn, and a peek unfolded in place and folded back through the handlers the mod registered.
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { FILE_TEXT, agent, fakeStorage, folderData, snapshot } from "./sandbox.js";
import { element } from "./stubs/chain.js";

const { default: FolderBar } = await import("../mods/folder-bar/main.js");

let clock, shared, files, pending, timers, fake;
const realNow = Date.now;
const colors = new Proxy({}, { get: () => "#808080" });

function install({ data = folderData(), agents = [], spaces = snapshot().spaces } = {}) {
  clock = 1_000_000;
  shared = new Map();
  files = { "": FILE_TEXT(data) };
  pending = [];
  timers = [];
  fake = {
    made: [],
    element,
    spaces: () => spaces,
    machines: () => snapshot().machines,
    agents: () => agents,
    panes: () => [],
    run() {},
    exec: async (_command, args) => (args[1].includes("cat ") ? { stdout: files[""], code: 0 } : { stdout: "", code: 0 }),
    theme: () => colors,
    shared: (key) => shared.get(key) ?? null,
    setShared: (key, value) => shared.set(key, value),
    overlays: [],
    openOverlay: (options) => fake.overlays.push(options),
    setAgentOrder() {},
    settings: () => ({ zoom: 1, dark: true }),
    home: () => "/home/ann",
    terminals: () => [],
    appHome: () => "/tmp/app-home",
  };
  globalThis.fakeHerdr = fake;
  globalThis.localStorage = fakeStorage();
  Date.now = () => clock;
}

beforeEach(() => install());
afterEach(() => { Date.now = realNow; delete globalThis.fakeHerdr; delete globalThis.localStorage; });

const cx = () => ({
  timer: { every: (_ms, handler) => timers.push(handler), after: () => {} },
  spawn: (task) => { pending.push(task(cx())); },
  notify() {},
  stop_propagation() {},
});

async function start() {
  const view = new FolderBar();
  view.init({}, cx());
  timers[1](cx()); // the folders refresh
  await Promise.all(pending);
  return view;
}

function draw(view, width = 1800) {
  fake.made.length = 0;
  let root = view.render(cx());
  root.state.handlers.on_size_change({ width }, cx());
  fake.made.length = 0;
  root = view.render(cx());
  return root;
}

const byId = (id) => fake.made.find((el) => el.state.id === id);
const ids = () => fake.made.map((el) => el.state.id).filter(Boolean);
const at = (prefix) => ids().filter((id) => id.startsWith(prefix));

test("draws the bands, the columns and the loose space in order", async () => {
  const view = await start();

  draw(view);

  assert.deepEqual(at("band-"), ["band-folder::fw", "band-folder::fh"]);
  assert.deepEqual(at("head-"), ["head-api", "head-web", "head-nas", "head-scratch"]);
});

// The sandbox folders with folder `id` folded.
const foldedData = (id) => ({ ...folderData(), list: folderData().list.map((f) => ({ ...f, folded: f.id === id })) });

test("a folded folder is a strip and nothing unfolds until the pointer is on it", async () => {
  install({ data: foldedData("fw") });
  const view = await start();

  draw(view);

  assert.ok(byId("strip-folder::fw"));
  assert.equal(byId("band-folder::fw"), undefined);
  assert.deepEqual(at("head-"), ["head-nas", "head-scratch"]);
});

test("hovering a folded folder strip unfolds it in place, and it folds back 400 ms after the pointer leaves", async () => {
  install({ data: foldedData("fw") });
  const view = await start();
  draw(view);

  byId("strip-folder::fw").state.handlers.on_hover(true, cx());
  draw(view);
  assert.equal(byId("strip-folder::fw"), undefined, "the strip is unfolded at its own place");
  assert.deepEqual(at("band-"), ["band-folder::fw", "band-folder::fh"]);
  assert.deepEqual(at("head-"), ["head-api", "head-web", "head-nas", "head-scratch"]);

  byId("run-folder::fw").state.handlers.on_hover(true, cx());
  clock += 5000;
  draw(view);
  assert.ok(byId("band-folder::fw"), "the pointer on the band or the columns keeps it unfolded");

  byId("run-folder::fw").state.handlers.on_hover(false, cx());
  clock += 399;
  draw(view);
  assert.ok(byId("col-api"));
  clock += 1;
  draw(view);
  assert.ok(byId("strip-folder::fw"));
  assert.equal(byId("col-api"), undefined);
});

test("hovering a folded space strip unfolds its column in place", async () => {
  globalThis.localStorage = fakeStorage({ folded: JSON.stringify(["nas"]) });
  const view = await start();
  draw(view);

  byId("strip-space:nas").state.handlers.on_hover(true, cx());
  draw(view);
  assert.deepEqual(at("head-"), ["head-api", "head-web", "head-nas", "head-scratch"]);

  byId("col-nas").state.handlers.on_hover(true, cx());
  byId("col-nas").state.handlers.on_hover(false, cx());
  clock += 400;
  draw(view);
  assert.ok(byId("strip-space:nas"));
});

test("a peek writes neither the shared folders nor the bar's storage", async () => {
  install({ data: foldedData("fw") });
  globalThis.localStorage = fakeStorage({ folded: JSON.stringify(["nas"]) });
  const view = await start();
  draw(view);
  const folders = shared.get("space-folders"), writes = globalThis.localStorage.writes;

  byId("strip-folder::fw").state.handlers.on_hover(true, cx());
  draw(view);
  byId("run-folder::fw").state.handlers.on_hover(false, cx());
  byId("strip-space:nas").state.handlers.on_hover(true, cx());
  draw(view);
  byId("col-nas").state.handlers.on_hover(false, cx());
  clock += 400;
  draw(view);

  assert.equal(shared.get("space-folders"), folders);
  assert.equal(globalThis.localStorage.writes, writes);
});

// The sandbox folders with an empty folded folder, Empty, at `at` in the list: no space matches its rule.
const withEmpty = (at) => {
  const list = [...folderData().list];
  list.splice(at, 0, { id: "fe", name: "Empty", color: null, icon: "", path: "~/none", match: "~/none", folded: true });
  return { ...folderData(), list };
};

test("an empty folder strip unfolds nothing and leaves a shown peek as it is", async () => {
  install({ data: withEmpty(1) });
  globalThis.localStorage = fakeStorage({ folded: JSON.stringify(["nas"]) });
  const view = await start();
  draw(view);
  byId("strip-folder::fe").state.handlers.on_hover(true, cx());
  draw(view);
  assert.deepEqual(at("col-"), ["col-api", "col-web", "col-scratch"]);
  byId("strip-folder::fe").state.handlers.on_hover(false, cx());
  const nas = byId("strip-space:nas");
  nas.state.handlers.on_hover(true, cx());
  draw(view);

  byId("strip-folder::fe").state.handlers.on_hover(true, cx());
  nas.state.handlers.on_hover(false, cx());
  draw(view);
  assert.ok(byId("col-nas"), "the peek of nas stays until its close");

  clock += 400;
  draw(view);
  assert.equal(byId("col-nas"), undefined);
});

test("moving straight onto another folded strip switches the peek to it", async () => {
  install({ data: foldedData("fw") });
  globalThis.localStorage = fakeStorage({ folded: JSON.stringify(["nas"]) });
  const view = await start();
  draw(view);
  byId("strip-space:nas").state.handlers.on_hover(true, cx());
  draw(view);
  byId("col-nas").state.handlers.on_hover(true, cx());

  byId("strip-folder::fw").state.handlers.on_hover(true, cx());
  byId("col-nas").state.handlers.on_hover(false, cx());
  draw(view);

  assert.ok(byId("band-folder::fw") && byId("col-api") && byId("col-web"), "Work is unfolded");
  assert.ok(byId("strip-space:nas"), "nas folded back at once");
  assert.equal(byId("col-nas"), undefined);
});

// A pointer move in the window, as an element's on_window_mouse_move gets it: `x` and `y` against its box.
const moveAt = (el, x, y = 40) => el.state.handlers.on_window_mouse_move(
  { position: { x: 1000 + x, y }, local_position: { x, y }, bounds: { x: 1000, y: 0, width: 290, height: 200 }, modifiers: {} }, cx());

test("a peek switched to a strip right of a wider peek folds back 400 ms after the pointer moves off its unfolded cell", async () => {
  install({ data: foldedData("fw") });
  globalThis.localStorage = fakeStorage({ folded: JSON.stringify(["nas"]) });
  const view = await start();
  draw(view);
  byId("strip-folder::fw").state.handlers.on_hover(true, cx());
  draw(view);
  byId("run-folder::fw").state.handlers.on_hover(true, cx());

  byId("strip-space:nas").state.handlers.on_hover(true, cx());
  byId("run-folder::fw").state.handlers.on_hover(false, cx());
  draw(view);
  assert.ok(byId("col-nas") && byId("strip-folder::fw"), "nas unfolds left of where its strip was, Work folds back");
  moveAt(byId("col-nas"), 400);
  clock += 399;
  draw(view);
  assert.ok(byId("col-nas"));
  clock += 1;
  draw(view);
  assert.ok(byId("strip-space:nas"));
  assert.equal(byId("col-nas"), undefined);

  byId("strip-space:nas").state.handlers.on_hover(true, cx());
  draw(view);
  clock += 10000;
  draw(view);
  assert.ok(byId("col-nas"), "a strip that reopens under a still pointer stays open: no report, no fold-back");
});

test("a move back onto the unfolded cell cancels its fold-back", async () => {
  globalThis.localStorage = fakeStorage({ folded: JSON.stringify(["nas"]) });
  const view = await start();
  draw(view);
  byId("strip-space:nas").state.handlers.on_hover(true, cx());
  draw(view);

  moveAt(byId("col-nas"), -10);
  clock += 200;
  moveAt(byId("col-nas"), 10);
  clock += 5000;
  draw(view);

  assert.ok(byId("col-nas"));
});

test("a peek at the right of a windowed bar shifts the run so the whole unfolded cell shows", async () => {
  install({ data: foldedData("fw"), agents: [agent("nas", "idle"), agent("scratch", "idle")] });
  const view = await start();
  draw(view, 700);
  assert.equal(byId("more-right"), undefined, "the folded bar fits");

  byId("strip-folder::fw").state.handlers.on_hover(true, cx());
  draw(view, 700);

  assert.deepEqual(at("col-"), ["col-api", "col-web"]);
  assert.ok(byId("more-left"));
});

test("the band's fold control of a hover-unfolded folder unfolds it for good", async () => {
  install({ data: foldedData("fw") });
  const view = await start();
  draw(view);
  byId("strip-folder::fw").state.handlers.on_hover(true, cx());
  draw(view);

  byId("fold-folder::fw").state.handlers.on_click({}, cx());
  byId("run-folder::fw").state.handlers.on_hover(false, cx());
  clock += 1000;
  draw(view);

  assert.equal(shared.get("space-folders")[""].list[0].folded, false);
  assert.ok(byId("band-folder::fw"));
});

const click = (el) => {
  el.state.handlers["on_mouse_down:left"]?.({}, cx());
  el.state.handlers["on_mouse_up:left"]({}, cx());
};
const storedFolds = () => JSON.parse(globalThis.localStorage.getItem("folded") ?? "[]");

test("a click on a folded space strip unfolds it for good", async () => {
  globalThis.localStorage = fakeStorage({ folded: JSON.stringify(["scratch"]) });
  const view = await start();
  draw(view);

  click(byId("strip-space:scratch"));
  draw(view);

  assert.deepEqual(storedFolds(), []);
  assert.ok(byId("col-scratch"));
  assert.equal(byId("strip-space:scratch"), undefined);
});

test("a click on a folded folder strip unfolds the folder in the shared value", async () => {
  const data = { ...folderData(), list: folderData().list.map((f) => ({ ...f, folded: f.id === "fw" })) };
  install({ data });
  const view = await start();
  draw(view);

  click(byId("strip-folder::fw"));
  draw(view);

  assert.equal(shared.get("space-folders")[""].list[0].folded, false);
  assert.ok(byId("band-folder::fw"));
});

test("the header's fold control of a hover-unfolded space unfolds it for good", async () => {
  globalThis.localStorage = fakeStorage({ folded: JSON.stringify(["nas"]) });
  const view = await start();
  draw(view);
  byId("strip-space:nas").state.handlers.on_hover(true, cx());
  draw(view);

  byId("fold-space:nas").state.handlers.on_click({}, cx());
  byId("col-nas").state.handlers.on_hover(false, cx());
  clock += 1000;
  draw(view);

  assert.deepEqual(storedFolds(), []);
  assert.ok(byId("col-nas"));
});

test("a folded space strip inside a peeked folder leaves the peek on its folder", async () => {
  install({ data: foldedData("fw") });
  globalThis.localStorage = fakeStorage({ folded: JSON.stringify(["web"]) });
  const view = await start();
  draw(view);
  byId("strip-folder::fw").state.handlers.on_hover(true, cx());
  draw(view);
  byId("run-folder::fw").state.handlers.on_hover(true, cx());

  byId("strip-space:web").state.handlers.on_hover(true, cx());
  draw(view);

  assert.ok(byId("band-folder::fw") && byId("col-api") && byId("strip-space:web"));
});

test("a click on a folded space strip inside a peek unfolds that space and the peek stays", async () => {
  install({ data: foldedData("fw") });
  globalThis.localStorage = fakeStorage({ folded: JSON.stringify(["web"]) });
  const view = await start();
  draw(view);
  byId("strip-folder::fw").state.handlers.on_hover(true, cx());
  draw(view);
  byId("run-folder::fw").state.handlers.on_hover(true, cx());

  click(byId("strip-space:web"));
  draw(view);

  assert.deepEqual(storedFolds(), []);
  assert.ok(byId("band-folder::fw"), "Work stays unfolded by the hover");
  assert.ok(byId("col-web"), "web is drawn open inside the peek");
  assert.equal(shared.get("space-folders")[""].list[0].folded, true, "Work stays folded");
});

test("a folded folder strip shows six marks most urgent first, then +N", async () => {
  const data = { ...folderData(), list: folderData().list.map((f) => ({ ...f, folded: f.id === "fw" })) };
  const statuses = ["idle", "working", "done", "idle", "blocked", "working", "done"];
  install({ data, agents: statuses.map((status, i) => agent(i % 2 ? "api" : "web", status, { address: `a${i}` })) });
  const view = await start();

  draw(view);

  const [, marks] = byId("strip-folder::fw").state.children;
  const shown = marks.state.children;
  assert.equal(shown.length, 7, "six marks and the +N");
  assert.deepEqual(shown[0].state.children, ["!"], "the blocked mark comes first");
  assert.deepEqual(shown[6].state.children, ["+1"]);
});

const folderMenu = (id) => ({ mod: "space-folders", kind: "popup", width: 216, height: 180, props: { folderMenu: id, machine: null } });

test("a right-click on a folder band opens the folder menu of space-folders", async () => {
  const view = await start();
  draw(view);

  byId("band-folder::fw").state.handlers["on_mouse_down:right"]({}, cx());

  assert.deepEqual(fake.overlays, [folderMenu("fw")]);
});

test("a right-click on a folder strip opens the folder menu of space-folders", async () => {
  const data = { ...folderData(), list: folderData().list.map((f) => ({ ...f, folded: f.id === "fh" })) };
  install({ data });
  const view = await start();
  draw(view);

  byId("strip-folder::fh").state.handlers["on_mouse_down:right"]({}, cx());

  assert.deepEqual(fake.overlays, [folderMenu("fh")]);
});

test("the fold button of a band folds the folder in the shared value", async () => {
  const view = await start();
  draw(view);

  byId("fold-folder::fw").state.handlers.on_click({}, cx());
  draw(view);

  assert.equal(shared.get("space-folders")[""].list[0].folded, true);
  assert.ok(byId("strip-folder::fw"));
});

test("a blocked loose space is drawn first", async () => {
  install({ agents: [agent("scratch", "blocked")] });
  const view = await start();

  draw(view);

  assert.equal(at("head-")[0], "head-scratch");
});

test("dropping a header on a band files the space in that folder", async () => {
  const view = await start();
  draw(view);

  byId("head-scratch").state.handlers["on_mouse_down:left"]({}, cx());
  byId("band-folder::fh").state.handlers.on_mouse_move({}, cx());
  byId("band-folder::fh").state.handlers["on_mouse_up:left"]({}, cx());

  assert.equal(shared.get("space-folders")[""].of.scratch, "fh");
});

test("a space made by New space here is filed by the adopt timer", async () => {
  const view = await start();
  draw(view);
  shared.set("space-folders.new", { machine: null, id: "fh", before: snapshot().spaces.map((s) => s.id), until: clock + 5000 });
  fake.spaces = () => [...snapshot().spaces, { ...snapshot().spaces[3], id: "fresh", name: "fresh" }];

  timers[2](cx());

  assert.equal(shared.get("space-folders")[""].of.fresh, "fh");
  assert.equal(shared.get("space-folders.new"), null);
});
