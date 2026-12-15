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
import { Event } from '../../../../../base/common/event.js';
import { DisposableStore, toDisposable } from '../../../../../base/common/lifecycle.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { TestConfigurationService } from '../../../../../platform/configuration/test/common/testConfigurationService.js';
import { editorBackground, editorForeground } from '../../../../../platform/theme/common/colorRegistry.js';
import { ColorScheme } from '../../../../../platform/theme/common/theme.js';
import { EDITOR_GROUP_HEADER_TABS_BACKGROUND, PANEL_BACKGROUND, SIDE_BAR_BACKGROUND, SIDE_BAR_FOREGROUND, TITLE_BAR_ACTIVE_BACKGROUND } from '../../../../common/theme.js';
import { getForgeWorkbenchColors, getForgeWorkbenchCss, getForgeWorkspaceColors } from '../../browser/forgeWorkbenchAppearance.js';
import { ColorThemeData } from '../../common/colorThemeData.js';
import { forgeSolidChromeClass, forgeWindowChromeClass } from '../../../../common/forgeAppearance.js';
import { ForgeSettings } from '../../common/forge/forgeThemeConfiguration.js';
import { ForgeThemeState } from '../../common/forge/forgeThemeState.js';
import { ForgeProjectSwitcher } from '../../../../browser/parts/titlebar/forgeProjectSwitcher.js';
import { forgeToolbarOverflow } from '../../../../browser/parts/titlebar/forgeToolbar.js';
import { openForgeAppearanceActionId } from '../../../../browser/parts/titlebar/titlebarActions.js';
import { CommandsRegistry, ICommandService } from '../../../../../platform/commands/common/commands.js';
import { IContextMenuService } from '../../../../../platform/contextview/browser/contextView.js';
import { TestInstantiationService } from '../../../../../platform/instantiation/test/common/instantiationServiceMock.js';
import { ILabelService } from '../../../../../platform/label/common/label.js';
import { IWorkspaceContextService, WorkbenchState } from '../../../../../platform/workspace/common/workspace.js';
import '../../../../browser/parts/titlebar/media/titlebarpart.css';
import '../../../../browser/parts/titlebar/media/forgeTitlebar.css';
import '../../../../contrib/modernUI/browser/media/frostedGlass.css';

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

	test('provides distinct shell surfaces and control geometry for Forge styles', () => {
		const chrome = (style: string) => new ForgeThemeState(new TestConfigurationService({
			[ForgeSettings.InterfaceStyle]: style,
			[ForgeSettings.Theme]: { version: 1, background: { kind: 'solid', color: '#164f60' } },
		})).getChrome(ColorScheme.DARK, false)!;
		const glass = chrome('glass');
		assert.ok(getForgeWorkbenchCss(glass).includes('--forge-shell-image: linear-gradient(135deg,'));
		assert.ok(getForgeWorkbenchCss(glass).includes(glass.palette.workspace.background.mix(glass.palette.accent, 0.09).toString()));
		assert.ok(getForgeWorkbenchCss(glass).includes('--forge-pill-radius: 999px'));
		assert.ok(getForgeWorkbenchCss({ ...glass, reduceTransparency: true }).includes('--forge-shell-shadow: none'));
		for (const style of ['minimal', 'oled']) {
			assert.ok(getForgeWorkbenchCss(chrome(style)).includes('--forge-shell-image: none'));
		}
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

	test('applies coordinated workspace surfaces and preserves custom and light editor colours', () => {
		const chrome = (style: string, type: ColorScheme) =>
			new ForgeThemeState(new TestConfigurationService({ [ForgeSettings.InterfaceStyle]: style })).getChrome(type, false)!;
		const darkTheme = ColorThemeData.createUnloadedThemeForThemeType(ColorScheme.DARK, { 'terminal.foreground': '#ddd' });
		const oled = chrome('oled', ColorScheme.DARK);
		const dark = getForgeWorkspaceColors(oled, darkTheme);
		assert.deepStrictEqual(
			[editorBackground, SIDE_BAR_BACKGROUND, PANEL_BACKGROUND, 'terminal.background'].map(id => dark[id].toString()),
			['#000000', '#000000', '#000000', '#000000'],
		);
		const glass = getForgeWorkspaceColors(chrome('glass', ColorScheme.DARK), darkTheme);
		const minimal = getForgeWorkspaceColors(chrome('minimal', ColorScheme.DARK), darkTheme);
		assert.notDeepStrictEqual(glass[SIDE_BAR_BACKGROUND], glass[EDITOR_GROUP_HEADER_TABS_BACKGROUND]);
		assert.deepStrictEqual(minimal[SIDE_BAR_BACKGROUND], minimal[EDITOR_GROUP_HEADER_TABS_BACKGROUND]);
		assert.ok(glass[SIDE_BAR_FOREGROUND].getContrastRatio(glass[SIDE_BAR_BACKGROUND]) >= 4.5);
		assert.ok(minimal[SIDE_BAR_FOREGROUND].getContrastRatio(minimal[SIDE_BAR_BACKGROUND]) >= 4.5);
		assert.strictEqual(glass[editorBackground], undefined);
		assert.strictEqual(minimal[editorBackground], undefined);

		darkTheme.setCustomColors({ [editorBackground]: '#131415', [SIDE_BAR_BACKGROUND]: 'default' });
		const overridden = getForgeWorkspaceColors(oled, darkTheme);
		assert.strictEqual(overridden[editorBackground], undefined);
		assert.strictEqual(overridden[SIDE_BAR_BACKGROUND], undefined);
		darkTheme.setCustomColors({ [editorForeground]: '#151515' });
		assert.strictEqual(getForgeWorkspaceColors(oled, darkTheme)[editorBackground], undefined);
		const light = getForgeWorkspaceColors(chrome('oled', ColorScheme.LIGHT), ColorThemeData.createUnloadedThemeForThemeType(ColorScheme.LIGHT));
		assert.strictEqual(light[editorBackground], undefined);
		assert.strictEqual(light['terminal.background'], undefined);
		assert.ok(light[SIDE_BAR_FOREGROUND].getContrastRatio(light[SIDE_BAR_BACKGROUND]) >= 4.5);
	});

	test('matches terminal surfaces without requiring every ANSI colour to pass and preserves manual overrides', () => {
		const config = {
			version: 1,
			background: { kind: 'solid', color: '#164f60' },
		};
		const chrome = new ForgeThemeState(new TestConfigurationService({
			[ForgeSettings.InterfaceStyle]: 'glass',
			[ForgeSettings.Theme]: config,
		})).getChrome(ColorScheme.DARK, false)!;
		const theme = ColorThemeData.createUnloadedThemeForThemeType(ColorScheme.DARK, {
			'terminal.background': '#191919', 'terminal.foreground': '#dddddd',
			'terminal.ansiBlack': '#222222', 'terminal.ansiBrightBlack': '#333333',
		});
		const colors = getForgeWorkspaceColors(chrome, theme);
		assert.ok(colors['terminal.background']);
		assert.ok(colors['terminal.background'].equals(colors[PANEL_BACKGROUND]));
		assert.ok(colors['editorStickyScroll.background'].equals(colors[editorBackground]));
		assert.ok(colors['terminal.foreground'].getContrastRatio(colors['terminal.background']) >= 4.5);
		assert.ok(colors['terminal.initialHintForeground'].getContrastRatio(colors['terminal.background']) >= 4.5);
		assert.ok(colors.focusBorder.getContrastRatio(colors['quickInput.background']) >= 3);
		assert.strictEqual(colors['terminal.ansiBlack'], undefined);
		theme.setCustomColors({ 'terminal.background': '#123456' });
		assert.strictEqual(getForgeWorkspaceColors(chrome, theme)['terminal.background'], undefined);
		theme.setCustomColors({ 'terminal.foreground': '#ffffff' });
		const customInk = getForgeWorkspaceColors(chrome, theme);
		assert.ok(customInk['terminal.background']);
		assert.strictEqual(customInk['terminal.foreground'], undefined);
		const original = new ForgeThemeState(new TestConfigurationService({
			[ForgeSettings.InterfaceStyle]: 'glass',
			[ForgeSettings.Theme]: { ...config, matchContent: false },
		})).getChrome(ColorScheme.DARK, false)!;
		assert.strictEqual(getForgeWorkspaceColors(original, theme)['terminal.background'], undefined);
		theme.setCustomColors({ 'terminal.initialHintForeground': '#808080', focusBorder: '#817ab5' });
		const custom = getForgeWorkspaceColors(chrome, theme);
		assert.strictEqual(custom['terminal.initialHintForeground'], undefined);
		assert.strictEqual(custom.focusBorder, undefined);
	});

	test('matches editor widgets while preserving explicit colour groups', () => {
		const chrome = new ForgeThemeState(new TestConfigurationService({
			[ForgeSettings.InterfaceStyle]: 'glass',
			[ForgeSettings.Theme]: { version: 1, background: { kind: 'solid', color: '#164f60' } },
		})).getChrome(ColorScheme.DARK, false)!;
		const theme = ColorThemeData.createUnloadedThemeForThemeType(ColorScheme.DARK, { 'editor.background': '#181818', 'editor.foreground': '#dddddd' });
		const colors = getForgeWorkspaceColors(chrome, theme);
		assert.ok(colors['editorCursor.foreground'].getContrastRatio(colors[editorBackground]) >= 3);
		assert.ok(colors['editorHoverWidget.foreground'].getContrastRatio(colors['editorHoverWidget.background']) >= 4.5);
		assert.ok(colors['editorSuggestWidget.selectedForeground'].getContrastRatio(colors['editorSuggestWidget.selectedBackground']) >= 4.5);
		theme.setCustomColors({ 'editorHoverWidget.background': '#121212', 'editorCursor.foreground': '#ffffff' });
		const custom = getForgeWorkspaceColors(chrome, theme);
		assert.strictEqual(custom['editorHoverWidget.background'], undefined);
		assert.strictEqual(custom['editorHoverWidget.foreground'], undefined);
		assert.strictEqual(custom['editorCursor.foreground'], undefined);
	});

	test('opens a project menu with the existing recent, folder and workspace commands', async () => {
		const instantiation = disposables.add(new TestInstantiationService());
		let menu: Parameters<IContextMenuService['showContextMenu']>[0] | undefined;
		const calls: string[] = [];
		const title = $('.titlebar-left');
		const workbench = $('.monaco-workbench.mac.vs-dark.forge-window-chrome', undefined,
			$('.part.titlebar', undefined, $('.titlebar-container.forge-titlebar-layout', undefined, title)));
		workbench.style.width = '1000px';
		mainWindow.document.body.append(workbench);
		disposables.add(toDisposable(() => workbench.remove()));
		instantiation.stub(IWorkspaceContextService, {
			getWorkbenchState: () => WorkbenchState.FOLDER,
			getWorkspace: () => ({ id: 'forge-studio', folders: [], uri: undefined }),
			onDidChangeWorkbenchState: Event.None,
			onDidChangeWorkspaceName: Event.None,
		});
		instantiation.stub(ILabelService, { getWorkspaceLabel: () => 'Forge Studio' });
		instantiation.stub(IContextMenuService, { showContextMenu: options => { menu = options; } });
		instantiation.stub(ICommandService, {
			async executeCommand<T>(id: string): Promise<T | undefined> { calls.push(id); return undefined; }
		});
		disposables.add(instantiation.createInstance(ForgeProjectSwitcher, title));
		const button = title.querySelector('button')!;
		assert.strictEqual(button.ariaLabel, 'Projects: Forge Studio');
		button.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
		assert.strictEqual(menu?.getAnchor(), button);
		assert.strictEqual(button.ariaExpanded, 'true');
		for (const action of menu?.getActions?.() ?? []) {
			await action.run();
		}
		menu?.onHide?.(true);
		assert.strictEqual(button.ariaExpanded, 'false');
		assert.strictEqual(mainWindow.document.activeElement, button);
		assert.deepStrictEqual(calls, ['workbench.action.openRecent', 'workbench.action.files.openFolder', 'workbench.action.openWorkspace']);
	});

	test('layers Glass surfaces and removes the Forge paint in high contrast and Classic', () => {
		const state = new ForgeThemeState(new TestConfigurationService({ [ForgeSettings.InterfaceStyle]: 'glass' }));
		const style = createStyleSheet(undefined, undefined, disposables.add(new DisposableStore()));
		const workbench = $('.monaco-workbench.forge-window-chrome.vs-dark');
		const header = $('.composite.title');
		const sidebar = $('.part.sidebar', undefined, header);
		workbench.append(sidebar);
		mainWindow.document.body.append(workbench);
		disposables.add(toDisposable(() => workbench.remove()));

		workbench.style.setProperty('--vscode-strokeThickness', '1px');
		style.textContent = getForgeWorkbenchCss(state.getChrome(ColorScheme.DARK, false)!);
		assert.notStrictEqual(mainWindow.getComputedStyle(sidebar).boxShadow, 'none');
		assert.ok(mainWindow.getComputedStyle(header).backgroundImage.startsWith('linear-gradient(112deg'));
		workbench.classList.add('hc-black');
		assert.strictEqual(mainWindow.getComputedStyle(header).backgroundImage, 'none');
		workbench.classList.remove('hc-black', forgeWindowChromeClass);
		assert.strictEqual(mainWindow.getComputedStyle(sidebar).boxShadow, 'none');
	});

	test('suppresses the existing popup glass effect on solid Forge styles', () => {
		const popup = $('.quick-input-widget');
		const workbench = $('.monaco-workbench.modern-ui-frosted-glass.forge-window-chrome', undefined, popup);
		workbench.style.setProperty('--vscode-quickInput-background', 'rgb(25, 25, 25)');
		mainWindow.document.body.append(workbench);
		disposables.add(toDisposable(() => workbench.remove()));

		const background = () => mainWindow.getComputedStyle(popup).getPropertyValue('--vscode-quickInput-background').trim();
		if (mainWindow.matchMedia('(prefers-reduced-transparency: no-preference) and (forced-colors: none)').matches) {
			assert.strictEqual(background(), 'transparent');
		}
		workbench.classList.add(forgeSolidChromeClass);
		assert.strictEqual(background(), 'rgb(25, 25, 25)');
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

	test('opens the Forge Settings Centre from the appearance action', async () => {
		const instantiation = disposables.add(new TestInstantiationService());
		const commands: string[] = [];
		instantiation.stub(ICommandService, {
			async executeCommand<T>(id: string): Promise<T> {
				commands.push(id);
				return undefined as T;
			},
		});
		await instantiation.invokeFunction(CommandsRegistry.getCommand(openForgeAppearanceActionId)!.handler);
		assert.deepStrictEqual(commands, ['forge.action.openSettings']);
	});
});
