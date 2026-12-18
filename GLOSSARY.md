# Glossary

- **Bar** — the `sidebar` node at the bottom of the `portrait` layout and the `folder-bar` mod it shows. Avoid: panel, footer, status line.
- **Bootstrap** — the reconcile step for the version `package.json` holds before the first release commit: tag the oldest commit that holds both that version and its `CHANGELOG.md` section, and create its GitHub Release.
- **Clone recipe** — the header, renames and hand edits that rebuild a copied file from its source; each clone test applies it and compares.
- **Feet** — the `foot-left.svg` and `foot-right.svg` pictures that join an active tab to the sheet in herdr-app's `sheet-tabs`. `tabs-bottom` has none.
- **Fragment** — one pull request's changelog entry, `changelog.d/<branch-slug>.md`, with a `level` in its front matter and `###` sections. A pull request adds one and never edits `CHANGELOG.md`.
- **Level** — `patch`, `minor` or `major`, ranked in that order; the highest level of the fragments on `main` decides the next version.
- **Mirror edit** — one listed difference between `layouts/portrait.json` and the shipped `main.json` it was cloned from; `test/layout.test.js` applies the list to compare both files.
- **Program ink** — the black-or-white pane header text that `programInk` mixes against a pane's `program_background`, so the header reads on a full-screen program's own color.
- **Reconcile** — giving every release commit, and the bootstrapped version, its tag and GitHub Release, oldest first.
- **Release commit** — the commit with the subject `Release X.Y.Z` that stamps the version files and deletes the fragments it used.
- **Sheet** — the rounded `sheet` row in the `background` color that holds a layout's tab block, on `chrome`, as in herdr-app's `main` layout. Avoid: card, frame.
- **Sheet margin** — the childless rows `sheet-left-margin`, `sheet-right-margin` and `work-top` that show `chrome` around the sheet; the `sheet_margin` option sets them. Avoid: gutter, padding.
- **Stamp** — the files a release writes (`package.json`, `package-lock.json`, `CHANGELOG.md`) and the check it runs before the release commit (`npm test`).
- **Tab strip** — the `tabs` block under the sheet, drawn by `tabs-bottom`. Avoid: tabs bar.
- **Window strip** — the 32 px `window-strip` row first in the work column, a `window_drag` area that keeps the macOS traffic lights over `chrome` and not over the panes. The `window_strip` option hides it (`off`) for full screen. Avoid: title bar, drag bar.
- **Upstream fixture** — Miguel Chitiva Diaz's `portrait-tree` folder at a pinned commit, kept under `test/upstream/portrait-tree/` with a `SOURCE` file that records the URL, the commit and each file's git blob hash.
- **Work column** — the `work` node: the window strip, the sheet margin, the sheet with the active tab's panes, then the tab strip. Every layout of the repository uses the same one.
