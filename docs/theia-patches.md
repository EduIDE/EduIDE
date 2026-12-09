# Patches to Theia

EduIDE fixes four Theia bugs in place until the fixes arrive with a Theia release.
The patches are plain `patch-package` files in `patches/`, applied to `node_modules/@theia/*` by the root `postinstall` script (`theia-patch && patch-package --error-on-fail`).
`patch-package` comes with `@theia/cli`, so there is no extra dependency.

| Patch | What it fixes | Drop it when |
|---|---|---|
| `@theia+plugin-ext+1.74.1.patch` | "Run" from an extension started the debugger. The Java test and debug extensions put `noDebug: true` into the launch configuration, and `$startDebugging` overwrote it with the unset `noDebug` option. "Run Test" in the Testing view and the "Run" lens above `main` stopped at breakpoints and opened the Debug view. | Theia merges options without erasing set values (not fixed upstream as of 1.77.1). |
| `@theia+debug+1.74.1.patch` | Stop did not end a run without the debugger. Such a session never reports "initialized", so Theia sent `disconnect` with `terminateDebuggee: false` and the Java debug adapter left the test process running. A program run without the debugger never ended in the Debug view either: Theia answered `runInTerminal` with the pid of the shell as `processId`, so the adapter waited for the shell to exit and every further Run added another "running" session. | Theia sends `terminateDebuggee: true` for runs without the debugger and reports the shell as `shellProcessId` (not fixed upstream as of 1.77.1). |
| `@theia+core+1.74.1.patch` | After a short network drop the IDE looked alive but nothing reacted. The old socket reported its disconnect after the reconnect, and the server closed the connection of the new socket. Backport of [eclipse-theia/theia#18338](https://github.com/eclipse-theia/theia/pull/18338). | EduIDE moves to Theia 1.78 or later. |

## On a Theia upgrade

The file names carry the Theia version.
With another version `patch-package` still tries to apply the patch and stops the install if it does not fit (`--error-on-fail`), so a build never ships silently without a fix.
For each patch, check whether the new Theia version contains the fix:

- If it does, delete the patch file.
- If it does not, make the change again in `node_modules/@theia/<package>/lib/...` and run `npx patch-package @theia/<package>` to write the new file, then delete the old one.

The patches change the compiled `lib/` files, because the application bundle is built from those.

## Check by hand

Run a Java image, set a breakpoint in a test and in `main`, and compare the JVM arguments of the started process:

| Action | Expected |
|---|---|
| Testing view "Run Test", lens "Run Test", lens "Run" above `main`, Ctrl+Alt+R | no `-agentlib:jdwp`, breakpoint ignored |
| "Debug Test", lens "Debug", Ctrl+Alt+Shift+R | `-agentlib:jdwp`, stops at the breakpoint |
| Ctrl+Alt+X (or Stop in the Debug view) during any of them | the process is gone within seconds |
| Ctrl+Alt+R in a program that prints one line, three times | the Debug view shows no running session afterwards |

The lenses must sit directly above the test class and the test method, and Ctrl+Alt+R on the line of the method name must run only that method. Theia 1.74.1 hands out test ranges with lines counted from 1 instead of 0; `run-shortcuts-contribution.ts` relies on that, so a Theia release that corrects it moves the lenses one line up.

For the reconnect patch: `docker pause` the container for two minutes, `docker unpause` it, then run a test. The "Connection to your session lost" dialog must appear and close by itself, and the IDE must react again without a reload.

CI installs with `--ignore-scripts` in `extension-tests.yml`, so the patches are only applied in the image build (`images/base-ide/BaseDockerfile` copies `patches/` before `yarn install`).
