/********************************************************************************
 * Copyright (C) 2026 EduIDE
 *
 * This program and the accompanying materials are made available under the
 * terms of the MIT License, which is available in the project root.
 *
 * SPDX-License-Identifier: MIT
 ********************************************************************************/

import * as assert from 'node:assert/strict';
import { test } from 'node:test';
import { isAppWindow } from './native-shortcuts';

const displayMode = (current: string) => (mode: string): boolean => mode === current;

test('a normal browser tab is no app window, also in full screen', () => {
    assert.equal(isAppWindow(displayMode('browser')), false);
    assert.equal(isAppWindow(displayMode('fullscreen')), false);
});

test('an installed app window is one in every app display mode', () => {
    assert.equal(isAppWindow(displayMode('standalone')), true);
    assert.equal(isAppWindow(displayMode('minimal-ui')), true);
    assert.equal(isAppWindow(displayMode('window-controls-overlay')), true);
});
