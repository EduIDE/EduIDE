/********************************************************************************
 * Copyright (C) 2026 EduIDE
 *
 * This program and the accompanying materials are made available under the
 * terms of the MIT License, which is available in the project root.
 *
 * SPDX-License-Identifier: MIT
 ********************************************************************************/

/** The part of Theia's TestItem this file needs, so the logic runs without a browser. */
export interface TestNode<T> {
    readonly uri?: { toString(): string };
    readonly range?: { start: { line: number }, end: { line: number } };
    readonly tests: readonly T[];
}

/** Every test of the file, at any depth: classes and their methods. */
export function testsInFile<T extends TestNode<T>>(roots: readonly T[], uri: string): T[] {
    const found: T[] = [];
    const visit = (items: readonly T[]) => items.forEach(item => {
        if (item.uri?.toString() === uri) {
            found.push(item);
        }
        visit(item.tests);
    });
    visit(roots);
    return found;
}

/** The tests of the file that are not nested in another test of the same file, usually the test class. */
export function topLevelTestsInFile<T extends TestNode<T>>(roots: readonly T[], uri: string): T[] {
    const found: T[] = [];
    const visit = (items: readonly T[]) => items.forEach(item => {
        if (item.uri?.toString() === uri) {
            found.push(item);
        } else {
            visit(item.tests);
        }
    });
    visit(roots);
    return found;
}

/**
 * What "run the test here" means for a cursor line:
 * the innermost test around the cursor, otherwise the whole file, otherwise nothing (the file has no tests).
 */
export function testsAtLine<T extends TestNode<T>>(roots: readonly T[], uri: string, line: number): T[] {
    const around = testsInFile(roots, uri)
        .filter(item => item.range && item.range.start.line <= line && line <= item.range.end.line)
        .sort((a, b) => (a.range!.end.line - a.range!.start.line) - (b.range!.end.line - b.range!.start.line));
    return around.length > 0 ? [around[0]] : topLevelTestsInFile(roots, uri);
}
