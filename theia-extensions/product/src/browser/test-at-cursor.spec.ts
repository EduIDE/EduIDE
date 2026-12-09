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
import { testsAtLine, testsInFile, topLevelTestsInFile } from './test-at-cursor';

interface Item {
    label: string;
    uri?: string;
    range?: { start: { line: number }, end: { line: number } };
    tests: Item[];
}

const item = (label: string, uri: string | undefined, lines: [number, number] | undefined, tests: Item[] = []): Item =>
    ({ label, uri, range: lines && { start: { line: lines[0] }, end: { line: lines[1] } }, tests });

const FILE = 'file:///home/project/src/test/java/AppTest.java';
// The shape the Java test extension produces: project > package > class > methods
const tree = [
    item('my-project', undefined, undefined, [
        item('com.example', undefined, undefined, [
            item('AppTest', FILE, [5, 20], [
                item('first()', FILE, [7, 10]),
                item('second()', FILE, [12, 18])
            ]),
            item('OtherTest', 'file:///home/project/src/test/java/OtherTest.java', [3, 9])
        ])
    ])
];
const labels = (items: Item[]) => items.map(i => i.label);

test('finds the class and its methods of one file only', () => {
    assert.deepEqual(labels(testsInFile(tree, FILE)), ['AppTest', 'first()', 'second()']);
});

test('the top level of a file is the class, not its methods', () => {
    assert.deepEqual(labels(topLevelTestsInFile(tree, FILE)), ['AppTest']);
});

test('the cursor in a method picks that method', () => {
    assert.deepEqual(labels(testsAtLine(tree, FILE, 8)), ['first()']);
    assert.deepEqual(labels(testsAtLine(tree, FILE, 12)), ['second()']);
});

test('the cursor in the class but outside a method picks the class', () => {
    assert.deepEqual(labels(testsAtLine(tree, FILE, 11)), ['AppTest']);
});

test('the cursor above the class, such as on an import, picks the whole file', () => {
    assert.deepEqual(labels(testsAtLine(tree, FILE, 1)), ['AppTest']);
});

test('a file without tests picks nothing', () => {
    assert.deepEqual(testsAtLine(tree, 'file:///home/project/src/main/java/App.java', 4), []);
});
