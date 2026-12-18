# Plan: release on merge

Author: Etienne van Delden de la Haije. Status: accepted (2026-12-18). Type: chore. Delivery: autonomous. Codex: no.

## Problem

A merge to `main` of herdr-portrait-layout produces no version. Etienne bumps `package.json` and writes `CHANGELOG.md` by hand, and nothing tags or publishes a release, so an installer who clones and links has no version to pin or read. The `CHANGELOG.md` on `portrait-layout` already promises "a tag `X.Y.Z` and a GitHub Release" per version, and nothing delivers it.

## Proposed outcome

Each merge to `main` releases the next semantic version `X.Y.Z`, without a `v` prefix: a release commit that stamps `package.json`, `package-lock.json` and `CHANGELOG.md`, a tag, and a GitHub Release with the version's changelog section. The merged pull requests' changelog fragments choose the bump level. A pull request with a broken fragment fails before merge. The strategy is the one `eirvandelden/MVPA.css` uses, ported to Node.

## Affected users and systems

- Etienne, who writes a fragment per pull request instead of editing `CHANGELOG.md` and `package.json`.
- Installers, who get tags and GitHub Releases to pin.
- GitHub Actions on `eirvandelden/herdr-portrait-layout`: a new `Release` workflow that pushes to `main` with `GITHUB_TOKEN`, and a new `Fragments` workflow on pull requests.
- Agents working in the repository, through a new `Changelog` section in `AGENTS.md`.

## Constraints

- Personal repository, public. `main` has no branch protection and no rulesets, so a `GITHUB_TOKEN` push to `main` works. Squash, merge and rebase merges are all allowed.
- No new npm package (playbook rule 11). No Ruby in the repository.
- Approved by Etienne (playbook rule 13): `.github/workflows/release.yml` and `.github/workflows/fragments.yml`. No other permission is needed: no package, no system tool, no migration, no deploy file.
- This branch stacks on `portrait-layout`. Its pull request targets `portrait-layout` and is retargeted to `main` after `portrait-layout` merges. If `portrait-layout` is squash-merged, rebase this branch onto `main` first.
- `test/repository.test.js` "the package version has a changelog section" must stay green after every release commit.
- A release commit holds only `package.json`, `package-lock.json`, `CHANGELOG.md` and deleted `changelog.d/` fragments.
- Tags are lightweight and unsigned: a CI bot cannot sign with Etienne's key.

## In scope

- A Node port of MVPA.css's `script/semver` under `script/semver/`, with its tests under `test/`.
- Fragment format and rules: `changelog.d/<branch-slug>.md`, front matter `level: patch|minor|major`, sections `### Added`, `### Changed`, `### Fixed`, `### Upgrading` (numbered steps; required for `major`, refused below). `changelog.d/README.md` explains it.
- The release run: highest fragment level (none means patch), bump the highest of the stamped version and all `X.Y.Z` tags, delete the used fragments, stamp, run `npm test`, commit `Release X.Y.Z` with `[skip ci]`, tag, push branch and tag atomically, create the GitHub Release. Retry on a rejected push, roll back on failure, repair release commits whose GitHub Release is missing.
- Bootstrap: when the stamped version has no tag yet, tag the oldest commit that holds both that version in `package.json` and its section in `CHANGELOG.md`, and create its GitHub Release from that commit's changelog section, before the first bump. On today's history this tags `0.1.0`.
- PR-time check: refuse an edited or deleted fragment, refuse an added fragment whose path a release already consumed, validate every added fragment.
- `.github/workflows/release.yml` and `.github/workflows/fragments.yml`.
- `CHANGELOG.md` preamble: describe release on merge, drop "signed".
- `AGENTS.md`: a `Changelog` section with the fragment rules. `GLOSSARY.md`: the new terms.
- This branch's own fragment, `changelog.d/release-on-merge.md`.

## Out of scope

- Public-surface rules (MVPA.css's `surface` check for tokens, classes, pins). herdr mods have no such rules yet.
- A CI workflow that runs `npm test` and `npm run lint` on every pull request.
- Signed tags or signed release commits.
- Version fields inside `mods/*/mod.json`; `cloned_from.version` stays the upstream version.
- Changes to `layouts/` and `mods/`.
- Branch protection or rulesets on `main`.
- Publishing to npm (`"private": true` stays).

## Acceptance criteria

- A run that finds two fragments on `main`, one `minor` and one `patch` (two merges that landed before one run), releases one `0.2.0` from `0.1.0`: origin's `main` ends with commit `Release 0.2.0`, tag `0.2.0` exists, `CHANGELOG.md` holds `## 0.2.0 - <date>` with both entries, `package.json` and `package-lock.json` read `0.2.0`, both fragments are gone, and a GitHub Release `0.2.0` exists.
- A merge with no fragment releases a patch: `0.1.0` becomes `0.1.1`.
- A `major` fragment with numbered `### Upgrading` steps releases `1.0.0`, and the changelog section lists the steps.
- On the first run, with `0.1.0` stamped and no tags, the run first tags `0.1.0` on the oldest commit that holds both the `0.1.0` version and its `## 0.1.0` changelog section, and creates GitHub Release `0.1.0` with the `## 0.1.0` section, then releases the merged fragments as the next version.
- A run with nothing merged since the last `Release X.Y.Z` commit releases nothing and says so.
- When `npm test` fails during a release, nothing is pushed, no tag remains locally, and the run fails.
- When another push lands first, the run refetches and retries, at most three times.
- A release commit whose GitHub Release is missing gets its tag and GitHub Release on the next run.
- A pull request that edits or deletes a fragment already on `main` fails the `Fragments` check.
- A pull request that adds a fragment whose path a release already consumed (a stacked branch that replays its released base) fails the `Fragments` check.
- Run outside GitHub Actions, `publish.js` refuses to start and changes nothing.
- A pull request that adds a fragment with an unknown level, an unknown section, text before the first section, a `major` level without `### Upgrading` steps, or `### Upgrading` below `major` fails the `Fragments` check with the file and the reason.
- A pull request with one valid fragment, or with none, passes the `Fragments` check.

## Decisions

- Copy the release-on-merge strategy of a personal repository (MVPA.css) — Etienne's request.
- Follow semver, tags without a `v` prefix (`X.Y.Z`) — Etienne's request; matches the source repositories.
- Stack this branch on `portrait-layout` — the tool needs its `package.json`, `CHANGELOG.md` and `node --test` runner.
- Port `script/semver` to Node — one stack, one test runner, no Ruby in CI, no new package.
- Type: chore — Etienne's choice.
- The bot tags `0.1.0` on bootstrap, and every tag is unsigned — no manual step; the cost is code that acts once.
- Approve both `release.yml` and `fragments.yml` — a broken fragment shows a red check on its pull request before the merge. The check is advisory: `main` has no required checks.
- Autonomous delivery without Codex — a fresh Claude critiques the plan and Claude alone reviews the code.
- Design A, a faithful port with three fixes (bootstrap in `reconcile`, no empty release notes, no import cycle) — the same strategy stays diffable across both repositories. The critique added further listed deviations (see `### Deviations from the Ruby tool`).
- Add all six terms (Fragment, Level, Release commit, Stamp, Reconcile, Bootstrap) to `GLOSSARY.md` — the tool, the workflows and `AGENTS.md` use each of them.
- Keep the agreed bootstrap rule (the oldest commit that holds both the version and its section), decided during delivery after `portrait-layout` gained 4831059 and 82cd5f0: with a merge commit, tag `0.1.0` lands on 648265a and misses those fixes; with a squash merge it lands on the squash commit — no reason given.

## Defaults (chore: chosen without asking)

- PR-time check validates fragments only; no public-surface rules.
- A GitHub Release per tag, as in MVPA.css.
- A merge without a fragment releases a patch, as in MVPA.css.
- The release stamps `package.json`, both version fields of `package-lock.json`, and `CHANGELOG.md`.
- Fragment sections are MVPA.css's four. The `### Notes` heading of the existing `0.1.0` section stays as history; new fragments cannot use it.
- The release check is `npm test`. Lint is not part of the release run.

## Open questions

None.

## Design

A faithful port of MVPA.css's `script/semver`: one ESM file per Ruby file, the same classes, the same public messages, the same order of steps, so `repository.rb` and `repository.js` diff method by method. Three changes from the source: the bootstrap, no empty release notes, no `Level`/`Fragment` import cycle. The public-surface classes (`Rules`, `Snapshot`, `SurfaceChange`) are not ported.

### Domain terms

New terms, for `GLOSSARY.md` once agreed. None clashes with an `Avoid:` entry.

- **Fragment** — one pull request's changelog entry, `changelog.d/<branch-slug>.md`, with front matter `level:` and `###` sections.
- **Level** — `patch`, `minor` or `major`, ranked; the highest level of the merged fragments decides the bump.
- **Release commit** — the commit with subject `Release X.Y.Z` that stamps the version files and deletes the fragments it used.
- **Stamp** — the files a release writes (`package.json`, `package-lock.json`, `CHANGELOG.md`) and the check it runs before committing (`npm test`).
- **Reconcile** — giving every release commit, and the bootstrapped version, its tag and GitHub Release, oldest first.
- **Bootstrap** — the reconcile step for the stamped version that has no release commit yet: tag the commit that introduced it.

### Diagrams

```mermaid
classDiagram
  class Shell { +call(command) string }
  class Level { +parse(name)$ +max(levels)$ +compare(other) +isMajor() +toString() }
  class Version { +parse(text)$ +max(versions)$ +bump(level) +compare(other) +toString() }
  class Fragment { +read(path)$ +level +sections +upgradingSteps +path +validate() }
  class Release { +plan(latest, fragments, date)$ +version +notes() +consumed() }
  class Stamp { <<module>> +versionIn() +versionSource() +changelogText() }
  class Repository { +isUnreleased() +latestVersion() +fragments() +publish() +reconcile() }
  class PullRequest { +verdict() Verdict }
  class Verdict { +passed +lines }
  Repository --> Shell : runs git, gh, npm through
  Repository --> Release : plans
  Repository --> Stamp : writes files with
  Repository --> Fragment : reads many
  Release --> Fragment : collects notes from
  Release --> Version : bumps
  Version --> Level : bumps by
  Fragment --> Level : parses
  PullRequest --> Fragment : validates added
  PullRequest --> Verdict : returns
  PullRequest --> Shell : runs git diff through
```

```mermaid
sequenceDiagram
  participant W as release.yml
  participant R as Repository
  participant G as git / gh / npm
  W ->> R : publish()
  loop at most 3 attempts
    R ->> G : fetch origin main --tags, reset --hard origin/main
    R ->> R : reconcile(): repair release commits oldest first, then #bootstrap()
    R ->> R : isUnreleased()? otherwise return null
    R ->> G : rm fragments, write Stamp.PATHS, npm test, commit "Release X.Y.Z" [skip ci]
    R ->> G : update-ref tag, push --atomic branch + tag
    alt push rejected
      R ->> G : rollback (delete local-only tags, reset --hard origin/main)
    else pushed
      R ->> G : gh release create X.Y.Z --verify-tag
    end
  end
```

### Signatures

JSDoc `/** @type {...} */` above each export and public method, as `test/helpers.js` does. Errors are static nested classes, as Ruby nests `Shell::Failed`.

- `script/semver/shell.js` — `Shell`: runs a command in a directory, returns its stdout, throws `Shell.Failed` with the command and output when it fails. `constructor(root = process.cwd())`, `call(command: string[], options?: { env?: Record<string, string> }): string`. `spawnSync` with `encoding: "utf8"` and `maxBuffer: 64 * 1024 * 1024`, so `npm test` output never hits the 1 MiB default. Typedef `Runner = { call(command: string[], options?: { env?: Record<string, string> }): string }`.
- `script/semver/level.js` — `Level`: one of patch, minor, major, ranked. `static Invalid`, `static NAMES = ["patch", "minor", "major"]`, `constructor(name: string)`, `static parse(name: unknown): Level` (throws `Level.Invalid`), `static max(levels: Level[]): Level | undefined`, `compare(other: Level): number`, `isMajor(): boolean`, `toString(): string`.
- `script/semver/version.js` — `Version`: a semantic version that bumps itself. `static PATTERN = /^(\d+)\.(\d+)\.(\d+)$/`, `constructor(major: number, minor: number, patch: number)`, `static parse(text: unknown): Version` (throws `RangeError`), `static max(versions: Version[]): Version | undefined`, `bump(level: Level): Version`, `compare(other: Version): number`, `toString(): string`.
- `script/semver/fragment.js` — `Fragment`: one pull request's changelog entry, validated on read. `static Invalid`, `constructor(path: string, level: Level, sections: Map<string, string>)`, `static SECTIONS = ["Added", "Changed", "Fixed", "Upgrading"]`, `static read(path: string): Fragment`, getters `level: Level`, `sections: Map<string, string>`, `upgradingSteps: string[]`, `path: string`, `validate(): void`. Hand parser: front matter between `---` lines; each line `key: value`, value bare or quoted; any key but `level` is refused; a `Level.Invalid` becomes `Fragment.Invalid` with the path.
- `script/semver/release.js` — `Release`: the next version and its notes; pure. `static ORDER = ["Added", "Changed", "Fixed"]`, `constructor(version: Version, fragments: Fragment[], date: Date)`, `static plan({ latest: Version, fragments: Fragment[], date: Date }): Release`, getter `version: Version`, `notes(): string` (`## X.Y.Z - YYYY-MM-DD`, UTC date), `consumed(): string[]`.
- `script/semver/stamp.js` — this repository's stamp. `VERSION_PATH = "package.json"`, `LOCK_PATH = "package-lock.json"`, `CHANGELOG_PATH = "CHANGELOG.md"`, `PATHS`, `CHECKS = [["npm", "test"]]`; `versionIn(source: string): string`, `versionSource(source: string, version: Version): string` (sets `version`, and `packages[""].version` when present; writes `JSON.stringify(data, null, 2) + "\n"`), `changelogText(text: string, release: Release): string` (inserts before the first `## X.Y.Z` heading; throws when the heading exists or no release heading exists).
- `script/semver/repository.js` — `Repository`: the checkout the run works in; owns every git, gh and npm call. `static ATTEMPTS = 3`, `constructor({ root, branch = "main", runner = new Shell(root), clock = () => new Date() } = {})`, `isUnreleased(): boolean`, `latestVersion(): Version`, `fragments(): Fragment[]`, `publish(): Version | null`, `reconcile(): void`. Private, one-to-one with the source: `#releaseCommits`, `#git`, `#parse`, `#fragmentPaths`, `#addedAt`, `#refresh`, `#published`, `#repair`, `#createRelease`, `#section`, `#attempt`, `#commit`, `#write`, `#verifyCommit`, `#pushed`, `#rollback`, `#released`. New: `#bootstrap`, `#introducedAt`.
- `script/semver/pull_request.js` — `PullRequest`: the fragments a pull request adds. `constructor({ base, head, root, runner })`, `verdict(): Verdict`. Besides the `MDR` refusal, it refuses an added fragment whose path already appears in the base's history (`git log -n 1 --format=%H <base> -- <path>` is not empty): a stacked branch that replays its released base would otherwise bring back a consumed fragment. `Verdict`: `constructor(failures: string[])`, getters `passed: boolean`, `lines: string[]`.
- `script/semver/semver.js` — re-exports the modules above.
- `script/semver/publish.js` — entry for `release.yml`: refuses with exit 1 and changes nothing unless `GITHUB_ACTIONS` is `true`, because `publish` resets the checkout it runs in to `origin/main`; then prints `released X.Y.Z` or `nothing to release`. The dry run sets `GITHUB_ACTIONS=true` inside its throwaway clone.
- `script/semver/fragments.js` — entry for `fragments.yml`: `node script/semver/fragments.js <base> <head>`, prints the verdict lines, exits 0 or 1.

The bootstrap, last step of `reconcile()`:

```js
#bootstrap() {                       // a no-op once any release commit exists
  if (this.#releaseCommits().length > 0) return;
  const version = versionIn(read(VERSION_PATH));
  if (this.#published().includes(version)) return;
  this.#repair(this.#introducedAt(version), version);  // same tag guard, tag push, gh release create
}
```

`#introducedAt(version)` returns the oldest commit that holds both the version in `package.json` and its `## X.Y.Z ` heading in `CHANGELOG.md`. It finds the newest commit whose `package.json` diff matches `"version": "X\.Y\.Z"` and the newest commit whose `CHANGELOG.md` diff matches `^## X\.Y\.Z ` (`git log -n 1 --format=%H -G <escaped pattern> -- <path>`, dots escaped), and takes the descendant of the two (`git merge-base --is-ancestor`). On today's stacked history that is `648265a`, not `472551a`, which has no `CHANGELOG.md`. When either search is empty (a shallow clone, a version never added) it throws `no commit introduces X.Y.Z`. `#createRelease` throws when the tagged commit's `CHANGELOG.md` has no non-empty section for the version.

`#section(changelog, version)` uses `new RegExp("^## " + escaped + " - [\\s\\S]*?(?=^## |(?![\\s\\S]))", "m")`: JavaScript has no `\z`, and a naive port of Ruby's `/m` stops at the first line end. The section keeps its `###` subsections.

`#pushed` keeps the last push error; after three failed attempts `publish` throws `the release push failed 3 times: <last error>`, so an auth or network failure is named, not called a rejection.

`#commit` runs `CHECKS` with an environment that drops `GH_TOKEN` and `GITHUB_TOKEN`.

### Deviations from the Ruby tool

Every place `repository.js` and its neighbours do not diff one-to-one with MVPA.css:

- The bootstrap: `#bootstrap` and `#introducedAt` in `reconcile`.
- `#createRelease` refuses empty notes; Ruby creates a release with empty notes.
- `Level.parse` throws `Level.Invalid`; `Fragment` rethrows it as `Fragment.Invalid` with the path. Ruby's `Level` raises `Fragment::Invalid` and the two files require each other.
- A hand parser replaces YAML: each front-matter line is `key: value`, bare or quoted. `level: minor # comment`, empty front matter and any key but `level` are refused; Ruby accepted comments and ignored unknown keys.
- No `overrides`, `Rules`, `Snapshot` or `SurfaceChange`; `Verdict` takes only the failures.
- `Stamp` has `LOCK_PATH` and JSON version files instead of `version.rb`; `CHECKS` is `npm test`.
- `PullRequest` takes an injected runner and refuses a consumed fragment path.
- `Shell.call` takes an optional environment; `#commit` drops the tokens from the checks.
- `#pushed` keeps its last error for the final message.
- `#section` uses the JavaScript regex above.
- `publish.js` refuses to run outside GitHub Actions.
- `Shell.call` returns stdout only; stderr goes into the `Shell.Failed` message. Ruby's `capture2e` returns both merged.
- `Verdict.lines` prints `fragments ok` on a pass; Ruby prints nothing.
- `Release#notes` dates in UTC; Ruby uses the local `Date.today`.
- Empty front matter, with a blank line between the fences or with adjacent fences, is refused as `no level`, as Ruby's YAML gives `{}` and refuses the missing level.
- A fragment section that holds a `#` or `##` heading is refused: in `CHANGELOG.md` a `##` line would end the version's section and cut its GitHub Release notes short. Ruby accepts it.
- The consumed-path refusal names both remedies: rename the fragment, or rebase a replayed base with `git rebase --onto`.
- `#rollback` lists the remote tags with one `git ls-remote` call; Ruby calls it once per local tag.

Not checked: herdr-portrait-layout is JavaScript; there is no Steep or RBS. JSDoc types are documentation only.

### Complexity

F = fragments on `main`, M = release commits missing a tag or GitHub Release, A ≤ 3 push attempts. `publish` runs O(A · (F + M)) child processes: refresh 2, reconcile 2 plus about 3 per repair, the bootstrap once in the repository's life (two `log -G` calls, one `merge-base --is-ancestor` and a repair), 1 `ls-files` and 1 `log --diff-filter=A` per fragment, then rm, write, `npm test`, add, commit, diff-tree, update-ref, push, rev-parse, `gh release create`. `npm test` dominates the time. `verdict` runs 2 `git diff` calls, one `git log` and one read per added fragment; no network. `#rollback` runs one `git tag --list` and one networked `git ls-remote --tags origin`, plus one `git tag -d` per local-only tag. `Release.plan` and `notes` are in memory, linear in the fragment text.

### Invariants

1. A release commit changes only `Stamp.PATHS` and `changelog.d/*` — `#verifyCommit`.
2. `main` and the new tag reach origin together or not at all — `push --atomic` in `#pushed`, `#rollback` on failure.
3. A failing `npm test` pushes nothing and keeps the fragments — `CHECKS` run before the commit in `#commit`; `#attempt` rolls back on any error.
4. A tag `X.Y.Z` on origin never moves — the guard in `#repair`; the bootstrap passes through it.
5. Every release commit and the bootstrapped version get a tag and a GitHub Release, oldest first — `reconcile` then `#bootstrap`.
6. The bootstrap tags the commit that introduced the stamped version, not HEAD — `#introducedAt`.
7. After a stamp, `package.json` `version`, `package-lock.json` `version` and `packages[""].version` agree — `Stamp.versionSource`.
8. A GitHub Release never has empty notes — `#createRelease`.
9. A `major` fragment has at least one numbered `### Upgrading` step; a lower level has none — `Fragment#validate`.
10. A fragment's front matter holds only `level` — `Fragment` parser.
11. A pull request never edits, deletes or renames a fragment — the `MDR` filter in `PullRequest#verdict`.
12. A version never falls — `latestVersion` takes the highest of the stamped version and all tags.
13. A consumed fragment path never comes back — `PullRequest#verdict`.
14. The release checks' environment holds no token — the environment `#commit` passes to `CHECKS`. The token still sits in the `origin` URL in `.git/config` of the same checkout, as in MVPA.css, so a check that runs `git remote get-url origin` can read it; see `## Risks`.
15. The release never runs in a developer's checkout — the `GITHUB_ACTIONS` guard in `publish.js`.

### Alternatives

- **A, faithful port (chosen).** About ten small modules that diff one-to-one with MVPA.css.
- **B, four deep modules.** `fragment.js` and `release.js` as pure functions with string levels and versions, `repository.js` holding both `publish` and `check`, `cli.js` with subcommands. Rejected: it breaks the diff with MVPA.css, gives `Repository` two reasons to change, and grows it to about 230 lines.
- **Copy the Ruby tool.** Rejected in the interview: a second stack in a Node repository.

## Design decisions

- The workflows get no tests: playbook rule 3 says configuration has no tests. MVPA.css tests its workflows as text; this port drops those tests and proves the workflows with a check instead (see `## Proof`).
- `release.yml` pins `actions/checkout@v7.0.1`, as MVPA.css does, and `actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0`, the newest pin among Etienne's repositories, with `node-version: 26` (the local Node is 26.15). `fragments.yml` uses the same two actions.
- This branch's own fragment is `level: patch`: an installer gets nothing new to use, and MVPA.css's rule puts CI and tooling at patch. The merge of this branch therefore bootstraps `0.1.0` and releases `0.1.1`.
- The release run does not run `npm run lint`: MVPA.css's checks are its tests and a build, and lint runs in the pre-push hook.
- Every fixture git command runs with `GIT_CONFIG_GLOBAL=/dev/null`, `GIT_CONFIG_NOSYSTEM=1` and `GIT_AUTHOR_*`/`GIT_COMMITTER_*` set, and the bare origin is created with `--initial-branch=main`, so Etienne's global hooks path (lefthook), signing, templates and default branch never reach a test. `GitFixture` asserts that its root is under `os.tmpdir()`.
- `fragments.yml` has `concurrency: fragments-${{ github.ref }}` with `cancel-in-progress: true`, as MVPA.css's `surface.yml`.
- The entry points are `publish.js` and `fragments.js`, not extensionless scripts: ESLint's default globs skip a file without an extension, and `release.js` is taken by the `Release` class.

## Flagged concerns

- `Repository` is about 190 lines, over the playbook's ~100-line class target (§2). A split into a git gateway and a release history would be deeper, but it would break the one-to-one diff with MVPA.css. Side chosen: the faithful port (Etienne's design choice). Every method stays under 10 lines.

## Integration points

- GitHub Actions: `push` to `main` and `workflow_dispatch` start `Release`; `pull_request` starts `Fragments`.
- `git` against `origin` with `GITHUB_TOKEN` in the remote URL; `gh release list` and `gh release create` with `GH_TOKEN`.
- `npm test` inside the release run. Its herdr-app tests skip in CI, as `AGENTS.md` says.
- `test/repository.test.js` "the package version has a changelog section" reads the stamped `package.json` and `CHANGELOG.md`.
- MVPA.css `script/semver` stays the reference: a fix in one tool is a candidate for the other.

## Files that change

- `script/semver/{shell,level,version,fragment,release,stamp,repository,pull_request,semver,publish,fragments}.js` — new: the port.
- `test/semver_helpers.js` — new: `GitFixture` (temp bare origin and work clone with `package.json`, `package-lock.json` and `CHANGELOG.md` at `0.1.0`, `changelog.d/README.md`) and `FakeRunner` (records `gh` calls, fakes `gh release list`, stubs `npm` with a pass/fail switch, a `beforePush` hook; real git for the rest).
- `test/semver_{shell,level,version,fragment,release,stamp,repository,pull_request,publish,release_acceptance}.test.js` — new.
- `.github/workflows/release.yml` — new, approved: push to `main` and `workflow_dispatch`, `concurrency: release` without cancel, `contents: write`, checkout `ref: main`, `fetch-depth: 0`, `fetch-tags: true`, `persist-credentials: false`, setup-node, `npm ci`, the `github-actions[bot]` author, then `node script/semver/publish.js` with `GH_TOKEN` in the remote URL.
- `.github/workflows/fragments.yml` — new, approved: `pull_request` with types `opened`, `synchronize`, `reopened` and `edited` (a retargeted stacked pull request reruns the check), `contents: read`, `concurrency: fragments-${{ github.ref }}` with cancel, checkout of the head sha with `fetch-depth: 0`, setup-node, then `node script/semver/fragments.js "origin/${BASE_REF}" HEAD` with `BASE_REF: ${{ github.base_ref }}` passed through `env:`. No `npm ci`: the tool uses only Node built-ins.
- `changelog.d/README.md` — new: the fragment format, MVPA.css's text without the `overrides` paragraph.
- `changelog.d/release-on-merge.md` — new: this branch's `patch` fragment.
- `CHANGELOG.md` — the preamble: each merge to `main` releases a version, a tag `X.Y.Z` and a GitHub Release; "signed" goes. The `0.1.0` section stays as it is.
- `AGENTS.md` — a `Changelog` section with the fragment rules (MVPA.css's list, without the surface rules and overrides); `Commands`: `npm run lint` covers `script/`; `Gotchas`: never edit `CHANGELOG.md` or a version in a branch; after a stacked base is squash-merged, rebase with `git rebase --onto main <old-base-tip> <branch>`; a broken fragment that reached `main` blocks every release until Etienne pushes a fix to `main` directly, because the `Fragments` check refuses an edit of a fragment in a pull request; branch protection on `main` needs a bypass for `github-actions[bot]`.
- `GLOSSARY.md` — the six terms, in the glossary commit after acceptance.

## Order of work

1. Write the acceptance test `test/semver_release_acceptance.test.js` "two fragments release one minor version" with `test/semver_helpers.js`, run it, watch it fail.
2. `Shell`, `Level`, `Version` with their unit tests.
3. `Fragment` with its hand parser and unit tests.
4. `Release` and `Stamp` with unit tests, including the round trip of the repository's own `package.json` and `package-lock.json`.
5. `Repository`: refresh, `isUnreleased`, `latestVersion`, `fragments`, `#commit`, `#pushed`, `#rollback`, `publish`; then `reconcile`, `#repair`, `#createRelease`; then `#bootstrap` and `#introducedAt`. The acceptance test turns green here.
6. `PullRequest`, `Verdict` and the `fragments.js` entry, with tests that run the entry against a fixture.
7. `publish.js`, `semver.js`.
8. The two workflows.
9. `changelog.d/README.md`, this branch's fragment, `CHANGELOG.md` preamble, `AGENTS.md`.
10. `npm test`, `npm run lint`, then the dry run under `## Proof`.

## Risks

- The first real release runs only after the merge to `main`; no pre-merge run can push to the real origin. The dry run against a local bare origin covers the code path; the first `Release` run on GitHub is watched with `gh run watch`.
- A squash-merged pull request titled `Release X.Y.Z` would read as a release commit. MVPA.css has the same gap; out of scope.
- If `portrait-layout` is squash-merged, this branch must be rebased with `git rebase --onto main <portrait-layout tip> release-on-merge` before its own merge; a plain `git rebase main` replays `portrait-layout`'s commits, because the squash commit has another patch-id. The bootstrap then finds the squash commit. With a merge commit, it finds `648265a`.
- The `Fragments` check is advisory: `main` has no required checks, and a required check would also block the bot's release push. A broken fragment merged anyway fails every release run, and the check refuses a pull request that edits it. The fix is a direct push to `main` by Etienne, documented in `AGENTS.md`.
- `npm test` runs in the checkout whose `.git/config` holds the token in the `origin` URL. Only this repository's own tests run there, and the token is the job's short-lived `GITHUB_TOKEN` with `contents: write`.
- `GITHUB_TOKEN` pushes to an unprotected `main`. Adding protection later needs a bypass for the bot, or the release push fails three times and the run fails loudly.
- Rejected: public-surface rules, signed tags, a lint step in the release, workflow tests.

## Proof

- Two fragments on `main` at the time of one run, `minor` and `patch`, release one `0.2.0` from `0.1.0` with tag, stamped files, changelog section, deleted fragments and a GitHub Release → `test/semver_release_acceptance.test.js` "two fragments release one minor version"
- A merge with no fragment releases a patch → `test/semver_repository.test.js` "a merge without a fragment releases a patch"
- A `major` fragment releases `1.0.0` with numbered upgrading steps → `test/semver_repository.test.js` "a major fragment releases the next major with its upgrading steps"
- The first run tags `0.1.0` on the commit that introduced it, with its changelog section, before the first bump → `test/semver_repository.test.js` "the bootstrap tags the commit that introduced the package version, not HEAD", "the bootstrap tags the commit that adds the changelog section when the version came first", "the bootstrap release holds that commit's changelog section", "the bootstrap release comes before the first bump", "the bootstrap refuses when no commit introduces the version", "a merge commit history releases and bootstraps like a linear one"
- Nothing merged since the last release commit releases nothing and says so → `test/semver_repository.test.js` "a release commit tip releases nothing", "publish returns the released version and null when nothing is released"
- Failing `npm test` pushes nothing and leaves no local tag → `test/semver_repository.test.js` "failing tests push no commit and no tag"
- A rejected push refetches and retries, at most three times → `test/semver_repository.test.js` "a rejected push leaves the branch and the tag unchanged", "a major fragment arriving mid-run is in the retried release", "the release fails after three failed pushes with the last error"
- A release commit without its GitHub Release is repaired on the next run → `test/semver_repository.test.js` "a missing release is repaired before the next release"
- Editing or deleting a fragment fails the check → `test/semver_pull_request.test.js` "editing a fragment fails", "deleting a fragment fails"
- Adding a consumed fragment path fails the check → `test/semver_pull_request.test.js` "re-adding a released fragment fails"
- `publish.js` outside GitHub Actions refuses and changes nothing → `test/semver_publish.test.js` "publish refuses to run outside GitHub Actions"
- An invalid added fragment fails with its path and reason → `test/semver_pull_request.test.js` "an invalid fragment fails with its path and reason", plus the `test/semver_fragment.test.js` cases below
- One valid fragment, or none, passes → `test/semver_pull_request.test.js` "a valid added fragment passes", "no fragment passes"
- Workflows → check: read both files against `## Files that change`; after the merge, `gh run watch` on the first `Release` run shows tag `0.1.0` and `0.1.1` and their GitHub Releases. Before delivery, two dry runs, each in a temp clone with a local bare origin, a `gh` shim on `PATH` and `GITHUB_ACTIONS=true`: one where `main` holds `portrait-layout` and this branch through merge commits, one where each is squash-merged. Each run of `node script/semver/publish.js` shows tag `0.1.0` on the right commit (`648265a`, or the `portrait-layout` squash commit), `Release 0.1.1` and tag `0.1.1` on the bare origin. Both results go into the delivery evidence.
- Invariant: a release commit changes only the stamped paths and fragments, enforced by `#verifyCommit` → `test/semver_repository.test.js` "the release commit holds only the stamped paths"
- Invariant: branch and tag reach origin together, enforced by `push --atomic` → `test/semver_repository.test.js` "the push command is atomic"
- Invariant: a tag on origin never moves, enforced by `#repair` → `test/semver_repository.test.js` "a tag on another commit stops the release"
- Invariant: release commits and the bootstrapped version are reconciled oldest first, enforced by `reconcile` → `test/semver_repository.test.js` "reconcile repairs every release commit without a tag or release oldest first", "reconcile fails closed on a gh error", "the bootstrap does nothing once a release commit exists", "the bootstrap repairs a missing GitHub Release on an existing tag"
- Invariant: a GitHub Release never has empty notes, enforced by `#createRelease` → `test/semver_repository.test.js` "a release with no changelog section is refused"
- Invariant: the three version fields agree after a stamp, enforced by `Stamp.versionSource` → `test/semver_stamp.test.js` "versionSource rewrites both lock versions and nothing else"
- Invariant: a version never falls, enforced by `latestVersion` → `test/semver_repository.test.js` "latest version is the max of package.json and the tags"
- Invariant: the release checks' environment holds no token, enforced by `#commit` → `test/semver_repository.test.js` "the checks run without GH_TOKEN or GITHUB_TOKEN"
- Invariant: a failed push names its last error, enforced by `#pushed` → `test/semver_repository.test.js` "the release fails after three failed pushes with the last error"

Per changed file, the unit tests expected:

- `script/semver/level.js`: "parse names the three levels", "parse refuses an unknown name", "levels order patch below minor below major", "max of no level is undefined".
- `script/semver/version.js`: "parse reads X.Y.Z", "parse refuses text that is not X.Y.Z", "major resets minor and patch", "minor resets patch", "patch raises the patch", "versions compare numerically", "max picks the highest version".
- `script/semver/fragment.js`: "reads the level and the sections", "a missing level is invalid", "an empty front matter with adjacent fences is a missing level", "a level-one or level-two heading inside a section is invalid", "an unknown level is invalid with the path", "a missing front matter is invalid", "a front matter line that is not key: value is invalid", "an unknown front matter key is invalid", "a quoted level reads as the level", "a major without upgrading is invalid", "a major with numbered upgrading is valid", "upgrading below major is invalid", "an upgrading line that is not a step is invalid", "an indented continuation belongs to its step", "text before the first heading is invalid", "a repeated heading is invalid", "an unknown heading is invalid", "a fragment without a section is invalid".
- `script/semver/release.js`: "a patch fragment releases a patch", "no fragment releases a patch", "the highest level wins", "notes order Added, Changed, Fixed", "notes number the upgrading steps continuously", "notes keep the continuation lines of a step", "consumed lists the fragment paths".
- `script/semver/stamp.js`: "versionIn reads the package version", "versionSource rewrites the package version", "versionSource rewrites both lock versions and nothing else", "versionSource keeps npm's format apart from the version", "changelogText inserts above the first release heading", "changelogText refuses a heading that exists".
- `script/semver/shell.js`: "call returns stdout", "call throws Failed with the command and output", "call passes the given environment", "call returns output over 1 MiB".
- `script/semver/repository.js`: the Proof lines above, plus "the release notes keep the ### subsections of the section", "unreleased is true before any release commit", "a minor merge releases the next minor and deletes the fragment", "a second merge after a release makes a second release", "fragments from several merges share one release", "the readme in changelog.d is not a fragment".
- `script/semver/pull_request.js`: the Proof lines above, run through `fragments.js`.

Test setup: `GitFixture` builds a temp bare origin and a work clone per test under `os.tmpdir()`, with global and system git config switched off; `FakeRunner` fakes `gh` and `npm` and runs real git; a fixed clock gives the date. No network, no herdr-app.

---
Domain skills applied: software-design, glossary, diagrams, dependencies (no new package), object-oriented-design.

## Critique

### Round 1 (fresh Claude, opus)

- The bootstrap fails on today's history: the commit that adds `"version": "0.1.0"` (`472551a`) has no `CHANGELOG.md`, so `#createRelease` throws on every run → fixed (`#introducedAt` takes the descendant of the version commit and the changelog-heading commit; new bootstrap test for a version that comes before its section; acceptance criterion and In scope reworded)
- `#introducedAt` does not escape its regex and has no not-found path → fixed (dots escaped; throws `no commit introduces X.Y.Z`; test "the bootstrap refuses when no commit introduces the version")
- A stacked branch retargeted after a squash merge brings back a released fragment, and a plain `git rebase main` does the same → fixed (`PullRequest` refuses an added fragment whose path is in the base's history; acceptance criterion and test "re-adding a released fragment fails"; `AGENTS.md` and Risks name `git rebase --onto`)
- The rationale "a broken fragment fails its pull request, not the release on main" does not hold, because no check is required → fixed (rationale reworded as advisory; Risks and `AGENTS.md` name the direct-push fix)
- `publish.js` resets whatever checkout it runs in → fixed (refuses unless `GITHUB_ACTIONS` is `true`; acceptance criterion, invariant and test "publish refuses to run outside GitHub Actions")
- `npm test` in the release runs with a live token → fixed (`#commit` drops `GH_TOKEN` and `GITHUB_TOKEN` from the checks' environment; `GitFixture` asserts a root under the system temp folder; invariant and test)
- The fixtures pick up Etienne's global git config → fixed (`GIT_CONFIG_GLOBAL=/dev/null`, `GIT_CONFIG_NOSYSTEM=1`, author and committer variables, `--initial-branch=main`)
- "A faithful port with three fixes" understates the deviations → fixed (new `### Deviations from the Ruby tool` lists every one)
- `spawnSync` stops at 1 MiB of output → fixed (`maxBuffer` 64 MiB, `encoding: "utf8"`; test "call returns output over 1 MiB")
- The Ruby `#section` regex has no direct JavaScript form → fixed (the JavaScript regex is in Signatures; test "the release notes keep the ### subsections of the section")
- `fragments.yml` has no concurrency group → fixed (`fragments-${{ github.ref }}` with cancel)
- `#pushed` reports every push failure as a rejection → fixed (keeps the last error; test "the release fails after three failed pushes with the last error")
- No test covers a merge-commit history → fixed (test "a merge commit history releases and bootstraps like a linear one")
- The first acceptance criterion does not describe real runs → fixed (reworded to two fragments on `main` at the time of one run)
- The dry run's result depends on how `portrait-layout` merges → fixed (two dry runs, merge-commit and squash, both recorded as evidence)
