# Changelog

Release notes of the EduIDE images. `release.yml` copies the section of a version into its GitHub Release, see `.claude/skills/release/SKILL.md`.

## [Unreleased]

## [3.3.0] - 2026-12-18

EduIDE 3.3.0 makes "Run" run and "Debug" debug: tests and programs no longer start in the debugger by accident, Java tests can be started from the editor and with shortcuts, and the IDE tells you when it has lost the connection to your session instead of silently standing still.

### For users

#### Students

- **"Run" no longer starts the debugger.** "Run Test" in the Testing view and "Run" above `main` used to stop at breakpoints and switch to the Debug view, as if you had chosen "Debug". Run now runs, Debug debugs, Stop ends a run that was started without the debugger, and a finished run no longer stays listed as running. ([#281](https://github.com/EduIDE/EduIDE/pull/281))
- **Start a test from the editor.** Java test files show "Run Test | Debug Test" above every test class and test method. ([#281](https://github.com/EduIDE/EduIDE/pull/281))
- **Shortcuts without function keys.** Ctrl+Alt+R runs the test at the cursor, or the program when the file has no tests. Ctrl+Alt+Shift+R does the same with the debugger. Ctrl+Alt+K runs the tests of the current file, Ctrl+Alt+G all tests (add Shift to debug), Ctrl+Alt+Y repeats the last run and Ctrl+Alt+X stops what is running. On a Mac it is the Control key, not Command. The letters are the ones printed on your keyboard, so on a German keyboard Y is the key labelled Y. All of them are in the Run menu. ([#281](https://github.com/EduIDE/EduIDE/pull/281))
- **The IDE says so when it loses the connection.** After ten seconds without a connection a dialog explains what happened (network, expired login or ended session) and offers a reload. Before, the editor still accepted typing while saving, the terminal and code assistance silently stopped. ([#281](https://github.com/EduIDE/EduIDE/pull/281))
- **No more dead IDE after a short network drop.** The IDE could reconnect and still stop reacting until the page was reloaded. An open IDE also asks its session for a page every two minutes, which keeps the login from expiring while you work. ([#281](https://github.com/EduIDE/EduIDE/pull/281))
- **The browser tab shows the EduIDE logo.** The IDE tab used the old Theia icon and now shows the EduIDE logo, in the same proportions as on the landing page. ([#282](https://github.com/EduIDE/EduIDE/pull/282))

#### Instructors

- **Tell your students about the new shortcuts.** Tests and programs can be started without the mouse and without function keys, see the list under Students. "Open Recent Workspace" lost its shortcut Ctrl+Alt+R on Windows and Linux, because a session has one workspace only. ([#281](https://github.com/EduIDE/EduIDE/pull/281))

#### Administrators

- **An expired login now shows up as a warning in the IDE.** When the gateway answers an open IDE with 401, the student sees "Your login has expired" with a Reload button. With EduIDE-control-plane 3.2.0 and older this can happen after about ten minutes of quiet work, because the gateway loses the login when two requests are each more than five minutes apart; the request every two minutes avoids that while the tab is awake. The fix itself is in the control plane release after 3.2.0. ([#281](https://github.com/EduIDE/EduIDE/pull/281))

### Security

- Go 1.27.5 in the Go image, Gradle 9.9.4 in the Gradle templates of the Java 17 and Java 25 images, and unzipper 0.12.5 (GHSA-2756-j7rr-9464, high), used by `@theia/ffmpeg` at build time ([#286](https://github.com/EduIDE/EduIDE/pull/286))
- semver 5.7.3, 6.3.2 and 7.8.6 (GHSA-rfgr-cjwv-66j6, ReDoS in range parsing, medium). The IDE server loads semver at runtime through the plugin deployer of `@theia/plugin-ext`; lerna and nx pin it exactly, so two resolutions raise their copies ([#287](https://github.com/EduIDE/EduIDE/pull/287))

### Dependencies

- Artemis extension 1.2.9 -> 1.3.0 in the Artemis images ([#285](https://github.com/EduIDE/EduIDE/pull/285))
- `eduide-session` 0.3.0, now built from EduIDE-control-plane 3.1.0 -> 3.2.0; the extension itself is unchanged ([release notes](https://github.com/EduIDE/EduIDE-control-plane/releases/tag/v3.2.0))

### Development

- Four Theia bugs are patched in place: the patches live in `patches/` and are applied on install, and the build stops when one no longer fits. See `docs/theia-patches.md`. ([#281](https://github.com/EduIDE/EduIDE/pull/281))

## [3.2.0] - 2026-12-07

EduIDE 3.2.0 keeps your work from closing by accident: the browser asks before it closes the IDE tab, and EduIDE installed as an app gets the usual VS Code shortcuts.

### For users

#### Students

- **No more lost tab on Cmd+W / Ctrl+W.** The browser now asks before it closes or leaves the IDE tab. Browsers reserve Cmd+W / Ctrl+W for closing the tab, so close the current file with Alt+W instead. You can turn the question off with the setting `application.confirmExit` (`ifRequired` asks only for unsaved changes) ([#271](https://github.com/EduIDE/EduIDE/pull/271))
- **The usual shortcuts in the app and in full screen.** In EduIDE installed as an app, and in the new full screen with all shortcuts (Chrome and Edge: the button in the top right corner or View > Appearance > "Full Screen with All Shortcuts"), Ctrl/Cmd+W closes the file, Ctrl/Cmd+N creates a file and Ctrl/Cmd+Shift+T reopens a closed file. In a browser tab the browser keeps these keys, so Alt+W, Alt+N and Alt+Shift+T stay the shortcuts there. A one-time tip in the IDE explains this and disappears after 15 seconds. Guide: [Keyboard Shortcuts](https://eduide.github.io/Docs/student/getting-started/keyboard-shortcuts) ([#272](https://github.com/EduIDE/EduIDE/pull/272))

#### Instructors

- **Tell your students about the new question before closing.** The browser now asks "Leave site?" when a student closes the IDE tab or presses Cmd+W / Ctrl+W. This is new and intended, not an error ([#271](https://github.com/EduIDE/EduIDE/pull/271))

### Security

- tar 8.1.3 (16 advisories fixed only in tar 8). node-gyp now uses the Node headers the image ships and no longer downloads them ([#270](https://github.com/EduIDE/EduIDE/pull/270))
- cross-spawn 7.1.2 ([#267](https://github.com/EduIDE/EduIDE/pull/267)), dompurify 3.5.1 (`SAFE_FOR_TEMPLATES` bypass, [#269](https://github.com/EduIDE/EduIDE/pull/269)), engine.io 6.6.13 (GHSA-c8pq-854x-25q2, high, denial of service) and terser 5.51.4 ([#278](https://github.com/EduIDE/EduIDE/pull/278))

### Development

- Release notes are grouped by reader: users by role, security, dependencies, development, other ([#268](https://github.com/EduIDE/EduIDE/pull/268))

## [3.1.0] - 2026-12-02

EduIDE 3.1.0 brings **Git accounts** into the IDE: connect your GitHub or GitLab account once on the landing page, and Git in the IDE works with your private repositories without a token. The Java images also need clearly less memory.

### For users

#### Students

- **Git without a token.** With a connected Git account, `git clone`, `git pull` and `git push` work for the repository your session was started with. Guide: [Connect a Git account](https://eduide.github.io/Docs/student/learning/connect-git-account) ([#251](https://github.com/EduIDE/EduIDE/pull/251))
- **Approve another repository from the IDE.** When your session needs a further private repository, the IDE shows a notice with the button "Approve". Confirm on the landing page and repeat the Git command ([#251](https://github.com/EduIDE/EduIDE/pull/251))
- **Clear messages and a retry.** When a clone is refused, the IDE shows why (connect an account, no access, approve the repository) and offers "Retry", so you do not have to restart the session ([#251](https://github.com/EduIDE/EduIDE/pull/251))
- **Faster Java sessions.** The Java language server uses less CPU while it imports and builds a project
- File > "Back to Start Page" is now "Back to Landing Page", and the status bar says "Temporary session" instead of "Temporary workspace"

#### Instructors

- Exercises started from Artemis are found again after a session restart when students use Git accounts, instead of the message that the exercise was not cloned

#### Administrators

- **Less memory per Java session.** The Java language server needs about 250 to 450 MB less memory once idle. Details: [docs/java-image-memory-tuning.md](https://github.com/EduIDE/EduIDE/blob/v3.1.0/docs/java-image-memory-tuning.md)
- Git accounts need EduIDE-control-plane 3.1.0 and a configured Git provider. Without one, the images behave as before. Guide: [Git accounts for administrators](https://eduide.github.io/Docs/admins/platform/git-accounts)

### Security

- `tar` 7.5.24 ([#265](https://github.com/EduIDE/EduIDE/pull/265))
- `cross-spawn` 7 ([#264](https://github.com/EduIDE/EduIDE/pull/264))
- `js-yaml` resolves to 4.3.2 for every package that asks for version 4; a stale pin had forced 3.x on some ([#266](https://github.com/EduIDE/EduIDE/pull/266))

### Dependencies

- Scorpio 3.4.1 -> 3.5.0 ([release notes](https://github.com/EduIDE/scorpio/releases/tag/v3.5.0))
- `eduide-session` 0.3.0, from EduIDE-control-plane 3.1.0 ([release notes](https://github.com/EduIDE/EduIDE-control-plane/releases/tag/v3.1.0))

### Other

- Docs, comments and `AGENTS.md` follow the [EduIDE glossary](https://eduide.github.io/Docs/glossary)

## [3.0.1] - 2026-11-23

### Changes

- New workspaces start empty, so `git clone <url> .` works, and a repository's or template's own `.vscode/settings.json` now wins over the image defaults. The image settings moved out of the workspace: shared ones into the Theia preferences defaults, language specific ones into `/home/theia/.theia-ide/settings.json`. Existing workspaces keep their old `/home/project/.vscode/settings.json`, students can delete it ([#250](https://github.com/EduIDE/EduIDE/pull/250))

### Dependencies

- scorpio 3.3.0 -> 3.4.1: Clone Repository button in Source Control that clones into the workspace root ([#250](https://github.com/EduIDE/EduIDE/pull/250), [3.4.0](https://github.com/EduIDE/scorpio/releases/tag/v3.4.0), [3.4.1](https://github.com/EduIDE/scorpio/releases/tag/v3.4.1))

### Fixes

- A session needs about 100 to 300 MB less memory, depending on the language: the file watcher runs in the server process (`--no-cluster`), every image limits glibc to two malloc arenas (`MALLOC_ARENA_MAX=2`), the spell checker is off by default (turn it on with `"cSpell.enabled": true`), and the Go image turns gopls telemetry off ([docs/ide-memory-tuning.md](docs/ide-memory-tuning.md), [#248](https://github.com/EduIDE/EduIDE/pull/248))

## [3.0.0] - 2026-11-23

### Breaking changes

- The images run with the Go control plane (EduIDE-control-plane) only: the base image ships the `eduide-session` extension (built from EduIDE-control-plane v0.2.3) instead of the data bridge and `theia-cloud-monitor`, and webviews and the HTML preview use the fixed host `webview.{{hostname}}` (`THEIA_WEBVIEW_EXTERNAL_ENDPOINT`, `THEIA_MINI_BROWSER_HOST_PATTERN`) instead of `{{uuid}}.webview.{{hostname}}`. Scorpio 3.3.0 looks up `eduide.eduide-session`. The browser input reporting of the customization extension is removed, `eduide-session` sends the heartbeats
- Every language comes in two editions instead of per-university images: `ghcr.io/eduide/eduide/<lang>-artemis` (with the Artemis extension) and `<lang>-standalone` (git credentials cached in memory for 3 hours), both on Ubuntu 26.04. The images `java-17`, `java-25`, `python`, `javascript`, `c`, the `*-templates` images and `thm-java-25` get no new tags. Installation-specific images derive FROM an edition image (template repository EduIDE/EduIDE-image-mannheim) ([#221](https://github.com/EduIDE/EduIDE/pull/221))
- Live Preview is removed; HTML preview uses Theia's mini browser ("Open Preview to the Side") ([#221](https://github.com/EduIDE/EduIDE/pull/221))

### Features

- Every language image writes `/opt/eduide/template.json` (variants, installed tool and extension versions, image version) and carries it as the OCI index annotation `io.eduide.template` for the Go control plane
- File > Back to Start Page returns to the installation's landing page and replaces Close Workspace, which only left an empty IDE. The session keeps running
- Rust is back and Go is new, with starter templates for Python, Node (TypeScript), Web (TypeScript), Cargo and Go next to the Java and C ones. Scorpio applies a template from `/home/theia/templates` when a session starts without a repository ([#222](https://github.com/EduIDE/EduIDE/pull/222))
- Spell checker (English, German), Error Lens and EditorConfig in every image; the Python images ship numpy, pandas, matplotlib, uv and ruff, and Ruff formats Python on save ([#221](https://github.com/EduIDE/EduIDE/pull/221))
- Experience levels apply to every language and take effect immediately; the status bar shows "Temporary workspace" or "Saved workspace" ([#220](https://github.com/EduIDE/EduIDE/pull/220))
- The Explorer is open when a session starts, and a little wider (24% of the window instead of 19.1%), so students see their files without opening it by hand; a layout the student arranged is kept on reload
- Browser input now counts as session activity, so a session that is in use is not stopped as idle ([#218](https://github.com/EduIDE/EduIDE/pull/218))

### Fixes

- The Artemis edition sets `DATA_BRIDGE_ENABLED=true` in every language image, so the Artemis extension fetches its login from `eduide-session` (the Go control plane does not set it per session like the Java operator did)
- Git trusts `/home/project` (system `safe.directory`), so cloning into a workspace volume root owned by root no longer fails with "dubious ownership"
- The browser tab and window title name the application EduIDE ([#219](https://github.com/EduIDE/EduIDE/pull/219))
- The Welcome page no longer offers `Open Version Control` and `Open new Terminal` while the Beginner level (or an override) turns Source Control and the terminal off ([#229](https://github.com/EduIDE/EduIDE/pull/229))
- The Welcome page stays centered and no longer cuts off its right column next to the open Explorer
- EduIDE Light is readable: search match highlights, buttons, menu selection and the focus border use a darker teal with at least 4.5:1 contrast instead of the dark theme's accent colors; the side panel, activity bar and tabs are set apart from the editor by borders and darker grays, and inactive activity bar icons and UI text are darker
- C sessions with a Makefile no longer open with the Makefile Tools "Configuring project ... Do you want to continue?" dialog, which swallowed the student's first action; the images and the Make template turn off `makefile.configureOnOpen`, `makefile.configureOnEdit` and `makefile.configureAfterCommand` (clangd provides IntelliSense and does not use that configure)

### Changes

- Smaller images: the language images no longer copy `/home/theia/node_modules` (about 300 MB; the backend is bundled into `applications/browser/lib`), and `java-25` uses the universal `redhat.java` 1.58.0 without its embedded JRE (about 134 MB; the language server runs on the image's JDK 25). `java-25` also moves from a `redhat.java` nightly to that stable release
- Browser only: the Electron application, the launcher and updater extensions and the Electron code of the product extension are removed, as are `@theia/plugin-dev` and `@theia/metrics` (243 npm packages fewer in `yarn.lock`)
- The unpublished Haskell, OCaml and Swift images, the old Theia IDE logo and an orphaned template file are removed
- The Artemis edition sets `GRADLE_PREWARM_AUTO_CONFIRM=true` (Java images and the base), so scorpio starts the Gradle prewarm without a prompt; standalone editions keep the prompt

### Security

- The unpublished `swift` image binds the IDE to `127.0.0.1` like the published ones, and the retired `-no-ls`, `languageserver` and `theia-ls-setup` directories are removed
- Downloads of rustup, Bazelisk and the Artemis extension are checked against pinned SHA-256 sums; the Python packages and the `alpine/git` stage are pinned to versions. The Artemis extension is no longer re-downloaded without the checksum in the language images. Plugin vsix downloads from `package.json` remain pinned by version only
- The local compose file publishes its ports on `127.0.0.1` only
- A manual run of the image build refuses version tags (`1.2.3`, `1.2.3-rc.1`); only the release workflow publishes those

### Dependencies

- **Security:** Artemis extension 1.2.9: a `.vscode/settings.json` in an opened repository can no longer set the Artemis server URL and so receive the student's Artemis login ([#244](https://github.com/EduIDE/EduIDE/pull/244)); 1.2.7 before it loads the exercise description in EduIDE sessions started from Artemis ([#243](https://github.com/EduIDE/EduIDE/pull/243))
- `eduide-session` built from EduIDE-control-plane v0.2.3 (the extension is unchanged since v0.2.0) and Scorpio 3.3.0
- Scorpio 3.0.0 (TEMPLATE bootstrap, independent of Artemis; never clears a non-empty workspace; asks before running the repository's Gradle wrapper unless the image sets `GRADLE_PREWARM_AUTO_CONFIRM=true`, which the Artemis Java images do), EduIDE-data-bridge 2.0.0 (per-instance token required, needs EduIDE-Cloud 3.0.0 and EduIDE-Helm 3.0.0) and the EduIDE-Cloud monitor extension 3.0.0
- npm dependency updates of the launcher and updater extensions ([#226](https://github.com/EduIDE/EduIDE/pull/226))

