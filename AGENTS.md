# herdr-portrait-layout

## What this is

Two herdr-app layouts, one for a portrait monitor and one for a landscape screen, and the three mods they need: `tabs-bottom` (the tab strip under the sheet), `pane-header` (the pane header) and `folder-bar` (the bar). The layouts are `layouts/portrait.json` (the bar at the bottom) and `layouts/landscape.json` (the bar at the right); the mods are in `mods/`. Etienne and anyone who installs it by clone and link use it. The layout and the first two mods are clones of Herdr's shipped files and stay diff-able against them. `folder-bar` started as a renamed copy of `portrait-tree` from Miguel Chitiva Diaz's `miguelalexanderdiaz/herdr-portrait-layout` and is now this repository's own code.

This is plan 3 of 4. The bar shows the folders of the shared folders file, sorts groups by their most urgent agent and unfolds a folded cell in place on hover. In `landscape` it draws the same cells as a stack, top to bottom. The switch key `f13 l` and the dotfiles install (`landscape=eirvandelden/herdr-portrait-layout`, retiring `right`) come in plan 4.

## Domain

Terms are in `GLOSSARY.md`: arrangement, bar, base order, cell, clone recipe, column, edge marker, entry, feet, focus opening, folder, folder band, folder fold, folder strip, group, landscape, landscape edit, live sort, loose space, mirror edit, peek, program ink, rank, shared folders, sheet, sheet margin, space fold, space strip, stack, tab strip, window strip, work column. Use them in code, tests and docs.

- `layouts/portrait.json` is herdr-app's shipped `main.json` plus thirteen mirror edits and nothing more. `test/layout.test.js` holds the list and compares both files.
- `layouts/landscape.json` is `portrait.json` plus two landscape edits: the root is a row, and the `sidebar` is 320 px wide, from 200 to 600. `test/landscape_layout.test.js` holds the list. The window strip stays over the work column, and the tab strip stays under the sheet.
- The layout names no `theme`, no status line and no side panel, so an install shows the theme of its own `settings.json`.
- `mods/tabs-bottom` is the shipped `sheet-tabs` mod with a licence header and a list of hand edits. `mods/pane-header` is the shipped `pane` mod with `programInk` from `sheet-pane`. The tests rebuild each clone from the shipped files and compare.
- `mods/folder-bar` is built from small modules, most of them pure and proven in node: `folder-rules.mjs` (the `space-folders` folder rules, MIT), `shared-folders.mjs` (each machine's `{ list, of, at }`), `space-folds.mjs`, `layout.mjs` (live sort, folding, focus opening), `peek.mjs`, `bar.mjs` (the model `main.js` draws), `stack.mjs` (the stack's entries, edge markers and follow) and `logic.mjs` (helpers kept from `portrait-tree`). `main.js` draws the arrangement and forwards events; render writes nothing.
- `main.js` draws the stack when `shared("layout") === "landscape"` and the row in every other layout. It never reads a prop: herdr-app keys a mod's `localStorage` by mod and props, so a prop would split the space folds. Both layouts show the bar with no props, share every fold and keep their own bar size.
- The shared folders file `~/.config/herdr-space-folders.json` and the shared value `space-folders` keep exactly the format the `space-folders` mod writes. The bar adds no key. A write sets a newer `at` and goes through a temporary file and `mv`.
- Live checks run in a sandbox home. `exec` runs with the real environment, so a sandbox can read and write Etienne's real shared folders file: back it up and compare checksums, or stop.
- The repository holds only what an installer links: `layouts/<name>.json` and `mods/*`. Nothing else may sit there.

## Commands

- `npm ci` — install ESLint.
- `npm test` — `node --test` with a resolve hook that maps `herdr`, `gpui-kit` and `gpui-base` to `test/stubs/`. Tests that compare with herdr-app's shipped files skip when `~/.config/herdr-app` lacks them. Tests that run `herdr-app check` skip when herdr-app is not installed. A full run on Etienne's machine skips nothing.
- `npm run lint` — ESLint on `test/`, the config and `folder-bar`'s own modules. It skips the clones (`tabs-bottom`, `pane-header`) and `mods/folder-bar/logic.mjs`, a kept copy.

## Gotchas

- A herdr-app update can change `main.json`, `sheet-tabs`, `pane` or `sheet-pane`. A mirror edit or clone test then fails. That is the signal to backport the upstream change.
- A mod may import its own `./` files, as `folder-bar` imports `./logic.mjs`. herdr-app accepts that when the mod folder is linked as a folder; it refuses it for per-file links. `linkedModCheck` links the folder. Other imports are only `herdr`, `gpui-kit`, `gpui-base` and `fs/promises`. `test/repository.test.js` enforces both. The runtime is QuickJS.
- ESLint skips `mods/tabs-bottom/**`, `mods/pane-header/**` and `mods/folder-bar/logic.mjs`: the copies keep their sources' code and a fix would break the minimal diff.
- The copies keep their Apache-2.0 license (`LICENSE-APACHE`). Each copied `main.js` starts with a header that marks it as a changed copy. `folder-rules.mjs` keeps the MIT notice of `space-folders`. `NOTICE` names every copied file.
- `herdr-right-sidebar-layout` stays installed until plan 4, so no mod here may share a name with `tabs-right` or `pane-right`.
- A mod's stored folds belong to its name. Do not rename `folder-bar`. Nothing prunes stored space folds: a prune races a space list that is still loading.
- A peek unfolds the hovered folded cell in place; it has no layer. gpui-kit has no occlusion call, and the earlier layer over the bar let hover and clicks through to the cells beneath. herdr-app has no click, drag or key command, so hover and click on a peek are checked by hand.
- herdr-app writes `jsconfig.json` and `*.d.ts` files into a loaded mod folder. They are git-ignored.
- Never edit the shipped mods or layouts under `~/.config/herdr-app`. herdr-app overwrites them on update.
- `tabs-bottom` opens the shipped `sheet-tabs` popup for its "more" buttons (`openOverlay({ mod: "sheet-tabs" })`), because the clone does not carry the popup code.
- A symlinked mod folder is not watched. After a change, restart herdr-app or relink.
