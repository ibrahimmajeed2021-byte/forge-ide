/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { $, addDisposableListener, append } from '../../../../base/browser/dom.js';
import { toAction } from '../../../../base/common/actions.js';
import { Event } from '../../../../base/common/event.js';
import { Disposable } from '../../../../base/common/lifecycle.js';
import { localize } from '../../../../nls.js';
import { ICommandService } from '../../../../platform/commands/common/commands.js';
import { IContextMenuService } from '../../../../platform/contextview/browser/contextView.js';
import { ILabelService } from '../../../../platform/label/common/label.js';
import { IWorkspaceContextService, WorkbenchState } from '../../../../platform/workspace/common/workspace.js';

/** Keeps project navigation in the unified toolbar and delegates opening to the native workbench actions. */
export class ForgeProjectSwitcher extends Disposable {

	constructor(
		container: HTMLElement,
		@IWorkspaceContextService workspaceService: IWorkspaceContextService,
		@ILabelService labelService: ILabelService,
		@ICommandService commandService: ICommandService,
		@IContextMenuService contextMenuService: IContextMenuService,
	) {
		super();
		const button = append(container, $('button.forge-project-switcher', { type: 'button', 'aria-haspopup': 'menu', 'aria-expanded': 'false' }));
		append(button, $('span.forge-project-symbol', { 'aria-hidden': 'true' }));
		const name = append(button, $('span.forge-project-name'));
		append(button, $('span.forge-project-disclosure', { 'aria-hidden': 'true' }));
		const updateLabel = () => {
			const workspaceName = workspaceService.getWorkbenchState() === WorkbenchState.EMPTY
				? localize('forge.project.empty', "Open Project")
				: labelService.getWorkspaceLabel(workspaceService.getWorkspace());
			name.textContent = workspaceName;
			button.ariaLabel = localize('forge.project.switch', "Projects: {0}", workspaceName);
		};
		updateLabel();
		this._register(Event.any(workspaceService.onDidChangeWorkbenchState, workspaceService.onDidChangeWorkspaceName)(updateLabel));

		const actions = [
			toAction({ id: 'workbench.action.openRecent', label: localize('forge.project.recent', "Open Recent…"), run: () => commandService.executeCommand('workbench.action.openRecent') }),
			toAction({ id: 'workbench.action.files.openFolder', label: localize('forge.project.folder', "Open Folder…"), run: () => commandService.executeCommand('workbench.action.files.openFolder') }),
			toAction({ id: 'workbench.action.openWorkspace', label: localize('forge.project.workspace', "Open Workspace from File…"), run: () => commandService.executeCommand('workbench.action.openWorkspace') }),
		];
		const show = () => {
			button.ariaExpanded = 'true';
			contextMenuService.showContextMenu({
				getAnchor: () => button,
				getActions: () => actions,
				onHide: didCancel => {
					button.ariaExpanded = 'false';
					if (didCancel) {
						button.focus();
					}
				},
			});
		};
		this._register(addDisposableListener(button, 'click', show));
		this._register(addDisposableListener(button, 'keydown', event => {
			if (event.key === 'ArrowDown') {
				event.preventDefault();
				show();
			}
		}));
	}
}
