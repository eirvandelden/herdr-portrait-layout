# Changelog

All notable changes to this project are in this file. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [semantic versioning](https://semver.org/).

Each merge to `main` releases the next version: a release commit, a tag `X.Y.Z` and a GitHub Release that holds its section below. A pull request adds a fragment in `changelog.d/` to choose the bump level and never edits this file.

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

- Until the next release, `folder-bar` shows what `portrait-tree` shows. It has no folders yet.
- The layout names no `theme`, no status line and no side panel. The `window_strip` option (default on) keeps the macOS traffic lights clear in a window; turn it off in full screen.
