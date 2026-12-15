/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { $, append } from '../../../../../base/browser/dom.js';
import { Orientation, Sash } from '../../../../../base/browser/ui/sash/sash.js';
import { mainWindow } from '../../../../../base/browser/window.js';
import { Event } from '../../../../../base/common/event.js';
import { toDisposable } from '../../../../../base/common/lifecycle.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { mock } from '../../../../../base/test/common/mock.js';
import { IViewDescriptorService, ViewContainerLocation } from '../../../../common/views.js';
import { SidebarPart } from '../../../../browser/parts/sidebar/sidebarPart.js';
import { ActivityBarPosition, IWorkbenchLayoutService, LayoutSettings, Position } from '../../../../services/layout/browser/layoutService.js';
import { TestLayoutService, workbenchInstantiationService } from '../../workbenchTestServices.js';
import { ConfigurationTarget, IConfigurationService } from '../../../../../platform/configuration/common/configuration.js';
import { TestConfigurationService } from '../../../../../platform/configuration/test/common/testConfigurationService.js';
import { IThemeService } from '../../../../../platform/theme/common/themeService.js';
import { TestColorTheme, TestThemeService } from '../../../../../platform/theme/test/common/testThemeService.js';
import { ColorScheme } from '../../../../../platform/theme/common/theme.js';
import { forgeWindowChromeClass, getForgeNavigationHeight } from '../../../../common/forgeAppearance.js';
import { ForgeSettings } from '../../../../services/themes/common/forge/forgeThemeConfiguration.js';
import { isIMenuItem, isISubmenuItem, MenuId, MenuRegistry } from '../../../../../platform/actions/common/actions.js';

class TestSidebarLayoutService extends TestLayoutService {
	sideBarPosition = Position.LEFT;

	override getSideBarPosition(): Position {
		return this.sideBarPosition;
	}
}

class TestViewDescriptorService extends mock<IViewDescriptorService>() {
	override readonly onDidChangeViewContainers = Event.None;
	override readonly onDidChangeContainerLocation = Event.None;

	override getDefaultViewContainer(_location: ViewContainerLocation) {
		return undefined;
	}

	override getViewContainersByLocation(_location: ViewContainerLocation) {
		return [];
	}

	override canMoveViews(): boolean {
		return true;
	}
}

suite('SidebarPart', () => {

	const store = ensureNoDisposablesAreLeakedInTestSuite();

	test('moves the primary side bar class to the inward boundary sash', () => {
		const instantiationService = workbenchInstantiationService(undefined, store);
		const layoutService = new TestSidebarLayoutService();
		instantiationService.stub(IWorkbenchLayoutService, layoutService);
		instantiationService.stub(IViewDescriptorService, new TestViewDescriptorService());

		const part = store.add(instantiationService.createInstance(SidebarPart));
		const container = document.createElement('div');
		const leftSash = store.add(new Sash(container, { getVerticalSashLeft: () => 0 }, { orientation: Orientation.VERTICAL }));
		const rightSash = store.add(new Sash(container, { getVerticalSashLeft: () => 0 }, { orientation: Orientation.VERTICAL }));
		const leftSashElement = container.children.item(0);
		const rightSashElement = container.children.item(1);
		const states: boolean[][] = [];
		const captureState = () => states.push([
			leftSashElement?.classList.contains('primary-sidebar-sash') ?? false,
			rightSashElement?.classList.contains('primary-sidebar-sash') ?? false,
		]);

		part.setBoundarySashes({ left: leftSash, right: rightSash });
		captureState();

		layoutService.sideBarPosition = Position.RIGHT;
		part.setBoundarySashes({ left: leftSash, right: rightSash });
		captureState();

		part.dispose();
		captureState();

		assert.deepStrictEqual(states, [
			[false, true],
			[true, false],
			[false, false],
		]);
	});

	test('defaults to horizontal navigation, preserves the optional labelled list, and restores Classic', async () => {
		const instantiationService = workbenchInstantiationService(undefined, store);
		const workbench = append(mainWindow.document.body, $('.monaco-workbench.vs-dark'));
		store.add(toDisposable(() => workbench.remove()));
		const layoutService = new TestSidebarLayoutService();
		layoutService.mainContainer = workbench;
		const configurationService = new TestConfigurationService({ [LayoutSettings.ACTIVITY_BAR_LOCATION]: ActivityBarPosition.AUTO });
		const theme = new TestThemeService();
		instantiationService.stub(IWorkbenchLayoutService, layoutService);
		instantiationService.stub(IConfigurationService, configurationService);
		instantiationService.stub(IViewDescriptorService, new TestViewDescriptorService());
		instantiationService.stub(IThemeService, theme);
		const part = store.add(instantiationService.createInstance(SidebarPart));
		const sidebar = append(workbench, $('.part.sidebar'));
		part.create(sidebar);

		const row = () => sidebar.firstElementChild?.classList.contains('has-composite-bar');
		const original = row();
		workbench.classList.add(forgeWindowChromeClass);
		theme.fireThemeChange();
		const labelled = sidebar.querySelector('.forge-navigation-list') !== null;
		const label = sidebar.querySelector('[role="tablist"]')?.getAttribute('aria-label');
		assert.strictEqual(sidebar.querySelector('[role="tablist"]')?.getAttribute('aria-orientation'), 'horizontal');
		const setLabels = async (value: boolean) => {
			const key = ForgeSettings.WorkspaceNavigationLabels;
			await configurationService.setUserConfiguration(key, value);
			configurationService.onDidChangeConfigurationEmitter.fire({
				source: ConfigurationTarget.USER,
				affectedKeys: new Set([key]),
				change: { keys: [key], overrides: [] },
				affectsConfiguration: candidate => candidate === key,
			});
		};
		await setLabels(false);
		assert.ok(row());
		assert.strictEqual(sidebar.querySelector('.forge-navigation-list'), null);
		await setLabels(true);
		assert.ok(sidebar.querySelector('.forge-navigation-list'));
		workbench.classList.remove(forgeWindowChromeClass);
		theme.setTheme(new TestColorTheme({}, ColorScheme.HIGH_CONTRAST_DARK));
		const highContrast = row();
		workbench.classList.add(forgeWindowChromeClass);
		theme.setTheme(new TestColorTheme());
		const restored = row();
		workbench.classList.remove(forgeWindowChromeClass);
		theme.fireThemeChange();

		assert.deepStrictEqual(
			[original, labelled, label, highContrast, restored, row(), configurationService.getValue(LayoutSettings.ACTIVITY_BAR_LOCATION)],
			[false, false, 'Workspace Views', false, true, false, ActivityBarPosition.AUTO],
		);
	});

	test('workspace navigation leaves room for the active view when the window shortens', () => {
		assert.deepStrictEqual([getForgeNavigationHeight(900, 5), getForgeNavigationHeight(900, 14), getForgeNavigationHeight(240, 5), getForgeNavigationHeight(50, 5)], [164, 192, 108, 50]);
	});

	test('keeps original symbols in flow beside their labels even with Modern UI enabled', () => {
		const label = $('a.action-label', undefined, 'Explorer');
		const item = $('li.action-item', { 'data-view-id': 'workbench.view.explorer' }, label);
		const actions = $('.monaco-action-bar', undefined, $('ul.actions-container', undefined, item));
		const header = $('.header-or-footer.forge-navigation-list', undefined, $('.composite-bar-container', undefined, $('.composite-bar', undefined, actions)));
		const workbench = append(mainWindow.document.body, $('.monaco-workbench.modern-ui.forge-window-chrome.forge-original-icons', undefined, $('.part.sidebar', undefined, header)));
		store.add(toDisposable(() => workbench.remove()));
		const icon = mainWindow.getComputedStyle(label, '::before');
		assert.strictEqual(icon.position, 'static');
		assert.ok(icon.maskImage.includes('forge-symbols/explorer.svg'));
	});

	test('reuses the appearance, standard settings and JSON commands in the workspace menu', () => {
		const settingsMenu = MenuRegistry.getMenuItems(MenuId.SidebarTitle).find(item => isISubmenuItem(item) && item.submenu.id === 'ForgeWorkspaceSettings');
		assert.ok(settingsMenu && isISubmenuItem(settingsMenu));
		assert.deepStrictEqual(MenuRegistry.getMenuItems(settingsMenu.submenu).filter(isIMenuItem).map(item => item.command.id), [
			'forge.action.openAppearance', 'workbench.action.openSettings2', 'workbench.action.openSettingsJson', 'workbench.action.closeSidebar',
		]);
	});

	test('uses Forge styling for the workspace rail and file selection while preserving file drop targets', () => {
		const workbench = append(mainWindow.document.body, $('.monaco-workbench.forge-window-chrome.vs-dark'));
		store.add(toDisposable(() => workbench.remove()));
		workbench.style.cssText = '--vscode-sideBarTitle-background: rgb(8, 14, 21); --forge-control-radius: 6px; --forge-control-inset: 4px; --vscode-spacing-size20: 2px; --vscode-strokeThickness: 1px; --vscode-fontSize-body1: 18px; --vscode-spacing-size40: 4px; --vscode-spacing-size240: 24px; --vscode-spacing-size280: 28px;';
		const sidebar = append(workbench, $('.part.sidebar.pane-composite-part'));
		sidebar.style.width = '170px';
		const header = append(sidebar, $('.header-or-footer.header'));
		const title = append(append(append(sidebar, $('.composite.title')), $('.title-label')), $('h2', undefined, 'Explorer'));
		const list = append(append(sidebar, $('.explorer-folders-view')), $('.monaco-list'));
		const row = append(list, $('.monaco-list-row.selected'));
		row.style.height = '22px';
		const styles = () => [mainWindow.getComputedStyle(header).backgroundColor, mainWindow.getComputedStyle(title).fontSize, mainWindow.getComputedStyle(row).boxShadow];
		const [navigationFill, titleSize, retainedSelection] = styles();
		workbench.style.setProperty('--vscode-fontSize-body1', '28px');
		const [, largeTitleSize] = styles();
		row.classList.add('drop-target');
		const [, , duringDrop] = styles();
		workbench.classList.remove(forgeWindowChromeClass);
		const [restoredFill, , restoredSelection] = styles();
		assert.deepStrictEqual(
			[navigationFill, titleSize, largeTitleSize, retainedSelection.includes('inset'), duringDrop, restoredFill === navigationFill, restoredSelection, row.getBoundingClientRect().height],
			['rgb(8, 14, 21)', '18px', '24px', true, 'none', false, 'none', 22],
		);
	});
});
