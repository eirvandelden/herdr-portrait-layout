# Plan: The folder bar — shared folders, folder strips, live sort and hover peek

Author: Etienne van Delden de la Haije. Status: accepted (2026-12-20). Type: feature. Delivery: autonomous. Codex: no.

## Problem

On the portrait monitor the bar shows `folder-bar` (Miguel Chitiva Diaz's `portrait-tree`, renamed): one column per space, in herdr's own space order. Etienne groups his spaces in the folders of `space-folders` (seven folders and 58 dragged spaces in `~/.config/herdr-space-folders.json`), but the bar does not show them. The portrait width holds only 3 or 4 open columns, so a space whose agent is blocked or done can sit off screen behind the ‹ › markers, and Etienne does not see that it needs him. In the landscape `right` layout he reads the space folders and the agents list for that; the portrait layout has room for neither.

A fold can also get lost at start: plan 1's live check saw it once in 10 restarts. `folded=[charlie]` in `data/folder-bar/store.json` was rewritten to `[]` about 8 s after start, while the space list was still loading.

## Proposed outcome

The bar shows Etienne's folders from the shared file. A folder is a group of its spaces' columns and strips under a folder band, and folds into one folder strip. A space outside any folder is a loose space and sorts as its own one-space group. The group that needs Etienne most sits at the far left: blocked, then done, then working, then idle. It moves there the moment an agent changes its status. Nothing unfolds because a status changes. Hovering a folded folder or space unfolds it in place for as long as the pointer stays on it; it keeps its place in the row, and nothing is written. Folds survive a restart, and portrait and landscape show the same folders folded the same way.

## Affected users and systems

- Etienne, on the portrait monitor, with spaces on this computer and on connected machines (VMs, remote cores).
- `mods/folder-bar` (`main.js`, `logic.mjs`) and its tests.
- The shared folders file `~/.config/herdr-space-folders.json` on each machine, and the shared value `space-folders` that the `space-folders` mod (Jankees van Woezik, MIT) reads and writes. Its folder menu and edit dialog open from the bar.
- `test/upstream/portrait-tree/`, `NOTICE`, `AGENTS.md`, `GLOSSARY.md`, `CHANGELOG.md`.

## Constraints

- herdr-app mods run in QuickJS. They import only `herdr`, `gpui-kit`, `gpui-base`, the built-in `fs/promises`, and `./` files inside their own folder (folder links). `test/repository.test.js` enforces this.
- The shared file and the shared value keep exactly the format `space-folders` writes: per machine `{ list: [{ id, name, color, icon, path, match, folded }], of: { spaceId: folderId }, at }`. `folder-bar` adds no key. A write sets a new `at` and goes through a temporary file and `mv`, as `space-folders/folders.js` `saveFolders` does; a newer `at` wins on read.
- `space-folders` may run at the same time (landscape before plan 4). Within one herdr-app both mods share one `shared("space-folders")` value; across processes the newer `at` wins, as between two `space-folders` copies today.
- Copied code keeps its licence. `main.js` and `logic.mjs` keep the Apache-2.0 header that names Miguel's commit 8d64419; code taken from `space-folders` (path rules, `folderOf`) keeps its MIT notice. New files are MIT. `NOTICE` names every copied file.
- No new dependency, system tool, migration or deploy file is approved. Any of them stops the delivery and asks.
- A mod's stored folds belong to its name: `folder-bar` keeps its name.
- Live checks run in a sandbox home (`HERDR_APP_HOME`, short path, `HC_SESSION=<short>`) with `herdr-app do`, `herdr-app shot` and hand-edited state. herdr-app has no click, drag or key command. Never touch Etienne's own window or the `default` core. `exec` runs with the user's real environment, so the sandbox may read and write Etienne's real `~/.config/herdr-space-folders.json`: before any live check that writes, prove read-only which `$HOME` the sandbox's `exec` sees; if it is the real home, back the file up, restore it afterwards and compare checksums, or stop and ask.
- If PR #2 (release on merge) merges first, this change adds a `changelog.d/` fragment instead of a `CHANGELOG.md` section.

## In scope

- Read the folders of this computer and of every connected machine from the shared file, refresh them, and write folder folds, drags and folder order back in the same format.
- Group spaces by `folderOf` (dragged place first, else the deepest path rule). Loose spaces are one-space groups.
- Folder band over an open folder's columns and strips: icon, name, colour rule, fold button. Right-click opens `space-folders`' folder menu; the edit dialog comes from there.
- Folder strip (34 px) for a folded folder: icon in its colour, one mark per agent most urgent first (6 at most, then +N), the name down the spine. An empty folder shows as a strip.
- Live sort: groups by their most urgent agent (blocked, done, working, idle), spaces inside a folder by the same rule; ties keep the base order — folders in the shared file's list order, then loose spaces in herdr's space order; inside a folder, herdr's space order.
- Drag: a space header dropped on a folder band, or on a space in a folder, goes into that folder; dropped on a loose space it leaves its folder; dropped on a space in the same group, or a loose space on a loose space of the same machine, it reorders (`space.move`). A folder band dropped on another band reorders the folders.
- Focus opening: when the active space or the focused agent is inside a folded folder or folded space, it opens until focus moves elsewhere, then folds back. The shared file is not written for this.
- Peek: hovering a folded folder or folded space unfolds it at once in place: a folder shows its band over its columns and space strips, a space shows its column, and the cells to its right shift. The peeked group keeps the index it had when the peek opened while the live sort orders the other groups, and its space order stays frozen. When the bar is windowed, the run shifts as little as needed to show the whole unfolded cell. It folds back 400 ms after the pointer leaves the unfolded cell; the pointer on another folded strip switches the peek to it. Its fold control unfolds it for good; a click elsewhere in it works as in an open column. An empty folder does not peek. Nothing is written.
- "New space here" in `space-folders`' folder menu: the bar files the new space in that folder, as `space-folders`' own list does with the `space-folders.new` marker.
- Space folds stay in `folder-bar`'s own storage, and a fold survives a restart while the spaces are still loading (the plan-1 bug). Stored space folds are never pruned.
- ESLint covers `folder-bar`'s new modules and its rewritten `main.js`; it keeps skipping the clones (`tabs-bottom`, `pane-header`) and the kept copy `logic.mjs`.
- `folder-bar` becomes the repository's own code: the upstream fixture and the byte-compare clone test go; the Apache header and `NOTICE` keep the provenance.
- Docs: `AGENTS.md`, `GLOSSARY.md` (new terms), `NOTICE`, `CHANGELOG.md` (0.2.0) or a `changelog.d/` fragment.

## Out of scope

- The `landscape` layout, the bar at the right and the switch key (plan 3).
- Installing through `packages.conf`, retiring `right`, `herdr-right-sidebar-layout` and the agents list, and the pane direction (plan 4).
- Creating and editing folders in the bar itself: the `space-folders` folder menu and dialog do it.
- `space-folders`' machine filter, and a folder on this computer that takes in another machine (`machineFolder`).
- A "needs you" area, counter, bell or waiting list; unfolding on a status change; freezing the order under the pointer.
- Scrolling the ‹ › run back to the left when a group becomes urgent: the left marker shows the urgent mark, as today.
- Changes to the `space-folders` mod itself.
- Miguel's `bar-strip`, `attention-picker`, `nvim-float`, `portrait-viewer`, `portrait-files`, `portrait-changes`, installer, docs site and release tooling.

## Acceptance criteria

Each example uses a sandbox home with folders `Work` (rule `~/work`) and `Home` (rule `~/home`) and spaces `api`, `web` (in `~/work`), `nas` (in `~/home`) and `scratch` (in `/tmp`), in that herdr order.

- **Folders show.** The bar shows a `Work` band over the columns of `api` and `web`, a `Home` band over `nas`, then `scratch` on its own. The landscape sidebar (`space-folders`) shows the same groups.
- **Folder fold is shared.** Folding `Work` in the bar sets `folded: true` for `Work` in `~/.config/herdr-space-folders.json`, and `space-folders` shows `Work` folded. Folding it in `space-folders` folds the strip in the bar.
- **Folded folder strip.** Folded `Work` with one blocked and one working agent shows a 34 px strip with the folder icon, a blocked mark above a working mark, and "Work" down the spine.
- **Live sort of groups.** With every agent idle, the order is `Work`, `Home`, `scratch`. When the agent in `scratch` turns blocked, `scratch` moves to the far left at once; when it turns idle again, it moves back after `Home`.
- **Done before working.** An agent in `nas` that is done puts `Home` left of `Work` whose agent is working.
- **Sort inside a folder.** When `web`'s agent turns blocked, `web` moves left of `api` inside the `Work` band.
- **Stable ties.** With `api` and `web` both working, they keep herdr's order: `api`, then `web`.
- **No unfold on status.** Folded `Home` stays a strip when its agent turns blocked; it moves left, still folded.
- **Focus opens until it leaves.** With `Work` folded, `agent.next` onto `web`'s agent opens `Work` and `web`; moving focus to `nas` folds `Work` again. The shared file still says `folded: true` throughout.
- **Peek.** With the pointer on the folded `Work` strip, `Work` unfolds in place: its band over the `api` and `web` columns stands where the strip was, and `nas` and `scratch` shift right. 400 ms after the pointer leaves `Work`'s band and columns, it folds back into the strip. The shared file still says `folded: true` and `folder-bar`'s storage is unchanged.
- **Peek stays put.** While the hover holds `Work` unfolded at the far left, `scratch` turns blocked; `Work` stays at the far left where it opened, and `scratch` moves left of `Home`.
- **Peek a folded space.** Hovering the folded `nas` strip unfolds the `nas` column in place under the `Home` band, and `scratch` shifts right; it folds back 400 ms after the pointer leaves the column.
- **Peek holds the strip's slot.** The unfolded `Work` starts where the `Work` strip was, and its band's fold control shows the unfold glyph; clicking it unfolds `Work` for good (`folded: false` in the shared file). For a hovered `nas`, the unfold control in its header unfolds it for good in `folder-bar`'s storage.
- **Wide peek.** With idle agents in `nas` and `scratch`, the folded `Work` strip sits right of their columns on a 700 px bar that holds two columns. Hovering `Work` shifts the run so the `api` and `web` columns show whole, with a ‹ marker for `nas` and `scratch`. A folder wider than the bar shows from its band's left edge, with a › marker for the rest.
- **Drag into a folder.** Dropping the header of `scratch` on the `Home` band puts `scratch` in `Home`: `of["<scratch id>"] = "<Home id>"` in the shared file, and the sidebar shows it there too. Dropping it on the `api` header puts it in `Work`.
- **Drag out of a folder.** Dropping the header of `web` on the loose `scratch` header takes `web` out of `Work` (`of["<web id>"] = ""`).
- **Reorder loose spaces.** Dropping the header of a loose space `tmp2` on the loose `scratch` header moves `tmp2` next to `scratch` in herdr's order (`space.move`).
- **Reorder folders.** Dropping the `Home` band on the `Work` band puts `Home` first in the shared file's list; with equal status the bar shows `Home` before `Work`.
- **Empty folder.** A new folder `Games` with no spaces shows as an empty folder strip and takes a dropped space.
- **Folder menu.** Right-clicking the `Work` band opens `space-folders`' folder menu; "Edit folder…" there opens its edit dialog.
- **New space here.** "New space here" in `Home`'s folder menu makes a space that the bar files in `Home` (`of["<new id>"] = "<Home id>"`), also when no rule of `Home` matches its folder.
- **Remote machine.** A space on a connected machine `vm-a` whose own shared file puts it in folder `Lab` shows under a `Lab` band; a space of a machine whose file is missing shows as a loose space.
- **Shared file missing or broken.** With no `~/.config/herdr-space-folders.json`, or one that does not parse, every space shows as a loose space and the bar works as before; nothing is written until Etienne folds, drags or reorders.
- **Peek order is frozen.** While the hover holds `Work` unfolded with `api` left of `web`, `web`'s agent turns blocked; `api` stays left of `web`. Once `Work` folds back, its strip marks show `web`'s agent first, and the next unfold of `Work` shows `web` first.
- **Folded at start stays folded.** `Work` is folded and the active space is `web` when herdr-app starts; `Work` stays a strip until focus moves after start.
- **Fold survives a loading restart.** `folded=[charlie]` in `folder-bar`'s storage stays `[charlie]` when herdr-app starts and lists `alpha` and `bravo` before `charlie`, and after the next start it is still `[charlie]` (the plan-1 bug; the regression test fails before the fix).
- **Checks.** `npm test` and `npm run lint` pass, and the lint covers `folder-bar`'s new modules; `herdr-app check` passes for `folder-bar` through a folder link; `NOTICE` names every copied file.

## Decisions

From the brainstorm, agreed before plan 1:

- The split, in shipping order: (1) repository and `portrait` layout (done, 0a03034); (2) this plan; (3) the `landscape` layout with the bar at the right and the switch key; (4) dotfiles — each step is usable on its own.
- One bar replaces both the agents list and the space folders — Etienne uses both today and wants them in one place.
- Base the bar on `folder-bar` — it already merges the agents list into the space list.
- Both folders and spaces are foldable strips — the portrait width holds only 3 or 4 open columns.
- Folders sort by their most urgent agent: blocked, done, working, idle ("working agents can go before idle agents") — "having whatever needs me at the left is an idea i like very much".
- The sort happens "the moment the agent updates its status" — live, not frozen while the pointer is in the bar.
- "spaces inside a folder sort by the same rule, perhaps we will disable this later" — the left of an open folder also shows what needs him.
- Items with the same status keep their dragged order (stable sort) — proposed by Claude, not objected to.
- "spaces outside of a folder sort as if they are in a folder" (option A) — a lone blocked space still reaches the far left.
- A folded folder or space never unfolds because its status changes: "unfold when it has focus, or when i hover over a folder in the bar" — widths change only when Etienne acts.
- Hover unfolds a folded folder "as a peek over the bar", which folds back a moment after the pointer leaves — the rest of the bar never moves.
- A peek "stay[s] put" where it opened until the pointer leaves, even when the live sort moves its strip — nothing under the cursor moves.
- "no extra area": no "needs you" area, counter, bell or waiting list — the left edge is the "needs you" area; herdr sounds cover looking away; "i dont like when content jumps".
- "share the file and folds": the bar shares `~/.config/herdr-space-folders.json` with `space-folders` — portrait and landscape show the same groups, folded the same way; folders are made and edited with the space-folders dialog.

From this interview:

- Deliver autonomously without Codex — fewer tokens; a fresh Claude critiques the plan and Claude alone reviews the code (the trade-off as offered; no further reason given).
- No permission is pre-approved: no new dependency, system tool, migration or deploy file — none is needed.
- `folder-bar` becomes the repository's own code: drop the upstream fixture and the byte-compare test, keep the Apache header and `NOTICE` — an edit list for a rewrite of this size proves nothing.
- A folded folder is a 34 px folder spine strip: icon in its colour, one mark per agent most urgent first (6, then +N), name down the spine — the same look as a folded space, so the left edge reads the same.
- An open folder has a 24 px folder band over its columns: icon, name, colour rule, fold button — clear grouping.
- Space folds stay in `folder-bar`'s own storage — portrait and landscape share it because both show the same mod, and the shared file keeps the format `space-folders` knows.
- A folded folder that takes focus opens until focus leaves, and the shared file is not written — matches `folder-bar`'s space behaviour today; the landscape sidebar does not change.
- Drag spaces between folders in plan 2 — the bar alone can sort spaces into folders before plan 4 retires the sidebar.
- Read each connected machine's own folders file — the same groups as the landscape sidebar.
- The peek folds back 400 ms after the pointer leaves — forgiving for a pointer that slips out, quick enough not to block the bar.
- Folded spaces peek too — one rule for every strip.
- Ties keep the `space-folders` order: folders in list order, then loose spaces in herdr's order; a folder band dragged onto another reorders folders — portrait shows the groups in the landscape sidebar's order.
- An empty folder shows as a strip — a new folder is visible at once and takes a dragged space.
- Build design B (deep modules) with design C's state rules — most behaviour proven by node tests, and both fold-loss paths closed.
- Freeze the order inside a peek until it closes — nothing under the cursor moves; the bar outside the peek still sorts live.
- The peek layer is the riskiest part — the live check proves first that an absolute layer inside the bar takes hover and clicks over the columns under it.

From the plan critique (round 1):

- Keep the peek opening at once on hover, with no dwell — no reason given.
- A folder wider than the bar is windowed inside its peek like the bar: whole columns, most urgent first, ‹ › markers and the wheel — one way to move through spaces, in the bar and in a peek.
- The bar files a space made with "New space here", as `space-folders` does — "New space here" works the same in portrait and landscape.

From the hand check (2026-12-21):

- Peek by unfolding in place while hovered, folding back 400 ms after the pointer leaves — the layer inside the bar let hover and clicks through to the cells beneath; Etienne: "peeking works better by temporarily unfolding and folding back". This replaces "as a peek over the bar" and "the rest of the bar never moves" for the peek.
- Accept the gap for "Folder fold is shared" and "New space here": both rest on their node tests, with no live check — each writes Etienne's real `~/.config/herdr-space-folders.json`, and the second hand check showed no write to it; Etienne chose to check them later in the real window.

## Open questions

None.

## Design

### Domain terms

Existing: **bar**. **Upstream fixture** leaves the glossary with the fixture; **clone recipe** stays for `tabs-bottom` and `pane-header`. New, for `GLOSSARY.md`:

- **Shared folders** — each machine's `{ list, of, at }` in `~/.config/herdr-space-folders.json`, mirrored in the app-wide shared value `space-folders` (key `""` is this computer). `space-folders` reads and writes the same. Avoid: config, folder store.
- **Folder** — one entry of a machine's `list`.
- **Group** — a folder with its spaces, or one loose space. The live sort moves groups.
- **Loose space** — a space that `folderOf` puts in no folder.
- **Column** — an open space, 290 px or wider.
- **Space strip** — a folded space, 34 px, like a book spine.
- **Folder band** — the 24 px row over an open folder's columns and space strips: icon, name, colour rule, fold button. Avoid: folder header, title bar.
- **Folder strip** — a folded or empty folder, 34 px: icon, agent marks, name down the spine.
- **Cell** — one slot of the bar's row: a column, a space strip or a folder strip. `planColumns` windows cells.
- **Rank** — how urgent: blocked 4, done 3, working 2, idle 1; a space without agents and an empty folder rank 0. A group ranks as its most urgent space.
- **Live sort** — groups by rank, high to low, and spaces inside a folder the same way; ties keep the base order.
- **Base order** — per machine (this computer first, then by name), its folders in `list` order, then its loose spaces in herdr's space order; inside a folder, herdr's space order.
- **Space fold** — Etienne's fold of a space, in `folder-bar`'s storage. **Folder fold** — a folder's `folded` in the shared folders.
- **Focus opening** — a folded group or space shown open because focus moved into it; in memory only.
- **Peek** — a hovered folded cell unfolded in place in the bar, its slot and its space order kept, folded back 400 ms after the pointer leaves; nothing is written. Avoid: popup, overlay, preview.
- **Arrangement** — what the bar model returns for one render: the cells in live-sort order, the groups and columns by key, and the agent order.

### Diagrams

Before (today):

```mermaid
classDiagram
  class PortraitTree {
    folded Set, peeked Set, changed map
    track(list, now)
    reveal(list, sp, machines) writes folded+peeked
    fold(id, cx)
    header() tabRow() agentRow() paneRow() strip() marker()
    render(cx)
  }
  class logic_mjs {
    pruneSpaceIds() planColumns() createSpineStore()
    safeStorage() readJson() writeJson() tabRows() wheelStream()
  }
  PortraitTree ..> logic_mjs
  PortraitTree ..> herdr : spaces agents panes run setAgentOrder
```

After:

```mermaid
classDiagram
  class FolderBarView { main.js: draws, forwards events }
  class Bar { view() toggle() drop() refresh() adopt() }
  class Peek { hover() hoverOpen() shown() wakeIn() close() }
  class SharedFolders { of() refresh() toggle() reorder() place() }
  class SpaceFolds { has() toggle() }
  class Layout { arrange() forget() peekRegion() }
  class FolderRules { folderOf() toggled() reordered() placed() parsed() }
  class Host { run exec shared setShared }
  FolderBarView --> Bar : asks for the arrangement
  FolderBarView --> Peek : forwards hovers
  Bar --> SharedFolders
  Bar --> SpaceFolds
  Bar --> Layout
  Bar --> Host : run space.move
  SharedFolders --> FolderRules
  SharedFolders --> Host : exec shared setShared
  Layout --> FolderRules : folderOf
```

```mermaid
sequenceDiagram
  participant V as FolderBarView
  participant B as Bar
  participant L as Layout
  participant S as SharedFolders
  V->>B: view(snapshot)
  B->>L: arrange(snapshot, S.of, folds.has)
  L-->>B: Arrangement
  B-->>V: Arrangement
  V->>V: setAgentOrder, planColumns over cells, draw bands, strips and the cell a hover unfolded
  Note over V,B: render writes nothing
  V->>B: toggle(key) on a click
  B->>S: toggle(machine, folderId)
  S->>S: setShared (no await before it), at = max(now, base.at + 1)
  S->>S: exec printf > FILE.tmp.$$ && mv, on that machine
```

Fold state of a folder or space:

```mermaid
stateDiagram-v2
  [*] --> Open : stored open
  [*] --> Folded : stored folded (stays folded at start)
  Open --> Folded : fold button / write
  Folded --> Open : strip click / write
  Folded --> FocusOpened : focus moves in / no write
  FocusOpened --> Folded : focus moves out, or fold button / no write
  Open --> Folded : newer shared copy read (other writer)
  Folded --> Open : newer shared copy read (other writer)
```

Peek:

```mermaid
stateDiagram-v2
  [*] --> Closed
  Closed --> Unfolded : pointer on a folded strip / unfold in place, group index and space order fixed
  Unfolded --> Unfolded : live sort moves the other groups / index and order kept
  Unfolded --> Unfolded : pointer on another folded strip / that one unfolds, this one folds back
  Unfolded --> Leaving : pointer off the strip and the unfolded cell / fold back at now + 400
  Leaving --> Unfolded : pointer back on the unfolded cell
  Leaving --> Closed : 400 ms passed / fold back
  Unfolded --> Closed : its fold control unfolds it for good / write
```

### Signatures

JavaScript, so JSDoc type comments stand in for RBS. Shared typedefs live in `bar.mjs`: `Status`, `Folder`, `FolderData = { list, of, at }`, `Snapshot = { spaces, agents, panes, machines }`, `Column`, `Group`, `Cell = { key, shape: "column"|"strip", width, band, item, active }`, `Arrangement = { cells, items, agentOrder }`, `Host = { run, exec, shared, setShared }`.

`mods/folder-bar/folder-rules.mjs` — applies `space-folders`' folder rules to folder data. Copied from `space-folders/folders.js` (MIT, Jankees van Woezik), pure; `rule`, `reach`, `placeOf`, `localId` stay private, `rule` caches compiled patterns.

```js
/** @type {(space: SpaceInfo, data: FolderData, panes: PaneInfo[]) => string|null} */ export function folderOf
/** @type {(data: FolderData, folderId: string) => FolderData} */ export function toggled        // same object when unknown
/** @type {(data: FolderData, from: string, to: string) => FolderData} */ export function reordered
/** @type {(data: FolderData, space: SpaceInfo, folderId: string|null, panes: PaneInfo[]) => FolderData} */ export function placed // dropSpace's rule, no IO
/** @type {(text: string) => FolderData|null} */ export function parsed                          // null when missing or broken
```

`mods/folder-bar/shared-folders.mjs` — keeps each machine's shared folders in the `space-folders` format.

```js
/** @type {(host: { exec, shared, setShared, now?: () => number }) => SharedFolders} */ export function createSharedFolders
/** @type {(machine: string|null) => FolderData} */ of           // { list: [], of: {}, at: 0 } when none
/** @type {(machines: (string|null)[]) => Promise<boolean>} */ refresh  // true when a machine got a newer copy
/** @type {(machine: string|null, folderId: string) => void} */ toggle
/** @type {(machine: string|null, from: string, to: string) => void} */ reorder
/** @type {(space: SpaceInfo, folderId: string|null, panes: PaneInfo[]) => void} */ place
```

`SharedFolders` remembers per machine whether its file was read this session (parsed, or missing and so empty). One private `save(machine, data)`: runs only when the edit returned a new object and that machine's read succeeded this session (a persisted entry from an earlier session is not enough); sets `at = max(now, base.at + 1)`; `setShared` only that machine's key with no `await` between the read and the set; then `exec("sh", ["-c", 'F="$HOME/.config/herdr-space-folders.json"; mkdir -p "$HOME/.config" && printf "%s\n" "$1" > "$F.tmp.$$" && mv "$F.tmp.$$" "$F"', "sh", json], { on: machine })`. The tests assert these exact arguments.

`mods/folder-bar/space-folds.mjs` — remembers which spaces Etienne folded.

```js
/** @type {(storage: Storage) => SpaceFolds} */ export function createSpaceFolds
/** @type {(spaceId: string) => boolean} */ has
/** @type {(spaceId: string) => void} */ toggle   // writes folded; never prunes
```

At load the legacy `peeked` key is read into the folds (plan 1 focus-opened spaces were folded before); the next `toggle` writes `folded` and clears `peeked`. Stored space folds are never pruned: a stale id is harmless, and any prune can race a loading space list.

`mods/folder-bar/layout.mjs` — lays out the bar's cells in live-sort order.

```js
/** @type {() => Layout} */ export function createLayout
/** @type {(input: Snapshot & { folders: (machine: string|null) => FolderData, spaceFolded: (id: string) => boolean, frozen?: Frozen }) => Arrangement} */ arrange
/** @type {(key: string) => boolean} */ forget                    // ends a focus opening
/** @type {(cells: Cell[]) => { band: Group|null, cells: Cell[] }[]} */ export function bandRuns
/** @type {(arrangement: Arrangement, key: string) => Frozen|null} */ export function peekRegion   // Frozen = { key, order, index, empty? }
```

`arrange` keeps the focus memory in itself. The baseline is the first non-null active space id and the first non-null focused agent's address, each taken once its machine reports `ready`; a later change opens the folded items that hold the focused space, and an item that no longer holds it leaves the opening. `frozen` is the peek: `arrange` unfolds that folded cell in place (its cells carry `peeked`), puts its group at `index` among the live-sorted groups and keeps the group's space `order`. `peekRegion` reads key, order and index from the arrangement the peek opens on; `empty` marks a folder without spaces. `agentOrder` lists the agents of cells shown open in bar order, then the agents of cells shown folded in bar order (`setAgentOrder` puts unlisted agents last in model order, so folded agents cannot be skipped; listing them keeps navigation in bar order everywhere). A hover-unfolded cell counts as folded in `agentOrder`: the peek is temporary and `agent.next` stays where it was.

`mods/folder-bar/peek.mjs` — tracks which folded cell a hover unfolds in place, and when it folds back.

```js
/** @type {(options?: { delay?: number }) => Peek} */ export function createPeek    // delay 400
/** @type {(region: Frozen, on: boolean, now: number) => void} */ hover            // the pointer on or off a folded strip
/** @type {(key: string, on: boolean, now: number) => void} */ hoverOpen          // the pointer on or off the unfolded cell
/** @type {(now: number) => Frozen | null} */ shown
/** @type {(now: number) => number|null} */ wakeIn               // ms until the fold back, for cx.timer.after
/** @type {() => void} */ close                                  // its fold control unfolded it for good
```

The peek has no layer and no anchor: the folded cell unfolds in its own slot of the row, so the pointer that opened it stays over it. A folder's run, band included, and a space's column report the pointer through `hoverOpen`. Once the unfolded cell reports the pointer, the strip counts as left, because it is no longer drawn and cannot report the pointer leaving. A strip inside an unfolded folder belongs to that peek and never switches it. When the bar is windowed, a peek that opens moves the run as little as needed to show the whole unfolded cell, its left edge first when it is wider than the room: `planColumns`' follow, once for its last cell and once for its first (`FolderBar.showPeek`).

`mods/folder-bar/bar.mjs` — models what the bar shows and what Etienne's actions change.

```js
/** @type {(deps: { host: Host, storage: Storage, folders?: SharedFolders, folds?: SpaceFolds, layout?: Layout }) => Bar} */ export function createBar
/** @type {(snapshot: Snapshot, frozen?: Frozen) => Arrangement} */ view
/** @type {(key: string, listing: Snapshot) => void} */ toggle   // focus-opened: layout.forget; space: folds.toggle; folder: folders.toggle
/** @type {(dragged: string, target: string, panes: PaneInfo[]) => void} */ drop
/** @type {(machines: MachineInfo[]) => Promise<boolean>} */ refresh // this computer plus every machine with layout "ready"
/** @type {(spaces: SpaceInfo[], now: number) => void} */ adopt   // files a space made by "New space here", as space-folders' SpaceList.adopt
```

`adopt` runs from a 1 s timer while shared `space-folders.new` is set, never from render: the first new space on that machine goes in the folder (`place`), and the marker is cleared once a space came or it expired.

`drop` rules: a space on a folder band, folder strip or space in another folder goes in that folder (`place`); a space in a folder on a loose space leaves it (`place(…, null)`); a space on a space in the same group, or a loose space on a loose space of the same machine, reorders (`run("space.move", { id, index })`); a band on a band reorders folders; anything across machines does nothing.

`mods/folder-bar/main.js` (`FolderBar` View, was `PortraitTree`; the mod name stays `folder-bar`) — draws the arrangement and forwards events. `init` makes the `Bar` and `Peek`, refreshes once and every 30 s; `render` builds the snapshot, calls `bar.view`, `setAgentOrder(arrangement.agentOrder)`, `planColumns` over the cell widths, draws `bandRuns` with the cell a hover unfolded in place, and gives that cell's fold control the unfold glyph. Band right-click: `openOverlay({ mod: "space-folders", kind: "popup", width: 216, height: 180, props: { folderMenu: id, machine } })`. `track`, the spines, the wheel and the ‹ › markers stay. `reveal`, `fold`, `folded` and `peeked` leave `main.js`.

`mods/folder-bar/logic.mjs` — keeps its helpers and gains `cellWidths`; `pruneSpaceIds` and its tests go, because nothing prunes any more.

Not checked: JavaScript without a type checker; `herdr-app check` loads the mod through a folder link.

### Complexity

S spaces, A agents, P panes, F folders, R rules per folder, M ready machines, G groups (today S ≈ 60, F = 7, P ≈ 200).

- `Bar.view` per render: O(S·(F·R + P) + A + G log G + S log S), no IO, no write. Rule patterns compile once per process.
- Refresh at start and every 30 s: 1 + M `exec` reads, then one `setShared` per machine with a newer copy.
- A fold, drag or reorder of folders: one `setShared` and one `exec`. A space fold: one storage write. A same-group drop: one `run`.
- Peek: O(1) per event; each leave sets one `cx.timer.after`.

### Invariants

1. Render (`Bar.view`, `Layout.arrange`, `FolderBarView.render`) writes neither `folder-bar` storage, the shared value nor any file. Enforced: only `toggle`, `drop` and `refresh` reach a writer. Test: `folder_bar_bar.test.js` counts writes over a full render sequence.
2. A write holds exactly `{ list, of, at }` for one machine key, with `at` greater than the base's. Enforced in `SharedFolders.save`. Test: fake host.
3. A refresh never takes an equal or older `at`, and a missing or broken file never clears an entry. Enforced in `SharedFolders.refresh`. Test.
4. Nothing is written for a machine whose file was not read this session, even with a persisted entry. Enforced by the read flag in `save`. Test.
5. A stored space fold is dropped only by Etienne's own `SpaceFolds.toggle`, never by a listing. Enforced: `SpaceFolds` has no prune. Test: the fold-loss regression test.
6. Cells follow (−rank, base index), and inside a folder (−rank, herdr index), with an explicit index tie-break. Enforced in `Layout.arrange`. Test: the sort criteria.
7. A status change never changes whether a cell shows folded. Enforced: shown folded = stored fold and not focus-opened, no rank input. Test: "No unfold on status".
8. A focus opening is never stored, and what is folded at start stays folded until focus moves. Enforced in `Layout.arrange`'s baseline. Test.
9. A peek writes nothing and unfolds only its own cell, in place: its group keeps the index and the space order it had when the peek opened while its key stays the same, its agents stay folded in `agentOrder`, and it folds back 400 ms after the last region is left. Enforced: `Layout.arrange`'s `frozen`, `Peek.hover`/`hoverOpen`/`shown`; only `toggle`, `drop` and `refresh` reach a writer. Test: fake clock at 399 and 400 ms; layout and render tests.
10. A peek that opens is on screen: when the bar is windowed, the run shifts the least so the whole unfolded cell shows, its left edge first when it is wider than the room. Enforced in `FolderBar.showPeek` with `planColumns`' follow. Test: render test.
11. A drop never crosses machines. Enforced in `Bar.drop`. Test.
12. `agentOrder` follows the bar: agents of cells shown open in bar order, then agents of cells shown folded in bar order. Enforced in `Layout.arrange`. Test.
13. Code copied from `space-folders` lives only in `folder-rules.mjs` under its MIT notice. Enforced by `test/repository.test.js`.

### Alternatives

- **A — least change** (rejected): `PortraitTree` grows to about 640 lines, the old `peeked` key clashes with the peek, a drag keeps herdr indexes while the screen is sorted, and the focus-at-start fold loss stays open.
- **B — deep modules** (chosen, with C's state rules): six small modules, most behaviour proven in node; costs a mostly rewritten `main.js` and more files.
- **C — robust state** (rejected as a whole): a compare-and-swap shell write with one retry diverges from `space-folders`' write; it opens a focused folded group at start; most machinery. Its rules "render writes nothing", `at = max(now, base.at + 1)`, a temporary file per writer and no `await` between read and `setShared` are taken into B.

## Design decisions

Defaults chosen without asking, accepted at the read-back:

- Focus means the active space or the focused agent's space, as `reveal()` uses today.
- `agent.next` follows the bar's order: open cells first, then folded cells. (Changed after the critique: `setAgentOrder` cannot skip agents, it puts unlisted ones last in model order.)
- A space in a coloured folder takes the folder's colour for its badge, as in the `space-folders` sidebar.
- Folders refresh at start and every 30 s; after its own write the bar relies on the shared value (design C: no re-read). A missing or broken file counts as no folders.
- A click on a strip unfolds it for good: the folder's `folded` in the shared file, a space's fold in `folder-bar`'s storage.

Choices the interview left open:

- A folder's icon: text (an emoji) is drawn as text; an image source is drawn from the path `space-folders` stored in shared `space-folders.icons` (read only); otherwise `folder.svg`, copied from Herdr's `workspace-chrome` mod.
- A machine is ready when `machines()` reports `layout: "ready"`.
- `main.js` and `logic.mjs` keep their Apache-2.0 header; the header text says plan 2 rewrote `main.js`. `folder-rules.mjs` has the MIT notice of `space-folders`. Other new files are MIT under `LICENSE`.
- `test/repository.test.js` keeps naming every copied file in `NOTICE`; its copied-file list becomes an explicit list, because the new MIT files are not copies.
- `eslint.config.js` ignores `mods/tabs-bottom/**`, `mods/pane-header/**` and `mods/folder-bar/logic.mjs` instead of `mods/**`; the `AGENTS.md` gotcha follows. This widens linting; it never loosens a rule.

No conflict with `## Decisions`.

## Integration points

- herdr host: `spaces()`, `agents()`, `panes()`, `machines()`, `run("space.move" | "space.select" | "tab.select" | …)`, `exec(…, { on: machine })`, `shared`/`setShared("space-folders")`, `setAgentOrder`, `openOverlay`.
- `space-folders` mod: the shared value and file format, its folder menu and edit dialog overlays, shared `space-folders.icons`.
- herdr-app's mod loader: folder links, `./` imports, QuickJS.

## Files that change

- `mods/folder-bar/main.js` — rewritten render and event forwarding; header updated.
- `mods/folder-bar/logic.mjs` — gains `cellWidths`; loses `pruneSpaceIds`.
- New: `mods/folder-bar/folder-rules.mjs`, `shared-folders.mjs`, `space-folds.mjs`, `layout.mjs`, `peek.mjs`, `bar.mjs`, `folder.svg`.
- `test/folder_bar.test.js` — drop the byte-compare and fixture tests; keep the header test and the folder-link check.
- New tests: `test/folder_bar_rules.test.js`, `test/folder_bar_shared_folders.test.js`, `test/folder_bar_space_folds.test.js`, `test/folder_bar_layout.test.js`, `test/folder_bar_peek.test.js`, `test/folder_bar_bar.test.js`.
- `test/repository.test.js` — expected files, explicit copied-file list for `NOTICE`.
- `test/helpers.js` — drop `upstreamPath` once unused.
- `test/stubs/*.js` — add the exports `main.js` needs to load in node for the step-2 regression test.
- `eslint.config.js` — lint `folder-bar`'s own files.
- Removed: `test/upstream/portrait-tree/`.
- `NOTICE`, `AGENTS.md` (incl. the ESLint gotcha), `GLOSSARY.md`, `CHANGELOG.md` (0.2.0) and `package.json` version — or a `changelog.d/` fragment if PR #2 merged first.

## Order of work

1. Write the acceptance test `folder_bar_bar.test.js` "folders show" with the sandbox example through `createBar` and a fake host; run it; watch it fail (no `bar.mjs`).
2. Fold-loss bug, regression test first: add `test/folder_bar_space_folds.test.js` "a fold survives a restart while the spaces are still loading". It drives today's render path (`PortraitTree.init` and `reveal` with a fake `localStorage`, stubs extended as needed): a listing of `alpha` and `bravo` on a ready machine, then a fresh view over the same storage, must still hold `[charlie]`. Watch it fail. Fix: `reveal` stops pruning. Green. When step 8 replaces `reveal`, the same test drives `createBar().view()` and a fresh `createSpaceFolds` over the same storage.
3. Peek spike, before building the peek: in a sandbox home, a throwaway mod (never committed) with an absolute child over columns; check that it takes hover and clicks over the columns under it. Record the result as evidence. If it fails, stop and ask before any fallback.
4. `folder-rules.mjs` with its tests.
5. `shared-folders.mjs`: read flags, refresh, save; tests with a fake host.
6. `space-folds.mjs`: `has`, `toggle`, legacy `peeked`; tests.
7. `layout.mjs` and `anchorOf`: grouping, live sort, base order, focus baseline and opening, agent order, frozen order, `bandRuns`; tests per sort criterion.
8. `peek.mjs`: state and `peekBox`; fake-clock tests.
9. `bar.mjs`: `view`, `toggle`, `drop`, `refresh`, `adopt`; the remaining acceptance tests in `folder_bar_bar.test.js`.
10. `main.js`: draw bands, folder strips, the peek layer (strip slot, windowed content) and drag targets from the arrangement; remove `reveal`/`fold`; port the step-2 test.
11. `eslint.config.js` and the `AGENTS.md` gotcha; lint the new files clean.
12. Live checks in a sandbox home: first prove which `$HOME` `exec` sees and back up the shared file if it is the real one; link `space-folders` into the sandbox's `mods/`; then folders show, shared fold both ways, folder menu and dialog, "New space here", live sort, peek, wide peek, drag (through hand-edited state where no command exists), and a fold across 20 restarts (supporting evidence only; the unit test is the proof). Restore and checksum the shared file.
13. Remove the fixture and the compare test; update `repository.test.js`, `NOTICE`, `AGENTS.md`, `GLOSSARY.md`, `CHANGELOG.md`/fragment, `package.json`.
14. `npm test`, `npm run lint`, `herdr-app check`; self-review the diff.

## Risks

- **Peek moves the bar:** the peek opens at once, so crossing a folded strip unfolds it and shifts the cells to its right until the pointer has left it for 400 ms. Etienne chose this over a dwell, and over the layer, which let hover and clicks through to the cells beneath (hand check, 2026-12-21).
- **Peek hover events:** gpui-kit reports hover per element. The strip is no longer drawn once it unfolds, so the peek relies on the unfolded cell to report the pointer, through its hover and every pointer move in the window. A cell that moves away from the pointer (a switch to a strip right of a wider peek, a windowed shift) folds back 400 ms after the next move; under a pointer that stays still it stays open. When that move lands on another folded strip, the peek switches to it, and the bar can shift again. The inside test reads `local_position` and `bounds` of `on_window_mouse_move`, which only a hand check proves.
- **Live checks and the real file:** `exec` sees the real environment; step 12 guards Etienne's shared file.
- **Concurrent writers:** `space-folders` writes without checking `at`; two writes within milliseconds can still lose one. Accepted: the same as two `space-folders` copies today.
- **Drift from `space-folders`:** `folder-rules.mjs` is a copy; a later change there (a new rule syntax) is not followed. The tests pin today's behaviour.
- **Stale space-fold ids** stay in storage for good. Harmless.
- **Drag in a sorting bar:** a target can move between press and release; drop keys name spaces and folders, not positions, so a drop lands on what was under the pointer at release.
- **No click, drag or key command in herdr-app:** live checks use `herdr-app do` and hand-edited state; real drags are not exercised.

## Proof

- Folders show → `test/folder_bar_bar.test.js` "groups Work, Home and the loose scratch in base order"; live: sandbox shot.
- Folder fold is shared → `test/folder_bar_bar.test.js` "folding Work writes folded true for that machine only" and "a folder folded in the shared value shows as a folder strip"; live: not run, gap accepted by Etienne (Decisions, hand check).
- Folded folder strip → `test/folder_bar_layout.test.js` "a folded folder is one strip with its agents most urgent first" and `test/folder_bar_render.test.js` "a folded folder strip shows six marks most urgent first, then +N"; live: shot.
- Live sort of groups → `test/folder_bar_layout.test.js` "a blocked loose space moves to the far left and back".
- Done before working → `test/folder_bar_layout.test.js` "a done group sorts left of a working group".
- Sort inside a folder → `test/folder_bar_layout.test.js` "a blocked space moves left inside its folder".
- Stable ties → `test/folder_bar_layout.test.js` "equal ranks keep herdr's order".
- No unfold on status → `test/folder_bar_layout.test.js` "a folded group stays folded when its agent turns blocked".
- Focus opens until it leaves → `test/folder_bar_bar.test.js` "agent focus opens a folded folder until focus leaves, without a write".
- Peek → `test/folder_bar_render.test.js` "hovering a folded folder strip unfolds it in place, and it folds back 400 ms after the pointer leaves", `test/folder_bar_layout.test.js` "a peeked folder unfolds in place: its band over its columns, the cells to its right shift", `test/folder_bar_peek.test.js` "closes 400 ms after the last region is left" and "the unfolded cell replaces the strip, which is no longer drawn to report the pointer leaving", and `test/folder_bar_bar.test.js` "a peek unfolds only its own cell and writes nothing"; live: Etienne's hand check (herdr-app has no pointer command).
- Peek stays put → `test/folder_bar_layout.test.js` "a peeked group keeps the index it had when the peek opened while the live sort moves the others" and `test/folder_bar_peek.test.js` "keeps its order and index while its key stays".
- Peek a folded space → `test/folder_bar_layout.test.js` "a peeked space key yields its open column in place" and `test/folder_bar_render.test.js` "hovering a folded space strip unfolds its column in place".
- Peek holds the strip's slot → `test/folder_bar_layout.test.js` "a peeked folder unfolds in place: its band over its columns, the cells to its right shift", and `test/folder_bar_render.test.js` "the band's fold control of a hover-unfolded folder unfolds it for good" and "the header's fold control of a hover-unfolded space unfolds it for good".
- Wide peek → `test/folder_bar_render.test.js` "a peek at the right of a windowed bar shifts the run so the whole unfolded cell shows".
- Peek order is frozen → `test/folder_bar_layout.test.js` "a frozen order holds inside the peeked folder" and "a peeked space inside an open folder keeps its folder's space order".
- Peek switches and skips empty folders → `test/folder_bar_render.test.js` "moving straight onto another folded strip switches the peek to it", "a folded space strip inside a peeked folder leaves the peek on its folder" and "an empty folder strip unfolds nothing and leaves a shown peek as it is"; `test/folder_bar_peek.test.js` "an empty folder never opens a peek nor replaces a shown one"; `test/folder_bar_layout.test.js` "peekRegion marks an empty folder and knows no unknown key".
- Drag into a folder → `test/folder_bar_bar.test.js` "a space dropped on a band or a space in a folder goes in that folder".
- Drag out of a folder → `test/folder_bar_bar.test.js` "a space dropped on a loose space leaves its folder".
- Reorder folders → `test/folder_bar_bar.test.js` "a band dropped on a band reorders the folders".
- Reorder loose spaces → `test/folder_bar_bar.test.js` "a loose space dropped on a loose space of the same machine moves it".
- Empty folder → `test/folder_bar_layout.test.js` "an empty folder is a strip" and `test/folder_bar_bar.test.js` "an empty folder takes a dropped space".
- New space here → `test/folder_bar_bar.test.js` "adopt files the first new space in the marked folder and clears the marker"; live: not run, gap accepted by Etienne (Decisions, hand check).
- Folder menu → `test/folder_bar_render.test.js` "a right-click on a folder band opens the folder menu of space-folders" and "a right-click on a folder strip opens the folder menu of space-folders"; check: live, the menu and its "Edit folder…" dialog opened in the sandbox through the same `openOverlay` call the band uses (no right-click command exists), with a shot of each.
- A click on a strip unfolds it for good (design decision) → `test/folder_bar_render.test.js` "a click on a folded space strip unfolds it for good", "a click on a folded folder strip unfolds the folder in the shared value" and "a click on a folded space strip inside a peek unfolds that space and the peek stays".
- Remote machine → `test/folder_bar_shared_folders.test.js` "refresh reads this computer and every ready machine" and `test/folder_bar_layout.test.js` "a remote space sorts into its own machine's folders and a machine without a file is loose".
- Shared file missing or broken → `test/folder_bar_shared_folders.test.js` "a missing or broken file gives no folders and no write".
- Folded at start stays folded → `test/folder_bar_layout.test.js` "focus seen first at start opens nothing" and "a first render with no active space, then web active, opens nothing".
- Fold survives a loading restart → `test/folder_bar_space_folds.test.js` "a fold survives a restart while the spaces are still loading" (fails before the fix); supporting live evidence: 20 sandbox restarts.
- Checks → check: `npm test`, `npm run lint` (now covering `folder-bar`'s new files), `herdr-app check` through `test/folder_bar.test.js` "herdr-app loads it through a folder link", `test/repository.test.js`.
- Invariant 1, render writes nothing → `test/folder_bar_bar.test.js` "a render sequence writes nothing".
- Invariant 2, one key, newer `at` → `test/folder_bar_shared_folders.test.js` "a save writes only its machine with at above the base, through a temporary file".
- Invariant 4, no write without a read this session → `test/folder_bar_shared_folders.test.js` "a fold on a machine whose read failed writes nothing, even with a persisted entry".
- Invariant 3, refresh keeps newer → `test/folder_bar_shared_folders.test.js` "refresh ignores an equal or older at".
- Invariant 9, a peek writes nothing and keeps the agent order → `test/folder_bar_render.test.js` "a peek writes neither the shared folders nor the bar's storage" and `test/folder_bar_layout.test.js` "a hover-unfolded cell counts as folded in the agent order".
- Invariant 10, the unfolded cell on screen → `test/folder_bar_render.test.js` "a peek at the right of a windowed bar shifts the run so the whole unfolded cell shows".
- Invariant 11, same machine → `test/folder_bar_bar.test.js` "a drop across machines does nothing".
- Invariant 12, agent order → `test/folder_bar_layout.test.js` "agent order lists open cells first, then folded cells, in bar order".
- Invariant 13, MIT copy → `test/repository.test.js` "NOTICE names every copied file".

Per changed file, the unit tests expected:

- `folder-rules.mjs`: `folderOf` takes the dragged place first, the deepest rule next, `""` as out; `toggled`/`reordered`/`placed` return the same object when nothing changes; `parsed` refuses broken text.
- `shared-folders.mjs`: `of` defaults; `refresh` reads 1 + M machines and sets the read flags; `save` exact `exec` arguments, format, `at`, read-flag guard.
- `space-folds.mjs`: `has` reads legacy `peeked`; `toggle` writes `folded` and clears `peeked`.
- `layout.mjs`: rank, live sort, base order, focus opening, a peek unfolded in place with its index and frozen order, `peekRegion`, `bandRuns`.
- `peek.mjs`: hover, `hoverOpen`, leave, re-enter, timeout, new key, empty folder.
- `bar.mjs`: `view`, `toggle` per kind, `drop` per rule, `refresh`, `adopt`.
- `logic.mjs`: `cellWidths`.

Test setup: plain objects for spaces, agents, panes and machines; a fake host (`exec` records arguments and returns file text, `shared`/`setShared` over a map, `run` records calls); a fake storage counting writes; a fake clock. The sandbox example (`Work`, `Home`, `api`, `web`, `nas`, `scratch`) lives in one fixture helper.

---
Domain skills applied: software-design, glossary, diagrams (Mermaid), object-oriented-design (deep modules, Tell Don't Ask).

## Critique

### Round 1 (Claude, opus, fresh session)

- Live checks write Etienne's real shared folders file, because `exec` sees the real environment, and the sandbox lacks `space-folders` → fixed (Constraints and step 12: prove the `$HOME` read-only, back up, restore and checksum the file or stop and ask; link `space-folders` into the sandbox)
- A peek that opens at once blocks horizontal travel across the bar → dismissed: Etienne chose to keep the peek opening at once over a 300 ms dwell; recorded under Decisions and Risks
- The layer geometry is undefined; either reading breaks "nothing under the cursor moves" or the strip click → fixed (the layer starts at the strip's own slot and draws its head with the unfold control; new criterion "Peek holds the strip's slot" and tests)
- The fold-loss regression test cannot fail before the fix, `toggle` still prunes in the loading window, and 10 restarts cannot prove a 1-in-10 bug → fixed (step 2 drives today's render path, red before the fix; no prune anywhere; 20 restarts are supporting evidence only)
- The save guard "has an entry" does not enforce invariant 4, because the shared value persists → fixed (per-machine read flag for this session; invariant 4 and its test reworded)
- The write command can write a file named `~` → fixed (`F="$HOME/.config/herdr-space-folders.json"` inside the script; tests assert the exact `exec` arguments)
- `agent.next` cannot skip folded agents, because `setAgentOrder` puts unlisted agents last → fixed (agent order lists open cells, then folded cells, in bar order; design decision and invariant 12 reworded)
- The focus baseline at start is undefined while machines load → fixed (baseline at the first non-null value once its machine is ready; new layout test)
- The riskiest part, the peek layer, is proven last → fixed (step 3 is a throwaway sandbox spike before any peek code)
- The pointer-maths anchor is fragile → fixed (`anchorOf` computes it from the arrangement and `planColumns`, unit-tested)
- A peek of a folder wider than the bar is unspecified → fixed (Etienne chose to window the peek like the bar; new criterion "Wide peek" and test)
- The drag rules lose loose-on-loose reordering → fixed (new drop rule, criterion "Reorder loose spaces" and test)
- "New space here" does not file the new space in portrait → fixed (Etienne chose `Bar.adopt` from a 1 s timer, never from render; new criterion and test)
- The new modules go unlinted → fixed (`eslint.config.js` skips only the clones and `logic.mjs`; `AGENTS.md` gotcha; Checks criterion)
- Some Proof lines cannot prove their criterion → fixed (tests added for peek widths, empty-folder drop in the bar, folder fold from the shared value, and a peeked space's open column)

## Implementation notes

Where the build departs from the design above:

- `Bar.toggle(key)` takes no listing. `Bar.view` remembers its last arrangement, and `toggle` and `drop` read the items from it. `Layout.forget(key)` returns true when the key was a focus opening.
- `Arrangement` gains `peek`: the cells of the peeked key's content (a folder's spaces in the frozen order, or one open column), or null. `Cell.item` carries `agents`, `rank` and `groupKey`.
- The render test (`test/folder_bar_render.test.js`) renders `main.js` in node through chainable stubs (`test/stubs/chain.js`) and fires the handlers it registered. It replaces the "stubs extended" line of step 2 and covers a peek opened and closed.
- `Peek.close()` ends a peek at once. `FolderBar.fold` calls it only when the peeked cell itself unfolds; a click on a cell inside the peek keeps the peek open, as in an open column.
- Hover guard: gpui-kit documents no occlusion for `on_hover`, so a strip under the peek layer can still get hovers while the pointer is on the layer. `Peek.place(box)` records the box the layer draws from `peekBox`, and `Peek.hover` ignores, on and off, any other cell whose whole slot lies inside it; a cell outside it still switches the peek. A folded folder with no spaces (`empty`) never opens or replaces a peek. The window of a wide peek resets only when the peeked key changes.
- A strip takes a left press like a header: a press and release on it is its click, and a strip can be dragged onto a band or a space.
- `logic.mjs` gains `cellWidths(cells, plan)` next to `anchorOf`: the width of each shown cell, which the row, the bands, the peek and `anchorOf` share.
- `layout.mjs` exports `RANK` (status to rank); `main.js` uses it for the order of a strip's marks and the mark on the ‹ › markers.
- Step 3 (the peek spike) was not run as a spike; Etienne's hand checks replaced it and led to the in-place peek. Step 12 ran in a sandbox window with the real `HOME` and a checksum guard on the shared file: folders show, focus opening, folded at start and 20 restarts by script; the peek and the folder menu with its dialog by Etienne's hand. "Folder fold is shared" and "New space here" did not run live (gap accepted, see Decisions). Spine names do not draw in a sandbox under `/private/tmp`, because `fs/promises` writes only under `~/.config/herdr-app`.
- After Etienne's hand check (2026-12-21) the peek unfolds in place, and the layer is gone: `layer()`, the peek head and its unfold control, `peekBox`, `Peek.place` and its hover guard, `anchorOf`, `this.drawn`, `Arrangement.peek` and the wide-peek window. The notes above on `Arrangement.peek`, the hover guard and `anchorOf` describe the layer and no longer hold. `Cell` gains `peeked`, `bar.mjs` gains the `Frozen` typedef, `layout.mjs` gains `peekRegion`, `Peek` gains `hoverOpen`, and `FolderBar.showPeek` moves a windowed run onto a peek that opens.
- Fold-back by pointer tracking (review round 3): the unfolded cell, a folder's run or a space's column, gets `on_window_mouse_move` and `FolderBar.moveOpen` reports to `Peek.hoverOpen` whether the pointer is inside its box. Any report from the unfolded cell, on or off, counts the strip as left; a report off it starts the 400 ms fold-back, a report on it cancels it, and only a report starts it, never the clock alone, so a peek under a still pointer never folds and reopens in a loop. `agentOrderOf` takes the agents of each hover-unfolded cell, so a peeked folder's agents follow its frozen space order.
