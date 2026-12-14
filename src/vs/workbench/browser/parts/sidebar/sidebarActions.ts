/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import './media/sidebarpart.css';
import { localize, localize2 } from '../../../../nls.js';
import { Action2, MenuId, MenuRegistry, registerAction2 } from '../../../../platform/actions/common/actions.js';
import { IWorkbenchLayoutService, Parts } from '../../../services/layout/browser/layoutService.js';
import { KeyMod, KeyCode } from '../../../../base/common/keyCodes.js';
import { ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { KeybindingWeight } from '../../../../platform/keybinding/common/keybindingsRegistry.js';
import { Categories } from '../../../../platform/action/common/actionCommonCategories.js';
import { IPaneCompositePartService } from '../../../services/panecomposite/browser/panecomposite.js';
import { ViewContainerLocation } from '../../../common/views.js';
import { SideBarVisibleContext } from '../../../common/contextkeys.js';
import { Codicon } from '../../../../base/common/codicons.js';
import { RawContextKey } from '../../../../platform/contextkey/common/contextkey.js';
import { openForgeAppearanceActionId } from '../titlebar/titlebarActions.js';

export const ForgeWorkspaceChromeContext = new RawContextKey<boolean>('forgeWorkspaceChrome', false);

const workspaceSettingsMenu = new MenuId('ForgeWorkspaceSettings');
MenuRegistry.appendMenuItem(MenuId.SidebarTitle, {
	submenu: workspaceSettingsMenu,
	title: localize('forge.workspace.settings', "Workspace Settings"),
	icon: Codicon.settingsGear,
	group: 'navigation',
	when: ForgeWorkspaceChromeContext,
});
MenuRegistry.appendMenuItems([
	{ id: workspaceSettingsMenu, item: { command: { id: openForgeAppearanceActionId, title: localize('forge.workspace.appearance', "Forge Appearance") }, group: '1_settings', order: 1 } },
	{ id: workspaceSettingsMenu, item: { command: { id: 'workbench.action.openSettings2', title: localize('forge.workspace.openSettings', "Open Settings") }, group: '1_settings', order: 2 } },
	{ id: workspaceSettingsMenu, item: { command: { id: 'workbench.action.openSettingsJson', title: localize('forge.workspace.openSettingsJson', "Open User Settings (JSON)") }, group: '1_settings', order: 3 } },
	{ id: workspaceSettingsMenu, item: { command: { id: 'workbench.action.closeSidebar', title: localize('forge.workspace.hideSidebar', "Hide Primary Side Bar") }, group: '2_layout' } },
]);

registerAction2(class extends Action2 {

	constructor() {
		super({
			id: 'workbench.action.closeSidebar',
			title: localize2('closeSidebar', 'Close Primary Side Bar'),
			category: Categories.View,
			f1: true,
			precondition: SideBarVisibleContext
		});
	}

	run(accessor: ServicesAccessor): void {
		accessor.get(IWorkbenchLayoutService).setPartHidden(true, Parts.SIDEBAR_PART);
	}
});

export class FocusSideBarAction extends Action2 {

	constructor() {
		super({
			id: 'workbench.action.focusSideBar',
			title: localize2('focusSideBar', 'Focus into Primary Side Bar'),
			category: Categories.View,
			f1: true,
			keybinding: {
				weight: KeybindingWeight.WorkbenchContrib,
				when: null,
				primary: KeyMod.CtrlCmd | KeyCode.Digit0
			}
		});
	}

	async run(accessor: ServicesAccessor): Promise<void> {
		const layoutService = accessor.get(IWorkbenchLayoutService);
		const paneCompositeService = accessor.get(IPaneCompositePartService);

		// Show side bar
		if (!layoutService.isVisible(Parts.SIDEBAR_PART)) {
			layoutService.setPartHidden(false, Parts.SIDEBAR_PART);
		}

		// Focus into active viewlet
		const viewlet = paneCompositeService.getActivePaneComposite(ViewContainerLocation.Sidebar);
		viewlet?.focus();
	}
}

registerAction2(FocusSideBarAction);
