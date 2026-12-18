# herdr-portrait-layout

## What this is

A herdr-app layout for a portrait monitor, and the three mods it needs: `tabs-bottom` (the tab strip under the sheet), `pane-header` (the pane header) and `folder-bar` (the bar at the bottom). The layout is `layouts/portrait.json`; the mods are in `mods/`. Etienne and anyone who installs it by clone and link use it. The layout and the first two mods are clones of Herdr's shipped files and stay diff-able against them. `folder-bar` is a renamed copy of `portrait-tree` from Miguel Chitiva Diaz's `miguelalexanderdiaz/herdr-portrait-layout`.

This is plan 1 of 4. The folder bar (folders, live sort, hover peek), the right-bar layout and its switch key, and the dotfiles install come later. Until plan 2, `folder-bar` shows what `portrait-tree` shows: one column per space.

## Domain

Terms are in `GLOSSARY.md`: bar, clone recipe, feet, mirror edit, program ink, sheet, sheet margin, tab strip, upstream fixture, window strip, work column. Use them in code, tests and docs.

- `layouts/portrait.json` is herdr-app's shipped `main.json` plus thirteen mirror edits and nothing more. `test/layout.test.js` holds the list and compares both files.
- The layout names no `theme`, no status line and no side panel, so an install shows the theme of its own `settings.json`.
- `mods/tabs-bottom` is the shipped `sheet-tabs` mod with a licence header and a list of hand edits. `mods/pane-header` is the shipped `pane` mod with `programInk` from `sheet-pane`. The tests rebuild each clone from the shipped files and compare.
- `mods/folder-bar` is `portrait-tree` from the upstream fixture, unchanged apart from its licence header and the asset paths its new name changes. `logic.mjs` stays a separate file.
- The repository holds only what an installer links: `layouts/<name>.json` and `mods/*`. Nothing else may sit there.

## Commands

- `npm ci` — install ESLint.
- `npm test` — `node --test` with a resolve hook that maps `herdr`, `gpui-kit` and `gpui-base` to `test/stubs/`. Tests that compare with herdr-app's shipped files skip when `~/.config/herdr-app` lacks them. Tests that run `herdr-app check` skip when herdr-app is not installed. A full run on Etienne's machine skips nothing.
- `npm run lint` — ESLint on `script/`, `test/` and the config. It skips `mods/` and `test/upstream/`.

## Changelog

Each merge to `main` releases a version (`X.Y.Z`, no `v`): the `Release` workflow runs `script/semver/publish.js`. A pull request adds a fragment and nothing else.

- Add `changelog.d/<branch-slug>.md` with front matter `level: patch|minor|major` and `###` sections from `Added`, `Changed`, `Fixed`, `Upgrading`. `changelog.d/README.md` has the format.
- A `major` fragment needs numbered `### Upgrading` steps; a lower level must not have the section.
- `patch` for CI, tooling and fixes; `minor` for a new mod, option or layout; `major` for a change that makes an installer act.
- Never edit `CHANGELOG.md`, `package.json` or `package-lock.json` versions in a branch, and never edit or delete a fragment: the `Fragments` check refuses it.
- The highest level among the merged fragments wins. No fragment releases a patch.

## Gotchas

- A herdr-app update can change `main.json`, `sheet-tabs`, `pane` or `sheet-pane`. A mirror edit or clone test then fails. That is the signal to backport the upstream change.
- A mod may import its own `./` files, as `folder-bar` imports `./logic.mjs`. herdr-app accepts that when the mod folder is linked as a folder; it refuses it for per-file links. `linkedModCheck` links the folder. Other imports are only `herdr`, `gpui-kit`, `gpui-base` and `fs/promises`. `test/repository.test.js` enforces both. The runtime is QuickJS.
- ESLint skips `mods/**` and `test/upstream/**`: the copies keep their sources' code and a fix would break the minimal diff.
- The copies keep their Apache-2.0 license (`LICENSE-APACHE`). Each copied `main.js` starts with a header that marks it as a changed copy. `NOTICE` names every file.
- `herdr-right-sidebar-layout` stays installed until plan 4, so no mod here may share a name with `tabs-right` or `pane-right`.
- A mod's stored folds belong to its name. Do not rename `folder-bar`.
- herdr-app writes `jsconfig.json` and `*.d.ts` files into a loaded mod folder. They are git-ignored.
- Never edit the shipped mods or layouts under `~/.config/herdr-app`. herdr-app overwrites them on update.
- `tabs-bottom` opens the shipped `sheet-tabs` popup for its "more" buttons (`openOverlay({ mod: "sheet-tabs" })`), because the clone does not carry the popup code.
- A symlinked mod folder is not watched. After a change, restart herdr-app or relink.
- After a stacked base is squash-merged, rebase with `git rebase --onto main <old-base-tip> <branch>`. A plain `git rebase main` replays the base's fragments, and the `Fragments` check refuses them.
- A broken fragment that reached `main` blocks every release. The `Fragments` check refuses an edit of a fragment in a pull request, so Etienne pushes the fix to `main` directly.
- Branch protection on `main` needs a bypass for `github-actions[bot]`, or the release push fails three times.
- `script/semver/publish.js` resets the checkout to `origin/main`, so it refuses to run outside GitHub Actions.
