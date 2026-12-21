// Renders mods/folder-bar/main.js in node with fake host modules: the sandbox example end to end, from the shared
// file to the elements drawn, and a peek unfolded in place and folded back through the handlers the mod registered.
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { FILE_TEXT, agent, fakeStorage, folderData, snapshot } from "./sandbox.js";
import { element } from "./stubs/chain.js";

const { default: FolderBar } = await import("../mods/folder-bar/main.js");

let clock, shared, files, pending, timers, fake, afters, notified;
const realNow = Date.now;
const colors = new Proxy({}, { get: () => "#808080" });

function install({ data = folderData(), agents = [], spaces = snapshot().spaces } = {}) {
  clock = 1_000_000;
  shared = new Map();
  files = { "": FILE_TEXT(data) };
  pending = [];
  timers = [];
  afters = [];
  notified = 0;
  fake = {
    made: [],
    scrolls: [],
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
  timer: { every: (_ms, handler) => timers.push(handler), after: (ms, handler) => afters.push({ ms, handler }) },
  spawn: (task) => { pending.push(task(cx())); },
  notify() { notified += 1; },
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

// The stack: the same bar in the landscape layout, drawn top to bottom in one scroll area.
const LANDSCAPE = "landscape";
const stackIds = () => byId("stack").state.children.map((el) => el.state.id);
const called = (el, name) => el.state.calls.filter(([method]) => method === name).map(([, args]) => args);
const textOf = (el) => (typeof el === "string" ? [el] : (el?.state?.children ?? []).flatMap(textOf));
const settleAll = () => afters.splice(0).forEach(({ handler }) => handler(cx()));

function drawStack(view, { width = 320, height = 400, zoom = 1 } = {}) {
  shared.set("layout", LANDSCAPE);
  fake.settings = () => ({ zoom, dark: true });
  fake.made.length = 0;
  let root = view.render(cx());
  root.state.handlers.on_size_change({ width: width * zoom, height: height * zoom }, cx());
  fake.made.length = 0;
  root = view.render(cx());
  return root;
}

// Feeds every entry of the stack the same measured height (window px) and the handle what a layout would give it.
function measure(view, { each = 100, y = 0, viewport = 300, content = 700, zoom = 1 } = {}) {
  for (const id of stackIds().filter((id) => id !== "space-new")) byId(id).state.handlers.on_size_change({ width: 320, height: each * zoom }, cx());
  Object.assign(view.scroll, { y, viewport: { width: 320, height: viewport }, content: { width: 320, height: content } });
  settleAll();
}

const stripMark = (el) => (textOf(el).includes("!") ? "blocked" : called(el, "spin").length ? "working" : "other");

test("in landscape the bar stacks its cells top to bottom, most urgent first", async () => {
  install({ agents: [agent("scratch", "blocked")] });
  const view = await start();

  drawStack(view);

  assert.deepEqual(stackIds(), ["col-scratch", "band-folder::fw", "col-api", "col-web", "band-folder::fh", "col-nas", "space-new"]);
});

test("a group whose agent turns blocked moves to the top of the stack", async () => {
  const agents = [agent("scratch", "working")];
  install({ agents });
  const view = await start();
  drawStack(view);
  assert.equal(stackIds()[0], "col-scratch");

  agents.push(agent("nas", "blocked"));
  drawStack(view);

  assert.deepEqual(stackIds().slice(0, 3), ["band-folder::fh", "col-nas", "col-scratch"]);
});

test("an open space in the stack shows its tabs, panes and agents at full height in one scroll area", async () => {
  install({ agents: [agent("api", "working", { tab: "tab-api", pane: "p1", name: "claude" })] });
  fake.panes = () => [{ pane: "p1", tab: "tab-api", terminal: "t1" }];
  const view = await start();

  drawStack(view);

  assert.deepEqual(at("head-"), ["head-api", "head-web", "head-nas", "head-scratch"]);
  assert.ok(byId("tab-tab-api") && byId("ag-p1"));
  assert.deepEqual(fake.made.filter((el) => called(el, "overflow_y_scrollbar").length).map((el) => el.state.id), ["stack"]);
  assert.equal(called(byId("stack"), "track_scroll")[0][0], view.scroll);
  assert.ok(called(byId("col-api"), "w_full").length && !called(byId("col-api"), "h_full").length);
});

test("the scroll area's children are the stack entries in order", async () => {
  const view = await start();

  drawStack(view);

  assert.deepEqual(stackIds(), ["band-folder::fw", "col-api", "col-web", "band-folder::fh", "col-nas", "col-scratch", "space-new"]);
});

test("a folded space in the stack is a 34 px row: badge, marks most urgent first, +N, name", async () => {
  const statuses = ["working", "blocked", "working", "working", "working", "working", "working", "working"];
  install({ agents: statuses.map((status, i) => agent("nas", status, { address: `n${i}` })) });
  globalThis.localStorage = fakeStorage({ folded: JSON.stringify(["nas"]) });
  const view = await start();

  drawStack(view);

  const row = byId("strip-space:nas");
  assert.deepEqual(called(row, "h"), [[34]]);
  const [badge, marks, name] = row.state.children;
  assert.deepEqual(textOf(badge), ["N"]);
  assert.deepEqual(marks.state.children.slice(0, 6).map(stripMark), ["blocked", "working", "working", "working", "working", "working"]);
  assert.deepEqual(textOf(marks).filter((text) => text.startsWith("+")), ["+2"]);
  assert.deepEqual(textOf(name), ["nas"]);
  assert.ok(called(name, "truncate").length);
});

test("a click on a strip row unfolds it for good", async () => {
  globalThis.localStorage = fakeStorage({ folded: JSON.stringify(["nas"]) });
  const view = await start();
  drawStack(view);
  const row = byId("strip-space:nas").state.handlers;

  row["on_mouse_down:left"]({}, cx());
  row["on_mouse_up:left"]({}, cx());
  drawStack(view);

  assert.equal(byId("strip-space:nas"), undefined);
  assert.ok(byId("col-nas"));
  assert.deepEqual(JSON.parse(globalThis.localStorage.getItem("folded")), []);
});

test("a space folded in the stack is folded in a new row copy with the same storage", async () => {
  const view = await start();
  drawStack(view);

  byId("fold-space:nas").state.handlers.on_click({}, cx());
  const portrait = await start();
  shared.set("layout", "portrait");
  draw(portrait);

  assert.ok(byId("strip-space:nas"));
});

test("a space folded in the row is folded in a new stack copy", async () => {
  const row = await start();
  draw(row);
  byId("fold-space:nas").state.handlers.on_click({}, cx());

  const stacked = await start();
  drawStack(stacked);

  assert.ok(byId("strip-space:nas"));
  assert.equal(byId("col-nas"), undefined);
});

test("the fold button of a band in the stack folds the folder in the shared value", async () => {
  const view = await start();
  drawStack(view);

  byId("fold-folder::fw").state.handlers.on_click({}, cx());

  const work = shared.get("space-folders")[""].list.find((folder) => folder.id === "fw");
  assert.equal(work.folded, true);
  drawStack(view);
  assert.ok(byId("strip-folder::fw"));
});

test("a peek in the stack unfolds the row in place and folds back", async () => {
  install({ data: foldedData("fw") });
  const view = await start();
  drawStack(view);
  assert.deepEqual(stackIds().slice(0, 2), ["strip-folder::fw", "band-folder::fh"]);

  byId("strip-folder::fw").state.handlers.on_hover(true, cx());
  drawStack(view);
  assert.deepEqual(stackIds().slice(0, 2), ["run-folder::fw", "band-folder::fh"], "the rows under it move down");
  assert.deepEqual(byId("run-folder::fw").state.children.map((el) => el.state.id), ["band-folder::fw", "col-api", "col-web"]);

  byId("run-folder::fw").state.handlers.on_hover(true, cx());
  byId("run-folder::fw").state.handlers.on_hover(false, cx());
  clock += 399;
  drawStack(view);
  assert.ok(byId("run-folder::fw"));
  clock += 400;
  drawStack(view);
  assert.ok(byId("strip-folder::fw"));
});

test("a peek in the stack writes nothing and asks for no scroll", async () => {
  install({ data: foldedData("fw") });
  const writes = [];
  const exec = fake.exec;
  fake.exec = (command, args, options) => { if (!args[1].includes("cat ")) writes.push(args); return exec(command, args, options); };
  const view = await start();
  drawStack(view);
  const [before, requests] = [globalThis.localStorage.writes, view.scroll.requests.length];

  byId("strip-folder::fw").state.handlers.on_hover(true, cx());
  drawStack(view);
  byId("run-folder::fw").state.handlers.on_hover(false, cx());
  clock += 400;
  drawStack(view);

  assert.equal(globalThis.localStorage.writes, before);
  assert.deepEqual(writes, []);
  assert.equal(view.scroll.requests.length, requests);
});

test("a click on ▲ scrolls to the nearest hidden cell above", async () => {
  install({ agents: [agent("api", "blocked")] });
  const view = await start();
  drawStack(view);
  measure(view, { y: 350 });

  drawStack(view);

  const up = byId("more-up");
  assert.ok(textOf(up).includes("▲ 2") && textOf(up).includes("!"), "two hidden cells, one needs Etienne");
  up.state.handlers.on_click({}, cx());
  assert.equal(view.scroll.requests.at(-1), 2, "web: the nearest wholly hidden cell");
});

test("▲ steps to the band when the nearest hidden cell opens its folder, and ▼ counts the cells below", async () => {
  const view = await start();
  drawStack(view);
  measure(view, { y: 200, viewport: 100 });

  drawStack(view);

  byId("more-up").state.handlers.on_click({}, cx());
  assert.equal(view.scroll.requests.at(-1), 0, "api is the first cell of Work: its band shows with it");
  assert.ok(textOf(byId("more-down")).includes("▼ 2"));
  byId("more-down").state.handlers.on_click({}, cx());
  assert.equal(view.scroll.requests.at(-1), 4);
});

test("the stack divides measured sizes by zoom", async () => {
  install({ agents: [agent("api", "blocked")] });
  const view = await start();
  drawStack(view, { zoom: 1.25 });
  measure(view, { y: 350, zoom: 1.25 });

  drawStack(view, { zoom: 1.25 });

  assert.ok(textOf(byId("more-up")).includes("▲ 2"));
  assert.deepEqual(textOf(byId("more-down")).filter((text) => text.startsWith("▼")), ["▼"], "nothing hidden below: no count");
});

test("the markers redraw only when the cells out of view change", async () => {
  const view = await start();
  drawStack(view);
  measure(view, { y: 350 });
  drawStack(view);
  notified = 0;

  settleAll();
  view.scroll.y = 0;
  byId("stack").state.handlers.on_scroll_wheel({}, cx());
  settleAll();
  assert.equal(notified, 1, "the scroll moved the hidden cells");

  drawStack(view);
  byId("stack").state.handlers.on_scroll_wheel({}, cx());
  settleAll();
  assert.equal(notified, 1, "nothing moved");
});

test("a change of active space asks the scroll handle for its entry", async () => {
  const spaces = snapshot().spaces.map((space) => ({ ...space, active: space.id === "api" }));
  install({ spaces });
  const view = await start();
  drawStack(view);
  assert.deepEqual(view.scroll.requests, [1]);

  drawStack(view);
  assert.deepEqual(view.scroll.requests, [1], "an unchanged active space is not asked again");
  fake.spaces = () => spaces.map((space) => ({ ...space, active: space.id === "scratch" }));
  drawStack(view);
  assert.deepEqual(view.scroll.requests, [1, 5]);
});

test("dropping a header on a band in the stack files the space", async () => {
  const view = await start();
  drawStack(view);

  byId("head-nas").state.handlers["on_mouse_down:left"]({}, cx());
  byId("band-folder::fw").state.handlers.on_mouse_move({}, cx());
  drawStack(view);
  const lit = byId("drop-folder::fw");
  byId("band-folder::fw").state.handlers["on_mouse_up:left"]({}, cx());

  assert.deepEqual(["top", "bottom", "left", "right"].map((side) => called(lit, side)[0]), [[0], [0], [0], [0]], "the whole target row is lit");
  assert.deepEqual(called(lit, "border"), [[1]]);
  assert.ok(Object.values(shared.get("space-folders")[""].of).includes("fw"));
});

test("an open folder in the stack is a 34 px row with its icon and name where a folder strip has them", async () => {
  install({ data: foldedData("fh") });
  const view = await start();

  drawStack(view);

  const band = byId("band-folder::fw"), strip = byId("strip-folder::fh");
  assert.deepEqual(called(band, "h"), [[34]]);
  assert.deepEqual(called(band, "px"), called(strip, "px"), "the same left edge");
  assert.deepEqual(called(band.state.children[0], "w"), [[18]], "the icon in the strip's 18 px column");
  assert.deepEqual(called(band.state.children[0].state.children[0], "size"), called(strip.state.children[0].state.children[0], "size"), "an icon as large as the strip's");
  assert.ok(textOf(band.state.children[1]).includes("Work"));
  assert.equal(band.state.children.at(-1).state.id, "fold-folder::fw", "the fold button at the right");
});

test("a folder's cells in the stack sit indented behind a rule, and its last cell keeps a gap under it", async () => {
  install({ spaces: snapshot().spaces.map((space) => ({ ...space, active: space.id === "scratch" })) });
  globalThis.localStorage = fakeStorage({ folded: JSON.stringify(["web"]) });
  const view = await start();

  drawStack(view);

  const api = byId("col-api"), web = byId("strip-space:web"), scratch = byId("col-scratch");
  assert.deepEqual(called(api, "pl"), [[14]]);
  assert.deepEqual(called(web, "pl"), [[24]], "a strip row keeps its own 10 px inside the indent");
  assert.deepEqual(called(api, "pb"), [], "not the group's last cell");
  assert.deepEqual(called(web, "pb"), [[6]], "the group's last cell");
  assert.deepEqual(called(scratch, "pl"), [], "a loose space is not indented");
  const rule = api.state.children.at(-1);
  assert.deepEqual([called(rule, "absolute").length, called(rule, "w")[0]], [1, [2]]);
});

test("during a drag, resting on ▼ scrolls the stack one cell down until the drag ends", async () => {
  const view = await start();
  drawStack(view);
  measure(view, { y: 0, viewport: 300 });
  drawStack(view);
  byId("head-scratch").state.handlers["on_mouse_down:left"]({}, cx());
  drawStack(view);
  view.scroll.requests.length = 0;

  byId("more-down").state.handlers.on_mouse_move({}, cx());
  assert.deepEqual(view.scroll.requests, [4], "nas: the nearest hidden cell below");
  byId("more-down").state.handlers.on_mouse_move({}, cx());
  assert.deepEqual(view.scroll.requests, [4], "moving on the marker does not step again");
  const step = afters.find(({ ms }) => ms === 300);
  assert.ok(step, "the next step waits 300 ms");

  byId("root").state.handlers["on_mouse_up:left"]({}, cx());
  step.handler(cx());
  assert.deepEqual(view.scroll.requests, [4], "the drag ended: no further step");
});

test("leaving ▼ and coming back within 300 ms keeps one scroll step per 300 ms", async () => {
  const view = await start();
  drawStack(view);
  measure(view, { y: 0, viewport: 300 });
  drawStack(view);
  byId("head-scratch").state.handlers["on_mouse_down:left"]({}, cx());
  drawStack(view);
  const down = byId("more-down");
  down.state.handlers.on_mouse_move({}, cx());
  down.state.handlers.on_hover(false, cx());
  down.state.handlers.on_mouse_move({}, cx());
  view.scroll.requests.length = 0;

  afters.splice(0).filter(({ ms }) => ms === 300).forEach(({ handler }) => handler(cx()));

  assert.deepEqual(view.scroll.requests, [4], "the first chain ended when the pointer left");
});

test("with no spaces and no folders the stack shows only New space", async () => {
  install({ data: { list: [], of: {}, at: 10 }, spaces: [] });
  const view = await start();

  drawStack(view);

  assert.deepEqual(stackIds(), ["space-new"]);
  assert.ok(textOf(byId("space-new")).includes("New space"));
});

test("an empty folder in the stack does not peek", async () => {
  install({ spaces: [] });
  const view = await start();
  drawStack(view);
  assert.deepEqual(stackIds().slice(0, 2), ["strip-folder::fw", "strip-folder::fh"]);

  byId("strip-folder::fw").state.handlers.on_hover(true, cx());
  drawStack(view);

  assert.deepEqual(stackIds().slice(0, 2), ["strip-folder::fw", "strip-folder::fh"]);
});

const wordy = () => fake.made.some((el) => el.state.children.includes("needs you"));
const withAgent = () => {
  install({ agents: [agent("api", "blocked", { tab: "tab-api", pane: "p1", name: "claude" })] });
  fake.panes = () => [{ pane: "p1", tab: "tab-api", terminal: "t1" }];
};

test("a 320 px stack keeps the state word", async () => {
  for (const zoom of [1, 1.25]) {
    withAgent();
    const view = await start();

    drawStack(view, { width: 320, zoom });

    assert.equal(wordy(), true, `zoom ${zoom}`);
  }
});

test("a 200 px stack drops it", async () => {
  for (const zoom of [1, 1.25]) {
    withAgent();
    const view = await start();

    drawStack(view, { width: 200, zoom });

    assert.equal(wordy(), false, `zoom ${zoom}`);
  }
});

test("portrait draws no stack element and the bar releases its scroll handle when it closes", async () => {
  const view = await start();

  draw(view);

  assert.equal(byId("stack"), undefined);
  assert.equal(fake.made.some((el) => called(el, "track_scroll").length > 0), false);
  assert.equal(fake.scrolls.length, 1);
  view.close();
  assert.equal(fake.scrolls[0].released, true);
});
