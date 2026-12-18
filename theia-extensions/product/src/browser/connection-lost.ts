/********************************************************************************
 * Copyright (C) 2026 EduIDE
 *
 * This program and the accompanying materials are made available under the
 * terms of the MIT License, which is available in the project root.
 *
 * SPDX-License-Identifier: MIT
 ********************************************************************************/

/** How long the IDE may stay offline before we ask the user to reload. Short drops heal by themselves. */
export const OFFLINE_GRACE_MS = 10_000;
/**
 * How often an open IDE asks its own host for a page, so the gateway keeps renewing the login.
 * Must stay well below the lifetime of the ID token (5 minutes): the gateway loses the login when
 * two requests in a row are each more than one token lifetime apart.
 */
export const KEEP_ALIVE_MS = 2 * 60_000;

export type SessionHostState =
    /** The host answers: only the connection of this tab is gone. */
    | 'reachable'
    /** The gateway wants a new login. A reload goes through the login and comes back. */
    | 'loginExpired'
    /** No answer or an error: no network, or the session has ended. */
    | 'unreachable';

/** Reads the answer to a plain request to the session host, made with `redirect: 'manual'`. */
export function classifySessionHost(response: { type: string, status: number } | undefined): SessionHostState {
    if (!response) {
        return 'unreachable';
    }
    // The gateway answers an expired login with a redirect to the identity provider or with 401
    if (response.type === 'opaqueredirect' || response.status === 401 || response.status === 403) {
        return 'loginExpired';
    }
    return response.status >= 200 && response.status < 300 ? 'reachable' : 'unreachable';
}
