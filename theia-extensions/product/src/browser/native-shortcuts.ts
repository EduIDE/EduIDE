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
 * Browsers hand Ctrl/Cmd+W, +N and +Shift+T to the page in an installed app window.
 * A normal tab, also in full screen, keeps them.
 */
export function isAppWindow(displayModeMatches: (mode: string) => boolean): boolean {
    return APP_WINDOW_DISPLAY_MODES.some(displayModeMatches);
}
