/********************************************************************************
 * Copyright (C) 2026 EduIDE
 *
 * This program and the accompanying materials are made available under the
 * terms of the MIT License, which is available in the project root.
 *
 * SPDX-License-Identifier: MIT
 ********************************************************************************/

import { inject, injectable } from '@theia/core/shared/inversify';
import { FrontendApplicationContribution } from '@theia/core/lib/browser/frontend-application-contribution';
import { KeybindingContribution, KeybindingRegistry } from '@theia/core/lib/browser/keybinding';
import { Command, CommandContribution, CommandRegistry } from '@theia/core/lib/common/command';
import { Emitter } from '@theia/core/lib/common/event';
import { MenuContribution, MenuModelRegistry } from '@theia/core/lib/common/menu';
import { nls } from '@theia/core/lib/common/nls';
import { DebugCommands, DebugMenus } from '@theia/debug/lib/browser/debug-commands';
import { EditorManager } from '@theia/editor/lib/browser/editor-manager';
import * as monaco from '@theia/monaco-editor-core';
import { TerminalService } from '@theia/terminal/lib/browser/base/terminal-service';
import { TestController, TestItem, TestRunProfileKind, TestService } from '@theia/test/lib/browser/test-service';
import { WorkspaceCommands } from '@theia/workspace/lib/browser/workspace-commands';
import { testsAtLine, testsInFile, topLevelTestsInFile } from './test-at-cursor';

export namespace RunShortcutsCommands {
    const category = 'EduIDE';
    export const RUN_AT_CURSOR: Command = Command.toLocalizedCommand(
        { id: 'eduide.run.atCursor', category, label: 'Run Test at Cursor, or the Program' }, 'eduide/run/atCursor');
    export const DEBUG_AT_CURSOR: Command = Command.toLocalizedCommand(
        { id: 'eduide.debug.atCursor', category, label: 'Debug Test at Cursor, or the Program' }, 'eduide/run/debugAtCursor');
    export const RUN_FILE_TESTS: Command = Command.toLocalizedCommand(
        { id: 'eduide.test.runFile', category, label: 'Run Tests in Current File' }, 'eduide/run/fileTests');
    export const DEBUG_FILE_TESTS: Command = Command.toLocalizedCommand(
        { id: 'eduide.test.debugFile', category, label: 'Debug Tests in Current File' }, 'eduide/run/debugFileTests');
    export const RUN_ALL_TESTS: Command = Command.toLocalizedCommand(
        { id: 'eduide.test.runAll', category, label: 'Run All Tests' }, 'eduide/run/allTests');
    export const DEBUG_ALL_TESTS: Command = Command.toLocalizedCommand(
        { id: 'eduide.test.debugAll', category, label: 'Debug All Tests' }, 'eduide/run/debugAllTests');
    export const REPEAT: Command = Command.toLocalizedCommand(
        { id: 'eduide.run.repeat', category, label: 'Repeat Last Run' }, 'eduide/run/repeat');
    export const STOP: Command = Command.toLocalizedCommand(
        { id: 'eduide.run.stop', category, label: 'Stop Running Tests and Programs' }, 'eduide/run/stop');
    // Behind the "Run Test | Debug Test" lenses in the editor; they carry the file and line as arguments
    export const RUN_AT_LINE: Command = { id: 'eduide.test.runAtLine' };
    export const DEBUG_AT_LINE: Command = { id: 'eduide.test.debugAtLine' };
}

/** Languages whose extension shows tests in the Testing view but offers no way to start one from the editor. */
const CODE_LENS_LANGUAGES = ['java'];

const RUN_MENU_TESTS = [...DebugMenus.DEBUG, 'b_eduide_run'];

/**
 * Starting tests and programs from the editor: "Run Test | Debug Test" above each test, and shortcuts
 * without function keys. Ctrl+Alt+R runs what the cursor is in, a test or else the program; Shift adds the debugger.
 */
@injectable()
export class RunShortcutsContribution implements FrontendApplicationContribution, CommandContribution, KeybindingContribution, MenuContribution {

    @inject(TestService)
    protected readonly testService: TestService;

    @inject(EditorManager)
    protected readonly editorManager: EditorManager;

    @inject(CommandRegistry)
    protected readonly commands: CommandRegistry;

    @inject(TerminalService)
    protected readonly terminals: TerminalService;

    protected readonly onDidChangeLenses = new Emitter<monaco.languages.CodeLensProvider>();
    // Test items load lazily; remember what we asked for, an item without children would be asked forever
    protected readonly requested = new Set<TestItem>();
    protected lastRun: (() => void) | undefined;

    onStart(): void {
        const watch = (controller: TestController) => controller.onItemsChanged(() => this.testsChanged());
        this.testService.getControllers().forEach(watch);
        this.testService.onControllersChanged(delta => {
            delta.added?.forEach(watch);
            this.testsChanged();
        });
        this.editorManager.onCurrentEditorChanged(() => this.loadTestsOfCurrentFile());
        const provider: monaco.languages.CodeLensProvider = {
            onDidChange: this.onDidChangeLenses.event,
            provideCodeLenses: model => ({ lenses: this.lenses(model.uri.toString()), dispose: () => { } })
        };
        monaco.languages.registerCodeLensProvider(CODE_LENS_LANGUAGES, provider);
    }

    registerCommands(commands: CommandRegistry): void {
        const { Run, Debug } = TestRunProfileKind;
        const register = (command: Command, execute: (...args: unknown[]) => void) => commands.registerCommand(command, { execute });
        register(RunShortcutsCommands.RUN_AT_CURSOR, () => this.rememberHere((uri, line) => this.runAtCursor(Run, uri, line)));
        register(RunShortcutsCommands.DEBUG_AT_CURSOR, () => this.rememberHere((uri, line) => this.runAtCursor(Debug, uri, line)));
        register(RunShortcutsCommands.RUN_FILE_TESTS, () => this.rememberHere(uri => this.runFileTests(Run, uri)));
        register(RunShortcutsCommands.DEBUG_FILE_TESTS, () => this.rememberHere(uri => this.runFileTests(Debug, uri)));
        register(RunShortcutsCommands.RUN_ALL_TESTS, () => this.remember(() => this.testService.runAllTests(Run)));
        register(RunShortcutsCommands.DEBUG_ALL_TESTS, () => this.remember(() => this.testService.runAllTests(Debug)));
        register(RunShortcutsCommands.REPEAT, () => (this.lastRun ?? (() => this.commands.executeCommand(RunShortcutsCommands.RUN_AT_CURSOR.id)))());
        register(RunShortcutsCommands.STOP, () => this.stop());
        register(RunShortcutsCommands.RUN_AT_LINE, (uri, line) => this.remember(() => this.runAtLine(Run, uri as string, line as number)));
        register(RunShortcutsCommands.DEBUG_AT_LINE, (uri, line) => this.remember(() => this.runAtLine(Debug, uri as string, line as number)));
    }

    registerKeybindings(keybindings: KeybindingRegistry): void {
        // Theia binds Ctrl+Alt+R to "Open Recent Workspace" on Windows and Linux; a session has one workspace only
        keybindings.unregisterKeybinding({ command: WorkspaceCommands.OPEN_RECENT_WORKSPACE.id, keybinding: 'ctrlcmd+alt+r' });
        // "ctrl", not "ctrlcmd": the same physical keys everywhere. Cmd+Alt combinations belong to macOS and Safari.
        keybindings.registerKeybindings(
            { command: RunShortcutsCommands.RUN_AT_CURSOR.id, keybinding: 'ctrl+alt+r' },
            { command: RunShortcutsCommands.DEBUG_AT_CURSOR.id, keybinding: 'ctrl+alt+shift+r' },
            { command: RunShortcutsCommands.RUN_FILE_TESTS.id, keybinding: 'ctrl+alt+k' },
            { command: RunShortcutsCommands.DEBUG_FILE_TESTS.id, keybinding: 'ctrl+alt+shift+k' },
            { command: RunShortcutsCommands.RUN_ALL_TESTS.id, keybinding: 'ctrl+alt+g' },
            { command: RunShortcutsCommands.DEBUG_ALL_TESTS.id, keybinding: 'ctrl+alt+shift+g' },
            { command: RunShortcutsCommands.REPEAT.id, keybinding: 'ctrl+alt+y' },
            { command: RunShortcutsCommands.STOP.id, keybinding: 'ctrl+alt+x' }
        );
    }

    registerMenus(menus: MenuModelRegistry): void {
        [
            RunShortcutsCommands.RUN_AT_CURSOR, RunShortcutsCommands.DEBUG_AT_CURSOR,
            RunShortcutsCommands.RUN_FILE_TESTS, RunShortcutsCommands.DEBUG_FILE_TESTS,
            RunShortcutsCommands.RUN_ALL_TESTS, RunShortcutsCommands.DEBUG_ALL_TESTS,
            RunShortcutsCommands.REPEAT, RunShortcutsCommands.STOP
        ].forEach((command, index) => menus.registerMenuAction(RUN_MENU_TESTS, { commandId: command.id, order: String(index) }));
    }

    protected remember(run: () => void): void {
        this.lastRun = run;
        run();
    }

    /** Remembers the run together with the file and line the cursor is on now, so that a repeat does not follow the cursor. */
    protected rememberHere(run: (uri: string | undefined, line: number) => void): void {
        const editor = this.editorManager.currentEditor?.editor;
        const uri = editor?.uri.toString();
        // Theia 1.74.1 hands out test ranges with lines counted from 1; the editor cursor counts from 0
        const line = editor ? editor.cursor.line + 1 : 0;
        this.remember(() => run(uri, line));
    }

    protected runAtCursor(kind: TestRunProfileKind, uri: string | undefined, line: number): void {
        const tests = uri ? testsAtLine(this.roots(), uri, line) : [];
        if (tests.length > 0) {
            this.testService.runTests(kind, tests);
        } else {
            // No test in this file: run the program, as the Run menu does
            this.commands.executeCommand(kind === TestRunProfileKind.Debug ? DebugCommands.START.id : DebugCommands.START_NO_DEBUG.id);
        }
    }

    protected runFileTests(kind: TestRunProfileKind, uri: string | undefined): void {
        this.testService.runTests(kind, uri ? topLevelTestsInFile(this.roots(), uri) : []);
    }

    protected runAtLine(kind: TestRunProfileKind, uri: string, line: number): void {
        this.testService.runTests(kind, testsAtLine(this.roots(), uri, line));
    }

    protected stop(): void {
        this.testService.getControllers().forEach(controller => controller.testRuns.filter(run => run.isRunning).forEach(run => run.cancel()));
        if (this.commands.isEnabled(DebugCommands.STOP.id)) {
            this.commands.executeCommand(DebugCommands.STOP.id);
        }
        // A program started without the debugger runs in a terminal, out of reach of the debug adapter: send it Ctrl+C
        this.terminals.all.filter(terminal => terminal.kind === 'debug').forEach(terminal => terminal.sendText('\x03'));
    }

    protected roots(): TestItem[] {
        return this.testService.getControllers().flatMap(controller => controller.tests);
    }

    protected lenses(uri: string): monaco.languages.CodeLens[] {
        return testsInFile(this.roots(), uri).filter(test => test.range).flatMap(test => {
            // Test ranges already count lines from 1, as Monaco does
            const line = test.range!.start.line;
            const range = new monaco.Range(line, 1, line, 1);
            return [
                { range, command: { id: RunShortcutsCommands.RUN_AT_LINE.id, title: nls.localizeByDefault('Run Test'), arguments: [uri, line] } },
                { range, command: { id: RunShortcutsCommands.DEBUG_AT_LINE.id, title: nls.localizeByDefault('Debug Test'), arguments: [uri, line] } }
            ];
        });
    }

    protected testsChanged(): void {
        this.loadTestsOfCurrentFile();
        this.onDidChangeLenses.fire(undefined!);
    }

    /** The Testing view loads tests only when a node is expanded. Load the branch that leads to the open file. */
    protected loadTestsOfCurrentFile(): void {
        const uri = this.editorManager.currentEditor?.editor.uri.toString();
        if (!uri) {
            return;
        }
        const visit = (items: readonly TestItem[]) => items.forEach(item => {
            const onPath = !item.uri || uri.startsWith(item.uri.toString());
            if (!onPath) {
                return;
            }
            if (item.canResolveChildren && item.tests.length === 0 && !this.requested.has(item)) {
                this.requested.add(item);
                item.resolveChildren();
            }
            visit(item.tests);
        });
        visit(this.roots());
    }
}
