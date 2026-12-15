/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { Color } from '../../../../../base/common/color.js';
import { equals } from '../../../../../base/common/objects.js';
import { IConfigurationChangeEvent, IConfigurationService, isConfigured } from '../../../../../platform/configuration/common/configuration.js';
import { ColorScheme, isHighContrast } from '../../../../../platform/theme/common/theme.js';
import { getTokenClassificationRegistry, TokenStyle } from '../../../../../platform/theme/common/tokenClassificationRegistry.js';
import type { ITransientTokenRules } from '../colorThemeData.js';
import { forgeAccent, generateForgePalette } from './forgePalette.js';
import { generateForgeSyntaxPalette } from './forgeSyntaxPalette.js';
import { ForgeSyntaxConfig, ForgeSyntaxRole, forgeSyntaxRoles, parseForgeInterfaceStyle, parseForgeSyntax, parseForgeTheme } from './forgeThemeConfig.js';
import { ForgeSettings } from './forgeThemeConfiguration.js';
import { parseForgePhoto } from './forgePhotoConfig.js';

const tokenSelectors: Readonly<Record<ForgeSyntaxRole, { scopes: string[]; semantic: string[] }>> = {
	comment: { scopes: ['comment'], semantic: ['comment'] },
	string: { scopes: ['string'], semantic: ['string', 'regexp'] },
	keyword: { scopes: ['keyword', 'storage'], semantic: ['keyword', 'modifier'] },
	number: { scopes: ['constant.numeric'], semantic: ['number'] },
	type: { scopes: ['entity.name.type', 'entity.name.class', 'support.type', 'support.class'], semantic: ['type', 'class', 'interface', 'enum', 'struct', 'typeParameter', 'namespace'] },
	function: { scopes: ['entity.name.function', 'support.function'], semantic: ['function', 'method', 'macro', 'decorator'] },
	variable: { scopes: ['variable', 'entity.name.variable'], semantic: ['variable', 'parameter', 'property'] },
	operator: { scopes: ['keyword.operator'], semantic: ['operator'] },
	constant: { scopes: ['constant.language', 'constant.other'], semantic: ['enumMember', 'variable.readonly', 'property.readonly'] },
	tag: { scopes: ['entity.name.tag', 'punctuation.definition.tag'], semantic: [] },
	attribute: { scopes: ['entity.other.attribute-name'], semantic: [] },
};

function createTokenRules(config: ForgeSyntaxConfig, accent: Color, background: Color): ITransientTokenRules | undefined {
	const palette = generateForgeSyntaxPalette(config, accent, background);
	const textMate: ITransientTokenRules['textMate'] = [];
	const semantic: ITransientTokenRules['semantic'] = [];
	const registry = getTokenClassificationRegistry();

	for (const role of forgeSyntaxRoles) {
		const style = palette[role];
		if (!style) {
			continue;
		}

		const { foreground, bold, italic, underline } = style;
		const fontStyle = bold !== undefined || italic !== undefined || underline !== undefined
			? [bold && 'bold', italic && 'italic', underline && 'underline'].filter(Boolean).join(' ')
			: undefined;
		const selectors = tokenSelectors[role];
		textMate.push({ scope: selectors.scopes, settings: { foreground: foreground?.toString(), fontStyle } });

		const tokenStyle = new TokenStyle(foreground, bold, underline, undefined, italic);
		for (const selector of selectors.semantic) {
			semantic.push({ selector: registry.parseTokenSelector(selector), style: tokenStyle });
		}
	}

	return textMate.length ? { textMate, semantic } : undefined;
}

const reduceTransparencySetting = 'workbench.reduceTransparency';

function readSettings(configurationService: IConfigurationService) {
	const interfaceStyle = parseForgeInterfaceStyle(configurationService.getValue(ForgeSettings.InterfaceStyle));
	const syntax = configurationService.inspect(ForgeSettings.Syntax);
	const localPhoto = parseForgePhoto(configurationService.getValue(ForgeSettings.LocalPhoto));
	const photo = localPhoto?.enabled ? localPhoto : undefined;
	const theme = parseForgeTheme(configurationService.getValue(ForgeSettings.Theme));
	const photoSeed = photo && Color.fromHex(photo.sample).mix(Color.fromHex(photo.tint), photo.tintStrength / 100).toString();
	return {
		interfaceStyle,
		theme: photoSeed && interfaceStyle !== 'off' ? { ...theme, background: { kind: 'solid' as const, color: photoSeed } } : theme,
		photo: interfaceStyle !== 'off' ? photo : undefined,
		syntax: parseForgeSyntax(interfaceStyle === 'off' && !isConfigured(syntax) && syntax.policyValue === undefined && syntax.memoryValue === undefined ? undefined : syntax.value),
		reduceTransparency: configurationService.getValue(reduceTransparencySetting) === 'on',
	};
}

/** Keeps one entry for each derived palette. Persisted settings remain the source of truth. */
export class ForgeThemeState {
	private settings: ReturnType<typeof readSettings>;
	private accent: Color;
	private chrome: { light: boolean; palette: ReturnType<typeof generateForgePalette> } | undefined;
	private syntax: { background: Color; rules: ITransientTokenRules | undefined } | undefined;

	constructor(private readonly configurationService: IConfigurationService) {
		this.settings = readSettings(configurationService);
		this.accent = forgeAccent(this.settings.theme, this.settings.interfaceStyle === 'off' ? 'glass' : this.settings.interfaceStyle);
	}

	updateConfiguration(event: Pick<IConfigurationChangeEvent, 'affectsConfiguration'>): boolean {
		if (![ForgeSettings.InterfaceStyle, ForgeSettings.Theme, ForgeSettings.Syntax, ForgeSettings.LocalPhoto, reduceTransparencySetting].some(key => event.affectsConfiguration(key))) {
			return false;
		}

		const next = readSettings(this.configurationService);
		if (equals(next, this.settings)) {
			return false;
		}

		const chromeEnabled = next.interfaceStyle !== 'off' || this.settings.interfaceStyle !== 'off';
		const syntaxEnabled = next.syntax.mode !== 'theme' || this.settings.syntax.mode !== 'theme';
		const { density, ...palette } = next.theme;
		const { density: previousDensity, ...previousPalette } = this.settings.theme;
		const paletteChanged = next.interfaceStyle !== this.settings.interfaceStyle || !equals(palette, previousPalette);
		const accent = paletteChanged ? forgeAccent(next.theme, next.interfaceStyle === 'off' ? 'glass' : next.interfaceStyle) : this.accent;
		const syntaxChanged = !equals(next.syntax, this.settings.syntax) || (next.syntax.mode === 'automatic' && !accent.equals(this.accent));
		const paintChanged = density !== previousDensity || !equals(next.photo, this.settings.photo)
			|| ((next.interfaceStyle === 'glass' || next.photo) && next.reduceTransparency !== this.settings.reduceTransparency);
		if (paletteChanged) {
			this.chrome = undefined;
		}
		if (syntaxChanged) {
			this.syntax = undefined;
		}
		this.settings = next;
		this.accent = accent;
		return (chromeEnabled && (paletteChanged || paintChanged)) || (syntaxEnabled && syntaxChanged);
	}

	get enabled(): boolean {
		return this.settings.interfaceStyle !== 'off' || this.settings.syntax.mode !== 'theme';
	}

	getChrome(type: ColorScheme, highContrast: boolean) {
		const { interfaceStyle, theme, reduceTransparency } = this.settings;
		if (interfaceStyle === 'off' || highContrast || isHighContrast(type)) {
			return undefined;
		}

		const light = type === ColorScheme.LIGHT;
		if (this.chrome?.light !== light) {
			this.chrome = { light, palette: generateForgePalette(theme, light, interfaceStyle, this.accent) };
		}
		return { style: interfaceStyle, density: theme.density, reduceTransparency, palette: this.chrome.palette, photo: this.settings.photo };
	}

	getSyntax(type: ColorScheme, highContrast: boolean, editorBackground: Color): ITransientTokenRules | undefined {
		if (this.settings.syntax.mode === 'theme' || highContrast || isHighContrast(type)) {
			return undefined;
		}

		// A transparent editor can be hosted over either palette. Flatten it over
		// the active theme's light or dark base before measuring token contrast.
		const background = editorBackground.makeOpaque(type === ColorScheme.LIGHT ? Color.white : Color.black);
		if (!this.syntax?.background.equals(background)) {
			this.syntax = { background, rules: createTokenRules(this.settings.syntax, this.accent, background) };
		}
		return this.syntax.rules;
	}
}
