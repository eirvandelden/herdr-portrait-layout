// Folder bar of the portrait layout. Copied from portrait-tree in miguelalexanderdiaz/herdr-portrait-layout
// (Apache-2.0, Copyright 2026 Miguel Chitiva Diaz, see LICENSE-APACHE and NOTICE); this copy is changed:
// renamed to folder-bar, and rewritten by plan 2: the spaces sit in the folders of the shared folders file,
// folders and spaces fold into strips, the groups sort by their most urgent agent, and a hover unfolds a strip in place.
// Plan 3 added the stack: in the landscape layout the same cells are drawn top to bottom in one scroll area
// (stack.mjs decides what is in view and what to follow); every other layout draws the row.
// Spaces side by side, one column each, with a tree under the space's header:
// its tabs, and under each tab its panes (agents with their state, plain terminals
// with their folder). Columns come and go with spaces. Shown in the portrait layouts' bar.

import { View, div, svg, image } from "gpui-kit";
import { v_flex, h_flex, ScrollHandle } from "gpui-base";
import { spaces, machines, agents, panes, run, exec, theme, shared, setShared, openOverlay, setAgentOrder, settings, home, terminals, appHome } from "herdr";
import * as fs from "fs/promises";
import {
  inkOn, mix, markText, cleanTitle, alpha, duration, tabRows, nameOf, dedupeNames, tilde, basename, dirname,
  safeStorage, readJson, writeJson, isChangedMap, pruneChanged,
  SPINE_H, createSpineStore, FOLDED_COL, MARKER, WHEEL_STEP, planColumns, wheelStream, cellWidths,
} from "./logic.mjs";
import { createBar } from "./bar.mjs";
import { bandRuns, peekRegion, RANK } from "./layout.mjs";
import { createPeek } from "./peek.mjs";
import { STACK_LAYOUT, stackEntries, edgesOf, markerOf, createFollow } from "./stack.mjs";

// Same avatar colors as the shipped spaces list.
const MARK = { ansi6: "#22a99a", ansi3: "#e3814f", ansi4: "#5b8def", ansi5: "#8b7cf6", ansi2: "#3fae6a", ansi1: "#d9649a" };
const WORD = { blocked: "needs you", done: "done", working: "working", idle: "idle" };
// Below this a row drops the state word and keeps only its glyph.
const WORDY_COL = 320;
const BAND_H = 24;
const HEAD_H = 40;
// The stack's rows: a folded space or folder, and an edge marker.
const STRIP_H = 34;
const EDGE_H = 24;
const GROUP_INDENT = 14; // how far a folder's cells sit in under its band in the stack
const GROUP_GAP = 6; // the gap under a folder's last cell in the stack
const STRIP_MARKS = 6;
const REFRESH_MS = 30000;
// A folder's icon is an image when its source looks like a URL, a website or a file (as the space-folders mod decides).
const isImage = (s) => /^(https?:\/\/|~|\/)/.test(s) || /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(s);
const urgent = (agentList) => [...agentList].sort((a, b) => (RANK[b.status] ?? 0) - (RANK[a.status] ?? 0));
const colorOf = (t, c, fallback) => (typeof c === "string" && c ? (c.startsWith("#") ? c : (MARK[c] ?? t[c] ?? fallback)) : fallback);

// The agent's logo from the app's program table (Claude, Hermes, OpenCode, ...):
// a one-color glyph tinted like text, or a full-color picture.
function icon(p, size, color) {
  if (!p?.icon) return null;
  return p.tint ? svg(p.icon).size(size).flex_none().text_color(color) : image(p.icon).w(size).h(size).flex_none();
}

// A folded space's name runs down its strip like a book spine. Elements can't
// rotate, so each name is written once as an SVG of rotated text (tinted through
// currentColor) under data/portrait-tree-spines/, named by a hash of the name
// (logic.mjs: createSpineStore). Not inside this mod's folder: Herdr reloads a mod
// whenever its files change.

export default class FolderBar extends View {
  init(_props, cx) {
    this.store = safeStorage(() => localStorage);
    this.bar = createBar({ host: { run, exec, shared, setShared }, storage: this.store });
    this.peek = createPeek();
    // Each agent's last state and when it changed; done and idle count as one.
    this.changed = readJson(this.store, "changed", {}, isChangedMap);
    this.width = 0;
    this.pressed = null; // key of the header or band being dragged
    this.over = null; // key of the cell under the pointer during that drag
    this.tabPressed = null; // { id, space } of the tab row being dragged
    this.tabOver = null; // id of the tab row under the pointer during that drag
    this.start = 0; // first cell on screen, when they don't all fit
    this.lastStart = 0;
    this.lastActive = null; // follow the active cell onto the screen when it changes
    this.lastPeek = null; // follow a cell a hover just unfolded onto the screen
    this.wheelState = null;
    this.spines = createSpineStore({ fs, root: appHome });
    this.hovered = null; // strip under the pointer: shows ←|→ instead of its badge
    this.refreshed = { at: 0, ready: "" };
    // The stack's state: its scroll area, the measured height of each entry (script px) and what it last drew.
    this.scroll = ScrollHandle.new();
    this.heights = new Map();
    this.follow = createFollow();
    this.height = 0;
    this.entries = null;
    this.edgeKey = "";
    this.settling = false;
    this.stacked = false;
    this.refreshFolders(cx);
    // The durations ("12m") age by themselves; with no agent there is nothing to redraw.
    cx.timer.every(30000, (cx) => { if (this.hasAgents) cx.notify(); });
    // The shared folders: read at start, when a machine comes ready, and every 30 s.
    cx.timer.every(2000, (cx) => this.refreshFolders(cx));
    // A space made by a folder's "New space here" goes in that folder.
    cx.timer.every(1000, () => { if (shared("space-folders.new")) this.bar.adopt(spaces(), Date.now()); });
  }

  close() {
    this.scroll.release();
    this.scroll = null;
  }

  refreshFolders(cx) {
    const now = Date.now();
    const ready = machines().filter((m) => m.layout === "ready").map((m) => m.name ?? "").sort().join("|");
    if (ready === this.refreshed.ready && now - this.refreshed.at < REFRESH_MS) return;
    this.refreshed = { at: now, ready };
    cx.spawn(async (cx) => {
      const newer = await this.bar.refresh(machines());
      this.foldersRead = true;
      if (newer) cx.notify();
    });
  }

  track(list, now) {
    let dirty = false;
    for (const a of list) {
      const s = a.status === "done" ? "idle" : a.status;
      if (this.changed[a.address]?.s === s) continue;
      this.changed[a.address] = { s, at: now };
      dirty = true;
    }
    // Dead agents' entries go once a week old (never against an empty list: the app may not have listed yet).
    if (now - (this.prunedAt ?? 0) > 60000) {
      this.prunedAt = now;
      const kept = pruneChanged(this.changed, list.map((a) => a.address), now);
      if (kept !== this.changed) { this.changed = kept; dirty = true; }
    }
    if (dirty) writeJson(this.store, "changed", this.changed);
    // Other mods (the waiting list) read when each live agent got its state.
    const who = list.map((a) => a.address).join(" ");
    if (dirty || who !== this.published) {
      this.published = who;
      setShared("agents.since", Object.fromEntries(list.map((a) => [a.address, this.changed[a.address]?.at ?? now])));
    }
  }

  // A fold button or a strip click: a folder's fold goes to the shared folders, a space's to this mod's storage.
  // The fold button of a hover-unfolded cell unfolds it for good and ends the peek; a click on a cell inside it
  // works as in an open column.
  fold(key, cx) {
    this.bar.toggle(key);
    if (this.peek.shown(Date.now())?.key === key) this.peek.close();
    cx.notify();
  }

  // The pointer on or off a folded strip: it unfolds in place at once and folds back 400 ms after the pointer has
  // left it and the unfolded cell. An empty folder has nothing to unfold (Peek.hover).
  hoverStrip(region, on, cx) {
    this.peek.hover(region, on, Date.now());
    this.wake(cx);
  }

  // The pointer on or off what a peek unfolded: a folder's band and cells, or a space's column.
  hoverOpen(key, on, cx) {
    this.peek.hoverOpen(key, on, Date.now());
    this.wake(cx);
  }

  // Every pointer move in the window, against the box of what a peek unfolded: a move off it starts the fold-back,
  // also when it moved out from under the pointer, which then never reports leaving it (Peek.hoverOpen). Redraws
  // only when the fold-back starts.
  moveOpen(key, event, cx) {
    const { local_position: at, bounds } = event;
    const inside = at.x >= 0 && at.y >= 0 && at.x < bounds.width && at.y < bounds.height;
    const now = Date.now(), waiting = this.peek.wakeIn(now) !== null;
    this.peek.hoverOpen(key, inside, now);
    if (!waiting && this.peek.wakeIn(now) !== null) this.wake(cx);
  }

  // Redraws now, and once more when the peek folds back.
  wake(cx) {
    const wake = this.peek.wakeIn(Date.now());
    if (wake !== null) cx.timer.after(wake + 20, (cx) => cx.notify());
    cx.notify();
  }

  glyph(t, status) {
    if (status === "working") return svg("mods/folder-bar/spinner.svg").size(12).flex_none().text_color(t.working).spin(900);
    if (status === "blocked") return div().size(14).flex_none().rounded(4).bg(alpha(t.blocked, 0.15)).text_size(10.5).font_bold().text_color(t.blocked).flex().items_center().justify_center().child("!");
    if (status === "done") return div().size(7).mx(3).flex_none().rounded(4).bg(t.done);
    return div().size(7).mx(3).flex_none().rounded(4).border(1.5).border_color(t.idle ?? t.dim);
  }

  // "! 1  ⟳ 2" for a space's agents, most urgent first; idle only when nothing else.
  counts(t, mine) {
    const by = {};
    for (const a of mine) by[a.status] = (by[a.status] ?? 0) + 1;
    const order = ["blocked", "done", "working", "idle"].filter((s) => by[s]);
    return h_flex().flex_none().gap(8).items_center().text_size(11.5)
      .children(order.map((s) => h_flex().gap(3).items_center().text_color(s === "idle" ? t.dim : t[s]).child(this.glyph(t, s)).child(String(by[s]))));
  }

  // The same menus Herdr's own lists open (shipped `menu` mod).
  menu(props, height) {
    openOverlay({ mod: "menu", kind: "popup", width: 200, ...(height ? { height } : {}), props });
  }

  // The tab bar's + menu (a terminal, any agent, new space, worktrees) for this space.
  // It acts on the shown space, so show this one first.
  newMenu(s) {
    if (!s.active) run("space.select", { id: s.id });
    openOverlay({ mod: "new-menu", kind: "popup", width: 250, height: 512 });
  }

  // Adds the drop handling every cell shares: a header, a band or a strip can be dropped on, and a plain press and
  // release on the same cell is its click. `hover` also gets the pointer entering and leaving (a strip's peek).
  dropOn(el, key, { click, hover } = {}) {
    return el
      .on_mouse_move((_e, cx) => { if (this.pressed !== null && this.pressed !== key && this.over !== key) { this.over = key; cx.notify(); } })
      .on_hover((on, cx) => {
        if (!on && this.over === key) { this.over = null; cx.notify(); }
        hover?.(on, cx);
      })
      .on_mouse_up("left", (_e, cx) => {
        const from = this.pressed, dropped = this.over === key;
        this.pressed = null; this.over = null;
        if (from && from !== key && dropped) this.bar.drop(from, key, panes());
        else if (from === key) click?.(cx);
        cx.notify();
      });
  }

  // The drop line shows on the cell under the pointer during a drag, never on a plain press.
  isTarget(key) {
    return this.pressed !== null && this.pressed !== key && this.over === key;
  }

  // A line on the target's left edge in the row. In the stack the whole target row is lit, as its rows are low.
  dropLine(t, key) {
    const line = div().id(`drop-${key}`).absolute().top(0).bottom(0).left(0);
    return this.stacked ? line.right(0).bg(alpha(t.accent, 0.18)).border(1).border_color(t.accent) : line.w(2).bg(t.accent);
  }

  press(key) {
    return (_e, cx) => { this.pressed = key; this.over = null; cx.notify(); };
  }

  // The space's colour: its folder's, when the folder has one, else its own.
  spaceColor(t, s, band, colors) {
    return colorOf(t, band?.folder?.color, null) ?? colorOf(t, typeof colors[s.id] === "string" ? colors[s.id] : "ansi6", t.accent);
  }

  // A folder's icon: text (an emoji), the image space-folders fetched for it, else the folder glyph.
  folderGlyph(folder, size, color) {
    const source = folder.icon?.trim();
    if (source && !isImage(source)) return div().size(size).flex_none().flex().items_center().justify_center().text_size(size * 0.8).child(source);
    const path = source && shared("space-folders.icons")?.[source];
    if (path) return image(path).size(size).flex_none().rounded(3);
    return svg("mods/folder-bar/folder.svg").size(size).flex_none().text_color(color);
  }

  // The folder menu and its edit dialog belong to the space-folders mod.
  folderMenu(group) {
    openOverlay({ mod: "space-folders", kind: "popup", width: 216, height: 180, props: { folderMenu: group.folder.id, machine: group.machine } });
  }

  // A hover-unfolded cell shows the unfold glyph: its click keeps the cell open for good.
  foldButton(t, key, tip, peeked = false) {
    return div().id(`fold-${key}`).flex_none().p(2).rounded(4).text_color(t.dim)
      .hover((el) => el.bg(t.hover).text_color(t.foreground))
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .tooltip(tip)
      .on_click((_e, cx) => { cx.stop_propagation(); this.fold(key, cx); })
      .child(svg(`mods/folder-bar/${peeked ? "unfold" : "fold"}.svg`).size(14));
  }

  header(t, s, key, mine, color, peeked) {
    return this.dropOn(h_flex().id(`head-${s.id}`).relative().h(HEAD_H).flex_none().px(10).gap(8).items_center()
      .border_b(1).border_color(t.border).cursor_pointer()
      .hover((el) => el.bg(t.hover))
      // The dragged header dims once the pointer is over another one.
      .when(this.pressed === key && this.over !== null && this.over !== key, (el) => el.opacity(0.5))
      .when(this.isTarget(key), (el) => el.child(this.dropLine(t, key)))
      .on_mouse_down("left", this.press(key))
      .on_mouse_down("right", (_e, cx) => { cx.stop_propagation(); this.menu({ tab: "space", target: { id: s.id } }, 260); })
      .child(this.foldButton(t, key, peeked ? `Expand ${s.name}` : "Fold into a strip", peeked))
      // The space's name as the column's title, in the tree's own font one step up,
      // underlined by a 2px rule in the space's color exactly as wide as the name
      // (softened while another space is active), after the space's letter badge.
      // Badge, name and the header's icons share one centre line; the rule hangs
      // under the name outside the layout, so it doesn't push the name up.
      .child(h_flex().flex_1().min_w(0).items_center().gap(8)
        .child(h_flex().size(18).flex_none().rounded(5).bg(color).items_center().justify_center()
          .text_size(10.5).font_bold().text_color(inkOn(color)).child([...s.name][0]?.toUpperCase() ?? "?"))
        .child(div().relative().flex_initial().min_w(0)
          .child(div().truncate().text_size(15).font_semibold().text_color(s.active ? t.foreground : t.muted).child(s.name))
          .child(div().absolute().left(0).bottom(-4).w_full().h(2).rounded(1).bg(s.active ? color : mix(color, t.chrome, 0.45)))))
      // A space on another machine says which (its terminals and tabs live there).
      .when(Boolean(s.machine), (el) => el.child(h_flex().flex_none().gap(4).items_center().text_size(11).text_color(t.dim)
        .child(svg("mods/folder-bar/server.svg").size(11)).child(s.machine)))
      .child(this.counts(t, mine))
      .child(div().id(`new-${s.id}`).size(22).flex_none().flex().items_center().justify_center().rounded(5).text_color(t.dim)
        .hover((el) => el.bg(t.hover).text_color(t.foreground))
        .tooltip("New terminal or agent here")
        .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
        .on_click((_e, cx) => { cx.stop_propagation(); this.newMenu(s); })
        .child(svg("mods/folder-bar/plus.svg").size(13))), key, { click: () => run("space.select", { id: s.id }) });
  }

  // An open folder in the stack: a 34 px row with its icon and name in the columns of a folder strip and its fold
  // button at the right, so an open folder starts where a folded one does.
  stackBand(t, group, peeked) {
    const folder = group.folder, key = group.key;
    const color = colorOf(t, folder.color, t.dim);
    return this.dropOn(h_flex().id(`band-${key}`).relative().w_full().h(STRIP_H).flex_none().px(10).gap(8).items_center().cursor_pointer()
      .when(this.pressed === key && this.over !== null && this.over !== key, (el) => el.opacity(0.5))
      .when(this.isTarget(key), (el) => el.child(this.dropLine(t, key)))
      .on_mouse_down("left", this.press(key))
      .on_mouse_down("right", (_e, cx) => { cx.stop_propagation(); this.folderMenu(group); })
      .child(h_flex().w(18).flex_none().justify_center().child(this.folderGlyph(folder, 18, color)))
      .child(div().flex_1().min_w(0).truncate().text_size(12.5).font_semibold().text_color(t.muted).child(folder.name))
      .child(this.foldButton(t, key, peeked ? `Expand ${folder.name}` : `Fold ${folder.name}`, peeked)), key);
  }

  // A cell of an open folder in the stack sits in under its band, behind a rule in the folder's colour. The group's
  // last cell keeps a gap under it, so what follows does not read as part of the folder.
  grouped(t, el, band, end, inset) {
    const color = colorOf(t, band.folder.color, t.dim);
    return el.relative().pl(inset).when(end, (cell) => cell.pb(GROUP_GAP))
      .child(div().absolute().left(17).top(0).bottom(end ? GROUP_GAP : 0).w(2).bg(alpha(color, 0.8)));
  }

  // The row over an open folder's cells: its icon, its name, a rule in its colour and a fold button.
  band(t, group, peeked) {
    const folder = group.folder, key = group.key;
    const color = colorOf(t, folder.color, t.dim);
    return this.dropOn(h_flex().id(`band-${key}`).relative().h(BAND_H).w_full().flex_none().px(6).gap(6).items_center().cursor_pointer()
      .when(this.pressed === key && this.over !== null && this.over !== key, (el) => el.opacity(0.5))
      .when(this.isTarget(key), (el) => el.child(this.dropLine(t, key)))
      .on_mouse_down("left", this.press(key))
      .on_mouse_down("right", (_e, cx) => { cx.stop_propagation(); this.folderMenu(group); })
      .child(this.foldButton(t, key, peeked ? `Expand ${folder.name}` : `Fold ${folder.name}`, peeked))
      .child(this.folderGlyph(folder, 14, color))
      .child(div().flex_1().min_w(0).truncate().text_size(12).font_semibold().text_color(t.muted).child(folder.name))
      .child(div().absolute().left(0).right(0).bottom(0).h(2).bg(folder.color ? alpha(color, 0.8) : t.border)), key);
  }

  // The tree lines in front of a row, in a monospace font so the levels line up.
  lines(t, text) {
    return div().flex_none().font_family("JetBrains Mono").text_size(12).text_color(t.dim).whitespace_nowrap().child(text);
  }

  // A tab: its name (or "Tab N"), its most urgent agent state. Click shows it.
  // As in the tab bar: click shows it, double-click renames, drag onto another tab
  // of the same space reorders, right-click is the tab menu.
  tabRow(t, s, tab, last) {
    const shown = s.active && tab.active;
    const same = (from) => Boolean(from) && from.space === s.id && from.id !== tab.id;
    // The drop line shows only on the row under the pointer.
    const target = this.tabOver === tab.id && same(this.tabPressed);
    return h_flex().id(`tab-${tab.id}`).relative().h(24).flex_none().pl(12).pr(10).gap(6).items_center().rounded(6)
      .when(shown, (el) => el.bg(t.hover))
      .when(this.tabPressed?.id === tab.id && this.tabOver !== null && this.tabOver !== tab.id, (el) => el.opacity(0.5))
      .when(target, (el) => el.child(div().id(`drop-${tab.id}`).absolute().left(0).right(0).bottom(0).h(2).bg(t.accent)))
      .hover((el) => el.bg(t.hover)).cursor_pointer()
      .on_mouse_down("left", (e, cx) => {
        this.tabPressed = { id: tab.id, space: s.id }; this.tabOver = null;
        if (e.click_count === 2) run("tab.rename", { id: tab.id });
        cx.notify();
      })
      .on_mouse_move((_e, cx) => { if (this.tabOver !== tab.id && same(this.tabPressed)) { this.tabOver = tab.id; cx.notify(); } })
      .on_hover((on, cx) => { if (!on && this.tabOver === tab.id) { this.tabOver = null; cx.notify(); } })
      .on_mouse_up("left", (_e, cx) => {
        const from = this.tabPressed, dropped = this.tabOver === tab.id;
        this.tabPressed = null; this.tabOver = null;
        if (dropped && same(from)) run("tab.move", { id: from.id, index: tab.index });
        else if (from?.id === tab.id) { if (!s.active) run("space.select", { id: s.id }); run("tab.select", { id: tab.id }); }
        cx.notify();
      })
      .on_mouse_down("right", (_e, cx) => { cx.stop_propagation(); this.menu({ tab: "tab", target: { id: tab.id, space: s.id } }); })
      .child(this.lines(t, last ? "└─" : "├─"))
      .child(div().flex_1().min_w(0).truncate().text_size(12).font_medium().text_color(shown ? t.foreground : t.muted).child(tab.named ? tab.name : `Tab ${tab.index}`))
      .when(Boolean(tab.status) && tab.status !== "idle", (el) => el.child(h_flex().w(14).flex_none().justify_center().child(this.glyph(t, tab.status))));
  }

  // An agent: in a pane, or (a sub-agent) without one, under its parent's tab.
  agentRow(t, a, prefix, wordy, now) {
    const when = this.changed[a.address]?.at;
    const quiet = a.status === "idle" && !a.focused;
    const pic = icon(a.program, 15, t.foreground);
    return h_flex().id(`ag-${a.pane || a.address}`).h(26).flex_none().pl(12).pr(10).gap(6).items_center().rounded(6)
      .when(a.focused, (el) => el.bg(t.selected))
      .hover((el) => el.bg(t.hover)).cursor_pointer()
      .on_click(() => (a.pane ? run("pane.focus", { pane: a.pane }) : run("agent.focus", { terminal: a.address })))
      // The pane menu needs a pane; a sub-agent has none.
      .on_mouse_down("right", (_e, cx) => { cx.stop_propagation(); if (a.pane) this.menu({ tab: "pane", target: { pane: a.pane, terminal: a.address } }); })
      .child(this.lines(t, prefix))
      .when(Boolean(pic), (el) => el.child(pic))
      .child(div().flex_1().min_w(0).truncate().text_size(12.5).text_color(quiet ? t.muted : t.foreground).child(a.name))
      .when(wordy, (el) => el.child(div().flex_none().text_size(11).text_color(a.status === "idle" ? t.dim : t[a.status]).child(WORD[a.status] ?? a.status)))
      .when(Boolean(when), (el) => el.child(div().flex_none().text_size(11).text_color(t.dim).child(duration(now - when))))
      .child(h_flex().w(14).flex_none().justify_center().child(this.glyph(t, a.status)));
  }

  // A plain terminal (a shell, nvim, a server) or a mod pane: its program and folder.
  paneRow(t, p, prefix, files) {
    const pic = icon(p.program, 15, t.muted);
    // An editor opened from the Files panel carries its first file as a label and
    // titles itself with the file it shows now: show that name (the first file's
    // folder while it's still on it, else the cwd).
    const file = p.terminal ? files().get(p.terminal.split("/").pop()) : null;
    const base = file ? basename(file) : null;
    const shown = file ? (cleanTitle(p.title) || base) : null;
    const name = shown ?? (p.terminal ? (p.program?.name || "terminal") : (p.mod || p.title || "panel"));
    const where = file && shown === base ? tilde(dirname(file), this.home) : tilde(p.cwd, this.home);
    return h_flex().id(`pn-${p.pane}`).h(26).flex_none().pl(12).pr(10).gap(6).items_center().rounded(6)
      .when(p.focused, (el) => el.bg(t.selected))
      .hover((el) => el.bg(t.hover)).cursor_pointer()
      .on_click(() => run("pane.focus", { pane: p.pane }))
      .on_mouse_down("right", (_e, cx) => { cx.stop_propagation(); this.menu({ tab: "pane", target: { pane: p.pane, terminal: p.terminal } }); })
      .child(this.lines(t, prefix))
      // No program icon: a terminal gets a ">_" glyph, a mod's pane an empty slot of the same width.
      .child(pic ?? div().w(15).flex_none().text_size(11).text_color(t.dim).child(p.terminal ? ">_" : ""))
      .child(div().flex_none().text_size(12.5).text_color(t.muted).child(name))
      // Paths keep their end (the folder you're in) and lose the start when short of room.
      .child(div().flex_1().min_w(0).overflow_hidden().whitespace_nowrap().text_ellipsis_start().text_size(11.5).text_color(t.dim).child(where));
  }

  // Move the row by `by` cells (wheel, trackpad, or a ‹ › marker).
  shift(by, cx) {
    const next = Math.max(0, Math.min(this.lastStart, this.start + by));
    if (next !== this.start) { this.start = next; cx.notify(); }
  }

  // "‹ 2" / "› 3": how many cells are off that side, with the most urgent state
  // among them (needs you, working). Click moves one cell that way.
  marker(t, side, hidden, step) {
    const top = hidden.flatMap((cell) => cell.item.agents)
      .reduce((m, a) => ((RANK[a.status] ?? 0) > (RANK[m] ?? 0) ? a.status : m), null);
    const any = hidden.length > 0;
    const nameOfCell = (cell) => (cell.item.columns ? cell.item.folder?.name : cell.item.space.name);
    return v_flex().id(`more-${side}`).w(MARKER).h_full().flex_none().pt(8).gap(6).items_center()
      .when(side === "left", (el) => el.border_r(1)).when(side === "right", (el) => el.border_l(1)).border_color(t.border)
      .text_size(11).text_color(any ? t.muted : t.border)
      .when(any, (el) => el.cursor_pointer().hover((h) => h.bg(t.hover).text_color(t.foreground))
        .tooltip(`${hidden.length} more: ${hidden.map(nameOfCell).join(", ")}`)
        .on_click((_e, cx) => step(side === "left" ? -1 : 1, cx)))
      .child(svg(`mods/folder-bar/chevron-${side}.svg`).size(12))
      .when(any, (el) => el.child(div().child(String(hidden.length))))
      .when(top === "blocked" || top === "working", (el) => el.child(this.glyph(t, top)));
  }

  // The spine SVG for `name` (a path under the app home) once it exists, else null.
  // Nothing is redrawn when a write fails; it is tried again a minute later.
  spine(name, cx) {
    if (this.spines.ready(name)) return this.spines.file(name);
    const writing = this.spines.request(name);
    if (writing) cx.spawn(async (cx) => { if (await writing) cx.notify(); });
    return null;
  }

  // A folded space or folder, like a book spine: its badge or icon on the header line (←|→ while
  // hovered), one mark per agent most urgent first, then its name running down the strip. A hover unfolds it in
  // place; a strip inside a hover-unfolded folder belongs to that peek and leaves it as it is.
  strip(c, cell, cx) {
    const { t } = c;
    const item = cell.item, folder = Boolean(item.columns);
    const name = folder ? item.folder.name : item.space.name;
    const color = folder ? colorOf(t, item.folder.color, t.dim) : this.spaceColor(t, item.space, cell.band, c.colors);
    const marks = urgent(item.agents);
    const over = this.hovered === cell.key;
    const file = this.spine(name, cx);
    const dark = settings().dark; // false on a light theme (not typed in herdr.d.ts)
    const MAX = STRIP_MARKS;
    return this.dropOn(v_flex().id(`strip-${cell.key}`).relative().w(FOLDED_COL).h_full().flex_none().items_center()
      .border_r(1).border_color(t.border).cursor_pointer()
      .when(cell.active, (el) => el.bg(t.selected))
      .hover((el) => el.bg(t.hover))
      .when(this.isTarget(cell.key), (el) => el.child(this.dropLine(t, cell.key)))
      // A press and release on the strip is its click: it unfolds for good.
      .on_mouse_down("left", this.press(cell.key))
      .on_mouse_down("right", (_e, cx) => {
        cx.stop_propagation();
        if (folder) this.folderMenu(item); else this.menu({ tab: "space", target: { id: item.space.id } }, 260);
      })
      .tooltip(`Expand ${name}`)
      // Same height and bottom rule as an open column's header, so the line runs across.
      .child(h_flex().h(HEAD_H).w_full().flex_none().items_center().justify_center().border_b(1).border_color(t.border)
        .child(this.stripBadge(c, cell, over, color)))
      .child(v_flex().pt(10).gap(7).items_center().flex_none()
        .children(marks.slice(0, MAX).map((a) => this.glyph(t, a.status)))
        .when(marks.length > MAX, (el) => el.child(div().text_size(10).text_color(t.dim).child(`+${marks.length - MAX}`))))
      .child(div().flex_1().min_h(0).w_full().overflow_hidden().pt(marks.length ? 12 : 8).flex().justify_center()
        .when(Boolean(file), (el) => el.child(svg(file).w(16).h(SPINE_H).flex_none().text_color(cell.active ? markText(color, t.foreground, dark) : t.muted)))),
    cell.key, this.stripActions(c, cell));
  }

  // What a strip does when clicked and when the pointer enters or leaves it, in the row and in the stack.
  stripActions(c, cell) {
    return {
      click: (cx) => this.fold(cell.key, cx),
      hover: (on, cx) => {
        const next = on ? cell.key : (this.hovered === cell.key ? null : this.hovered);
        if (next !== this.hovered) { this.hovered = next; cx.notify(); }
        const region = cell.peeked ? null : peekRegion(c.arrangement, cell.key);
        if (region) this.hoverStrip(region, on, cx);
      },
    };
  }

  // A strip's badge (a space's letter, a folder's icon), or the unfold glyph while the pointer is on it.
  stripBadge(c, cell, over, color) {
    const { t } = c, item = cell.item;
    if (over) return svg("mods/folder-bar/unfold.svg").size(15).text_color(t.foreground);
    if (item.columns) return this.folderGlyph(item.folder, 18, color);
    const name = item.space.name;
    return h_flex().size(18).rounded(5).bg(color).items_center().justify_center().text_size(10.5).font_bold().text_color(inkOn(color)).child([...name][0]?.toUpperCase() ?? "?");
  }

  // An open column: the space's header and the tree of its tabs and panes. `width` is exact: the cells of
  // a row share the room by cellWidths, so the bands know where each one lies. A column a hover unfolded
  // reports the pointer to the peek.
  column(c, cell, width, last) {
    const { t } = c;
    const s = cell.item.space;
    const color = this.spaceColor(t, s, cell.band, c.colors);
    const wordy = width >= WORDY_COL;
    const peeked = cell.key === c.peekKey;
    // In the stack a column is as wide as the bar and as tall as its tree; the stack's one scroll area scrolls it.
    const frame = c.stack
      ? v_flex().id(`col-${s.id}`).w_full().flex_none().border_b(1).border_color(t.border)
      : v_flex().id(`col-${s.id}`).w(width).h_full().flex_none().when(!last, (el) => el.border_r(1).border_color(t.border));
    const list = c.stack
      ? v_flex().id(`list-${s.id}`).w_full().px(4).py(4)
      : v_flex().id(`list-${s.id}`).flex_1().min_h(0).px(4).py(4).overflow_y_scrollbar();
    return frame
      .when(s.active, (el) => el.bg(t.raised))
      .when(peeked, (el) => el.on_hover((on, cx) => this.hoverOpen(cell.key, on, cx))
        .on_window_mouse_move((e, cx) => this.moveOpen(cell.key, e, cx)))
      .child(this.header(t, s, cell.key, cell.item.agents, color, peeked))
      // Right-click on the column's empty space: Herdr's general menu (New space, ...).
      .child(list
        .on_mouse_down("right", () => this.menu({ tab: "global", target: {} }))
        .children((s.tabs ?? []).flatMap((tab, ti, tabs) => {
          const lastTab = ti === tabs.length - 1;
          return [
            this.tabRow(t, s, tab, lastTab),
            ...tabRows(c.byTab.get(tab.id) ?? [], c.looseByTab.get(tab.id)).map((row) => {
              const prefix = (lastTab ? "   " : "│  ") + row.branch;
              if (row.kind === "agent") return this.agentRow(t, row.agent, prefix, wordy, c.now);
              const a = row.pane.pane ? c.byPane.get(row.pane.pane) : null;
              return a ? this.agentRow(t, a, prefix, wordy, c.now) : this.paneRow(t, row.pane, prefix, c.files);
            }),
          ];
        })));
  }

  // Runs of neighbouring cells: a folder's cells under its band, else the loose cells. When any run
  // has a band, the others get a blank row of the same height so the headers line up. The run of a folder a hover
  // unfolded, band included, reports the pointer to the peek.
  runs(c, cells, widths, { lastShown, banded, cx }) {
    const widthOf = (cell) => widths[cells.indexOf(cell)];
    return bandRuns(cells).map((run) => {
      const total = run.cells.reduce((sum, cell) => sum + widthOf(cell), 0);
      const peeked = Boolean(run.band) && run.band.key === c.peekKey;
      return v_flex().id(`run-${run.band?.key ?? run.cells[0].key}`).w(total).h_full().flex_none()
        .when(peeked, (el) => el.on_hover((on, cx) => this.hoverOpen(run.band.key, on, cx))
          .on_window_mouse_move((e, cx) => this.moveOpen(run.band.key, e, cx)))
        .when(Boolean(run.band), (el) => el.child(this.band(c.t, run.band, peeked)))
        .when(!run.band && banded, (el) => el.child(div().h(BAND_H).w_full().flex_none()))
        .child(h_flex().flex_1().min_h(0).w_full()
          .children(run.cells.map((cell) => (cell.shape === "column"
            ? this.column(c, cell, widthOf(cell), cell === lastShown)
            : this.strip(c, cell, cx)))));
    });
  }

  // A folded space or folder in the stack: a 34 px row with its badge or icon (the unfold glyph while hovered), up to
  // six agent marks most urgent first with +N, then its name. Click, right-click, tooltip and peek as the strip's.
  stripRow(c, cell) {
    const { t } = c;
    const item = cell.item, folder = Boolean(item.columns);
    const name = folder ? item.folder.name : item.space.name;
    const color = folder ? colorOf(t, item.folder.color, t.dim) : this.spaceColor(t, item.space, cell.band, c.colors);
    const marks = urgent(item.agents);
    return this.dropOn(h_flex().id(`strip-${cell.key}`).relative().w_full().h(STRIP_H).flex_none().px(10).gap(8).items_center()
      .border_b(1).border_color(t.border).cursor_pointer()
      .when(cell.active, (el) => el.bg(t.selected))
      .hover((el) => el.bg(t.hover))
      .when(this.isTarget(cell.key), (el) => el.child(this.dropLine(t, cell.key)))
      .on_mouse_down("left", this.press(cell.key))
      .on_mouse_down("right", (_e, cx) => {
        cx.stop_propagation();
        if (folder) this.folderMenu(item); else this.menu({ tab: "space", target: { id: item.space.id } }, 260);
      })
      .tooltip(`Expand ${name}`)
      .child(h_flex().w(18).flex_none().justify_center().child(this.stripBadge(c, cell, this.hovered === cell.key, color)))
      .child(h_flex().flex_none().gap(6).items_center()
        .children(marks.slice(0, STRIP_MARKS).map((a) => this.glyph(t, a.status)))
        .when(marks.length > STRIP_MARKS, (el) => el.child(div().text_size(10).text_color(t.dim).child(`+${marks.length - STRIP_MARKS}`))))
      .child(div().flex_1().min_w(0).truncate().text_size(12.5).text_color(cell.active ? t.foreground : t.muted).child(name)),
    cell.key, this.stripActions(c, cell));
  }

  // One entry of the stack. A peeked folder's band and cells are one entry, one hover box. Every entry reports its
  // height (script px: the reported size is in window px) so the edge markers know what is out of view.
  stackEntry(c, entry) {
    const { t } = c, zoom = settings().zoom || 1;
    const band = entry.band;
    const plain = (cell) => (cell.shape === "column" ? this.column(c, cell, this.width / zoom, true) : this.stripRow(c, cell));
    const cellOf = (cell, end) => {
      if (!band) return plain(cell);
      // The state word follows the bar's width, as agreed for a 320 px bar, not the indented cell's.
      const column = cell.shape === "column";
      return this.grouped(t, plain(cell), band, end, column ? GROUP_INDENT : GROUP_INDENT + 10);
    };
    const last = entry.cells.length - 1;
    const drawn = {
      band: () => this.stackBand(t, band, false),
      cell: () => cellOf(entry.cells[0], entry.end),
      run: () => v_flex().id(`run-${band.key}`).w_full().flex_none()
        .on_hover((on, cx) => this.hoverOpen(band.key, on, cx))
        .on_window_mouse_move((e, cx) => this.moveOpen(band.key, e, cx))
        .child(this.stackBand(t, band, true))
        .children(entry.cells.map((cell, at) => cellOf(cell, at === last))),
    }[entry.kind]();
    return drawn.on_size_change((size, cx) => { this.heights.set(entry.key, size.height / zoom); this.settle(cx); });
  }

  // Where the stack's scroll area is, in script px, against the bar's own height.
  scrollView() {
    const zoom = settings().zoom || 1;
    return { offset: this.scroll.offset().y, viewport: this.scroll.viewport_size().height, content: this.scroll.content_size().height, bar: this.height / zoom };
  }

  edgeKeyOf(edges) {
    return [edges.overflow, ...edges.above.map((cell) => cell.key), "|", ...edges.below.map((cell) => cell.key)].join(" ");
  }

  // The scroll offset and the content size are known only after layout, and a scrollbar drag sends no event of its
  // own: look again 16 ms later, and redraw only when the cells out of view changed.
  settle(cx) {
    if (this.settling || !this.scroll) return;
    this.settling = true;
    cx.timer.after(16, (cx) => {
      this.settling = false;
      if (!this.scroll || !this.entries) return;
      if (this.edgeKeyOf(edgesOf(this.entries, this.heights, this.scrollView())) !== this.edgeKey) cx.notify();
    });
  }

  // "▲ 2" / "▼ 3": how many cells are out of view on that side, with the most urgent state among them. A click
  // scrolls to the nearest hidden cell, with its band when it opens one. Dim and still when nothing is hidden.
  edgeMarker(t, side, hidden, target) {
    const face = markerOf(hidden), any = hidden.length > 0;
    const up = side === "up";
    return h_flex().id(`more-${side}`).w_full().h(EDGE_H).flex_none().px(10).gap(6).items_center()
      .when(up, (el) => el.border_b(1)).when(!up, (el) => el.border_t(1)).border_color(t.border)
      .text_size(11).text_color(any ? t.muted : t.border)
      .when(any, (el) => el.cursor_pointer().hover((h) => h.bg(t.hover).text_color(t.foreground))
        .tooltip(face.tip)
        .on_click((_e, cx) => { this.scroll.scroll_to_item(target); this.settle(cx); }))
      .on_mouse_move((_e, cx) => this.dragScroll(side, cx))
      .on_hover((on) => { if (!on && this.dragEdge?.side === side) this.dragEdge = null; })
      .child(div().child(`${up ? "▲" : "▼"}${any ? ` ${face.count}` : ""}`))
      .when(face.glyph !== null, (el) => el.child(this.glyph(t, face.glyph)));
  }

  // During a drag, resting on ▲ or ▼ scrolls the stack one cell that way, then again every 300 ms until the
  // pointer leaves the marker or the drag ends: a folder out of view can still be reached. Each rest starts its
  // own chain; a chain whose rest ended stops at its next step, so only one chain ever scrolls.
  dragScroll(side, cx) {
    if (this.pressed === null || this.dragEdge?.side === side) return;
    const chain = { side };
    this.dragEdge = chain;
    const step = (cx) => {
      if (this.dragEdge !== chain) return;
      const target = side === "up" ? this.edges?.up : this.edges?.down;
      if (this.pressed === null || target === null || target === undefined) { this.dragEdge = null; return; }
      this.scroll.scroll_to_item(target);
      this.settle(cx);
      cx.notify();
      cx.timer.after(300, step);
    };
    step(cx);
  }

  // The stack: the bar's cells top to bottom in one scroll area, then a "New space" row. A new active space is
  // scrolled into view once; a peek never scrolls.
  stack(c, cx) {
    const { t } = c;
    const entries = stackEntries(c.arrangement.cells, c.peekKey);
    this.entries = entries;
    for (const key of [...this.heights.keys()]) if (!entries.some((entry) => entry.key === key)) this.heights.delete(key);
    const to = this.follow.target(entries, c.arrangement.cells.find((cell) => cell.active)?.key ?? null);
    if (to !== null) { this.scroll.scroll_to_item(to); this.settle(cx); }
    const edges = edgesOf(entries, this.heights, this.scrollView());
    this.edges = edges;
    this.edgeKey = this.edgeKeyOf(edges);
    const add = h_flex().id("space-new").w_full().h(STRIP_H).flex_none().px(10).gap(8).items_center()
      .text_size(12.5).text_color(t.dim).cursor_pointer()
      .hover((el) => el.bg(t.hover).text_color(t.foreground))
      .tooltip("New space")
      .on_click(() => run("space.new"))
      .on_mouse_down("right", (_e, cx) => { cx.stop_propagation(); this.menu({ tab: "global", target: {} }); })
      .child(svg("mods/folder-bar/plus.svg").size(14))
      .child("New space");
    this.sleepUntilFold(cx, c.now);
    return v_flex().id("root").size_full().min_w(0).bg(t.chrome)
      .on_size_change((size, cx) => {
        if (Math.abs(size.width - this.width) >= 1 || Math.abs(size.height - this.height) >= 1) { this.width = size.width; this.height = size.height; cx.notify(); }
      })
      // A drag released outside any cell ends without moving anything; a scrollbar drag ends here too.
      .on_mouse_up("left", (_e, cx) => { this.pressed = null; this.over = null; this.tabPressed = null; this.tabOver = null; this.dragEdge = null; this.settle(cx); cx.notify(); })
      .when(edges.overflow, (el) => el.child(this.edgeMarker(t, "up", edges.above, edges.up)))
      .child(v_flex().id("stack").flex_1().min_h(0).w_full().overflow_y_scrollbar().track_scroll(this.scroll)
        .on_scroll_wheel((_e, cx) => this.settle(cx))
        .on_hover((_on, cx) => this.settle(cx))
        .children(entries.map((entry) => this.stackEntry(c, entry)))
        .child(add))
      .when(edges.overflow, (el) => el.child(this.edgeMarker(t, "down", edges.below, edges.down)));
  }

  // The wake-up that folds a peek back 400 ms after the pointer left it.
  sleepUntilFold(cx, now) {
    const wake = this.peek.wakeIn(now);
    if (wake !== null) cx.timer.after(wake + 20, (cx) => cx.notify());
  }

  // A peek that just opened shifts the run as little as needed to show the whole unfolded cell, its left edge
  // first when it is wider than the room: planColumns' follow, once for its last cell, then once for its first.
  showPeek(cells, plan, key) {
    const peeked = cells.flatMap((cell, at) => (cell.peeked ? [at] : []));
    const opened = peeked.length > 0 && key !== this.lastPeek;
    this.lastPeek = peeked.length > 0 ? key : null;
    if (!opened || !plan.windowed) return plan;
    const follow = (active, start) => planColumns({ widths: cells.map((cell) => cell.width), width: this.width, zoom: settings().zoom, active, follow: true, start });
    return follow(peeked[0], follow(peeked[peeked.length - 1], plan.start).start);
  }

  render(cx) {
    const t = theme();
    const now = Date.now();
    const sp = spaces();
    const list = agents();
    this.track(list, now);
    const colors = shared("space.colors") ?? {};

    // A name repeated within a tab is numbered.
    this.hasAgents = list.length > 0;
    const named = list.map((a) => ({ ...a, name: nameOf(a) }));
    const names = dedupeNames(named);
    const byPane = new Map();
    for (const a of named) {
      a.name = names.get(a.address) ?? a.name;
      if (a.pane) byPane.set(a.pane, a);
    }
    // Every pane per tab, in layout order: agents and plain terminals alike; and the agents
    // without a pane (sub-agents) per tab.
    const pn = panes();
    const byTab = new Map(), looseByTab = new Map();
    for (const p of pn) {
      if (!byTab.has(p.tab)) byTab.set(p.tab, []);
      byTab.get(p.tab).push(p);
    }
    for (const a of named) {
      if (a.pane || !a.tab) continue;
      if (!looseByTab.has(a.tab)) looseByTab.set(a.tab, []);
      looseByTab.get(a.tab).push(a);
    }
    this.home = home();
    // terminal address -> file, for editors opened from the Files panel. Read only if
    // a plain terminal row needs it (terminals() marshals every terminal of the core).
    let editors = null;
    const files = () => editors ??= new Map(terminals().filter((x) => x.labels?.["editor.file"]).map((x) => [x.address, x.labels["editor.file"]]));

    // What the bar shows: its cells in live-sort order, with the folded cell a hover unfolded in place.
    const region = this.peek.shown(now);
    const arrangement = this.bar.view({ spaces: sp, agents: named, panes: pn, machines: machines() }, region ?? undefined);
    const { cells } = arrangement;
    // agent.next / agent.prev follow the bar.
    setAgentOrder(arrangement.agentOrder);
    // Spines of spaces and folders that were renamed or closed, once the folders are known.
    if (sp.length && this.foldersRead && !this.pruned) {
      this.pruned = true;
      this.spines.prune([...arrangement.items.values()].map((item) => (item.columns ? item.folder?.name : item.space.name)).filter(Boolean));
    }

    // The landscape layout draws the stack, every other layout the row. The layout's own name decides: the bar takes
    // no prop, so both layouts share its storage.
    this.stacked = shared("layout") === STACK_LAYOUT;
    if (this.stacked) {
      const peekKey = cells.some((cell) => cell.peeked) ? region.key : null;
      return this.stack({ t, now, colors, byTab, looseByTab, byPane, files, arrangement, peekKey, stack: true }, cx);
    }

    // Cells: open ones MIN_COL or wider (they share what's left), folded ones a strip. When they don't
    // all fit, only a run of whole cells is shown, with ‹ › markers for the rest; the wheel, a trackpad
    // swipe or the markers move the run, and it follows the active cell when that changes and a peek when it
    // opens (planColumns).
    // The reported size is unzoomed; sizes given to elements are scaled by zoom.
    const act = cells.findIndex((cell) => cell.active), actKey = cells[act]?.key;
    const follow = Boolean(actKey) && actKey !== this.lastActive;
    const followed = planColumns({ widths: cells.map((cell) => cell.width), width: this.width, zoom: settings().zoom, active: act, follow, start: this.start });
    if (followed.windowed && follow) this.lastActive = actKey;
    const plan = this.showPeek(cells, followed, region?.key ?? null);
    this.start = plan.start; this.lastStart = plan.lastStart;
    const { windowed, room, start, end } = plan;
    const shown = cells.slice(start, end);
    const widths = cellWidths(cells, plan);
    const banded = shown.some((cell) => cell.band);
    const peekKey = cells.some((cell) => cell.peeked) ? region.key : null;
    const c = { t, now, colors, byTab, looseByTab, byPane, files, banded, arrangement, peekKey };

    // After the last cell, a thin "+" for a new space (as the Spaces list's +).
    const add = v_flex().id("space-new").w(FOLDED_COL).h_full().flex_none().pt(8).items_center()
      .border_l(1).border_color(t.border).text_color(t.dim).cursor_pointer()
      .hover((el) => el.bg(t.hover).text_color(t.foreground))
      .tooltip("New space")
      .on_click(() => run("space.new"))
      .on_mouse_down("right", (_e, cx) => { cx.stop_propagation(); this.menu({ tab: "global", target: {} }); })
      .child(svg("mods/folder-bar/plus.svg").size(14));

    // A thin bar under the cells: where the shown run sits among all cells.
    const track = (el) => el.child(div().h(5).w_full().relative().flex_none().bg(t.border)
      .child(div().absolute().top(0).h(5).rounded(3).bg(t.muted)
        .left(room * start / cells.length).w(Math.max(12, room * (end - start) / cells.length))));

    // Horizontal swipes (or shift + wheel) step through cells; plain vertical
    // scrolling stays with the column lists. A notch of a mouse wheel is one cell.
    const onWheel = (e, cx) => {
      const dx = e.delta?.x ?? 0, dy = e.delta?.y ?? 0;
      const axis = Math.abs(dx) > Math.abs(dy) ? "x" : (e.modifiers?.shift ? "y" : null);
      if (!axis || !(axis === "x" ? dx : dy)) return;
      this.wheelState = wheelStream(this.wheelState, e, axis, Date.now(), WHEEL_STEP);
      if (this.wheelState.steps) this.shift(-this.wheelState.steps, cx);
    };

    // The wake-up that folds a peek back 400 ms after the pointer left it.
    this.sleepUntilFold(cx, now);

    return h_flex().id("root").size_full().min_w(0).bg(t.chrome)
      .on_size_change((size, cx) => { if (Math.abs(size.width - this.width) >= 1) { this.width = size.width; cx.notify(); } })
      // A drag released outside any cell ends without moving anything.
      .on_mouse_up("left", (_e, cx) => { this.pressed = null; this.over = null; this.tabPressed = null; this.tabOver = null; cx.notify(); })
      .when(windowed, (el) => el.child(this.marker(t, "left", cells.slice(0, start), (by, cx) => this.shift(by, cx))))
      .child(v_flex().id("cols-wrap").flex_1().h_full().min_w(0)
        .child(h_flex().id("cols").flex_1().min_h(0).w_full().on_scroll_wheel(onWheel)
          .children(this.runs(c, shown, widths, { lastShown: shown[shown.length - 1], banded, cx })))
        .when(windowed, track))
      .when(windowed, (el) => el.child(this.marker(t, "right", cells.slice(end), (by, cx) => this.shift(by, cx))))
      .child(add);
  }
}
