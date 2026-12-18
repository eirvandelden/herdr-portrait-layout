# Review: portrait-layout

## Round 1 — 2026-12-18 14:54 — 82cd5f0 (claude)

Scope: `git diff origin/main...HEAD` (10 commits, 63 files); no uncommitted changes. Checks run: `npm test` 80 pass, 0 fail, 0 skipped; `npm run lint` clean.

- [x] Important: The tab strip keeps a traffic-light gap that this layout no longer needs — `mods/tabs-bottom/main.js:117` → fixed in 9d4b727
  - Bugs. `lightsPadding` is `traffic_lights[0] + 64` (76 px) on macOS in a window with `titlebar: "none"`. Line 129 makes it the strip's left inset, and line 128 counts it when it decides on `compact`.
  - In `portrait` the traffic lights sit at the top of the window, over the window strip. The tab strip sits at the bottom of the work column, so nothing overlaps it.
  - Failure: in a window (the case deviation 13 now supports), the first tab starts 76 px in, not 11 px. In a narrow portrait window the strip also goes `compact` about 65 px too early and shows fewer tabs before "more".
  - Fix: add an edit to the `tabs-bottom` recipe (`test/tabs_bottom.test.js`, edit 7) that drops `lightsPadding`, so `left` is `compact ? 4 : 11`. Add an invariant test that `tabs-bottom` names no `traffic_lights`, and list the change in the header and `NOTICE`.
- [x] Important: The live evidence fails for folds after a restart and is stale for every other check — `docs/changes/portrait-layout/plan.md` → fixed: live check re-run at 546752b, nine checks fresh and passing; the fold survived 5 of 5 restarts. The first run's single loss (1 of 10 restarts over both runs) did not reproduce; it stays a known limitation in upstream `folder-bar` code, routed to plan 2
  - Compliance. `deliver --check` reports `fold-restart (check) failed`. The acceptance criterion "a space folds into a strip, and stays folded after a restart" has no passing proof.
  - The `layout`, `tab-strip`, `hide-show`, `bar` and `bar-size-restart` checks were recorded at 648265a1, before deviations 12 and 13. They are stale, and the plan calls both deviations unverified in a live window. Edit 12 is what makes the resize criterion work.
  - Fix: find why the fold did not survive the restart (the sandbox home, or `folder-bar`'s fold storage under its new name), then run step 8's live check again on the current HEAD.
- [x] Nit: The glossary misses the window strip — `GLOSSARY.md:12` → fixed in 546752b
  - Design. "Work column" still lists only the sheet margin, the sheet and the tab strip. Deviation 13 adds the `window-strip` node and the `window_strip` option, and neither has a term. `AGENTS.md`'s term list follows the glossary.
- [x] Nit: A test name and body are stale after the third option — `test/layout.test.js:220` → fixed in 5f5d649
  - Design. "the two options patch disjoint nodes" now covers three options. `const [first, second]` (line 227) compares only `pane_gaps` with `sheet_margin`. The flat duplicate check after it covers all three, so the first assertion is redundant.
- [x] Nit: The window strip is on by default, but the plan says Etienne works in full screen — `layouts/portrait.json:197` → dismissed: Etienne asked for the strip; the `window_strip` option turns it off in full screen 
  - Compliance. In full screen the strip takes 32 px above the sheet until the option is set to `off`. Etienne asked for the strip, so this records the trade-off; flip the default only if he wants it.

Passes:

- Bugs: one finding (the Important one). The clone recipes, the fixture hashes and the import scan hold; each clone test rebuilds its file from the source and matches.
- Security: no findings. The tests only spawn `herdr-app` and `git` with fixed arguments in `mkdtemp` homes, and no secrets are present.
- Compliance: one finding (the evidence). Every test the plan's Proof names exists and passes; lefthook's pre-push job runs `npm test`; `NOTICE` names every copied file. Mirror edits 12 and 13 are recorded as deviations.
- Design: no Law of Demeter violations or N+1 loops; no glossary `Avoid:` word in code or docs. JavaScript has no RBS; the public helpers carry the JSDoc types the plan signed.

## Round 2 — 2026-12-18 16:04 — 546752b (codex)

Scope: `codex review --base origin/main` at 546752b.

No findings. Codex did not finish its own test run; the coordinator ran `npm test` at 546752b: 81 pass, 0 fail, 0 skipped.

## Round 3 — 2026-12-18 16:10 — 546752b (claude)

Scope: `git diff origin/main...HEAD` (14 commits, 63 files), with the fix commits 9d4b727, 557a937, 5f5d649 and 546752b read on their own; no uncommitted changes apart from this file. Checks run: `npm test` 81 pass, 0 fail, 0 skipped; `npm run lint` clean. `delivery-evidence status`: tests, lint and nine live checks fresh at 546752b.

- [x] Nit: Two new public test helpers have no signature in the plan and no unit test of their own — `test/helpers.js:137` → dismissed: test support, not shipped code; the import-scan tests run both on every mod file, so a broken helper fails them
  - Design. `importSpecifiers` and `resolveImport` are new exports, not in the model repository's `helpers.js` and not in `### Signatures`. Each has a JSDoc type. `helpers.test.js` covers only `localImports`, which calls `importSpecifiers`.
- [x] Nit: The changelog's options line misses the `window_strip` option and the root divider — `CHANGELOG.md:15` → fixed in 6495a26
  - Compliance. "The `sheet_margin` and `pane_gaps` options." predates deviations 12 and 13. The Notes mention `window_strip`; the grab lane above the bar is not mentioned anywhere in the release notes.
- [x] Nit: The plan's Proof names a test title that no longer exists — `docs/changes/portrait-layout/plan.md:223` → fixed in dac99a0
  - Compliance. Proof cites "the work column holds work-top, work-body, then tabs"; deviation 13 renamed it to "the work column holds the window strip, work-top, work-body, then tabs". Deviations 12 and 13 still say "Unverified in a live window", but the `divider` and `window-strip` live checks now pass at 546752b. The PR body draws on this text.
- [x] Nit: On Linux and Windows the window buttons sit in the tab strip at the bottom of the window — `mods/tabs-bottom/main.js:226` → dismissed: the plan keeps sheet-tabs' window buttons in the tab strip; moving them into the window strip is new behaviour, noted as a limitation and offered for plan 3
  - Design. The shipped caption buttons (minimize, maximize, close) come over with `sheet-tabs`, which sat at the top. In `portrait` they now render at the bottom right, while the window strip at the top stays empty. macOS is unaffected (traffic lights). herdr-app also runs on SteamOS; route to plan 3 if the buttons belong in the window strip.

Passes:

- Bugs: no findings. 9d4b727 removes `lightsPadding` cleanly: `compact` and `left` reduce to the shipped values with no traffic-light term, the unused `layout` import goes, and the recipe's new edits fail loudly if `sheet-tabs` changes. 557a937's version pins match the shipped 0.1.21 files the clone tests compare against.
- Security: no findings. No new process spawns, inputs or secrets.
- Compliance: three nits above. Every acceptance criterion has a passing test or a fresh live check; the fold-after-restart criterion passes live, with the rare upstream fold loss recorded as a limitation for plan 2. No existing test was weakened: 5f5d649 drops a pairwise assertion that the flat duplicate check after it already covers for all three options.
- Design: one nit on signatures, one on window buttons. No Law of Demeter violations or N+1 loops. No glossary `Avoid:` word in authored code, tests or docs (the "frame" hits are in cloned `pane` code). The glossary and `AGENTS.md` now define the window strip.
