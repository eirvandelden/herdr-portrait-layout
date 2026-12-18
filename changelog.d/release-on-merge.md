---
level: patch
---

### Added

- Each merge to `main` releases the next version: a release commit, a tag `X.Y.Z` and a GitHub Release. A pull request adds a changelog fragment in `changelog.d/` to choose the bump.
