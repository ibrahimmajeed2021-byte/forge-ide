/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { $ } from '../../../../../base/browser/dom.js';
import { createStyleSheet } from '../../../../../base/browser/domStylesheets.js';
import { mainWindow } from '../../../../../base/browser/window.js';
import { DisposableStore, toDisposable } from '../../../../../base/common/lifecycle.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { TestConfigurationService } from '../../../../../platform/configuration/test/common/testConfigurationService.js';
import { ColorScheme } from '../../../../../platform/theme/common/theme.js';
import { TITLE_BAR_ACTIVE_BACKGROUND } from '../../../../common/theme.js';
import { getForgeWorkbenchColors, getForgeWorkbenchCss } from '../../browser/forgeWorkbenchAppearance.js';
import { ForgeSettings } from '../../common/forge/forgeThemeConfiguration.js';
import { ForgeThemeState } from '../../common/forge/forgeThemeState.js';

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
		const titleBar = $('.part.titlebar');
		workbench.append(titleBar);
		mainWindow.document.body.append(workbench);
		disposables.add(toDisposable(() => workbench.remove()));

		assert.strictEqual(solid.toString(), '#161227');
		assert.ok(mainWindow.getComputedStyle(titleBar).backgroundImage.startsWith('linear-gradient(140deg'));
		workbench.classList.add('hc-black');
		assert.strictEqual(mainWindow.getComputedStyle(titleBar).backgroundImage, 'none');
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
});
