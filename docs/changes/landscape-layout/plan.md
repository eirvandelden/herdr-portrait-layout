# Plan: landscape layout — the folder bar at the right

Author: Etienne van Delden de la Haije. Status: accepted (2026-12-21). Type: feature. Delivery: autonomous. Codex: no.

Plan 3 of 4 of the portrait-layout project in `eirvandelden/herdr-portrait-layout`, branch `landscape-layout`.

## Problem

Etienne works at the desk on a portrait monitor with the `portrait` layout: the folder bar at the bottom, with live sort, folder folds and peek. On the laptop alone the screen is landscape, and a bar at the bottom takes the height the panes need. There he still runs the old `right` layout from `herdr-right-sidebar-layout`: a different list (`space-folders` plus `agents`), with no live sort and no folder strips. He cannot move between the two screens and keep one bar that behaves the same way.

## Proposed outcome

A second layout, `landscape`, in this repository. It has the same work column as `portrait` (window strip, sheet, tab strip at the bottom), with the folder bar at the right, drawn top to bottom. What needs Etienne sorts to the top. The bar keeps the live sort, folders, folds and peek of `portrait`, and both layouts share every fold. The stock palette entry "Layout: Landscape" and, after plan 4, the key `; l` switch between `portrait` and `landscape`.

## Affected users and systems

- Etienne, on the laptop (landscape) and at the desk (portrait), and anyone who installs this repository by clone and link.
- `layouts/landscape.json` (new) and the `folder-bar` mod, which learns a vertical arrangement. `portrait` and its bar keep their behaviour.
- The shared folders file `~/.config/herdr-space-folders.json` and `folder-bar`'s stored space folds: read and written exactly as today, by both layouts.
- Dotfiles (plan 4, not here): `packages.conf`, `keys.json`, `settings.json`.

## Constraints

- herdr-app mods run in QuickJS. They import only `herdr`, `gpui-kit`, `gpui-base`, `fs/promises` and `./` files in their own folder. No new dependency; none was asked for or approved.
- The repository holds only what an installer links: `layouts/<name>.json` and `mods/*`. `test/repository.test.js` enforces the tracked files and imports.
- `folder-bar` keeps its name: stored space folds belong to it. The shared folders format stays exactly the `space-folders` format.
- `herdr-right-sidebar-layout` stays installed until plan 4: no mod here may be named `tabs-right` or `pane-right`.
- The dotfiles installer links only `layouts/<name>.json` per `HERDR_APP_LAYOUTS` entry. So `landscape` needs its own entry, `landscape=eirvandelden/herdr-portrait-layout`, in plan 4. The project brainstorm assumed otherwise.
- Splits already follow the layout with no dotfiles change: `panes.rb` opens down only in `portrait` (`DOWNWARD_LAYOUTS`), and the global keys split right.
- Live checks run in a sandbox home (`HERDR_APP_HOME`, short path, short `HC_SESSION`). Never touch Etienne's own window or the `default` core. `exec` runs with the real environment, so back up the shared folders file and compare checksums, or stop. Stop sandbox windows by pid; ask Etienne to stop the sandbox core.
- herdr-app has no click, drag or key command: hover, click, drag and the divider are checked by hand.
- PR #2 (release on merge) is open on 2026-12-21, and `main` has no `changelog.d/`. Before delivery, check its state again: still open, edit `CHANGELOG.md`; merged, add a `changelog.d/` fragment instead.
- Autonomous delivery without Codex: no permission under playbook rules 8, 9, 11, 12 or 13 is needed or approved.

## In scope

- `layouts/landscape.json`: portrait's work column, mods and three options (`pane_gaps`, `sheet_margin`, `window_strip`, with portrait's defaults). The root is a row with the work column on the left and the `sidebar` node on the right: 320 px wide, resizable from 200 to 600 by a 4 px divider, hidden and shown by `layout.toggle:sidebar`.
- `folder-bar` draws vertically (the stack) when the shown layout is `landscape`; the layout passes no props:
  - cells top to bottom in live-sort order;
  - an open space as its header and its whole tree;
  - a folder band as a 34 px row with the icon and name where a folder strip has them and the fold button at the right; the folder's cells sit indented under it behind a rule in the folder's colour, with a 6 px gap under its last cell (amended after the hand checks);
  - a space strip or folder strip as a 34 px row: badge or icon, up to six marks with `+N`, then the name;
  - the bar scrolls as one list and follows the active space; a peek unfolds where it is and does not scroll the bar;
  - ▲ ▼ edge markers (text glyphs) for cells out of view;
  - "New space" as the last row;
  - a drop target lit whole during a drag (amended after the hand checks: the first draft had a line at the top);
  - during a drag, resting on ▲ or ▼ scrolls the stack one cell that way, then again every 300 ms until the pointer leaves the marker or the drag ends (added after the hand checks).
- Tests for the new layout and the vertical bar; the docs: AGENTS.md, GLOSSARY.md, CHANGELOG.md (or a fragment), README text in AGENTS.md "What this is", NOTICE if a copied file is touched.

## Out of scope

- Moving the Linux/Windows window buttons into the window strip: its own plan, `window-buttons-in-window-strip`.
- Plan 4, in dotfiles: the `landscape=eirvandelden/herdr-portrait-layout` line in `packages.conf`; `f13 l` in `layout:portrait` (`layout.switch:landscape`) and `layout:landscape` (`layout.switch:portrait`) in `keys.json`; `layouts.landscape` in `settings.json` with `right`'s values (`pane_gaps: 4`, `sheet_margin: 0`); retiring `right`, `herdr-right-sidebar-layout`, its `layout:right` keys and the separate agents list.
- A switch command or palette entry of this repository's own: the stock palette lists every layout.
- Any change to how `portrait` looks or behaves.
- A status line, a Files or Changes panel, a separate "needs you" area.

## Acceptance criteria

1. Choosing "Layout: Landscape" in the palette shows the panes on the left, the tab strip under them, and the bar on the right, 320 px wide.
2. In landscape, a folder whose agent is blocked sits at the top of the bar. When an agent in a lower group turns blocked, that group moves to the top at once.
3. An open space shows its header and, under it, every tab with its panes and agents. A second open space follows under the first, and the bar scrolls when they do not fit.
4. A folded space shows as one 34 px row: its badge, its agent marks most urgent first, then its name. A click on the row unfolds it for good.
5. Folding a space or a folder in landscape shows it folded in portrait after the switch, and the other way round. A folder fold also shows in `space-folders`.
6. Hovering a folded row unfolds it in place, and the rows under it move down. It folds back 400 ms after the pointer leaves it, and nothing is written.
7. With more cells than fit and the bar scrolled down, the top edge shows "▲ 2" with a blocked glyph when one of the two hidden cells needs Etienne. A click on it scrolls up until the nearest hidden cell shows, with its folder band when it is the band's first cell. The bottom edge shows "▼ n" for cells below. The cells of a peeked folder count as one.
8. When focus moves to a space that is out of view, the bar scrolls until that space shows.
9. Dragging the divider sets the bar between 200 and 600 px. `layout.toggle:sidebar` (`cmd-b` in Etienne's `keys.json`) hides the bar and shows it again.
10. Dragging a space header onto a folder band in landscape files the space in that folder, as in portrait. The whole target row lights up while the pointer is on it.
11. With no spaces and no folders, the bar shows only the "New space" row. An empty folder shows as a folder strip and does not unfold on hover.
12. Portrait does not change: its bar still draws left to right, and its tests pass unchanged.
13. An open folder in landscape starts at the same place as a folded one, and its spaces sit indented under it, so no folder reads as nested in another and the strips after a folder do not read as part of it.
14. During a drag in landscape, resting on ▼ scrolls the stack one cell down every 300 ms until the pointer leaves ▼ or the drag ends; ▲ does the same upwards.

## Decisions

From the project brainstorm (agreed with the coordinator):

- "a button combo or palette command so i can switch the new bar to the right" — switch between portrait at the desk and landscape on the laptop.
- Two layouts, `portrait` and `landscape` — a layout option cannot change the layout's structure.
- `landscape` replaces `right` ("yes, replace it") — one merged bar on both screens; retiring `right` happens in plan 4.
- In `landscape` the bar sits at the right and draws vertically; what needs Etienne sorts to the top — the counterpart of "the left" in portrait.
- "stay put, tabs at the bottom" — `landscape` keeps the tab strip at the bottom.
- "follow the layout!" — new panes open down in `portrait`, right in `landscape`.
- The peek unfolds in place while hovered; cells next to a peek shift — carried from plan 2.

From this interview:

- Moving the Linux/Windows window buttons into the window strip is its own plan (`window-buttons-in-window-strip`), started by Etienne now in its own worktree and pane — it ships independently of this layout.
- Delivery: autonomous without Codex — same as plan 2, at lower cost.
- Use herdr-app's stock layout switcher: the palette already lists every layout by name ("Layout: Portrait", "Layout: Right"), so "Layout: Landscape" appears with no code; this repository adds no switch command and no palette entry — Etienne's screenshot of the stock palette.
- The switch key is `f13 l` (`; l`): `layout.switch:landscape` in `layout:portrait`, `layout.switch:portrait` in `layout:landscape`, bound by plan 4 in dotfiles `keys.json` — free today, mnemonic "layout".
- An open space in the vertical bar draws its header and its whole tree; the bar scrolls as one list and follows the active space — a tree reads naturally at full height (sketch A).
- ▲ ▼ edge markers show while cells are out of view at the top or bottom: count and most urgent glyph; a click scrolls that way — portrait's ‹ › markers turned upright, nothing jumps under the pointer.
- The bar is 320 px wide, resizable from 200 to 600 by the 4 px divider; `cmd-b` / `; b` hide it — at 320 px agent rows keep their state word.
- `landscape` copies portrait's work column, mods and three options with portrait's defaults; plan 4 gives Etienne's `layouts.landscape` the values of `right` (`pane_gaps: 4`, `sheet_margin: 0`) — both layouts read alike, Etienne's laptop look moves over.
- Shared folds, size per layout: both layouts show the same `folder-bar` mod, so folder folds and space folds are shared; each layout keeps its own bar size — a height and a width cannot be one value.
- Strips in the vertical bar: "use the same order and options as portrait layout" — a 34 px row with the badge or folder icon (the unfold glyph while hovered), up to six agent marks most urgent first with `+N`, then the name; same tooltip, click, right-click menu and hover peek as in portrait.

- The bar draws the stack when the shown layout is `landscape` (`shared("layout") === "landscape"`), never through a layout prop — herdr-app keys a mod's `localStorage` by mod and props, so a prop would split the space folds; the name over the bar's shape because explicit is clearer: the layout says what it is, with no first-frame guess.
- The design (layout-name selector, stack path in `main.js` plus a pure `stack.mjs`, `landscape.json` as portrait plus two landscape edits, the terms Landscape, Stack, Entry, Edge marker, Landscape edit) — "agreed" at the design gate.
- Structure: a stack drawing path in `main.js` beside portrait's untouched one, and a new pure `stack.mjs` for every stack decision — portrait's code barely moves, and the decisions are proven in node.
- After the hand checks, an open folder in the stack is drawn as "Band aligned with strips": a 34 px band with the icon and name in a folder strip's columns, the fold button at the right, the folder's cells indented behind a rule in its colour and a gap after the group — Etienne's 24 px band looked indented inside the folder above it, and the strips after a folder read as part of it ("i dragged a folder up, and it got indented within another folder").
- After the hand checks, dropping into a folder was "Only hard in landscape": the whole target row lights up during a drag, and resting on ▲ or ▼ during a drag scrolls the stack — the stack's rows are low, and a folder out of view could not be reached during a drag.
- The right-click folder menu stays the `space-folders` mod's, as in portrait: "Note it for plan 4" — plan 4 must keep `space-folders` installed or move the menu when it retires `herdr-right-sidebar-layout`.

## Open questions

- None.

## Design

### Domain terms

Existing terms, as `GLOSSARY.md` defines them: arrangement, bar, cell, column, folder band, folder strip, space strip, peek, live sort, rank, space fold, folder fold, focus opening, work column, tab strip, window strip, sheet margin.

New terms:

- **Landscape** — the layout `layouts/landscape.json`: the work column on the left, the bar on the right.
- **Stack** — the bar drawn top to bottom in `landscape`: one vertical scroll area of entries. Portrait's drawing stays the **row**.
- **Entry** — one direct child of the stack's scroll area: a folder band, a cell, or a peeked folder's band with its cells as one entry. `scroll_to_item` counts entries.
- **Edge marker** — the ‹ › of the row or the ▲ ▼ of the stack: how many cells are out of view on that side, and the most urgent glyph among them; a click moves one cell that way.
- **Landscape edit** — one listed difference between `layouts/landscape.json` and `layouts/portrait.json`; `test/landscape_layout.test.js` applies the list.

Changed terms: **Bar** ("the `sidebar` node at the bottom of `portrait` or the right of `landscape`"); **Cell** ("one slot of the bar's row or stack"); **Column** ("an open space in the bar: 290 px or wider in the row, the bar's full width in the stack"); **Folder** ("one item of a machine's `list`", so it no longer says "entry"); **Space strip** and **Folder strip** ("in the stack, a 34 px row with the name written across"). The **Stack** entry says that it is the bar's drawing, not herdr-app's `stack` layout node.

### Diagrams

```mermaid
classDiagram
  class FolderBar["main.js FolderBar (View)"] {
    scroll ScrollHandle
    heights Map~string, number~
    follow Follow
    render(cx) row, or stack when shared(layout) is landscape
    init(props, cx) creates the ScrollHandle
    close() releases the ScrollHandle
    stack(c, cx) ▲ marker, scroll area of entries, New space row, ▼ marker
    stackEntry(c, entry, cx) band, column or strip row; measures its height
    stripRow(c, cell, cx) 34 px row: badge, marks, name
    settle(cx) reads the scroll offset and content size after layout; redraws if the edges changed
    column / dropLine  one stack branch each
  }
  class Stack["stack.mjs (pure, new)"] {
    stackEntries(cells, peekKey) Entry[]
    edgesOf(entries, heights, view) Edges
    createFollow() Follow
    markerOf(hidden) Marker
  }
  class Bar["bar.mjs (unchanged)"] { view(snapshot, frozen) Arrangement }
  class Layout["layout.mjs (unchanged)"] { arrange; bandRuns; peekRegion }
  class Peek["peek.mjs (unchanged)"] { hover; hoverOpen; shown; wakeIn }
  FolderBar --> Bar : view
  FolderBar --> Stack : decides the stack
  FolderBar --> Peek : hover reports
  Stack --> Layout : bandRuns
  Bar --> Layout : arrange
```

```mermaid
sequenceDiagram
  participant H as herdr
  participant F as FolderBar
  participant B as bar.mjs
  participant S as stack.mjs
  participant G as ScrollHandle
  H->>F: render (an agent in a lower group turns blocked)
  F->>B: view(snapshot, peek)
  B-->>F: cells, that group now first
  F->>S: stackEntries(cells, peekKey)
  F->>S: edgesOf(entries, heights, view)
  S-->>F: above holds the moved group
  F->>S: follow.target(entries, active)
  S-->>F: null (active space unchanged)
  Note over F: offset kept; ▲ 1 with the blocked glyph
  F->>G: (on a ▲ click) scroll_to_item(up)
```

### Signatures

The repository is JavaScript with JSDoc `@type` comments; there is no RBS.

`mods/folder-bar/stack.mjs` — every decision of the stack; pure, no host module.

```js
/** The stack's entries in live-sort order: a folder band before its first cell, each cell, and a peeked folder's band with its cells as one entry.
 * @type {(cells: Cell[], peekKey: string|null) => { key: string, kind: "band"|"cell"|"run", band: Group|null, cells: Cell[], end: boolean }[]} */
export function stackEntries(cells, peekKey)
/** The cells wholly out of view above and below, and the entry each edge marker scrolls to: the nearest wholly hidden cell's entry, or its band's entry when it is the band's first cell. A run's cells count as one. An entry not yet measured counts as in view. `overflow` compares the content height with the bar's own height, never with the scroll viewport (which the markers shrink) and never with the offset.
 * @type {(entries: Entry[], heights: Map<string, number>, view: { offset: number, viewport: number, content: number, bar: number }) => { overflow: boolean, above: Cell[], below: Cell[], up: number|null, down: number|null }} */
export function edgesOf(entries, heights, view)
/** The entry to scroll to, once per change of the active cell's key; null when the key did not change. A peek is never followed: it unfolds where the pointer is.
 * @type {() => { target: (entries: Entry[], active: string|null) => number|null }} */
export function createFollow()
/** An edge marker's face: how many cells, the most urgent glyph among them (blocked, else working, else none), and the tooltip.
 * @type {(hidden: Cell[]) => { count: number, glyph: "blocked"|"working"|null, tip: string }} */
export function markerOf(hidden)
```

`mods/folder-bar/main.js` `FolderBar` — draws the row as today, or the stack when `shared("layout") === STACK_LAYOUT` (`"landscape"`). A copy cannot know its layout in `init`, and a layout switch may keep it, so `init` always creates `this.scroll = ScrollHandle.new()` (from `gpui-base`) and a new `close()` releases it. Units: `on_size_change` sizes are window px and are divided by `settings().zoom` before they meet `offset()`, `viewport_size()` and `content_size()`, which are in script px (gpui-kit.d.ts 21382–21388), as `planColumns` already divides the width. New members, each with a JSDoc `@type`:

- `stack(c, cx)` — the ▲ marker row; the scroll area (`v_flex().overflow_y_scrollbar().track_scroll(this.scroll)`) with the entries and then "New space"; the ▼ marker row. Both markers show whenever `overflow`, dim when nothing is hidden that side, as portrait's markers do; they are text rows, "▲ n" and "▼ n", with `markerOf`'s glyph. `settle` runs from `on_scroll_wheel`, the root's mouse up, every entry's `on_size_change`, after every `scroll_to_item` request, and from `on_hover` of the scroll area (a fallback if the wheel event turns out to be consumed); none of them calls `cx.notify()` directly.
- `stackEntry(c, entry, cx)` — a band (`band`), a column (`column` with the stack branch) or a strip row; a `run` entry gets the `hoverOpen` / `moveOpen` wiring that `runs` gives it today. Every entry reports `on_size_change` into `this.heights`, divided by zoom; `this.heights` keeps only the keys of the current entries.
- `stripRow(c, cell, cx)` — a 34 px `h_flex`: badge or folder icon (the unfold glyph while hovered), up to six marks most urgent first with `+N`, then the name (`flex_1().min_w(0)`, truncated); the same `dropOn`, tooltip, click, right-click and peek hover as `strip`.
- `settle(cx)` — one `cx.timer.after(16)` at a time: reads `this.scroll.offset().y`, `viewport_size().height` and `content_size().height` after layout, and calls `cx.notify()` only when the edges changed.
- `close()` — releases `this.scroll`.
- Stack branches: `column` (`w_full()`, natural height, no inner scroll, bottom border; the state word shows when the bar's width divided by zoom is 320 or more, so the decided default keeps it whatever the scrollbar and borders take), `dropLine` (the whole target row lit: a translucent accent fill and a 1 px accent border).
- Added after the hand checks and in the review: `stackBand(t, group, peeked)` (the 34 px band), `grouped(t, el, band, end, inset)` (the indent, the rule and the gap), `dragScroll(side, cx)` (the drag scroll, one chain at a time), and `edgeMarker`, `scrollView`, `edgeKeyOf`, `stripActions`, `stripBadge` and `sleepUntilFold`, helpers split out to keep `stack` and `strip` short. `stackEntries` also returns `end`, true on the last entry of an open folder's group and on a peeked run. `stripRow(c, cell)` and `stackEntry(c, entry)` take no `cx`: their handlers receive it.
- No new asset: the markers are text glyphs.

### Complexity

- `stackEntries`, `edgesOf` and `follow.target` each walk the cells once per render: O(cells). Render already pays O(spaces + agents + panes).
- One `scroll_to_item` at most per render. One `settle` timer at most at a time. A redraw after a scroll happens only when the edges change.
- No I/O, no new `exec`, no new storage key, no shared-folders key.

### Invariants

- Portrait draws the row exactly as today and draws no stack element: the `STACK_LAYOUT` check in `render`; the existing render tests stay green unchanged. The scroll handle exists in both layouts and is released in `close()`.
- Both layouts show `folder-bar` with no props, so they share `localStorage` (space folds, the `changed` map) and the shared folders file: `test/landscape_layout.test.js` and `test/layout.test.js` assert no `props` on the bar.
- Child *i* of the scroll area is entry *i* of `stackEntries`: `stack` builds the children only from the entries; a render test checks the index the stub handle receives.
- A peeked folder's band and cells are one entry, one hover box, so `peek.mjs`'s rules hold unchanged: `stackEntries`; unit test.
- An edge marker counts only cells wholly out of view, and the markers' presence depends only on the content height against the bar's own height, never on the offset or the viewport the markers shrink, so they cannot flicker in a loop: `edgesOf`; unit tests.
- The stack follows the active space once per change of the active key, and never follows a peek: `createFollow`; unit tests.
- `landscape.json` equals `portrait.json` plus the landscape edits, byte for byte: `test/landscape_layout.test.js`.

### Alternatives

- **Split `row.mjs` and `stack.mjs`** (deep modules): moves about 250 lines of portrait drawing out of `main.js` behind a nine-method protocol. Rejected: a large move that can break portrait for no visible gain.
- **Computed heights and shared helpers** (most provable in node): computes every row height from constants and refactors portrait onto shared helpers. Rejected: the markers miscount when the real layout differs from the constants, and portrait's code moves.
- **A layout prop to choose the drawing** (all three architects first proposed it): rejected, because herdr-app keys `localStorage` by mod and props and the space folds would split.
- **Choose by the bar's shape** (taller than wide): rejected by Etienne for the layout name.

## Design decisions

- `landscape.json` is built from `portrait.json`, not from shipped `main.json`: `portrait.json` is already proven against `main.json` by its thirteen mirror edits, so a herdr-app update fails the portrait test first, and the work column stays in step. The landscape edits: the root `type` is `"row"`; `sidebar` gets `size {px: 320}`, `min 200`, `max 600`. The root's 4 px divider, the three options and the `sidebar` id carry over unchanged.
- A renamed copy of `landscape` draws the row in its tall slot: accepted with the layout-name selector.
- Edge markers in the stack show whenever the stack overflows, dim on a side with nothing hidden, as portrait's markers show whenever the row is windowed.
- Heights are measured per entry (`on_size_change`), not computed: the real layout decides.

## Integration points

- herdr-app: `shared("layout")` (the shown layout's name, `~/.config/herdr-app/AGENTS.md`, "Layouts"); `ScrollHandle` from `gpui-base` with `offset()`, `viewport_size()`, `scroll_to_item()` (gpui-kit.d.ts 21382–21413); `track_scroll` (1083), `overflow_y_scrollbar` (1141), `on_scroll_wheel` (829), `on_size_change` (748).
- The stock palette entry "Layout: Landscape" and `layout.switch {name}`.
- `layout.toggle:sidebar` (`cmd-b`, `; b`) hides the `sidebar` node in both layouts.
- Dotfiles (plan 4): `packages.conf`, `keys.json`, `settings.json`.

## Files that change

- `layouts/landscape.json` — new: portrait plus the landscape edits.
- `mods/folder-bar/stack.mjs` — new: `stackEntries`, `edgesOf`, `createFollow`, `markerOf`.
- `mods/folder-bar/main.js` — the stack drawing path, `close()`, and the stack branches in `column` and `dropLine`; imports `ScrollHandle` from `gpui-base` and `./stack.mjs`. The header comment names the stack in new text after its third line: `test/folder_bar.test.js` requires the first three lines unchanged.
- `test/landscape_layout.test.js` — new: the landscape edits, no bar props, the bar's size limits.
- `test/folder_bar_stack.test.js` — new: unit tests of `stack.mjs`.
- `test/folder_bar_render.test.js` — the stack rendered with `shared("layout")` set to `landscape`.
- `test/stubs/gpui-base.js` — `ScrollHandle = { new: () => fake }`: a fake that records `scroll_to_item` and `release`, and returns a settable offset, viewport and content size.
- `test/stubs/chain.js` — records every chained call with its arguments (sizes such as `h(34)`, `w_full`, `top`, `overflow_y_scrollbar`, `track_scroll`), so render tests can assert the stack's sizes, its one scroll area and the drop target's place.
- `test/repository.test.js` — `EXPECTED_FILES` gets `layouts/landscape.json` and `mods/folder-bar/stack.mjs`; the test "tracks exactly the portrait layout and the three mods" is renamed to name both layouts.
- `AGENTS.md` (what this is, plan 3 of 4, the stack, the layout-name selector, the props gotcha), `GLOSSARY.md` (new and changed terms), `CHANGELOG.md` or a `changelog.d/` fragment if PR #2 merged first, `NOTICE` (`landscape.json` derives from shipped `main.json` through `portrait.json`), `package.json` description.

## Order of work

1. Write the acceptance test "in landscape the bar stacks its cells top to bottom, most urgent first" in `test/folder_bar_render.test.js`, run it, watch it fail.
2. `test/landscape_layout.test.js`, then `layouts/landscape.json`; `test/repository.test.js` expects the new files.
3. `stack.mjs` `stackEntries` with its unit tests; `main.js` `stack`, `stackEntry`, `stripRow` and the `column` branch, until step 1 passes.
4. `edgesOf`, `markerOf` and the ▲ ▼ markers with `settle`; the fake `ScrollHandle`.
5. `createFollow` and `scroll_to_item` for the active space; `settle` after every request.
6. The peek in the stack (`run` entry wiring, no scroll), the horizontal drop line, drag and drop through the existing `dropOn`.
7. Shared folds: render tests that fold in the stack and see the fold in a new row copy with the same storage, and the other way round; the band's fold button writes the shared value.
8. Docs: AGENTS.md, GLOSSARY.md, changelog, NOTICE, package.json.
9. `npm test`, `npm run lint`, then the live checks in a sandbox home and Etienne's hand checks.

## Risks

- `shared("layout")` may not re-render the bar on a switch, or the copy may live on across the switch: live check; fallback, read it in `render` each time (already the design).
- `scroll_to_item` reveals an entry with the smallest scroll; an active column taller than the bar, coming from below, ends bottom-aligned with its header off screen. Accepted; noted for the hand check.
- The markers lag a scroll by one timer tick; a scrollbar-thumb drag sends no wheel event, so the root's mouse up settles. Live check.
- Zoom: the design divides `on_size_change` sizes by zoom, as the scroll note says (gpui-kit.d.ts 21385); a render test runs at zoom 1.25, and the live check only confirms.
- `on_scroll_wheel` beside `overflow_y_scrollbar` must observe without consuming: live check; the scroll area's `on_hover` also settles, as a fallback.
- At the 200 px minimum, a strip row's badge and six marks leave little room for the name, which truncates: accepted with portrait's order; hand check at 200 px.
- Hover, click, drag and the divider have no herdr-app command: Etienne's hand check in the sandbox.
- A renamed copy of `landscape` draws the row: accepted.

## Proof

- 1 Choosing "Layout: Landscape" shows the panes left, tab strip under them, bar right at 320 px → `test/landscape_layout.test.js` "landscape is portrait with the landscape edits" and "the bar is 320 px, from 200 to 600"; check: sandbox `herdr-app do layout.switch '{"name":"landscape"}'` then `herdr-app shot`.
- 2 A folder with a blocked agent sits at the top; a lower group turning blocked moves to the top at once → `test/folder_bar_render.test.js` "in landscape the bar stacks its cells top to bottom, most urgent first" and "a group whose agent turns blocked moves to the top of the stack".
- 3 An open space shows its header and its whole tree; a second open space follows under it; the bar scrolls → `test/folder_bar_render.test.js` "an open space in the stack shows its tabs, panes and agents at full height in one scroll area".
- 4 A folded space is one 34 px row (badge, marks, name); a click unfolds it for good → `test/folder_bar_render.test.js` "a folded space in the stack is a 34 px row: badge, marks most urgent first, +N, name" and "a click on a strip row unfolds it for good".
- 5 A fold in landscape shows in portrait and back; a folder fold shows in `space-folders` → `test/folder_bar_render.test.js` "a space folded in the stack is folded in a new row copy with the same storage", "a space folded in the row is folded in a new stack copy" and "the fold button of a band in the stack folds the folder in the shared value"; `test/landscape_layout.test.js` "the bar has no props in either layout".
- 6 Hover unfolds in place, rows below move down, folds back after 400 ms, nothing written → `test/folder_bar_render.test.js` "a peek in the stack unfolds the row in place and folds back" and "a peek in the stack writes nothing and asks for no scroll"; check: Etienne's hand check in the sandbox.
- 7 Scrolled down, "▲ 2" with a blocked glyph; a click scrolls up until the nearest hidden cell shows; "▼ n" below → `test/folder_bar_stack.test.js` "edgesOf counts the cells wholly above and below" and "markerOf shows blocked over working"; `test/folder_bar_render.test.js` "a click on ▲ scrolls to the nearest hidden cell above"; check: hand check.
- 8 Focus moving to a space out of view scrolls it into view → `test/folder_bar_stack.test.js` "follow targets a new active space once"; `test/folder_bar_render.test.js` "a change of active space asks the scroll handle for its entry".
- 9 Divider sets 200–600 px; `layout.toggle:sidebar` hides and shows → `test/landscape_layout.test.js` "the bar is 320 px, from 200 to 600"; check: sandbox `herdr-app do layout.toggle '{"id":"sidebar"}'` twice with `herdr-app shot`, divider drag by Etienne's hand.
- 10 A space header dropped on a folder band files it; the whole target row lights up → `test/folder_bar_render.test.js` "dropping a header on a band in the stack files the space"; drop rules already proven by `test/folder_bar_bar.test.js`; check: Etienne's hand check in the sandbox.
- 11 No spaces and no folders: only "New space"; an empty folder is a strip and does not peek → `test/folder_bar_render.test.js` "with no spaces and no folders the stack shows only New space" and "an empty folder in the stack does not peek".
- Decision "at 320 px agent rows keep their state word" → `test/folder_bar_render.test.js` "a 320 px stack keeps the state word" and "a 200 px stack drops it", both also at zoom 1.25.
- 12 Portrait does not change → the existing `test/folder_bar_render.test.js` and `test/layout.test.js`, unchanged and green.
- 13 An open folder starts where a folded one does, and its spaces sit indented under it → `test/folder_bar_render.test.js` "an open folder in the stack is a 34 px row with its icon and name where a folder strip has them" and "a folder's cells in the stack sit indented behind a rule, and its last cell keeps a gap under it"; `test/folder_bar_stack.test.js` "stackEntries marks the last entry of an open folder's group, and a peeked run, as its end"; check: Etienne's hand check in the sandbox.
- 14 Resting on ▼ during a drag scrolls one cell every 300 ms until the pointer leaves or the drag ends → `test/folder_bar_render.test.js` "during a drag, resting on ▼ scrolls the stack one cell down until the drag ends" and "leaving ▼ and coming back within 300 ms keeps one scroll step per 300 ms"; check: Etienne's hand check in the sandbox.
- Invariant: child *i* of the scroll area is entry *i*, enforced by `stack` → `test/folder_bar_render.test.js` "the scroll area's children are the stack entries in order".
- Invariant: markers never depend on the offset or on the viewport they shrink, enforced by `edgesOf` → `test/folder_bar_stack.test.js` "overflow is the same at every offset" and "content between the bar height and the bar height less both markers overflows at every viewport".
- Invariant: a peeked folder is one entry, enforced by `stackEntries` → `test/folder_bar_stack.test.js` "a peeked folder's band and cells are one entry".
- Query count: not affected — no queries.

Unit tests per changed file:

- `mods/folder-bar/stack.mjs`: `stackEntries puts a folder band before its first cell`, `a peeked folder's band and cells are one entry`, `edgesOf counts the cells wholly above and below`, `a half-hidden cell is in view`, `an entry not yet measured counts as in view`, `overflow is the same at every offset`, `content between the bar height and the bar height less both markers overflows at every viewport`, `▲ steps to the nearest wholly hidden cell above, ▼ to the nearest below`, `a hidden first cell of a band steps to its band`, `a run's cells count as one`, `follow targets a new active space once`, `follow never targets a peek`, `no target for an unchanged key`, `markerOf shows blocked over working`, `markerOf shows no glyph for idle cells`.
- `mods/folder-bar/main.js`: the render tests named above.
- `layouts/landscape.json`: the `test/landscape_layout.test.js` tests named above.

Test setup: `test/sandbox.js` snapshots and agents, `fakeStorage`, the render harness in `test/folder_bar_render.test.js` with `shared("layout")` set and `settings().zoom` settable; a fake `ScrollHandle` in `test/stubs/gpui-base.js` with a settable offset, viewport and content size and a record of `scroll_to_item` and `release` calls; heights fed through the recorded `on_size_change` handlers; `test/stubs/chain.js` recording every chained call.

Live checks: a sandbox home (`HERDR_APP_HOME` under the scratchpad, short `HC_SESSION`), the shared folders file backed up and its checksum compared before and after, sandbox windows stopped by pid, Etienne asked to stop the sandbox core.

---
Domain skills applied: software-design, glossary, diagrams.

## Critique

### Round 1 (Claude)

- Following an opened peek scrolls its header away from the pointer, against "nothing jumps under the pointer" and AC 6 → fixed (`createFollow` follows only the active space; a peek never scrolls; tests "follow never targets a peek" and "a peek in the stack writes nothing and asks for no scroll")
- The markers can loop: `overflow` against the viewport, which the markers shrink; the summed heights leave out the New space row and padding → fixed (`edgesOf` compares `content_size` with the bar's own height; unit test for content between the bar height and the bar height less both markers)
- Zoom is settled by the scroll docs and `planColumns`, yet left to a live check → fixed (the Design states that `on_size_change` sizes are divided by zoom; render tests at zoom 1.25; the live check only confirms)
- The markers go stale after a scroll that is not a wheel event → fixed (`settle` runs after every `scroll_to_item`, from every entry's `on_size_change`, on mouse up, and from the scroll area's `on_hover` as a fallback; nothing calls `cx.notify` directly)
- `ScrollHandle` lifecycle: created in `init` per the docs, never released, and the invariant "portrait creates no stack state" cannot hold → fixed (`init` always creates it, `close` releases it, the invariant now reads "draws no stack element", the stub exports `ScrollHandle.new`)
- The test stub records no sizes, so the 34 px, scroll-area and drop-line proofs cannot pass → fixed (`test/stubs/chain.js` records every chained call; added to Files that change)
- AC 11 "with no spaces, only New space" is wrong when folders exist → fixed (AC 11 and its proof say "no spaces and no folders")
- The 320 px state word depends on a width nobody computes → fixed (the stack column is `w_full`; the state word follows the bar's width divided by zoom; tests at 320 and 200 px, also at zoom 1.25)
- Glossary collisions: Entry with Folder's "one entry of a machine's list", Stack with herdr-app's `stack` node, Column's "290 px or wider" → fixed (Folder now says "one item"; the Stack entry notes it is not herdr-app's `stack` node; Column added to the changed terms; the names Stack and Entry stay, because Etienne agreed them at the design gate)
- The ▲ click target can be a band whose cell is still partly in view, so the click seems to do nothing → fixed (`up` and `down` name the nearest wholly hidden cell's entry, or its band's entry when it is the band's first cell; a run counts as one; AC 7 and the unit tests follow)
- The chevron SVGs need a licence line, and ▲ ▼ do not need assets → fixed (the markers are text glyphs; no new asset)
- `test/folder_bar.test.js` requires main.js's first three lines → fixed (the new header text goes after the third line, stated in Files that change)
- Proof gaps for AC 5 (folder fold, the other way round, a new copy) and AC 10 (the stack's own `dropOn` wiring) → fixed (four render tests added to the Proof)
- main.js grows to about 750 lines; put the stack drawing in its own module → dismissed: Etienne chose "flag in main.js plus a pure `stack.mjs`" at the design gate, with every stack decision already in `stack.mjs`; moving the drawing out changes an agreed decision and is for Etienne to raise
- At 200 px a strip row leaves little room for the name → fixed (the name gets `flex_1.min_w 0` and truncates; portrait's order stays as agreed; listed in Risks with a hand check at 200 px)
- Smaller points: the repository test rename, `heights` never pruned, AC 9 names `cmd-b`, PR #2's state → fixed (the rename is in Files that change; `heights` keeps only current entry keys; AC 9 names `layout.toggle:sidebar`; PR #2 checked open on 2026-12-21, with the rule for delivery in Constraints)
