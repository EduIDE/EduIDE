/********************************************************************************
 * Copyright (C) 2026 EduIDE
 *
 * This program and the accompanying materials are made available under the
 * terms of the MIT License, which is available in the project root.
 *
 * SPDX-License-Identifier: MIT
 ********************************************************************************/

/** Display modes of an installed app window; `browser` is a normal tab. */
export const APP_WINDOW_DISPLAY_MODES = ['standalone', 'minimal-ui', 'window-controls-overlay'];

/**
 * Browsers hand Ctrl/Cmd+W, +N and +Shift+T to the page only in an installed app window
 * or in a full screen with Keyboard Lock.
 */
export function nativeShortcutsActive(displayModeMatches: (mode: string) => boolean, keyboardLocked: boolean): boolean {
    return keyboardLocked || APP_WINDOW_DISPLAY_MODES.some(displayModeMatches);
}
