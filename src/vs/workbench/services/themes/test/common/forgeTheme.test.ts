/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { Color } from '../../../../../base/common/color.js';
import { Schemas } from '../../../../../base/common/network.js';
import { URI } from '../../../../../base/common/uri.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { ConfigurationTarget } from '../../../../../platform/configuration/common/configuration.js';
import { ConfigurationService } from '../../../../../platform/configuration/common/configurationService.js';
import { TestConfigurationService } from '../../../../../platform/configuration/test/common/testConfigurationService.js';
import { createInMemoryFileService } from '../../../../../platform/files/test/common/inMemoryFileService.js';
import { NullLogService } from '../../../../../platform/log/common/log.js';
import { NullPolicyService } from '../../../../../platform/policy/common/policy.js';
import { InMemoryStorageService } from '../../../../../platform/storage/common/storage.js';
import { editorBackground } from '../../../../../platform/theme/common/colorRegistry.js';
import { ColorScheme } from '../../../../../platform/theme/common/theme.js';
import { ColorThemeData } from '../../common/colorThemeData.js';
import { forgeAccent, generateForgePalette, minimumContrast, textContrast } from '../../common/forge/forgePalette.js';
import { generateForgeSyntaxPalette } from '../../common/forge/forgeSyntaxPalette.js';
import { parseForgeInterfaceStyle, parseForgeSyntax, parseForgeTheme } from '../../common/forge/forgeThemeConfig.js';
import { ForgeSettings } from '../../common/forge/forgeThemeConfiguration.js';
import { ForgeThemeState } from '../../common/forge/forgeThemeState.js';

suite('Forge theme', () => {
	const disposables = ensureNoDisposablesAreLeakedInTestSuite();

	test('normalizes versioned settings and validates overrides individually', () => {
		assert.deepStrictEqual(parseForgeTheme({
			version: 1,
			appearance: 'oled',
			density: 'compact',
			accent: '#FA3',
			background: { kind: 'solid', color: '#AbC' },
			components: { commandCenter: { background: '#112233', foreground: 'red', border: '#eee' }, unknown: { background: '#abc' } },
		}), {
			version: 1,
			appearance: 'oled',
			density: 'compact',
			accent: '#ffaa33',
			background: { kind: 'solid', color: '#aabbcc' },
			components: { commandCenter: { background: '#112233', foreground: undefined, border: '#eeeeee' } },
		});
	});

	test('falls back for unknown versions, modes, and unsafe or malformed backgrounds', () => {
		const stops = [{ color: '#abcdef', offset: 0 }, { color: '#123456', offset: 100 }];
		const invalid = [
			{ kind: 'photo', path: '/sample.png' },
			{ kind: 'solid', color: '#00112299' },
			{ kind: 'gradient', angle: Infinity, stops },
			{ kind: 'gradient', angle: -15, stops },
			{ kind: 'gradient', stops: stops.slice(0, 1) },
			{ kind: 'gradient', stops: [...stops].reverse() },
			{ kind: 'gradient', stops: Array.from({ length: 17 }, () => stops[0]) },
			{ kind: 'gradient', stops: [stops[0], { color: '#abcdef', offset: 101 }] },
			{ kind: 'gradient', stops: [stops[0], { color: 'var(--custom)', offset: 100 }] },
		];
		assert.deepStrictEqual(invalid.map(background => parseForgeTheme({ version: 1, background })), invalid.map(() => parseForgeTheme(undefined)));
		assert.deepStrictEqual(parseForgeTheme({ version: 2, accent: '#abc' }), parseForgeTheme(undefined));
		assert.deepStrictEqual(parseForgeSyntax({ version: 2, mode: 'automatic' }), parseForgeSyntax(undefined));
		assert.deepStrictEqual(parseForgeSyntax({ version: 1, mode: 'other' }), parseForgeSyntax(undefined));
		assert.strictEqual(parseForgeInterfaceStyle('other'), 'off');
	});

	test('keeps gradient geometry and provides opaque solid fallbacks', () => {
		const stops = [{ color: '#161227', offset: 0 }, { color: '#352050', offset: 43 }, { color: '#151e38', offset: 100 }];
		for (const selectedStops of [stops, [stops[0], stops[2]]]) {
			const config = parseForgeTheme({ version: 1, background: { kind: 'gradient', angle: 128.5, stops: selectedStops } });
			const palette = generateForgePalette(config, false);
			assert.deepStrictEqual({
				solid: palette.titleBar.background.toString(),
				gradient: palette.gradientCss,
				opaque: palette.titleStops.every(stop => stop.isOpaque()),
			}, {
				solid: selectedStops[0].color,
				gradient: `linear-gradient(128.5deg in srgb-linear, ${selectedStops.map(stop => `${stop.color} ${stop.offset}%`).join(', ')})`,
				opaque: true,
			});
		}
	});

	test('protects foreground contrast throughout gradients and applies component overrides', () => {
		const config = parseForgeTheme({
			version: 1,
			background: { kind: 'gradient', stops: [{ color: '#000', offset: 0 }, { color: '#f80', offset: 48 }, { color: '#fff', offset: 100 }] },
			components: {
				commandCenter: { background: '#aaa', foreground: '#aaa', border: '#a37aff' },
				statusBar: { background: '#765', foreground: '#fff' },
			},
		});
		for (const light of [true, false]) {
			const palette = generateForgePalette(config, light);
			assert.ok(minimumContrast(palette.titleBar.foreground, palette.titleStops) >= textContrast);
			assert.ok(palette.glassFill.makeOpaque(Color.black).getContrastRatio(palette.commandCenter.foreground) >= textContrast);
			assert.ok(palette.glassFill.makeOpaque(Color.white).getContrastRatio(palette.commandCenter.foreground) >= textContrast);
			for (const component of [palette.commandCenter, palette.commandHover, palette.commandSelected, palette.statusBar]) {
				assert.ok(component.background.getContrastRatio(component.foreground) >= textContrast);
			}
			assert.deepStrictEqual({
				command: palette.commandCenter.background.toString(),
				border: palette.commandCenter.border.toString(),
				status: palette.statusBar.background.toString(),
			}, { command: '#aaaaaa', border: '#a37aff', status: '#776655' });
		}
		const solid = generateForgePalette({ ...config, components: { titleBar: { background: '#123456' } } }, false);
		assert.deepStrictEqual([solid.titleBar.background.toString(), solid.gradientCss], ['#123456', undefined]);
	});

	test('generates deterministic syntax palettes with protected contrast and independent presets', () => {
		const violet = forgeAccent(parseForgeTheme({ version: 1 }));
		const orange = Color.fromHex('#e79619');
		const automatic = parseForgeSyntax({ version: 1, mode: 'automatic' });
		const preset = parseForgeSyntax({ version: 1, mode: 'preset', preset: 'ember' });
		for (const background of [Color.black, Color.white, Color.fromHex('#777777')]) {
			const palette = generateForgeSyntaxPalette(automatic, violet, background);
			const presetPalette = generateForgeSyntaxPalette(preset, violet, background);
			assert.deepStrictEqual(palette, generateForgeSyntaxPalette(automatic, violet, background));
			assert.deepStrictEqual(presetPalette, generateForgeSyntaxPalette(preset, orange, background));
			assert.ok(Object.values(palette).every(style => style.foreground && background.getContrastRatio(style.foreground) >= textContrast));
			assert.ok(Object.values(presetPalette).every(style => style.foreground && background.getContrastRatio(style.foreground) >= textContrast));
		}
		assert.notDeepStrictEqual(generateForgeSyntaxPalette(automatic, violet, Color.black), generateForgeSyntaxPalette(automatic, orange, Color.black));
	});

	test('derives a chromatic accent from gradient positions or a solid background', () => {
		const stops = [{ color: '#00b8ff', offset: 0 }, { color: '#00b8ff', offset: 70 }, { color: '#ff0400', offset: 100 }];
		const background = { kind: 'gradient', angle: 140, stops };
		const gradient = forgeAccent(parseForgeTheme({ version: 1, background }));
		const rotated = forgeAccent(parseForgeTheme({ version: 1, background: { ...background, angle: 24 } }));
		const solid = forgeAccent(parseForgeTheme({ version: 1, background: { kind: 'solid', color: '#00b847' } }));
		const manual = forgeAccent(parseForgeTheme({ version: 1, background, accent: '#eab308' }));
		const monochrome = forgeAccent(parseForgeTheme({ version: 1, background: { kind: 'solid', color: '#222' } }));
		assert.deepStrictEqual(
			[gradient.hsla.h > 175 && gradient.hsla.h < 225, rotated.equals(gradient), solid.hsla.h > 110 && solid.hsla.h < 170, manual.toString(), monochrome.toString()],
			[true, true, true, '#eab308', '#a37aff'],
		);
	});

	test('regenerates automatic syntax for a new derived accent and preserves locked and independent colours', async () => {
		const theme = (color: string, accent?: string) => ({
			version: 1, accent, background: { kind: 'gradient', stops: [{ color, offset: 0 }, { color, offset: 100 }] },
		});
		const tokens = { string: { locked: true, foreground: '#ffbb22' } };
		const service = new TestConfigurationService({
			[ForgeSettings.InterfaceStyle]: 'glass',
			[ForgeSettings.Theme]: theme('#1d7f90'),
			[ForgeSettings.Syntax]: { version: 1, mode: 'automatic', tokens },
		});
		const state = new ForgeThemeState(service);
		const syntax = () => state.getSyntax(ColorScheme.DARK, false, Color.black)!;
		const foreground = (role: string) => syntax().semantic.find(rule => rule.selector.id === role)?.style.foreground?.toString();
		const original = foreground('keyword');
		const update = async (key: string, value: object) => {
			await service.setUserConfiguration(key, value);
			state.updateConfiguration({ affectsConfiguration: setting => setting === key });
		};

		await update(ForgeSettings.Theme, theme('#a04708'));
		assert.notStrictEqual(foreground('keyword'), original);
		assert.strictEqual(foreground('string'), '#ffbb22');

		await update(ForgeSettings.Theme, theme('#1d7f90', '#d27aff'));
		const manualRules = syntax();
		await update(ForgeSettings.Theme, theme('#a04708', '#d27aff'));
		assert.strictEqual(syntax(), manualRules);

		await update(ForgeSettings.Syntax, { version: 1, mode: 'preset', preset: 'ember', tokens });
		const presetRules = syntax();
		await update(ForgeSettings.Theme, theme('#1d7f90'));
		assert.strictEqual(syntax(), presetRules);
	});

	test('follows light and dark theme switches and restores built-in chrome and syntax independently', async () => {
		const service = new TestConfigurationService({
			[ForgeSettings.InterfaceStyle]: 'glass',
			[ForgeSettings.Theme]: { version: 1 },
			[ForgeSettings.Syntax]: { version: 1, mode: 'automatic' },
		});
		const state = new ForgeThemeState(service);
		const dark = state.getChrome(ColorScheme.DARK, false)!;
		const light = state.getChrome(ColorScheme.LIGHT, false)!;
		assert.ok(light.palette.titleBar.background.isLighterThan(dark.palette.titleBar.background));
		assert.strictEqual(state.getChrome(ColorScheme.HIGH_CONTRAST_DARK, false), undefined);
		assert.deepStrictEqual(state.getChrome(ColorScheme.DARK, false), dark);

		await service.setUserConfiguration(ForgeSettings.InterfaceStyle, 'off');
		assert.ok(state.updateConfiguration({ affectsConfiguration: setting => setting === ForgeSettings.InterfaceStyle }));
		assert.strictEqual(state.getChrome(ColorScheme.DARK, false), undefined);
		assert.ok(state.getSyntax(ColorScheme.DARK, false, Color.black));

		await service.setUserConfiguration(ForgeSettings.Syntax, { version: 1, mode: 'theme' });
		assert.ok(state.updateConfiguration({ affectsConfiguration: setting => setting === ForgeSettings.Syntax }));
		assert.strictEqual(state.getSyntax(ColorScheme.DARK, false, Color.black), undefined);
	});

	test('locked syntax colours keep their seed and custom entries keep font styles', () => {
		const accent = Color.fromHex('#aa99ff');
		const tokens = { string: { foreground: '#bcf', locked: true, italic: true, bold: false, underline: true } };
		for (const mode of ['automatic', 'preset', 'custom']) {
			const palette = generateForgeSyntaxPalette(parseForgeSyntax({ version: 1, mode, tokens }), accent, Color.black);
			assert.deepStrictEqual(palette.string, { foreground: Color.fromHex('#bbccff'), bold: false, italic: true, underline: true });
		}
		const custom = generateForgeSyntaxPalette(parseForgeSyntax({ version: 1, mode: 'custom', tokens }), accent, Color.white);
		assert.deepStrictEqual(Object.keys(custom), ['string']);
		assert.ok(custom.string!.foreground!.getContrastRatio(Color.white) >= textContrast);
	});

	test('translates syntax into TextMate and semantic token rules without persisting them in theme storage', () => {
		const theme = ColorThemeData.createUnloadedTheme('vs-dark', { [editorBackground]: '#181425' });
		const originalTokens = theme.tokenColors;
		const state = new ForgeThemeState(new TestConfigurationService({
			[ForgeSettings.Syntax]: { version: 1, mode: 'custom', tokens: { string: { foreground: '#ccf', bold: true, italic: true, underline: false } } },
		}));
		const rules = state.getSyntax(theme.type, false, theme.getColor(editorBackground)!);
		theme.setTransientTokenRules(rules);
		const metadata = theme.getTokenStyleMetadata('string', [], 'typescript')!;
		assert.deepStrictEqual({
			textMate: theme.tokenColors.find(rule => Array.isArray(rule.scope) && rule.scope.includes('string'))?.settings,
			foreground: theme.tokenColorMap[metadata.foreground!],
			styles: [metadata.bold, metadata.italic, metadata.underline],
			semantic: theme.semanticHighlighting,
		}, {
			textMate: { foreground: '#CCCCFF', background: undefined, fontStyle: 'bold italic', fontSize: undefined, fontFamily: undefined, lineHeight: undefined },
			foreground: '#CCCCFF',
			styles: [true, true, false],
			semantic: true,
		});

		theme.setCustomTokenColors({ textMateRules: [{ scope: 'string', settings: { foreground: '#ffffff' } }] });
		theme.setCustomSemanticTokenColors({ enabled: false, rules: { string: '#ffffff' } });
		const customMetadata = theme.getTokenStyleMetadata('string', [], 'typescript')!;
		assert.deepStrictEqual([theme.resolveScopes([['string']])?.foreground?.toString(), theme.tokenColorMap[customMetadata.foreground!], theme.semanticHighlighting], ['#ffffff', '#FFFFFF', false]);

		const storage = disposables.add(new InMemoryStorageService());
		theme.toStorage(storage);
		const restored = ColorThemeData.fromStorageData(storage)!;
		assert.deepStrictEqual(restored.tokenColors, originalTokens);
		assert.ok(!restored.tokenColorMap.includes('#CCCCFF'));
		theme.setTransientTokenRules(undefined);
		assert.ok(!theme.tokenColorMap.includes('#CCCCFF'));
	});

	test('keeps style and palette independent, reuses palettes, and bypasses high contrast', async () => {
		const service = new TestConfigurationService({
			[ForgeSettings.InterfaceStyle]: 'glass',
			[ForgeSettings.Theme]: { version: 1, appearance: 'oled' },
			[ForgeSettings.Syntax]: { version: 1, mode: 'automatic' },
		});
		const state = new ForgeThemeState(service);
		const chrome = state.getChrome(ColorScheme.LIGHT, false)!;
		const rules = state.getSyntax(ColorScheme.LIGHT, false, Color.white);
		assert.deepStrictEqual([chrome.style, chrome.palette.statusBar.background.toString()], ['glass', '#000000']);
		assert.strictEqual(state.getSyntax(ColorScheme.LIGHT, false, Color.white), rules);

		await service.setUserConfiguration(ForgeSettings.InterfaceStyle, 'minimal');
		const event = { affectsConfiguration: (key: string) => key === ForgeSettings.InterfaceStyle };
		assert.ok(state.updateConfiguration(event));
		assert.strictEqual(state.updateConfiguration(event), false);
		const newChrome = state.getChrome(ColorScheme.LIGHT, false)!;
		assert.strictEqual(newChrome.style, 'minimal');
		assert.deepStrictEqual(newChrome.palette.workspace.background, chrome.palette.workspace.background);
		assert.strictEqual(state.getSyntax(ColorScheme.LIGHT, false, Color.white), rules);
		assert.deepStrictEqual([
			state.getChrome(ColorScheme.HIGH_CONTRAST_DARK, false),
			state.getChrome(ColorScheme.LIGHT, true),
			state.getSyntax(ColorScheme.HIGH_CONTRAST_LIGHT, false, Color.white),
			state.getSyntax(ColorScheme.LIGHT, true, Color.white),
		], [undefined, undefined, undefined, undefined]);
	});

	test('loads Forge settings again from the persisted user settings file', async () => {
		const fileService = createInMemoryFileService(disposables, Schemas.file);
		const settingsResource = URI.file('forge-settings.json');
		const createService = () => disposables.add(new ConfigurationService(settingsResource, fileService, new NullPolicyService(), new NullLogService()));

		const config = createService();
		await config.initialize();
		const defaults = new ForgeThemeState(config);
		assert.strictEqual(defaults.getChrome(ColorScheme.DARK, false)?.style, 'glass');
		assert.strictEqual(config.getValue<{ mode: string }>(ForgeSettings.Syntax).mode, 'automatic');
		assert.ok(defaults.getSyntax(ColorScheme.DARK, false, Color.black)?.semantic.length);

		const interfaceChange = { affectsConfiguration: (key: string) => key === ForgeSettings.InterfaceStyle };
		await config.updateValue(ForgeSettings.InterfaceStyle, 'off', ConfigurationTarget.USER);
		assert.ok(defaults.updateConfiguration(interfaceChange));
		assert.strictEqual(defaults.enabled, false);
		assert.strictEqual(defaults.getSyntax(ColorScheme.DARK, false, Color.black), undefined);
		const classic = createService();
		await classic.initialize();
		assert.strictEqual(new ForgeThemeState(classic).enabled, false);

		await config.updateValue(ForgeSettings.InterfaceStyle, 'oled', ConfigurationTarget.USER);
		await config.updateValue(ForgeSettings.Theme, { version: 1, appearance: 'light', density: 'compact', accent: '#eb44c2' }, ConfigurationTarget.USER);
		await config.updateValue(ForgeSettings.Syntax, { version: 1, mode: 'preset', preset: 'ember' }, ConfigurationTarget.USER);

		const restored = createService();
		await restored.initialize();
		const state = new ForgeThemeState(restored);
		const chrome = state.getChrome(ColorScheme.DARK, false)!;
		assert.deepStrictEqual(
			[chrome.style, chrome.density, restored.getValue(ForgeSettings.Theme), restored.getValue(ForgeSettings.Syntax)],
			['oled', 'compact', { version: 1, appearance: 'light', density: 'compact', accent: '#eb44c2' }, { version: 1, mode: 'preset', preset: 'ember' }],
		);
		assert.ok(state.getSyntax(ColorScheme.DARK, false, Color.black)?.semantic.length);

		await restored.updateValue(ForgeSettings.InterfaceStyle, undefined, ConfigurationTarget.USER);
		await restored.updateValue(ForgeSettings.Syntax, undefined, ConfigurationTarget.USER);
		const reset = createService();
		await reset.initialize();
		assert.strictEqual(new ForgeThemeState(reset).getChrome(ColorScheme.DARK, false)?.style, 'glass');
	});

	test('switches the recommended palette and automatic syntax without losing explicit palette values', async () => {
		const config = new TestConfigurationService({
			[ForgeSettings.InterfaceStyle]: 'glass',
			[ForgeSettings.Syntax]: { version: 1, mode: 'automatic' },
		});
		const state = new ForgeThemeState(config);
		const changeStyle = async (style: string) => {
			await config.setUserConfiguration(ForgeSettings.InterfaceStyle, style);
			assert.ok(state.updateConfiguration({ affectsConfiguration: key => key === ForgeSettings.InterfaceStyle }));
		};
		const chrome = () => state.getChrome(ColorScheme.DARK, false)!.palette;
		const glass = chrome();
		const glassSyntax = state.getSyntax(ColorScheme.DARK, false, Color.black);
		assert.ok(glass.gradientCss);
		await changeStyle('minimal');
		assert.strictEqual(chrome().gradientCss, undefined);
		assert.notDeepStrictEqual(chrome().workspace.background, glass.workspace.background);
		assert.notDeepStrictEqual(state.getSyntax(ColorScheme.DARK, false, Color.black), glassSyntax);
		await changeStyle('oled');
		assert.strictEqual(chrome().workspace.background.toString(), '#000000');

		await config.setUserConfiguration(ForgeSettings.Theme, {
			version: 1, accent: '#e5a24a', appearance: 'dark',
			background: { kind: 'solid', color: '#252b37' },
			components: { statusBar: { background: '#152030' } },
		});
		assert.ok(state.updateConfiguration({ affectsConfiguration: key => key === ForgeSettings.Theme }));
		const custom = chrome();
		const customSyntax = state.getSyntax(ColorScheme.DARK, false, Color.black);
		await changeStyle('glass');
		assert.deepStrictEqual(chrome(), custom);
		assert.strictEqual(chrome().titleBar.background.toString(), '#252b37');
		assert.strictEqual(chrome().statusBar.background.toString(), '#152030');
		assert.strictEqual(state.getSyntax(ColorScheme.DARK, false, Color.black), customSyntax);
	});
});
