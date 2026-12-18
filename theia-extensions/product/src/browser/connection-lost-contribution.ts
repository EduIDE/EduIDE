/********************************************************************************
 * Copyright (C) 2026 EduIDE
 *
 * This program and the accompanying materials are made available under the
 * terms of the MIT License, which is available in the project root.
 *
 * SPDX-License-Identifier: MIT
 ********************************************************************************/

import { inject, injectable } from '@theia/core/shared/inversify';
import { ConnectionStatus, ConnectionStatusService } from '@theia/core/lib/browser/connection-status-service';
import { ConfirmDialog } from '@theia/core/lib/browser/dialogs';
import { FrontendApplicationContribution } from '@theia/core/lib/browser/frontend-application-contribution';
import { MessageService } from '@theia/core/lib/common/message-service';
import { nls } from '@theia/core/lib/common/nls';
import { classifySessionHost, KEEP_ALIVE_MS, OFFLINE_GRACE_MS, SessionHostState } from './connection-lost';

/**
 * Without its connection the IDE still lets you type, but nothing is saved and nothing else reacts.
 * Theia only shows "Offline" in the status bar, which reads like a crash. Say what happened and offer the reload.
 * A regular request to the session host also keeps the login from expiring under an open IDE.
 */
@injectable()
export class ConnectionLostContribution implements FrontendApplicationContribution {

    @inject(ConnectionStatusService)
    protected readonly connectionStatus: ConnectionStatusService;

    @inject(MessageService)
    protected readonly messageService: MessageService;

    protected graceTimer: number | undefined;
    protected dialog: ConfirmDialog | undefined;
    protected loginWarningShown = false;

    onStart(): void {
        this.connectionStatus.onStatusChange(status => status === ConnectionStatus.OFFLINE ? this.wentOffline() : this.cameBack());
        // The status is not replayed: an outage that began while the IDE was loading would go unnoticed
        if (this.connectionStatus.currentStatus === ConnectionStatus.OFFLINE) {
            this.wentOffline();
        }
        window.setInterval(() => this.keepAlive(), KEEP_ALIVE_MS);
    }

    protected wentOffline(): void {
        this.graceTimer ??= window.setTimeout(() => this.askToReload(), OFFLINE_GRACE_MS);
    }

    protected cameBack(): void {
        window.clearTimeout(this.graceTimer);
        this.graceTimer = undefined;
        this.dialog?.close();
        this.dialog = undefined;
    }

    protected async askToReload(): Promise<void> {
        const outage = this.graceTimer;
        const state = await this.sessionHostState();
        // The connection came back meanwhile; a new outage has its own timer and asks for itself
        if (outage === undefined || outage !== this.graceTimer) {
            return;
        }
        this.dialog = new ConfirmDialog({
            title: nls.localize('eduide/connectionLost/title', 'Connection to your session lost'),
            msg: `${this.reason(state)} ${nls.localize('eduide/connectionLost/consequence',
                'You can still type, but nothing is saved, and the terminal and code assistance do not react. ' +
                'A reload discards changes that are not saved yet, so copy them first if you need them.')}`,
            ok: nls.localize('eduide/connectionLost/reload', 'Reload'),
            cancel: nls.localize('eduide/connectionLost/wait', 'Keep waiting')
        });
        if (await this.dialog.open()) {
            window.location.reload();
        }
    }

    protected reason(state: SessionHostState): string {
        switch (state) {
            case 'loginExpired': return nls.localize('eduide/connectionLost/loginExpired', 'Your login has expired. Reload to sign in again.');
            case 'reachable': return nls.localize('eduide/connectionLost/reachable', 'The connection was interrupted. Reload to connect again.');
            default: return nls.localize('eduide/connectionLost/unreachable',
                'EduIDE cannot reach your session: your network is down or the session has ended.');
        }
    }

    protected async keepAlive(): Promise<void> {
        if (await this.sessionHostState() !== 'loginExpired' || this.loginWarningShown) {
            return;
        }
        // Still connected, so do not interrupt: the open connection works until it drops for the first time
        this.loginWarningShown = true;
        const reload = nls.localize('eduide/connectionLost/reload', 'Reload');
        const answer = await this.messageService.warn(nls.localize('eduide/connectionLost/loginExpiredWarning',
            'Your login has expired. Save your work and reload, otherwise EduIDE stops reacting at the next connection drop.'), reload);
        if (answer === reload) {
            window.location.reload();
        }
    }

    /** Asks the session host for this page; the answer tells an expired login from a lost network. */
    protected async sessionHostState(): Promise<SessionHostState> {
        try {
            const response = await fetch(window.location.pathname, { method: 'HEAD', cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(5000) });
            return classifySessionHost(response);
        } catch {
            return classifySessionHost(undefined);
        }
    }
}
