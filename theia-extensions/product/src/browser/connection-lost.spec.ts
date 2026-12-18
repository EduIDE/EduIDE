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
import { classifySessionHost } from './connection-lost';

test('no answer at all means the host is unreachable', () => {
    assert.equal(classifySessionHost(undefined), 'unreachable');
});

test('a redirect or 401/403 means the login has expired', () => {
    assert.equal(classifySessionHost({ type: 'opaqueredirect', status: 0 }), 'loginExpired');
    assert.equal(classifySessionHost({ type: 'basic', status: 401 }), 'loginExpired');
    assert.equal(classifySessionHost({ type: 'basic', status: 403 }), 'loginExpired');
});

test('a normal answer means only this tab lost its connection', () => {
    assert.equal(classifySessionHost({ type: 'basic', status: 200 }), 'reachable');
});

test('an error answer, such as from a session that has ended, means unreachable', () => {
    assert.equal(classifySessionHost({ type: 'basic', status: 404 }), 'unreachable');
    assert.equal(classifySessionHost({ type: 'basic', status: 503 }), 'unreachable');
});
