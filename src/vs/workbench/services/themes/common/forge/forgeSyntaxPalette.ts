/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { Color, HSLA } from '../../../../../base/common/color.js';
import { readableColor } from './forgePalette.js';
import { ForgeSyntaxConfig, ForgeSyntaxRole, forgeSyntaxRoles } from './forgeThemeConfig.js';

const roleHueOffsets: Readonly<Record<ForgeSyntaxRole, number>> = {
	comment: 12,
	string: 135,
	keyword: 0,
	number: 105,
	type: 204,
	function: 302,
	variable: 231,
	operator: 53,
	constant: 76,
};

const presets = {
	aurora: {
		comment: '#85869e', string: '#42a884', keyword: '#ac79f0', number: '#dc9853', type: '#44a9be',
		function: '#508ad2', variable: '#99a1d1', operator: '#ca78b7', constant: '#cf7e70',
	},
	ember: {
		comment: '#92847e', string: '#8b9f56', keyword: '#cf715d', number: '#d79c4b', type: '#67a7a1',
		function: '#ba85ad', variable: '#b29476', operator: '#8d9be2', constant: '#cd8294',
	},
} satisfies Record<ForgeSyntaxConfig['preset'], Record<ForgeSyntaxRole, string>>;

interface ForgeTokenStyle {
	foreground?: Color;
	bold?: boolean;
	italic?: boolean;
	underline?: boolean;
}

/** Derives token colours against the actual editor background, independent of the chrome style. */
export function generateForgeSyntaxPalette(config: ForgeSyntaxConfig, accent: Color, editorBackground: Color): Readonly<Partial<Record<ForgeSyntaxRole, ForgeTokenStyle>>> {
	const palette: Partial<Record<ForgeSyntaxRole, ForgeTokenStyle>> = {};
	if (config.mode === 'theme') {
		return palette;
	}
	const accentHue = accent.hsla.h;
	for (const role of forgeSyntaxRoles) {
		const override = config.tokens[role];
		let seed: Color | undefined;
		if (config.mode === 'custom' || (override?.locked && override.foreground)) {
			seed = override?.foreground ? Color.fromHex(override.foreground) : undefined;
		} else if (config.mode === 'preset') {
			seed = Color.fromHex(presets[config.preset][role]);
		} else {
			seed = new Color(new HSLA((accentHue + roleHueOffsets[role]) % 360, role === 'comment' ? 0.14 : 0.63, 0.55, 1));
		}

		const { bold, italic, underline } = override ?? {};
		if (seed || bold !== undefined || italic !== undefined || underline !== undefined) {
			palette[role] = {
				foreground: seed && readableColor(seed, [editorBackground]),
				bold,
				italic,
				underline,
			};
		}
	}
	return palette;
}
