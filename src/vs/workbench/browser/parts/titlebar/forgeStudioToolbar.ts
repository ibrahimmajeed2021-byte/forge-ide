/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import './media/forgeStudioToolbar.css';
import { addDisposableListener } from '../../../../base/browser/dom.js';
import { toAction, IAction } from '../../../../base/common/actions.js';
import { Event } from '../../../../base/common/event.js';
import { Disposable, toDisposable } from '../../../../base/common/lifecycle.js';
import { localize } from '../../../../nls.js';
import { ICommandService } from '../../../../platform/commands/common/commands.js';
import { IContextMenuService } from '../../../../platform/contextview/browser/contextView.js';
import { ILabelService } from '../../../../platform/label/common/label.js';
import { INotificationService } from '../../../../platform/notification/common/notification.js';
import { IWorkspaceContextService, WorkbenchState } from '../../../../platform/workspace/common/workspace.js';
import { IWorkbenchLayoutService, Parts } from '../../../services/layout/browser/layoutService.js';

// Forge-owned symbol geometry. No dependency on the upstream action bar or icon font.
const symbols = {
	folder: 'M3 7V5a1 1 0 0 1 1-1h5l2 3h9a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z',
	search: 'M15.5 15.5 21 21 M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
	back: 'm14 5-7 7 7 7', forward: 'm10 5 7 7-7 7',
	down: 'm7 10 5 5 5-5', run: 'M8 4 20 12 8 20Z',
	git: 'M7 7v10m0-5h5a5 5 0 0 0 5-5 M9 5a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z M9 19a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z M19 5a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
	sidebar: 'M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z M9 4v16',
	console: 'M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z M3 14h18 M6 7l3 3-3 3 M12 10h5',
	settings: 'M4 7h16 M4 12h16 M4 17h16 M8 5v4 M15 10v4 M10 15v4',
	more: 'M5 12h.01 M12 12h.01 M19 12h.01',
} as const;
type SymbolName = keyof typeof symbols;

/** Owns only presentation and command dispatch. Existing services remain authoritative. */
export class ForgeStudioToolbar extends Disposable {
	readonly element: HTMLElement;
	private readonly toolsButton: HTMLButtonElement;
	private readonly projectButton: HTMLButtonElement;
	private readonly projectName: HTMLElement;
	private toolsVisible = false;

	constructor(
		private readonly host: HTMLElement,
		private readonly onToolsChange: () => void,
		@ICommandService private readonly commands: ICommandService,
		@IContextMenuService private readonly menus: IContextMenuService,
		@IWorkspaceContextService workspace: IWorkspaceContextService,
		@ILabelService labels: ILabelService,
		@IWorkbenchLayoutService layout: IWorkbenchLayoutService,
		@INotificationService private readonly notifications: INotificationService,
	) {
		super();
		const doc = host.ownerDocument;
		this.element = doc.createElement('div');
		this.element.className = 'forge-studio-toolbar';
		this.element.setAttribute('role', 'group');
		this.element.setAttribute('aria-label', localize('forge.studio.toolbar', "Forge workspace controls"));
		host.prepend(this.element);
		host.classList.add('forge-studio-toolbar-active');
		this._register(toDisposable(() => {
			host.classList.remove('forge-studio-toolbar-active', 'forge-studio-tools-visible');
			this.element.remove();
		}));

		const main = doc.createElement('div');
		main.className = 'forge-studio-main';
		this.element.append(main);
		const brand = doc.createElement('span');
		brand.className = 'forge-studio-brand';
		const mark = doc.createElement('span');
		mark.className = 'forge-studio-mark';
		mark.textContent = 'F';
		mark.setAttribute('aria-hidden', 'true');
		const wordmark = doc.createElement('span');
		wordmark.textContent = 'Forge';
		brand.append(mark, wordmark);
		main.append(brand);

		this.projectButton = this.button(main, 'folder', localize('forge.studio.projects', "Projects"));
		this.projectButton.classList.add('forge-studio-project');
		this.projectName = doc.createElement('span');
		this.projectName.className = 'forge-studio-project-name';
		this.projectButton.append(this.projectName, this.symbol('down'));
		const updateProject = () => {
			const name = workspace.getWorkbenchState() === WorkbenchState.EMPTY ? localize('forge.studio.openProject', "Open Project") : labels.getWorkspaceLabel(workspace.getWorkspace());
			this.projectName.textContent = name;
			this.projectButton.title = this.projectButton.ariaLabel = localize('forge.studio.projectName', "Projects: {0}", name);
		};
		updateProject();
		this._register(Event.any(workspace.onDidChangeWorkbenchState, workspace.onDidChangeWorkspaceName)(updateProject));
		this.menu(this.projectButton, () => [
			this.action('workbench.action.openRecent', localize('forge.studio.recent', "Open Recent…")),
			this.action('workbench.action.files.openFolder', localize('forge.studio.folder', "Open Folder…")),
			this.action('workbench.action.openWorkspace', localize('forge.studio.workspace', "Open Workspace from File…")),
		]);

		const history = this.group(main, 'forge-studio-history');
		this.command(history, 'back', localize('forge.studio.back', "Go Back"), 'workbench.action.navigateBack');
		this.command(history, 'forward', localize('forge.studio.forward', "Go Forward"), 'workbench.action.navigateForward');
		const search = this.command(main, 'search', localize('forge.studio.search', "Find files and commands"), 'forge.action.commandCentre', true);
		search.classList.add('forge-studio-search');
		const shortcut = doc.createElement('kbd');
		shortcut.textContent = '⌘P';
		shortcut.setAttribute('aria-hidden', 'true');
		search.append(shortcut);

		const run = this.button(main, 'run', localize('forge.studio.run', "Run & Debug"), true);
		run.classList.add('forge-studio-run');
		this.menu(run, () => [
			this.action('workbench.view.debug', localize('forge.studio.debugView', "Run & Debug")),
			this.action('workbench.action.debug.start', localize('forge.studio.debugStart', "Start Debugging")),
			this.action('workbench.action.debug.run', localize('forge.studio.runWithoutDebug', "Run Without Debugging")),
		]);
		const git = this.command(main, 'git', localize('forge.studio.git', "Git"), 'workbench.view.scm', true);
		git.classList.add('forge-studio-git');
		const views = this.group(main, 'forge-studio-views');
		const sidebar = this.command(views, 'sidebar', localize('forge.studio.sidebar', "Toggle Project Sidebar"), 'workbench.action.toggleSidebarVisibility');
		const console = this.command(views, 'console', localize('forge.studio.console', "Toggle Development Console"), 'workbench.action.togglePanel');
		const updateViews = () => {
			sidebar.setAttribute('aria-pressed', String(layout.isVisible(Parts.SIDEBAR_PART)));
			console.setAttribute('aria-pressed', String(layout.isVisible(Parts.PANEL_PART)));
		};
		updateViews();
		this._register(layout.onDidChangePartVisibility(updateViews));
		this.command(main, 'settings', localize('forge.studio.settings', "Forge Settings"), 'forge.action.openSettings').classList.add('forge-studio-settings');

		this.toolsButton = this.button(this.element, 'more', localize('forge.studio.more', "More Tools"));
		this.toolsButton.classList.add('forge-studio-more');
		this._register(addDisposableListener(this.toolsButton, 'click', () => {
			if (this.toolsVisible) { this.setTools(false); return; }
			this.showMenu(this.toolsButton, [
				this.action('workbench.action.openRecent', localize('forge.studio.menuRecent', "Open Recent…")),
				this.action('forge.action.commandCentre', localize('forge.studio.menuSearch', "Find Files and Commands")),
				this.action('workbench.action.showCommands', localize('forge.studio.commands', "Command Palette")),
				this.action('workbench.action.navigateBack', localize('forge.studio.menuBack', "Go Back")),
				this.action('workbench.action.navigateForward', localize('forge.studio.menuForward', "Go Forward")),
				this.action('workbench.view.debug', localize('forge.studio.menuDebug', "Run & Debug")),
				this.action('workbench.view.scm', localize('forge.studio.menuGit', "Source Control")),
				this.action('workbench.action.toggleSidebarVisibility', localize('forge.studio.menuSidebar', "Toggle Project Sidebar")),
				this.action('workbench.action.togglePanel', localize('forge.studio.menuConsole', "Toggle Development Console")),
				this.action('forge.action.openSettings', localize('forge.studio.menuSettings', "Forge Settings")),
				toAction({ id: 'forge.studio.compatibilityTools', label: localize('forge.studio.additional', "Accounts, Updates & Extension Tools…"), run: async () => this.setTools(true) }),
			]);
		}));
		this.toolsButton.setAttribute('aria-haspopup', 'menu');
		this._register(addDisposableListener(this.element, 'keydown', e => {
			if (e.key === 'Escape' && this.toolsVisible) { this.setTools(false); }
		}));
	}

	focus(): void {
		(this.toolsVisible ? this.toolsButton : this.projectButton).focus();
	}

	private setTools(visible: boolean): void {
		this.toolsVisible = visible;
		this.host.classList.toggle('forge-studio-tools-visible', visible);
		this.toolsButton.replaceChildren(this.symbol(visible ? 'back' : 'more'));
		if (visible) {
			const text = this.host.ownerDocument.createElement('span');
			text.textContent = localize('forge.studio.return', "Back to Forge");
			this.toolsButton.append(text);
			this.toolsButton.removeAttribute('aria-haspopup');
		} else {
			this.toolsButton.setAttribute('aria-haspopup', 'menu');
		}
		this.toolsButton.title = this.toolsButton.ariaLabel = visible ? localize('forge.studio.returnLabel', "Back to Forge") : localize('forge.studio.moreLabel', "More Tools");
		this.onToolsChange();
		this.toolsButton.focus();
	}

	private symbol(name: SymbolName): SVGSVGElement {
		const ns = 'http://www.w3.org/2000/svg';
		const svg = this.host.ownerDocument.createElementNS(ns, 'svg');
		svg.setAttribute('viewBox', '0 0 24 24');
		svg.setAttribute('aria-hidden', 'true');
		svg.setAttribute('focusable', 'false');
		const path = this.host.ownerDocument.createElementNS(ns, 'path');
		path.setAttribute('d', symbols[name]);
		path.setAttribute('fill', 'none');
		path.setAttribute('stroke', 'currentColor');
		path.setAttribute('stroke-width', name === 'more' ? '3.5' : '1.7');
		path.setAttribute('stroke-linecap', 'round');
		path.setAttribute('stroke-linejoin', 'round');
		svg.append(path);
		return svg;
	}

	private group(parent: HTMLElement, className: string): HTMLElement {
		const group = parent.ownerDocument.createElement('div');
		group.className = 'forge-studio-group ' + className;
		parent.append(group);
		return group;
	}

	private button(parent: HTMLElement, icon: SymbolName, label: string, text = false): HTMLButtonElement {
		const button = parent.ownerDocument.createElement('button');
		button.type = 'button';
		button.className = 'forge-studio-button';
		button.title = button.ariaLabel = label;
		button.tabIndex = 0;
		button.append(this.symbol(icon));
		if (text) {
			const span = parent.ownerDocument.createElement('span');
			span.className = 'forge-studio-button-text';
			span.textContent = label;
			button.append(span);
		}
		parent.append(button);
		return button;
	}

	private async execute(id: string): Promise<void> {
		try { await this.commands.executeCommand(id); }
		catch (error) { this.notifications.error(String(error)); }
	}

	private action(id: string, label: string): IAction {
		return toAction({ id, label, run: () => this.execute(id) });
	}

	private command(parent: HTMLElement, icon: SymbolName, label: string, id: string, text = false): HTMLButtonElement {
		const button = this.button(parent, icon, label, text);
		this._register(addDisposableListener(button, 'click', () => void this.execute(id)));
		return button;
	}

	private menu(button: HTMLButtonElement, actions: () => IAction[]): void {
		button.setAttribute('aria-haspopup', 'menu');
		this._register(addDisposableListener(button, 'click', () => this.showMenu(button, actions())));
		this._register(addDisposableListener(button, 'keydown', e => {
			if (e.key === 'ArrowDown') { e.preventDefault(); this.showMenu(button, actions()); }
		}));
	}

	private showMenu(button: HTMLButtonElement, actions: IAction[]): void {
		button.setAttribute('aria-expanded', 'true');
		this.menus.showContextMenu({
			getAnchor: () => button,
			getActions: () => actions,
			onHide: cancelled => {
				button.setAttribute('aria-expanded', 'false');
				if (cancelled && button.isConnected) { button.focus(); }
			},
		});
	}
}
