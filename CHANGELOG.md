# Changelog

All notable changes to this project are in this file. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [semantic versioning](https://semver.org/).

A release is a signed tag `X.Y.Z` and a GitHub Release that holds its section below.

## 0.2.0 - 2026-12-20

### Added

- The `folder-bar` mod shows the folders of `~/.config/herdr-space-folders.json`, the file the `space-folders` mod keeps: a folder band over its spaces, and a folder strip when it is folded. A fold in the bar shows in `space-folders` and the other way round.
- Live sort: the group that needs you most (blocked, then done, then working, then idle) sits at the far left, and moves there the moment an agent changes its status. Nothing unfolds because a status changes.
- Hover peek: a folded folder or space unfolds in place while the pointer is on it, and folds back 400 ms after the pointer leaves. Nothing is written; its fold control keeps it open for good.
- Drag a space header onto a folder band or a space to file it, onto a loose space to take it out, or reorder; drag a band onto another band to reorder folders.
- "New space here" in a folder's menu files the new space in that folder.

### Fixed

- A folded space no longer unfolds on its own when the space list is still loading at start.

### Changed

- `folder-bar` is now this repository's own code. The upstream fixture and the byte-compare test are gone; `NOTICE` keeps the provenance. ESLint now covers its modules.

## 0.1.0 - 2026-12-18

### Added

- The `portrait` layout, in `layouts/portrait.json`: the active tab's panes on top, the tab strip under them, and the bar at the bottom. The bar is 240 px high and resizable from 90 to 800 px, and `cmd-b` hides and shows it.
- The `tabs-bottom` mod, cloned from Herdr's `sheet-tabs` mod (0.1.21): plain tabs with rounded bottom corners, no feet and no traffic-light gap, and a "more" button on both sides.
- The `pane-header` mod, cloned from Herdr's `pane` mod (0.1.21): a header that writes black or white on a full-screen program's own color.
- The `folder-bar` mod, a renamed copy of `portrait-tree` from Miguel Chitiva Diaz's `herdr-portrait-layout` (commit 8d64419): one column per space with its tabs, panes and agents.
- The `sheet_margin`, `pane_gaps` and `window_strip` options. The window strip keeps the traffic lights off the panes in a window; set it `off` in full screen.
- A 4 px divider above the bar, so the bar can be dragged to resize.
- Licences: MIT for the code, Apache-2.0 for every copied file (see `NOTICE`).

### Notes

- The layout names no `theme`, no status line and no side panel. The `window_strip` option (default on) keeps the macOS traffic lights clear in a window; turn it off in full screen.
