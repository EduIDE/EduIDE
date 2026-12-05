/********************************************************************************
 * Copyright (C) 2026 EduIDE
 *
 * This program and the accompanying materials are made available under the
 * terms of the MIT License, which is available in the project root.
 *
 * SPDX-License-Identifier: MIT
 ********************************************************************************/

import { inject, injectable } from '@theia/core/shared/inversify';
import { CommonCommands, CommonMenus } from '@theia/core/lib/browser/common-frontend-contribution';
import { FrontendApplicationContribution } from '@theia/core/lib/browser/frontend-application-contribution';
import { ApplicationShell } from '@theia/core/lib/browser/shell/application-shell';
import { Widget } from '@theia/core/lib/browser/widgets/widget';
import { KeybindingContribution, KeybindingRegistry } from '@theia/core/lib/browser/keybinding';
import { ContextKey, ContextKeyService } from '@theia/core/lib/browser/context-key-service';
import { Command, CommandContribution, CommandRegistry } from '@theia/core/lib/common/command';
import { MenuContribution, MenuModelRegistry } from '@theia/core/lib/common/menu';
import { MessageService } from '@theia/core/lib/common/message-service';
import { nls } from '@theia/core/lib/common/nls';
import { isOSX } from '@theia/core/lib/common/os';
import { EditorCommands } from '@theia/editor/lib/browser/editor-command';
import { APP_WINDOW_DISPLAY_MODES, isAppWindow } from './native-shortcuts';

export const NATIVE_SHORTCUTS_CONTEXT_KEY = 'eduideNativeShortcuts';
const TIP_SHOWN_KEY = 'eduide.nativeShortcutsTipShown';
const APP_WINDOW_KEY = 'eduide.appWindow';
// Long enough to read the tip, short enough that nobody has to close it
const TIP_TIMEOUT_MS = 15000;

export namespace NativeShortcutsCommands {
    export const FULL_SCREEN: Command = Command.toLocalizedCommand({
        id: 'eduide.fullScreenWithAllShortcuts',
        label: 'Full Screen with All Shortcuts'
    }, 'eduide/nativeShortcuts/fullScreen');
}

interface KeyboardLock {
    lock(keyCodes?: string[]): Promise<void>;
    unlock(): void;
}

/**
 * Browsers keep Ctrl/Cmd+W, +N and +Shift+T for themselves in a normal tab, so Theia binds Alt variants there.
 * An installed app window and a full screen with Keyboard Lock hand these keys to the page;
 * there we add the usual VS Code bindings on top.
 */
@injectable()
export class NativeShortcutsContribution implements FrontendApplicationContribution, CommandContribution, MenuContribution, KeybindingContribution {

    @inject(ContextKeyService)
    protected readonly contextKeyService: ContextKeyService;

    @inject(MessageService)
    protected readonly messageService: MessageService;

    @inject(ApplicationShell)
    protected readonly shell: ApplicationShell;

    protected contextKey: ContextKey<boolean>;
    protected keyboardLocked = false;
    // An app window in OS full screen reports display-mode fullscreen, so remember that we were one.
    // sessionStorage survives a reload and belongs to this window only, a browser tab never gets it.
    protected appWindow = sessionStorage.getItem(APP_WINDOW_KEY) === 'true';
    protected readonly fullScreenButton = document.createElement('button');
    protected readonly appWindowQueries = APP_WINDOW_DISPLAY_MODES.map(mode => window.matchMedia(`(display-mode: ${mode})`));

    initialize(): void {
        this.contextKey = this.contextKeyService.createKey<boolean>(NATIVE_SHORTCUTS_CONTEXT_KEY, false);
        this.appWindowQueries.forEach(query => query.addEventListener('change', () => this.update()));
        document.addEventListener('fullscreenchange', () => {
            if (!document.fullscreenElement) {
                this.keyboard?.unlock();
                this.keyboardLocked = false;
            }
            this.update();
        });
        this.update();
    }

    onStart(): void {
        this.addFullScreenButton();
        // Plain localStorage: Theia's StorageService prefixes keys with the URL path, which differs per session
        if (this.contextKey.get() || localStorage.getItem(TIP_SHOWN_KEY)) {
            return;
        }
        localStorage.setItem(TIP_SHOWN_KEY, 'true');
        const tip = this.keyboard
            ? nls.localize('eduide/nativeShortcuts/tip',
                'Tip: In a browser tab, Ctrl/Cmd+W closes the tab, not the file. Close files with Alt+W. ' +
                'For the usual shortcuts, install EduIDE as an app or use View > Appearance > Full Screen with All Shortcuts.')
            : nls.localize('eduide/nativeShortcuts/tipWithoutKeyboardLock',
                'Tip: In a browser tab, Ctrl/Cmd+W closes the tab, not the file. Close files with Alt+W.');
        // No action button: Theia keeps notifications with actions open until they are clicked
        this.messageService.info(tip, { timeout: TIP_TIMEOUT_MS });
    }

    registerCommands(commands: CommandRegistry): void {
        commands.registerCommand(NativeShortcutsCommands.FULL_SCREEN, {
            execute: () => this.toggleFullScreen(),
            isEnabled: () => !!this.keyboard,
            isVisible: () => !!this.keyboard,
            isToggled: () => this.keyboardLocked
        });
    }

    registerMenus(menus: MenuModelRegistry): void {
        menus.registerMenuAction(CommonMenus.VIEW_APPEARANCE_SUBMENU_SCREEN, {
            commandId: NativeShortcutsCommands.FULL_SCREEN.id,
            order: '7'
        });
    }

    registerKeybindings(keybindings: KeybindingRegistry): void {
        const when = NATIVE_SHORTCUTS_CONTEXT_KEY;
        // On Linux and Windows the shell in the terminal keeps Ctrl+W (delete word) and Ctrl+N (next history entry)
        const outsideTerminal = isOSX ? when : `${when} && !terminalFocus`;
        keybindings.registerKeybindings(
            { command: CommonCommands.CLOSE_MAIN_TAB.id, keybinding: 'ctrlcmd+w', when: outsideTerminal },
            { command: CommonCommands.NEW_UNTITLED_TEXT_FILE.id, keybinding: 'ctrlcmd+n', when: outsideTerminal },
            { command: EditorCommands.REOPEN_CLOSED_EDITOR.id, keybinding: 'ctrlcmd+shift+t', when }
        );
    }

    protected get keyboard(): KeyboardLock | undefined {
        return (navigator as Navigator & { keyboard?: KeyboardLock }).keyboard;
    }

    protected async toggleFullScreen(): Promise<void> {
        if (document.fullscreenElement) {
            this.keyboard?.unlock();
            await document.exitFullscreen();
            return;
        }
        try {
            await document.documentElement.requestFullscreen();
        } catch (error) {
            this.messageService.warn(nls.localize('eduide/nativeShortcuts/fullScreenFailed', 'The browser did not allow full screen. Click into EduIDE and try again.'));
            return;
        }
        try {
            await this.keyboard?.lock();
            // Full screen may have ended while the lock was pending
            if (document.fullscreenElement) {
                this.keyboardLocked = true;
            } else {
                this.keyboard?.unlock();
            }
        } catch (error) {
            // Declined permission or unsupported: full screen still works, the browser keeps its shortcuts
            console.warn('Keyboard Lock failed', error);
        }
        this.update();
    }

    /** Top right corner of the window, next to the menu bar. */
    protected addFullScreenButton(): void {
        if (!this.keyboard) {
            return;
        }
        const widget = new Widget({ node: this.fullScreenButton });
        widget.id = 'eduide-full-screen-button';
        widget.addClass('eduide-full-screen-button');
        this.fullScreenButton.addEventListener('click', () => this.toggleFullScreen());
        this.shell.topPanel.addWidget(widget);
        this.updateFullScreenButton();
    }

    protected updateFullScreenButton(): void {
        const fullScreen = !!document.fullscreenElement;
        this.fullScreenButton.classList.add('codicon');
        this.fullScreenButton.classList.toggle('codicon-screen-full', !fullScreen);
        this.fullScreenButton.classList.toggle('codicon-screen-normal', fullScreen);
        const tooltip = fullScreen
            ? nls.localize('eduide/nativeShortcuts/exitFullScreenTooltip', 'Leave full screen. The browser takes Ctrl/Cmd+W, +N and +Shift+T back.')
            : nls.localize('eduide/nativeShortcuts/enterFullScreenTooltip',
                'Full screen with all shortcuts: Ctrl/Cmd+W closes the file instead of the browser tab, ' +
                'Ctrl/Cmd+N creates a file, Ctrl/Cmd+Shift+T reopens a closed file. Hold Esc to leave.');
        this.fullScreenButton.title = tooltip;
        this.fullScreenButton.setAttribute('aria-label', tooltip);
    }

    protected update(): void {
        this.updateFullScreenButton();
        if (!this.appWindow && isAppWindow(mode => window.matchMedia(`(display-mode: ${mode})`).matches)) {
            this.appWindow = true;
            sessionStorage.setItem(APP_WINDOW_KEY, 'true');
        }
        this.contextKey?.set(this.appWindow || this.keyboardLocked);
    }
}
