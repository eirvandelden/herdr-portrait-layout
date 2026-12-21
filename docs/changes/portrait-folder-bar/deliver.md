# Delivery account: portrait-folder-bar

Plan: `docs/changes/portrait-folder-bar/plan.md`, accepted 2026-12-20 after critique round 1 (15 findings, 14 fixed, 1 dismissed by Etienne). Delivery: autonomous, Codex: no. Coordinator: terminal t2fk.

## Behaviour delivered

- The portrait bar shows the `space-folders` folders from `~/.config/herdr-space-folders.json`, for this computer and each ready machine: a folder band over an open folder's columns, a 34 px folder strip for a folded or empty folder, and loose spaces as one-space groups.
- Live sort: groups, and the spaces inside a folder, order by their most urgent agent (blocked, done, working, idle) the moment a status changes. Ties keep the `space-folders` order. A status change never unfolds anything.
- Folder folds, drags into and out of folders, folder reorder and "New space here" write the shared file in the `space-folders` format. The `space-folders` folder menu and edit dialog open from a band or a folder strip.
- Hover peek: hovering a folded folder or space strip unfolds it in place, keeping its slot and its space order, and folds it back 400 ms after the pointer moves off it. Nothing is written. Focus opens a folded folder or space until focus leaves, also without a write.
- Space folds survive a restart while the spaces are still loading. This was plan 1's fold-loss bug; a regression test failed before the fix.
- `folder-bar` is now the repository's own code: the upstream fixture and its byte-compare test are gone; the Apache-2.0 header and `NOTICE` keep the provenance, and `folder-rules.mjs` carries the MIT notice of `space-folders`.

## Deviation from the accepted plan

- The peek layer over the bar let hover and clicks through to the cells beneath it (the plan's riskiest part, found in Etienne's hand check on 2026-12-21). Etienne decided: unfold in place while hovered. The cells to the right of a peek now shift. `plan.md` records the decision and the changed criteria, and the glossary's Peek entry follows it.
- "Folder fold is shared" and "New space here" have no live check; Etienne accepted that gap, because each writes his real shared folders file. Both have node tests.

## Evidence

- Tests: `npm test`, 191 pass, 0 fail, 0 skipped, including `herdr-app check` through a folder link.
- Lint: `npm run lint`, clean. ESLint now covers folder-bar's own modules.
- Sandbox window (`HERDR_APP_HOME=/private/tmp/claude-502/fb`, `HC_SESSION=fb`, real `HOME` with a checksum guard on the shared file), by script: folders show; focus opening and folding back; a folded folder stays folded at start; 20 of 20 restarts kept the space folds; the shared file unchanged across every scripted run.
- By Etienne's hand in the sandbox: the in-place peek (open, click inside, fold back, switching to a strip on the right, no flicker, empty folders do not peek) and the folder menu with its "Edit folder…" dialog.
- The shared file changed twice during hand checks (a D&D fold from Etienne's clicks); on his word it was restored to folded both times with a fresh `at`.

## Review outcome

Claude reviewer, four rounds. Round 1: 4 Important and 3 Nits, all fixed (strip click, six-then-+N test, folder menu test, live checks, proof names, notes, typedefs). Round 2: the live-check finding and 1 Nit, fixed. Round 3: 2 Important and 1 Nit, fixed (peek fold-back after a switch to the right, the accepted live-check gap, agent order in a peeked folder). Round 4: no findings.

## Limitations

- Live checks ran in a sandbox window about 1255 px wide, not on the portrait monitor.
- Folder names down a strip's spine cannot draw in a sandbox under `/private/tmp`: `fs/promises` writes only under `~/.config/herdr-app`. The spine code path is unchanged from plan 1.
- A peeked cell that moves away from a still pointer stays open until the pointer moves. A peek scrolled off screen with the wheel stays open until another strip is hovered.
- `herdr-app` has no pointer or drag command, so real drags were not exercised live; node and render tests cover the drop rules.
