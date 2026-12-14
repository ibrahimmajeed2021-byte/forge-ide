/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { $ } from '../../../../../base/browser/dom.js';
import { createStyleSheet } from '../../../../../base/browser/domStylesheets.js';
import { ToggleMenuAction, ToolBar } from '../../../../../base/browser/ui/toolbar/toolbar.js';
import { mainWindow } from '../../../../../base/browser/window.js';
import { Action } from '../../../../../base/common/actions.js';
import { DisposableStore, toDisposable } from '../../../../../base/common/lifecycle.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { TestConfigurationService } from '../../../../../platform/configuration/test/common/testConfigurationService.js';
import { ColorScheme } from '../../../../../platform/theme/common/theme.js';
import { TITLE_BAR_ACTIVE_BACKGROUND } from '../../../../common/theme.js';
import { forgeWindowChromeClass, getForgeWorkbenchColors, getForgeWorkbenchCss } from '../../browser/forgeWorkbenchAppearance.js';
import { ForgeSettings } from '../../common/forge/forgeThemeConfiguration.js';
import { ForgeThemeState } from '../../common/forge/forgeThemeState.js';
import { forgeToolbarOverflow } from '../../../../browser/parts/titlebar/forgeToolbar.js';
import { openForgeAppearanceActionId } from '../../../../browser/parts/titlebar/titlebarActions.js';
import { CommandsRegistry } from '../../../../../platform/commands/common/commands.js';
import { TestInstantiationService } from '../../../../../platform/instantiation/test/common/instantiationServiceMock.js';
import { IPreferencesService } from '../../../preferences/common/preferences.js';
import '../../../../browser/parts/titlebar/media/titlebarpart.css';
import '../../../../browser/parts/titlebar/media/forgeTitlebar.css';

suite('Forge workbench appearance', () => {
	const disposables = ensureNoDisposablesAreLeakedInTestSuite();

	test('paints the title gradient in CSS while the native registry receives an opaque colour', () => {
		const settings = new TestConfigurationService({
			[ForgeSettings.InterfaceStyle]: 'glass',
			[ForgeSettings.Theme]: {
				version: 1,
				background: { kind: 'gradient', angle: 140, stops: [{ color: '#161227', offset: 0 }, { color: '#352050', offset: 100 }] },
			},
		});
		const chrome = new ForgeThemeState(settings).getChrome(ColorScheme.DARK, false)!;
		const solid = getForgeWorkbenchColors(chrome)[TITLE_BAR_ACTIVE_BACKGROUND];
		const style = createStyleSheet(undefined, undefined, disposables.add(new DisposableStore()));
		style.textContent = getForgeWorkbenchCss(chrome);

		const workbench = $('.monaco-workbench.vs-dark');
		workbench.classList.add(forgeWindowChromeClass);
		const titleBar = $('.part.titlebar');
		workbench.append(titleBar);
		mainWindow.document.body.append(workbench);
		disposables.add(toDisposable(() => workbench.remove()));

		assert.strictEqual(solid.toString(), '#161227');
		assert.ok(mainWindow.getComputedStyle(titleBar).backgroundImage.startsWith('linear-gradient(140deg'));
		const frame = mainWindow.getComputedStyle(workbench, '::after');
		assert.ok(frame.backgroundImage.startsWith('linear-gradient(140deg'));
		assert.strictEqual(frame.pointerEvents, 'none');
		workbench.classList.add('hc-black');
		assert.strictEqual(mainWindow.getComputedStyle(titleBar).backgroundImage, 'none');
		assert.strictEqual(mainWindow.getComputedStyle(workbench, '::after').content, 'none');
	});

	test('uses different geometry without changing solid colours and drops blur when transparency is reduced', () => {
		const settings = new TestConfigurationService({
			[ForgeSettings.InterfaceStyle]: 'glass',
			[ForgeSettings.Theme]: { version: 1, appearance: 'dark' },
		});
		const glass = new ForgeThemeState(settings).getChrome(ColorScheme.DARK, false)!;
		const minimal = { ...glass, style: 'minimal' } as const;
		const oled = { ...glass, style: 'oled' } as const;
		assert.deepStrictEqual(getForgeWorkbenchColors(glass), getForgeWorkbenchColors(minimal));
		assert.deepStrictEqual(getForgeWorkbenchColors(glass), getForgeWorkbenchColors(oled));
		const styleRules = [glass, minimal, oled].map(chrome => getForgeWorkbenchCss(chrome));
		assert.strictEqual(new Set(styleRules).size, 3);
		assert.ok(styleRules[0].includes('backdrop-filter'));
		assert.ok(!getForgeWorkbenchCss({ ...glass, reduceTransparency: true }).includes('backdrop-filter'));
	});

	test('centres the workspace search and keeps enlarged controls in their lanes when the window narrows', () => {
		const workbench = $('.monaco-workbench.mac.vs-dark');
		workbench.classList.add(forgeWindowChromeClass);
		const drag = $('.titlebar-drag-region');
		const brand = $('.forge-titlebar-brand', undefined, $('span.forge-titlebar-mark'), $('span.forge-titlebar-wordmark', undefined, 'Forge'));
		const left = $('.titlebar-left', undefined, brand);
		const label = $('span.search-label', undefined, 'A long workspace name that stays within the workspace search control');
		const search = $('.action-item.command-center-center', undefined, $('.monaco-toolbar', undefined, $('.action-item.command-center-quick-pick', undefined, label)));
		const command = $('.command-center', undefined, $('.monaco-toolbar', undefined, $('.monaco-action-bar', undefined, $('.actions-container', undefined, search))));
		const center = $('.titlebar-center', undefined, $('.window-title', undefined, command));
		const right = $('.titlebar-right', undefined, $('.action-toolbar-container', undefined, $('button', undefined, 'Tools')));
		const row = $('.titlebar-container.has-center.forge-titlebar-layout', undefined, drag, left, center, right);
		const title = $('.part.titlebar', undefined, row);
		workbench.append(title);
		mainWindow.document.body.append(workbench);
		disposables.add(toDisposable(() => workbench.remove()));

		workbench.style.width = '1100px';
		title.style.height = '35px';
		for (const size of [20, 40, 60, 80, 200, 240, 280]) {
			workbench.style.setProperty(`--vscode-spacing-size${size}`, `${size / 10}px`);
		}
		workbench.style.setProperty('--vscode-strokeThickness', '1px');
		workbench.style.setProperty('--vscode-fontSize-label1', '18px');
		const chrome = new ForgeThemeState(new TestConfigurationService({ [ForgeSettings.InterfaceStyle]: 'glass' })).getChrome(ColorScheme.DARK, false)!;
		const style = createStyleSheet(undefined, undefined, disposables.add(new DisposableStore()));
		style.textContent = getForgeWorkbenchCss(chrome);

		const windowBounds = row.getBoundingClientRect();
		const bounds = search.getBoundingClientRect();
		assert.ok(Math.abs((windowBounds.left + windowBounds.right - bounds.left - bounds.right) / 2) < 1);
		assert.deepStrictEqual([
			mainWindow.getComputedStyle(row).display,
			mainWindow.getComputedStyle(label).fontSize,
			mainWindow.getComputedStyle(drag).getPropertyValue('-webkit-app-region'),
			mainWindow.getComputedStyle(command).getPropertyValue('-webkit-app-region'),
		], ['grid', '18px', 'drag', 'no-drag']);

		workbench.style.width = '400px';
		workbench.style.zoom = '1.25';
		title.style.setProperty('--zoom-factor', '1.25');
		row.classList.add('forge-toolbar-with-activity');
		assert.strictEqual(mainWindow.getComputedStyle(brand).display, 'none');
		assert.ok(center.getBoundingClientRect().left >= left.getBoundingClientRect().right);
		assert.ok(search.getBoundingClientRect().right <= right.getBoundingClientRect().left);
		assert.ok(search.getBoundingClientRect().height >= label.getBoundingClientRect().height);
		assert.ok(right.getBoundingClientRect().width >= 150);

		const trailingNativeControls = $('.window-controls-container');
		right.append(trailingNativeControls);
		assert.ok(trailingNativeControls.getBoundingClientRect().right <= row.getBoundingClientRect().right);
		assert.ok(right.getBoundingClientRect().width > 150);

		workbench.classList.add('hc-black');
		assert.strictEqual(mainWindow.getComputedStyle(row).display, 'flex');
		workbench.classList.remove('hc-black', forgeWindowChromeClass);
		style.textContent = '';
		assert.deepStrictEqual([mainWindow.getComputedStyle(row).display, mainWindow.getComputedStyle(title).backgroundImage], ['flex', 'none']);
	});

	test('keeps Appearance visible while moving lower-priority actions into the existing overflow menu', () => {
		const lane = $('div');
		lane.style.width = '220px';
		mainWindow.document.body.append(lane);
		disposables.add(toDisposable(() => lane.remove()));
		const toolbar = disposables.add(new ToolBar(lane, { showContextMenu() { } }, {
			responsiveBehavior: forgeToolbarOverflow(lane, action => action.id === openForgeAppearanceActionId),
		}));
		const actions = ['before', openForgeAppearanceActionId, 'layout', 'notifications'].map(id => disposables.add(new Action(id, id)));
		toolbar.setActions(actions);
		lane.style.width = '52px';
		toolbar.relayout();
		assert.deepStrictEqual([toolbar.getItemsLength(), toolbar.getItemAction(0)?.id, toolbar.getItemAction(1)?.id], [2, openForgeAppearanceActionId, ToggleMenuAction.ID]);
		lane.style.width = '220px';
		toolbar.relayout();
		assert.deepStrictEqual([toolbar.getItemsLength(), toolbar.hasOverflow()], [4, false]);
	});

	test('opens the three Forge settings in the application Settings editor', async () => {
		const instantiation = disposables.add(new TestInstantiationService());
		let opened: Parameters<IPreferencesService['openApplicationSettings']>[0];
		instantiation.stub(IPreferencesService, {
			async openApplicationSettings(options) {
				opened = options;
				return undefined;
			},
		});
		await instantiation.invokeFunction(CommandsRegistry.getCommand(openForgeAppearanceActionId)!.handler);
		assert.deepStrictEqual(opened, {
			query: '@id:forge.appearance.interfaceStyle @id:forge.appearance.theme @id:forge.appearance.syntax',
			jsonEditor: false,
		});
	});
});
