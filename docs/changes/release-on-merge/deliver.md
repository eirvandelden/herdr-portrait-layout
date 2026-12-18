# Delivery account: release on merge

## Behaviour delivered

- Each merge to `main` releases the next semantic version `X.Y.Z`, without a `v` prefix: a `Release X.Y.Z` commit that stamps `package.json`, both version fields of `package-lock.json` and `CHANGELOG.md`, a lightweight tag and a GitHub Release with the version's changelog section.
- A pull request adds one fragment, `changelog.d/<branch-slug>.md`, with `level: patch|minor|major`; the highest level on `main` picks the bump, and no fragment means patch. `### Upgrading` steps are required for `major` and refused below.
- The release retries a failed push up to three times, rolls back local tags and commits on failure, runs `npm test` without the GitHub tokens before committing, and repairs a release commit whose tag or GitHub Release is missing.
- Bootstrap: the first run tags `0.1.0` on the oldest commit that holds both the version and its `## 0.1.0` section, creates its GitHub Release, and then releases `0.1.1` for this branch's `patch` fragment.
- The `Fragments` check fails a pull request that edits, deletes or re-adds a fragment, or adds an invalid one (unknown level or section, text before the first section, a heading above `###`, missing or misplaced `### Upgrading`), with the file and the reason. It reruns when a stacked pull request is retargeted.
- `publish.js` refuses to run outside GitHub Actions.
- Docs: `changelog.d/README.md`, a `Changelog` section and gotchas in `AGENTS.md`, the `CHANGELOG.md` preamble without "signed", six glossary terms.

## Evidence

- `npm test`: 165 tests, 165 pass, 0 fail, 0 skipped (on 138f14d).
- `npm run lint`: clean (on 138f14d).
- Dry run, merge-commit history: `main` = `e066580` + `portrait-layout` (82cd5f0) + this branch through `--no-ff` merges, local bare origin, `gh` shim, `GITHUB_ACTIONS=true node script/semver/publish.js`. Printed `released 0.1.1`; tag `0.1.0` on 648265a, `Release 0.1.1` with tag `0.1.1`, all three version fields `0.1.1`, fragment deleted, GitHub Releases created for `0.1.0` and `0.1.1`; a second run printed `nothing to release`.
- Dry run, squash history: same, with tag `0.1.0` on the `portrait-layout` squash commit.
- No Brakeman or Bundler Audit: the repository has no Ruby.

## Review outcome

- Plan critique (fresh Claude, Opus): 15 findings, all fixed before acceptance.
- Code review (Claude `reviewer`, base `origin/portrait-layout`), four rounds: round 1 five nits, round 2 five nits, round 3 one nit, all fixed; round 4 clean. No Important finding in any round. `review.md` committed in 70843b7.

## Decisions taken during delivery

- Etienne kept the agreed bootstrap rule after `portrait-layout` gained 4831059 and 82cd5f0: with a merge commit, tag `0.1.0` lands on 648265a and misses those fixes; with a squash merge it lands on the squash commit.
- The branch was rebased onto `origin/portrait-layout` (82cd5f0) before review.

## Limitations

- The real `Release` and `Fragments` workflows run only after the merge to `main` and on a real pull request. Watch the first run with `gh run watch`.
- The `Fragments` check is advisory: `main` has no required checks. A broken fragment merged anyway fails every release until a direct push to `main` fixes it.
- The token sits in the `origin` URL in `.git/config` during the release run, as in MVPA.css; the checks' environment holds no token.
- This pull request targets `portrait-layout`. Merge `portrait-layout` first; after a squash merge, rebase with `git rebase --onto main <portrait-layout tip> release-on-merge` and retarget to `main`.
