# Delivery account: landscape-layout

Plan 3 of 4. Delivery: autonomous, Codex: no. Coordinator: the plan pane (terminal t2nc).

## Behaviour delivered

- `layouts/landscape.json` is `portrait.json` plus two landscape edits: the root is a row, and the `sidebar` is 320 px wide, from 200 to 600 px. The work column keeps the window strip, the sheet and the tab strip at the bottom. The stock palette lists "Layout: Landscape".
- In `landscape`, `folder-bar` draws the stack: its cells top to bottom in live-sort order, an open space as its header and whole tree, a folded space or folder as a 34 px row, and "New space" last. It chooses the stack by the layout name, never by a prop, so both layouts share every fold.
- An open folder is a 34 px band with its icon and name where a folder strip has them and the fold button at the right. Its spaces sit indented behind a rule in the folder's colour, with a 6 px gap after the group.
- ▲ ▼ edge markers count the cells out of view, show the most urgent glyph among them, and scroll one cell when clicked. During a drag, resting on a marker scrolls one cell every 300 ms.
- A drop target lights up whole during a drag. A peek unfolds in place and never scrolls the bar. The bar scrolls to a newly active space once.
- Portrait draws the row exactly as before.

## Evidence

- `npm test`: 244 pass, 0 fail, 0 skipped. `npm run lint`: clean.
- Live check in a sandbox home: the landscape and portrait shots, `layout.toggle` of `sidebar` twice, 1 and 12 spaces, a reload in place. `herdr-app status` reported no errors.
- Etienne's hand checks in the sandbox all passed after the fixes: divider 200–600 px, ▲ ▼ clicks, zoom 1.25, folder groups, drop into a folder, drag scroll at ▲ ▼, hover peek and strip click.
- Shared folders file guard: Claude wrote nothing to `~/.config/herdr-space-folders.json`. Folds and two filings came from Etienne's own clicks in the sandbox window, and Etienne chose to keep them.

## Changes after the hand checks

Etienne found two problems in the first hand check. Both fixes are recorded as decisions in `plan.md`, with acceptance criteria 13 and 14.

- "i dragged a folder up, and it got indented within another folder": the 24 px band looked nested in the folder above it. Fixed with the aligned 34 px band, the indent with a rule and the gap (`12408ec`, `8308d74`).
- Dropping into a folder was "Only hard in landscape": fixed with the lit drop target and the drag scroll at ▲ ▼ (`029c306`).

## Review outcome

- Round 1 (Claude): 2 Important and 3 Nit findings, all fixed. The plan now records the hand-check decisions and the design drift (`40834b6`). The drag scroll keeps one chain (`e75a61f`, with a regression test). The header names both layouts (`8ed12e1`).
- Round 2 (Claude): one Nit, a Proof line naming a test wrongly, fixed in `27e3dba`. No finding is open.

## Limitations

- The right-click folder menu opens the `space-folders` mod, as in portrait. Plan 4 retires `herdr-right-sidebar-layout`, which brings `space-folders`, so plan 4 must keep it installed or move the menu.
- When a newly active space's tree grows after the bar scrolled to it, only its header shows until the next scroll.
- The switch key `f13 l`, the `packages.conf` entry and `layouts.landscape` in `settings.json` come in plan 4, in dotfiles.
