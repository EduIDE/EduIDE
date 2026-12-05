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
import { nativeShortcutsActive } from './native-shortcuts';

const displayMode = (current: string) => (mode: string): boolean => mode === current;

test('a normal browser tab keeps the browser shortcuts', () => {
    assert.equal(nativeShortcutsActive(displayMode('browser'), false), false);
    assert.equal(nativeShortcutsActive(displayMode('fullscreen'), false), false);
});

test('an installed app window gets the native shortcuts', () => {
    assert.equal(nativeShortcutsActive(displayMode('standalone'), false), true);
    assert.equal(nativeShortcutsActive(displayMode('minimal-ui'), false), true);
    assert.equal(nativeShortcutsActive(displayMode('window-controls-overlay'), false), true);
});

test('a full screen with Keyboard Lock gets the native shortcuts', () => {
    assert.equal(nativeShortcutsActive(displayMode('browser'), true), true);
});
