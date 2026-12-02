---
name: release
description: Release EduIDE. Use when asked to release, cut a release, make or publish a new version, ship a version, tag a version, or prepare a release candidate of EduIDE. Finds the unreleased changes, proposes the version, checks the EduIDE dependencies it pins, writes CHANGELOG.md, opens the release pull request and runs release.yml.
---

# Releasing EduIDE

A release is two steps with a human in between:

1. a **release pull request** that bumps the version files and moves the
   unreleased CHANGELOG entries under the new version, and
2. after it is merged, a run of **`release.yml`** (`workflow_dispatch`, input
   `version`), which validates, tags, creates the GitHub Release from
   the CHANGELOG section, then builds, publishes and verifies.

Nothing releases on push to `main`. Tags look like `vX.Y.Z`;
images, charts and vsix files carry `X.Y.Z` without the prefix.

## Reference for this repository

Version files: none. The build stamps the version from the tag.

What a release publishes:

| Artifact | Where | Check |
|---|---|---|
| IDE images `base`, `base-standalone`, `base-artemis`, and `<lang>-standalone` and `<lang>-artemis` for `java-17`, `java-25`, `python`, `javascript`, `c`, `rust`, `go` (the list is the matrix in `build.yml`, never copy it) | `ghcr.io/eduide/eduide/<name>:X.Y.Z` and `:X.Y.Z-<sha7>`, amd64 + arm64 | `docker buildx imagetools inspect ghcr.io/eduide/eduide/<name>:X.Y.Z` lists both architectures (the `verify` job does this) |
| GitHub Release | `v` tag + notes from CHANGELOG.md | `gh release view vX.Y.Z -R EduIDE/EduIDE` |

EduIDE dependencies this repository pins:

| Repository | Pinned in | Current pin | How to bump |
|---|---|---|---|
| EduIDE-control-plane (eduide-session) | `images/base-ide/BaseDockerfile`, build arg `EDUIDE_SESSION_COMMIT` | commit of `v0.2.0` | set to the commit of the release tag; latest: `gh release list -R EduIDE/EduIDE-control-plane --exclude-drafts --exclude-pre-releases --limit 1` |
| scorpio | `images/base-ide/package.json.patch`, `theiaPlugins.scorpio` (Open VSX URL, version appears twice) | `3.4.1` | edit both occurrences (Renovate does it too); latest: `gh release list -R EduIDE/scorpio --exclude-drafts --exclude-pre-releases --limit 1` |

Who pins this repository (tell the user after the release):

| Repository | Pinned in |
|---|---|
| EduIDE-Helm | `charts/eduide/Chart.yaml` and `charts/eduide-cluster/Chart.yaml`, `appVersion` |
| EduIDE-image-mannheim | `Dockerfile`, `ARG EDUIDE_VERSION` |

## 1. Find the last release and what is unreleased

```bash
gh release list -R EduIDE/EduIDE --limit 10
LAST=$(gh release list -R EduIDE/EduIDE --exclude-drafts --exclude-pre-releases --limit 1 --json tagName --jq '.[0].tagName')
git fetch origin --tags
git log --first-parent --format='%h %s' "$LAST"..origin/main
```

Read the merged pull requests behind those commits, not only the titles:

```bash
gh pr list -R EduIDE/EduIDE --state merged --base main --limit 100 \
  --search "merged:>$(git log -1 --format=%cI "$LAST")" \
  --json number,title,labels,body,url
```

Also read the `## [Unreleased]` section of `CHANGELOG.md`. If there are no
commits since `$LAST`, say so and stop, unless a dependency bump (step 3) is
the reason for the release.

## 2. Propose a version and let the user decide

Derive it from the changes since `$LAST` (conventional commits and the PR
content, not only the prefix):

| Change | Bump |
|---|---|
| `!` after the type, `BREAKING CHANGE:`, a removed or renamed option, a changed default that alters behaviour, a dependency pin that requires a breaking upgrade | major (minor while the version is `0.x`) |
| `feat`, a new option, a dependency pin that brings features | minor |
| `fix`, `perf`, security fixes, dependency pins with fixes only | patch |
| only `chore`, `ci`, `docs`, `test`, `build` | usually nothing to release; ask |

A prerelease is `X.Y.Z-rc.N`, only when the user asks for one or wants to test
before a stable release. `N` starts at 1 and continues after the highest
existing `-rc.N` of that `X.Y.Z`.

**Ask the user** with a question (the AskUserQuestion tool when available):
the proposed version as the first option, with a one-line reason
("minor: 2 features, 3 fixes, no breaking change"), the next lower and higher
bump, and the release candidate variant. Never continue on a guessed version.

## 3. Check every EduIDE dependency

For each row of "EduIDE dependencies":

1. Read the current pin from the file.
2. Find the latest release of that repository:
   `gh release list -R EduIDE/<repo> --exclude-drafts --exclude-pre-releases --limit 1`
   (for a prerelease of this repository, also look at its prereleases).
3. Check whether it has unreleased changes on main:
   `gh api repos/EduIDE/<repo>/compare/<its last tag>...main --jq '.ahead_by, (.commits[].commit.message | split("\n")[0])'`

Then, per dependency:

- **Pin is older than the latest release:** show the user both versions and
  the dependency's release notes in between, and ask whether to bump the pin
  in this release. A bump goes into the release pull request and into the
  `### Dependencies` notes.
- **Dependency has unreleased changes on main:** list them and ask whether to
  release that repository first. If yes, follow that repository's release
  skill completely before you continue here:
  - local clone (the EduIDE workspace keeps repositories side by side):
    `../<repo>/.claude/skills/release/SKILL.md`
  - otherwise read it with
    `gh api repos/EduIDE/<repo>/contents/.claude/skills/release/SKILL.md --jq .content | base64 -d`
    and work in a fresh clone or worktree of that repository, never in a
    checkout that has someone else's uncommitted work.

  When it is released, come back here and bump the pin to the new version.
- **Pin is current and the dependency has nothing unreleased:** report it as
  up to date, no question needed.

Never pin an unreleased build (`pr-N`, a commit SHA, `latest`) in a stable
release. If the repository pins one today, say so and ask how to resolve it.

## 4. Write the release notes into CHANGELOG.md

Move the content of `## [Unreleased]` under a new heading and leave an empty
`## [Unreleased]` above it. release.yml copies exactly this section into the
GitHub Release, so write it for the people who install or use the release,
not for the people who wrote the code:

```markdown
## [Unreleased]

## [X.Y.Z] - YYYY-MM-DD

One or two sentences: what this release is about, in words a lecturer understands.

### For users

#### Students

- What a student can do now, or what no longer goes wrong, as the student sees it ([#123](https://github.com/EduIDE/EduIDE/pull/123))

#### Instructors

- What changes for course setup, start links or exercises ([#124](https://github.com/EduIDE/EduIDE/pull/124))

#### Administrators

- What changes for the person who installs and runs EduIDE, with option names and defaults ([#125](https://github.com/EduIDE/EduIDE/pull/125))

Upgrade notes:

- What an administrator has to do beyond installing the new version

### Security

- Fixed vulnerabilities (name the package and the new version) and changes that protect users or data ([#126](https://github.com/EduIDE/EduIDE/pull/126))

### Dependencies

- EduIDE-control-plane 0.2.2 -> 0.2.3 ([release notes](https://github.com/EduIDE/EduIDE-control-plane/releases/tag/v0.2.3))

### Development

- What only matters to people who work on this repository: APIs, CI, tests, tooling

### Other

- Everything else, for example docs
```

The groups and their order are the same in every EduIDE repository
(EduIDE, EduIDE-Helm, EduIDE-control-plane, scorpio), so a reader finds
their part in the same place in every release.

Rules:

- Sort every entry by who reads it, not by the kind of change: a fix that a
  student notices goes under Students, a new option under Administrators.
  An entry appears once. Breaking changes go first in their group, marked
  **Breaking:**, with what the reader has to do.
- Write the user groups in plain words: what someone can do now, or what is
  different. Option names, object kinds and code belong under Administrators
  and Development only. Start an entry that deserves it with a short bold
  lead ("**Git without a token.**").
- Every entry links its pull request. Find it with `gh pr list --search <sha>`
  when the Unreleased entry has none.
- Leave out empty groups. Merge entries that describe one change. Leave out
  pure CI, test and refactoring changes unless a user can notice them.
- Security lists fixed vulnerabilities and changes that protect users or
  data. A dependency bump that only fixes a vulnerability goes there, every
  other bump under Dependencies, naming old and new version and linking the
  release notes of the dependency.
- Add "Upgrade notes:" under Administrators when an administrator has to do
  something beyond installing the new version.
- If an earlier `-rc.N` of this version got a section of its own, copy its
  entries into the stable section: the stable notes cover everything since the
  last stable release.
- Use hyphens, never em or en dashes.

## 5. Open the release pull request

On a branch `release/X.Y.Z` from the latest `origin/main`:

1. Apply the dependency bumps agreed in step 3.
2. Write the CHANGELOG section from step 4.
3. Run the repository's checks (see AGENTS.md / CI) and anything a version
   bump regenerates.

Show the user the diff and ask before committing and pushing. Then:

```bash
git commit -m "chore(release): X.Y.Z"
git push -u origin release/X.Y.Z
gh pr create -R EduIDE/EduIDE --title "chore(release): X.Y.Z" --body-file <notes plus the dependency table>
```

Give the user the PR link, watch CI and fix failures. Do not merge it yourself
unless the user asks.

**Release candidate shortcut:** a `-rc.N` needs no release pull request.
release.yml does not check version files for a prerelease and falls back to the
Unreleased section for the notes. Dispatch it from the branch to test
(step 6 with `--ref <branch>`). A prerelease never becomes "latest". Its
entries stay under Unreleased, so the later stable section still lists every
change since the last stable release.

## 6. Run release.yml after the merge

```bash
START=$(date -u +%Y-%m-%dT%H:%M:%SZ)
gh workflow run release.yml -R EduIDE/EduIDE --ref main -f version=X.Y.Z
# The run of this dispatch: yours, created after START. The release
# concurrency group runs one release per repository at a time.
ME=$(gh api user --jq .login)
until RUN=$(gh run list -R EduIDE/EduIDE --workflow release.yml --event workflow_dispatch \
    --user "$ME" --created ">=$START" --limit 1 --json databaseId --jq '.[0].databaseId // empty') \
    && [[ -n "$RUN" ]]; do sleep 3; done
gh run watch "$RUN" -R EduIDE/EduIDE --exit-status
```

If a job waits for an environment approval (`prod`), tell the user to approve
it in the run page. If the `release` job fails, its message says what to fix;
fix it in a new pull request. Until the last job (`publish-release`) succeeds,
the GitHub Release is a draft and the tag does not exist. If a later job
fails, fix the cause and use "Re-run failed jobs": the draft is reused and
jobs that succeeded do not run again. A rerun builds the original commit, so
when the fix is a code change, merge it and dispatch again. A new dispatch of the same version
replaces the leftover draft, but fails where a version cannot be pushed twice
(a chart, Open VSX), so prefer the rerun. Once the release is published, never
delete its tag or release; ship the next patch version instead.

Image builds: if an image build or its multi-arch merge fails, "Re-run failed
jobs" cannot reuse the per-architecture digests of the earlier attempt (the
shared builder names them per attempt). Use "Re-run all jobs" instead; the
release is still a draft, so the rerun replaces it and pushes the images again.

## 7. Verify what was published

Check every row of "What a release publishes" with the command in its Check
column (the `verify` job already ran them), and that the release is public:

```bash
gh release view vX.Y.Z -R EduIDE/EduIDE --json url,isDraft,isPrerelease,assets --jq '{url, isDraft, isPrerelease, assets: [.assets[].name]}'
```

Report to the user: the release link, the artifacts with their check result,
and every row of "Who pins this repository" with its current pin, so they can
decide whether to bump it next (that repository's release skill does it).
