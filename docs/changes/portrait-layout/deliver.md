# Delivery: portrait-layout

## Behaviour delivered

- `layouts/portrait.json`: the active tab's panes on top, the tab strip under them, and a bar at the bottom. No status line and no Files/Changes panel.
- The bar is 240 px high on fresh state, resizable through a 4 px divider (90 to 800 px), and keeps its height across restarts. `cmd-b` and `; shift-b` hide and show it.
- `tabs-bottom`: plain tabs with rounded bottom corners, no feet, no traffic-light gap, and a "more" button on both sides.
- `pane-header`: the pane header with `sheet-pane`'s program ink.
- `folder-bar`: Miguel Chitiva Diaz's `portrait-tree`, renamed and otherwise unchanged (Apache-2.0, see `NOTICE`).
- A 32 px window strip keeps the traffic lights off the panes in a window; the `window_strip` option turns it off in full screen.
- Deviations from the accepted plan, asked for by Etienne after a live try: mirror edit 12 (the divider) and mirror edit 13 (the window strip).

## Evidence

Live check in a sandbox window at 546752b (1280x820, not full screen), nine checks, all pass: layout, tab-strip, bar, bar-size-restart, hide-show, window-strip, tab-gap, divider, fold-restart (5 of 5 restarts kept the fold).

## Check results

- `npm test`: 81 pass, 0 fail, 0 skipped, at 81bcb8d.
- `npm run lint`: clean.
- lefthook pre-push: passes.

## Review outcome

- Round 1 (Claude, 82cd5f0): 2 Important, 3 Nit; 4 fixed, 1 dismissed.
- Round 2 (Codex, 546752b): no findings.
- Round 3 (Claude, 546752b): 4 Nit; 2 fixed, 2 dismissed.

## Limitations

- No click, drag or key-press command exists in herdr-app: tabs, +, "more" buttons, the fold button, dragging the bar and the real keys were not exercised; `tab.select`, `layout.resize` and `layout.toggle` stood in.
- `folder-bar` lost a fold once in 10 restarts across two runs, likely a prune race while spaces load. Not reproduced at 546752b. Plan 2 replaces fold storage and takes a regression test.
- On Linux and Windows the window buttons stay in the tab strip, now at the bottom right. Offered for plan 3.
- The divider has the chrome colour, so it reads as a 4 px gap, not a line.
- Upstream `folder-bar` quirks: a folded strip shows only its badge, and a scrollbar thumb runs along the bar with five spaces.
