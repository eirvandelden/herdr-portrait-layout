# Plan: Repository setup and the portrait layout with tabs at the bottom

Author: Etienne van Delden de la Haije. Status: accepted (2026-12-18). Type: feature. Delivery: autonomous. Codex: yes.

## Problem

On a portrait monitor the right sidebar of the `right` layout takes too much width, and the tabs sit at the top. herdr-app has no layout of Etienne's own for a tall, narrow screen.

## Proposed outcome

A `portrait` layout in the new repository `eirvandelden/herdr-portrait-layout`: the active tab's panes fill the top, plain tabs sit under them, and a bar at the bottom shows Miguel's `portrait-tree`, renamed `folder-bar` and otherwise unchanged. Plan 2 turns that bar into the folder bar.

## Affected users and systems

Etienne, on a portrait monitor in full screen. herdr-app layouts and mods. The new repository's tooling.

## Constraints

- Mods import only the host modules (`herdr`, `gpui-kit`, `gpui-base`), the documented built-in `fs/promises`, and `./<file>` paths that resolve inside their own mod folder. The installer links each mod folder (`space-folders` runs that way with seven local imports); the runtime is QuickJS.
- Copied code keeps its licence: `portrait-tree` (Apache-2.0, Copyright 2026 Miguel Chitiva Diaz), Herdr's `sheet-tabs`, `tabs` (window icons), `pane` and `sheet-pane` (`programInk`) (Apache-2.0). Tooling copied from `herdr-right-sidebar-layout` is Etienne's own MIT code, under the same `LICENSE`. Each copied `main.js` gets a header that marks it as a changed copy, and `NOTICE` names the files.
- The repository holds only what an installer links: `layouts/<name>.json` and `mods/*`.
- `herdr-right-sidebar-layout` stays installed until plan 4, and the install task links every `mods/*` folder into one `mods/` directory: a mod copied from it needs a new name.
- Tooling follows `herdr-right-sidebar-layout`: `AGENTS.md` with a `CLAUDE.md` link, `GLOSSARY.md`, `REVIEW.md`, lefthook with the dotfiles remote, ESLint, `node --test` with stubs for the host modules.
- Approved dev dependencies: `eslint` and `@eslint/js`, as in `herdr-right-sidebar-layout` (Etienne approved them for this plan). No other dependency, system tool or deploy file.

## In scope

- Repository tooling, as in `herdr-right-sidebar-layout`: `package.json` (ESLint, `node --test` with host-module stubs), `eslint.config.js`, `lefthook.yml` with the dotfiles remote and an `npm test` pre-push job, `.gitignore`, `AGENTS.md` and its `CLAUDE.md` link, `GLOSSARY.md`, `REVIEW.md`, `.claude/settings.json`, `LICENSE-APACHE`, `NOTICE`, `CHANGELOG.md`.
- `layouts/portrait.json`: a column of the sheet with the active tab's panes, the tab strip under it, and the bar (node `sidebar`, 240 px, resizable) at the bottom. No theme, no status line, no side panel.
- `tabs-bottom`, a tab-strip mod for the bottom: plain tabs whose own rounded corners sit at the bottom, without the feet that join a tab to the sheet.
- `pane-header`: the `pane-right` header under a new name.
- `folder-bar`: Miguel's `portrait-tree` under a new name, unchanged apart from its licence header and the asset paths the rename changes; `logic.mjs` stays a separate file.
- Tests: the layout against shipped `main.json` after its mirror edits, each copied mod against its source after its clone recipe, Miguel's `logic.mjs` tests ported to `folder-bar`, `herdr-app check` on every mod through a folder link, and the repository rules (imports, names, tracked files, `NOTICE`).

## Out of scope

- Folders, the live sort and the hover peek: plan 2.
- The right-bar layout and the switch key: plan 3.
- Installing through `packages.conf`, retiring `right`, and the pane direction: plan 4, in the dotfiles repository.
- Traffic lights and a drag strip: Etienne works in full screen.
- Miguel's `bar-strip`, `attention-picker`, `nvim-float`, `portrait-viewer`, `portrait-files`, `portrait-changes`, installer, docs site and release tooling.

## Acceptance criteria

- With `portrait` shown, the active tab's panes fill the top, the tab strip sits directly under them, and the bar sits at the bottom of the window; `herdr-app status` shows no errors.
- The active tab has rounded bottom corners and no feet; the other tabs show as plain tabs; clicking a tab shows it, and the strip's + opens the new-tab menu. With enough tabs to overflow on both sides, a "more" button on each side lists the tabs hidden there.
- With three spaces, one of them with a split tab and an agent, the bar shows `folder-bar` (Miguel's `portrait-tree`): a column per space with its tabs, panes and agents. When the bar is too narrow for every column, arrow markers scroll to the spaces off screen. A space folds into a strip, and stays folded after a restart.
- With fresh layout state, the bar starts 240 px high; dragging its top edge resizes it within 90 to 800 px, and herdr-app keeps the new height after a restart.
- `cmd-b` and `; shift-b` hide the bar and show it again.
- The window has no status line and no Files or Changes side panel.
- `herdr-app check` passes for every mod in `mods/`.
- `NOTICE` names every copied file and its source; each copied `main.js` starts with a header that marks it as a changed copy.
- `npm test` and `npm run lint` pass, and the lefthook pre-push job runs `npm test`.

## Decisions

- The work splits into four plans, in this order: (1) this one; (2) the folder bar; (3) the right-bar layout and the switch key; (4) dotfiles ("agreed") — each step is usable on its own.
- A new repository `eirvandelden/herdr-portrait-layout`, not a fork — only `portrait-tree` and the shape of `portrait-bottom.json` come over.
- Tabs sit at the bottom, above the bar — Etienne's request.
- No traffic lights or drag strip — full screen hides the title bar.
- The bar holds Miguel's `portrait-tree` unchanged in this plan, under the name `folder-bar` (see below) — the portrait monitor works at once; plan 2 changes it.
- The layouts are named `portrait` and `landscape` — named after the screen they belong to.
- No status line ("no statusline") — as in `right` today.
- No Files or Changes side panel ("drop the side panel, i have replacements i activate with keyboard shortcuts").
- The bar is resizable by dragging its top edge, and its node is named `sidebar`, so `cmd-b` and `; shift-b` hide and show it ("the bar sounds right") — no new keys.
- The bar starts at 240 px high — proposed by Claude, not objected to.
- Design C with the fix from design B ("Use design C with B's fix"): names that fit both layouts (`tabs-bottom`, `pane-header`, `folder-bar`), `logic.mjs` kept as its own file, and the left "more" button that `tabs-right` lost — least rework in plans 2 and 3.
- `portrait-tree` is renamed `folder-bar` now, not in plan 2 — a mod's stored folds belong to its name, so a later rename would lose them.
- Dev dependencies `eslint` and `@eslint/js` are approved ("Add eslint and @eslint/js") — the same pair as the model repository.
- Plain tabs: a tab keeps its own rounded corners, flipped to the bottom; the added feet that join it to the sheet go ("only the added corners that give the illusion of it being one thing are flawed, the corners part of the tab itself are fine").
- The panes keep the sheet look and the `pane-right` header — the flaw was only the feet (Claude's reading, stated to Etienne).

## Open questions

None.

## Design

### Domain terms

Carried over from `herdr-right-sidebar-layout/GLOSSARY.md`: **Sheet**, **Sheet margin** (now `sheet-left-margin`, `sheet-right-margin` and `work-top`), **Program ink**, **Mirror edit** (now made against herdr-app's shipped `main.json`, the source of `layouts/portrait.json`).

New, agreed by Etienne at the design gate:

- **Bar** — the `sidebar` node at the bottom of `portrait` and the `folder-bar` mod it shows. Avoid: panel, footer, status line.
- **Work column** — the `work` node: the sheet margin, the sheet with the active tab's panes, then the tab strip. Every layout of the repository uses the same one.
- **Tab strip** — the `tabs` block under the sheet, drawn by `tabs-bottom`. Avoid: tabs bar.
- **Feet** — the `foot-left.svg` and `foot-right.svg` pictures that join an active tab to the sheet. `tabs-bottom` has none.
- **Clone recipe** — the header, renames and hand edits that rebuild a copied file from its source.
- **Upstream fixture** — Miguel's `portrait-tree` folder at commit `8d64419a3a6934d3d2a0e26e8a7e139650b1985e`, kept under `test/upstream/portrait-tree/` with a `SOURCE` file that records the URL, the commit and each file's git blob hash.

### Diagrams

```mermaid
classDiagram
  class root { type column, resizable default }
  class work { column, resizable false }
  class sidebar { column, 240 px, min 90, max 800 }
  root *-- work : first
  root *-- sidebar : last, boundary drags
  work *-- work_top : sheet margin, 8 px
  work *-- work_body : sheet between margins
  work *-- tabs : 46 px, last
  work_body --> pane_header : pane header mod
  tabs --> tabs_bottom : mod
  sidebar --> folder_bar : mod, no props
```

```mermaid
sequenceDiagram
  participant T as clone test
  participant S as shipped or upstream file
  participant H as helpers.cloneOf
  T ->> S : read source
  T ->> H : source, header, renames, edits
  H -->> T : expected text, or throws when an edit no longer matches
  T ->> T : assert equal to mods/<name>/<file>
```

### Signatures

Not checked: JavaScript; the repository has no Ruby and no Steep. Public functions carry a one-line JSDoc type.

`test/helpers.js` — the model repository's file, with these changes:

```js
/** @type {(name: string) => object} */ export function layout(name)          // plan 3 calls layout("landscape")
/** @type {(path: string) => string} */ export function upstreamPath(path)
/** @type {(mod: string) => { ok: boolean, output: string }} */ export function linkedModCheck(mod)  // links the mod folder as the installer does, runs herdr-app check
/** @type {(source: string, recipe: { header: string, renames: [string, string][], edits: [string | RegExp, string][] }) => string} */ export function cloneOf(source, recipe)  // throws when an edit matches nothing
/** @type {(file: string) => string[]} */ export function localImports(file)  // the ./ specifiers of static imports, export-from and import()
```

Clone recipes. Mods keep their sources' public interface:

- `mods/tabs-bottom/main.js` — `export default class Tabs extends View`. Source: shipped `sheet-tabs/main.js`. Renames: `mods/sheet-tabs/` → `mods/tabs-bottom/` and `mods/tabs/win-` → `mods/tabs-bottom/win-`; `openOverlay({ mod: "sheet-tabs" })` stays, because the shipped popup supplies the menu code the clone drops. Edits: the 17 `tabs-right` hand edits, except the part of edit 15 that drops `more("left", hiddenLeft)`; then `rounded_t(9)` → `rounded_b(9)`, drop the `foot` definition and the two foot children, `items_end()` → `items_start()` on the scroll row, each `self_end()` → `self_start()`; then the licence header. `mod.json`: the shipped file plus `cloned_from` and the title "Tab strip". `win-*.svg`: copies of the shipped `tabs` icons.
- `mods/pane-header/main.js` — `export function programInk(theme, background)` and `export default class Pane extends View`. Sources: shipped `pane/main.js`, and `programInk` from shipped `sheet-pane/main.js`. Recipe: `pane-right`'s four hand edits, the rename `mods/pane/` → `mods/pane-header/`, the licence header. `mod.json`: the shipped file plus `cloned_from`. SVGs: copies of the shipped `pane` icons.
- `mods/folder-bar/main.js` — `export default class PortraitTree extends View`. Source: the upstream fixture. Recipe: the rename `mods/portrait-tree/` → `mods/folder-bar/` (what `mod.clone` does) and the licence header. `logic.mjs` imports nothing and is byte-identical to upstream; so are `mod.json` and the SVGs.

`layouts/portrait.json` — shipped `main.json` after these mirror edits:

1. `root.type`: `row` → `column`.
2. `root.children`: `[work, sidebar]`; the shipped sidebar goes, and `sidebar` is authored: a column, `{ px: 240 }`, `min` 90, `max` 800, holding one block `bar` that shows `folder-bar` without props.
3. Delete `root.preview`.
4. Add `cloned_from: { name: "main", version }`.
5. `options`: keep `pane_gaps`, add `sheet_margin` (choices 0, 4, 8, 12, default 8, setting `sheet-left-margin`, `sheet-right-margin` and `work-top`, ported from `right.json`); drop `sidebar_button`, `space_marks` and `helpers`.
6. Delete `panel` from each `pane_gaps` patch.
7. `sheet.children`: `[main]` (the panel goes).
8. Delete `sheet-left-margin.hidden`.
9. `work-bottom` becomes `work-top` and moves first: `work.children` is `[work-top, work-body, tabs]`.
10. `tabs` shows `tabs-bottom`.
11. `main`'s pane header shows `pane-header`.

Kept as shipped: `"titlebar": "none"`, `traffic_lights`, `work.resizable: false` and `window_drag` on `tabs`.

### Complexity

No new runtime path. `folder-bar` renders as upstream `portrait-tree`, `tabs-bottom` as shipped `sheet-tabs` minus the feet. Tests read each source once per clone test and run `herdr-app check` once per mod through a folder link.

### Invariants

1. `layouts/portrait.json` equals shipped `main.json` after the eleven mirror edits and keeps its key order — `test/layout.test.js`.
2. The root is a `column` that leaves `resizable` at its default, so the boundary between `work` and `sidebar` drags; `sidebar` is `{ px: 240 }`, `min` 90, `max` 800 — `test/layout.test.js`.
3. `work` holds `work-top`, `work-body`, then `tabs`, keeps `resizable: false`, and names nothing of the bar — `test/layout.test.js`.
4. The layout names only `tabs-bottom`, `pane-header` and `folder-bar`, has no `panel`, status line or `theme`, and every node id occurs once; every `sheet_margin` and `pane_gaps` patch targets an existing node — `test/layout.test.js`.
5. Every `./` specifier in a mod (static import, export-from, `import()`) resolves inside its own mod folder; other specifiers are only the host modules and `fs/promises` — `test/repository.test.js`.
6. No mod folder shares a name with a shipped mod, `tabs-right` or `pane-right` — `test/repository.test.js` (skips without `~/.config/herdr-app/mods`).
7. Each copied file equals its source after its clone recipe — the clone tests; Herdr sources skip when the shipped file is missing; the upstream fixture always runs.
8. Each upstream fixture file matches the git blob hash `SOURCE` records for it — `test/folder_bar.test.js`.
9. `tabs-bottom` never names `foot-`, `rounded_t(`, `self_end(` or `items_end(`, and keeps `more("left", hiddenLeft)` and `more("right", hiddenRight)` — `test/tabs_bottom.test.js`.

### Alternatives

- **A, smallest diff from `tabs-right`:** `logic.mjs` pasted into `main.js`, a hash pin, the name `portrait-tree`. Rejected: path imports work through folder links, it copies the lost left "more" button, and plan 2 would rename the mod and lose the folds.
- **B, closest to shipped Herdr:** 21 fresh edits on `sheet-tabs`; names `tabs-portrait`, `pane-portrait`. Rejected: the names are wrong for `landscape`, and the logic is pasted in. Its finding about the left "more" button is taken over.
- **C, ready for plans 2 and 3:** chosen.

## Design decisions

- `herdr-right-sidebar-layout` forbids path imports, but its reason is unverified: its tests link each file, while the installer links each folder. This repository allows `./` imports inside the mod folder. Step 2's `linkedModCheck` of `folder-bar` (whose `main.js` imports `./logic.mjs`) proves it before anything else builds on it. If herdr-app refuses it, the fallback is to paste `logic.mjs` into `main.js`, reported as a deviation.
- `work-bottom` becomes `work-top` and moves first: the tab strip closes the sheet at the bottom, so the margin sits above it. `sheet_margin` comes over from `right.json` with its targets renamed, because Etienne uses it (`0` in `right`).
- `"titlebar": "none"`, `traffic_lights` and `window_drag` stay as shipped. Full screen hides them; the decision "no drag strip" means no extra node, not a change to shipped properties.
- The 9 px slot padding that made room for the feet stays, as a small gap beside the active tab.
- The tab strip's behaviour is Herdr's own code; it is verified in the live check, recorded as delivery evidence, not with a fake host (critique finding 11).

## Integration points

- herdr-app: shipped `main.json`, `sheet-tabs`, `tabs` (window icons), `pane`, `sheet-pane` (`programInk`) as clone sources; `herdr-app check`; a sandbox window for the live check.
- `jankeesvw/herdr-space-folders`: none in this plan.
- Dotfiles: none in this plan; plan 4 adds the layout entry to `packages.conf`.

## Files that change

- Tooling: `package.json` (`"license": "MIT AND Apache-2.0"`), `package-lock.json` (ESLint), `eslint.config.js` (skips `mods/**` and `test/upstream/**`), `lefthook.yml` (dotfiles remote, `npm test` pre-push job), `.gitignore` (`node_modules/`, `jsconfig.json`, `*.d.ts`, Claude session files), `.claude/settings.json`.
- Docs and licences: `AGENTS.md`, `CLAUDE.md` (link to `AGENTS.md`), `GLOSSARY.md`, `REVIEW.md`, `CHANGELOG.md` (0.1.0), `LICENSE-APACHE`, `NOTICE` (Herdr's files, including the `programInk` taken from `sheet-pane`; Miguel's files and fixture with "Copyright 2026 Miguel Chitiva Diaz" and the commit; the Lucide ISC and MIT texts for the icons Miguel's `NOTICE` lists).
- `layouts/portrait.json`.
- `mods/tabs-bottom/`: `main.js`, `mod.json`, `win-*.svg`.
- `mods/pane-header/`: `main.js`, `mod.json`, 5 SVGs.
- `mods/folder-bar/`: `main.js`, `logic.mjs`, `mod.json`, its SVGs.
- `test/register.js`, `test/hooks.js`, `test/helpers.js`, `test/stubs/*`, `test/upstream/portrait-tree/*` (with `SOURCE`), `test/{layout,folder_bar,folder_bar_logic,tabs_bottom,pane_header,repository}.test.js`.

## Order of work

1. Add `package.json`, the runner, stubs and helpers. Add the upstream fixture and write `test/folder_bar.test.js` "herdr-app loads folder-bar through a folder link". Run it; it fails because `mods/folder-bar` does not exist.
2. Add `mods/folder-bar` through its recipe. The folder-link check passes: `logic.mjs` stays a file. Then the clone and fixture-hash tests, and `test/folder_bar_logic.test.js` ported from Miguel's `tests/tree.test.mjs` (the `logic.mjs` parts only).
3. `test/pane_header.test.js`, then `mods/pane-header`, with its own folder-link check.
4. `test/tabs_bottom.test.js`, then `mods/tabs-bottom`, one edit at a time, with its own folder-link check.
5. `test/layout.test.js`, then `layouts/portrait.json` through the eleven mirror edits.
6. `test/repository.test.js` (invariants 5 and 6, tracked and ignored files, `NOTICE`), `NOTICE`, the headers, the docs, `eslint.config.js`, `lefthook.yml`, `.claude/settings.json`; `lefthook install`.
7. Full run: `npm test` must report zero skipped tests on Etienne's machine; the run's summary goes into the delivery evidence.
8. Live check in a sandbox window, as the dotfiles `herdr-app-look.md` and the sandbox notes say: a short home `/private/tmp/claude-502/pl-home` with the repository's layout and mods linked by folder and the dotfiles `themes/`, `settings.json` and `keys.json` copied in; start `env -i HOME USER LANG SHELL PATH HC_SESSION=pl HERDR_APP_HOME=/private/tmp/claude-502/pl-home /Applications/Herdr.app/Contents/MacOS/Herdr &` and note its pid; never run `hc server status`. Make three spaces (one with a split tab and an agent, one with enough tabs to overflow on both sides), switch to `portrait` with `herdr-app do layout.switch`, run `herdr-app status`, then take a `herdr-app shot` per criterion. Drag the bar, stop the window by its pid, start it again with the same home, and compare the bar height in two shots. Stop the window by its pid at the end; ask Etienne to stop the `pl` core if it stays up.

## Risks

- A herdr-app update changes `sheet-tabs`, `pane`, `sheet-pane` or `main.json`; a clone test fails. That is the signal to backport.
- The `tabs-bottom` recipe is long (17 edits plus its own); a brittle edit fails loudly, never silently.
- Until plan 2, `folder-bar` shows no folders; the name runs ahead of the behaviour.
- `tabs-right` in `herdr-right-sidebar-layout` keeps the lost left "more" button; that repository retires in plan 4, so it is not fixed there.
- The sandbox core `pl` may outlive the window; the classifier has refused stopping a core before, so Etienne may need to stop it by hand.

## Proof

- Panes on top, tab strip under them, bar at the bottom; `herdr-app status` shows no errors → `test/layout.test.js` "against shipped main.json: equals it after the mirror edits", "the root stacks the work column over the bar", "the work column holds the window strip, work-top, work-body, then tabs"; check: `herdr-app status` and a shot in the live check.
- Rounded bottom corners, no feet, tab click and +, "more" on both sides → `test/tabs_bottom.test.js` "rounds the active tab at the bottom and draws no feet", "keeps the more button on both sides", "against sheet-tabs: main.js is sheet-tabs after its clone recipe"; check: click a tab, the +, and both "more" buttons with tabs overflowing on both sides in the live check.
- Three spaces in the bar, arrow markers when narrow, folds kept after a restart → `test/folder_bar.test.js` "every file is upstream's after the header and the folder rename", "the fixture matches SOURCE's blob hashes"; `test/folder_bar_logic.test.js` (ported column-fitting and fold tests); `test/layout.test.js` "the bar shows folder-bar with no props"; check: narrow the window, use the arrows, fold a space, restart, shot.
- 240 px with fresh state, 90 to 800 px, kept after a restart → `test/layout.test.js` "the bar starts 240 px high within 90 to 800 and the root boundary drags"; check: drag, restart, compare two shots.
- `cmd-b` and `; shift-b` → `test/layout.test.js` "the bar's node is sidebar"; check: both keys in the live check.
- No status line, no side panel → `test/layout.test.js` "names only the three repository mods and no panel, status line or theme".
- `herdr-app check` passes for every mod → `test/{folder_bar,pane_header,tabs_bottom}.test.js` "herdr-app loads it through a folder link".
- `NOTICE` and headers → each clone test "main.js starts with its licence header"; `test/repository.test.js` "NOTICE names every copied and fixture file, Miguel's copyright and the Lucide texts".
- `npm test`, `npm run lint`, pre-push job → check: `npm test && npm run lint && lefthook run pre-push`, with zero skipped tests in the summary.
- Invariant: local imports stay in their own mod folder, enforced by `test/repository.test.js` → "every local import resolves inside its own mod folder".
- Invariant: no mod name clashes, enforced by `test/repository.test.js` → "no mod shares a name with a shipped or right-sidebar mod".
- Invariant: every option patch targets an existing node, enforced by `test/layout.test.js` → "every option patch targets an existing node".

Per changed file, the unit tests expected:

- `test/helpers.js`: `cloneOf applies renames and edits`, `cloneOf throws when an edit matches nothing`, `layout reads the named layout`, `localImports finds static, export-from and dynamic imports`.

Test setup: `node --test` with a resolve hook that maps `herdr`, `gpui-kit` and `gpui-base` to `test/stubs/`; the stubs gain every name `folder-bar` imports. Herdr sources come from `~/.config/herdr-app` and skip when missing; the upstream fixture is committed. `herdr-app check` runs with `HERDR_APP_HOME` set to a short scratch folder under `/tmp`, and skips when herdr-app is not installed.

## Critique

### Round 1 — Codex gpt-6.1-sol, medium effort, 2026-12-18

- Import rules contradict the design → fixed (one import policy in Constraints and invariant 5)
  - Host modules, `fs/promises`, and `./` paths inside the mod folder.
- The old path-import restriction's cause is unproven → fixed (Design decisions call it unverified)
  - Step 2's folder-link check of `folder-bar` gates the rest.
- The tab recipe misses asset renames → fixed (both renames listed, mod.json and icon recipes defined)
  - `openOverlay({ mod: "sheet-tabs" })` stays.
- The pane recipe hides its `sheet-pane` source → fixed (sheet-pane named in Constraints, recipe, Integration points, Risks and NOTICE)
- The mirror edits are undefined → fixed (eleven mirror edits listed and compared whole)
- The sheet margin option targets `work-bottom` → fixed (sheet_margin ported with work-top as target)
  - Every option patch target is tested.
- Resize ownership is unclear → fixed (root column keeps default resizable, bar min 90 and max 800)
- Title bar handling conflicts → fixed (titlebar, traffic_lights and window_drag stay as shipped)
- The copyright holder is wrong → fixed (Copyright 2026 Miguel Chitiva Diaz; tooling is Etienne's own MIT code)
- The NOTICE check is too narrow → fixed (NOTICE test covers runtime files, fixture, copyright, Lucide texts, sheet-pane)
- Clone equality cannot prove tab behaviour → dismissed: the behaviour is Herdr's own code and a fake host would test the fake; the live check exercises selection, both "more" popups and the +, recorded as delivery evidence.
- Upstream logic tests are discarded → fixed (Miguel's logic.mjs tests ported as folder_bar_logic.test.js)
- The `.mjs` extension is no proof of purity → fixed (claim removed; localImports resolves and checks containment)
- Acceptance examples miss states → fixed (three spaces, arrow markers, folds after restart, overflow on both sides)
- The live check is not reproducible → fixed (step 8 names the sandbox home, env -i start, pid, shots and restart)
- Skips can hide the proof → fixed (a folder-link check per mod; the full run must report zero skips)
- The complexity claims are inaccurate → fixed (asymptotic claims removed)
- The fixture identity is unchecked → fixed (SOURCE records git blob hashes, and a test compares them)

## Deviation after delivery

- Mirror edit 12: the root gets `divider: { width: 4, color: "chrome", hover: "accent" }`. With no divider the boundary above the bar has no width and cannot be dragged (Etienne: "i cant resize the vertical height"). herdr-app's documented sidebar layout gives its root a divider. Verified at 546752b by the `divider` live check (`layout.resize` stood in for a drag).
- Mirror edit 13: a `window-strip` row (32 px, `window_drag`) first in `work`, and a `window_strip` option (default `on`, `off` hides it). In a window the traffic lights sat over the panes and could not be pressed (Etienne). The plan's "no drag strip" assumed full screen only; the option turns the strip off there. Verified at 546752b by the `window-strip` live check.
