/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { Color, HSLA } from '../../../../../base/common/color.js';
import { readableColor } from './forgePalette.js';
import { ForgeSyntaxConfig, ForgeSyntaxRole, forgeSyntaxRoles } from './forgeThemeConfig.js';

// Preserve recognisable colour families rather than tinting every token alike.
// Tuple: hue, saturation, lightness on dark backgrounds, lightness on light backgrounds.
const automaticRoleSeeds: Readonly<Record<ForgeSyntaxRole, readonly [number, number, number, number]>> = {
	comment: [210, 0.12, 0.71, 0.35],
	string: [137, 0.58, 0.73, 0.29],
	keyword: [209, 0.72, 0.75, 0.34],
	number: [30, 0.76, 0.74, 0.32],
	type: [174, 0.60, 0.73, 0.28],
	function: [279, 0.66, 0.79, 0.39],
	variable: [215, 0.12, 0.88, 0.21],
	operator: [215, 0.20, 0.76, 0.35],
	constant: [333, 0.64, 0.76, 0.35],
	tag: [7, 0.66, 0.75, 0.34],
	attribute: [57, 0.62, 0.77, 0.27],
};

function automaticSyntaxSeed(role: ForgeSyntaxRole, accent: Color, background: Color): Color {
	const [hue, saturation, darkLightness, lightLightness] = automaticRoleSeeds[role];
	// Bounded continuous hue rotation preserves the separation between colour families.
	const rotation = 28 * Math.sin((accent.hsla.h - 205) * Math.PI / 180) * accent.hsla.s;
	const light = background.getContrastRatio(Color.black) > background.getContrastRatio(Color.white);
	return new Color(new HSLA((hue + rotation + 360) % 360, saturation, light ? lightLightness : darkLightness, 1));
}

function automaticSyntaxContrast(role: ForgeSyntaxRole, background: Color): number {
	// On mid-tone backgrounds even black or white may not reach the preferred ratio.
	const achievable = Math.max(background.getContrastRatio(Color.black), background.getContrastRatio(Color.white));
	const preferred = role === 'comment' ? 4.5 : role === 'variable' ? 7 : 5.5;
	return Math.min(preferred, achievable);
}

const presets = {
	'aurora': { comment: '#85869e', string: '#42a884', keyword: '#ac79f0', number: '#dc9853', type: '#44a9be', function: '#508ad2', variable: '#99a1d1', operator: '#ca78b7', constant: '#cf7e70', tag: '#ac79f0', attribute: '#44a9be' },
	'lavender': { comment: '#9690ac', string: '#b9d9a8', keyword: '#c6a0f6', number: '#f5c2a9', type: '#9ed9d3', function: '#a9c8fa', variable: '#d9cff2', operator: '#f2b4d8', constant: '#f3c28b', tag: '#d5b9f8', attribute: '#b4d9ea' },
	'rosewater': { comment: '#a092a2', string: '#b8d9ce', keyword: '#f2a9c2', number: '#f6cc9b', type: '#d7b7ef', function: '#b0c9ed', variable: '#ebd7df', operator: '#e5abc0', constant: '#e5a6a4', tag: '#f4b2bd', attribute: '#c5c3e9' },
	'peach': { comment: '#a89997', string: '#d3d9a1', keyword: '#f1ae92', number: '#efd6a2', type: '#b1d6db', function: '#e9a9c5', variable: '#e6d1bd', operator: '#c8b8e8', constant: '#f3b388', tag: '#f6c0a7', attribute: '#b8d3d0' },
	'glacier': { comment: '#899baa', string: '#b8dedc', keyword: '#aac7f0', number: '#f2d8a9', type: '#c8c9f7', function: '#92d1e7', variable: '#d1e0eb', operator: '#b4bbef', constant: '#d5b8e7', tag: '#a8d9ee', attribute: '#bbd9c3' },
	'cyberpunk': { comment: '#8790a0', string: '#00efa4', keyword: '#ff4fd8', number: '#ffe95b', type: '#2bdcff', function: '#9575ff', variable: '#e4e8ff', operator: '#ff8c42', constant: '#ff5277', tag: '#ff4fd8', attribute: '#00dfa8' },
	'laser': { comment: '#858fa1', string: '#82ff39', keyword: '#00e5ff', number: '#ff8c24', type: '#b879ff', function: '#ff3ca6', variable: '#e8f9ff', operator: '#37ebff', constant: '#ffe242', tag: '#00e5ff', attribute: '#ff7ccc' },
	'synthwave': { comment: '#8d80aa', string: '#f8ec70', keyword: '#ff71ce', number: '#ff9d57', type: '#8de5ff', function: '#b296ff', variable: '#f1dbff', operator: '#ff69ab', constant: '#e9ff79', tag: '#ff71ce', attribute: '#8de5ff' },
	'acid': { comment: '#88968a', string: '#c7ff28', keyword: '#45ffab', number: '#ffcb19', type: '#00d6d6', function: '#ff53bf', variable: '#d7f1d4', operator: '#bfff36', constant: '#ff784a', tag: '#45ffab', attribute: '#e6ff70' },
	'electric': { comment: '#8996ae', string: '#63ffdd', keyword: '#569dff', number: '#ffc644', type: '#c88cff', function: '#28dbff', variable: '#d2e7ff', operator: '#93a0ff', constant: '#ff7dc4', tag: '#569dff', attribute: '#63ffdd' },
	'graphite': { comment: '#888888', string: '#c5c5c5', keyword: '#e7e7e7', number: '#a8a8a8', type: '#d2d2d2', function: '#f0f0f0', variable: '#bbbbbb', operator: '#999999', constant: '#dddddd', tag: '#e7e7e7', attribute: '#b0b0b0' },
	'silver': { comment: '#91969a', string: '#c1c7cd', keyword: '#e9eef2', number: '#a8b0b7', type: '#d0d7dd', function: '#f5f7f9', variable: '#b9c1c8', operator: '#9fa7af', constant: '#dce2e7', tag: '#e9eef2', attribute: '#b4bec7' },
	'sepia': { comment: '#968674', string: '#c8b49a', keyword: '#e8cfaa', number: '#b49c7b', type: '#d7b996', function: '#f2ddbd', variable: '#c9b89f', operator: '#a8947d', constant: '#e0c39e', tag: '#e8cfaa', attribute: '#bfa88a' },
	'blueprint': { comment: '#788fa6', string: '#a4bfd6', keyword: '#c5e1f9', number: '#91acc8', type: '#b0cde9', function: '#d6eaff', variable: '#adc4d9', operator: '#849fba', constant: '#bbd6ef', tag: '#c5e1f9', attribute: '#9fbad4' },
	'jade-mono': { comment: '#78968b', string: '#aac6b6', keyword: '#cde6d8', number: '#93b09e', type: '#b5d3c0', function: '#e0f1e5', variable: '#b1cbbb', operator: '#89a799', constant: '#c0ddcb', tag: '#cde6d8', attribute: '#a1beac' },
	'ember': { comment: '#92847e', string: '#8b9f56', keyword: '#cf715d', number: '#d79c4b', type: '#67a7a1', function: '#ba85ad', variable: '#b29476', operator: '#8d9be2', constant: '#cd8294', tag: '#cf715d', attribute: '#d79c4b' },
	'oceanic': { comment: '#7d9caa', string: '#68d9bd', keyword: '#57baff', number: '#f6c65c', type: '#a9b8ff', function: '#55ddf0', variable: '#d8eef5', operator: '#ee9dd8', constant: '#ff9977', tag: '#57baff', attribute: '#7ce1cf' },
	'tropical': { comment: '#849b8c', string: '#a5e36e', keyword: '#ff826c', number: '#f5cf62', type: '#5ad5cc', function: '#c19afa', variable: '#e0ebbd', operator: '#f4a2c6', constant: '#f39e50', tag: '#ff826c', attribute: '#5ad5cc' },
	'prism': { comment: '#8b94a8', string: '#65c995', keyword: '#b391fa', number: '#f3b458', type: '#62c2ef', function: '#ff8ea3', variable: '#e0e2f0', operator: '#eed16e', constant: '#7fbbff', tag: '#b391fa', attribute: '#62c2ef' },
	'sunset': { comment: '#a18c9b', string: '#f4bf7a', keyword: '#f68a92', number: '#e4ce6e', type: '#9ba6eb', function: '#f5a8c7', variable: '#ecd0cb', operator: '#ce9cd5', constant: '#ef9463', tag: '#f68a92', attribute: '#aab6ed' },
	'clarity': { comment: '#a3acb6', string: '#9aef8c', keyword: '#8dcaff', number: '#ffe28c', type: '#b4edff', function: '#e9b7ff', variable: '#f7f9ff', operator: '#ffc1ab', constant: '#ff9da9', tag: '#8dcaff', attribute: '#b4edff' },
	'signal': { comment: '#aeb8b0', string: '#d4ff88', keyword: '#ffb5ff', number: '#ffe477', type: '#9dffdf', function: '#aacfff', variable: '#ffffff', operator: '#ffbd83', constant: '#ffa6a6', tag: '#ffb5ff', attribute: '#9dffdf' },
	'midnight-signal': { comment: '#a7a5b6', string: '#b9f7ca', keyword: '#f2b8ff', number: '#fff3a4', type: '#8ceaff', function: '#b3c8ff', variable: '#f4f3ff', operator: '#ffcbb0', constant: '#ff9fb2', tag: '#f2b8ff', attribute: '#8ceaff' },
	'paper-ink': { comment: '#5c6570', string: '#17643a', keyword: '#234db0', number: '#885000', type: '#005f77', function: '#723090', variable: '#17212b', operator: '#893848', constant: '#9b3900', tag: '#234db0', attribute: '#005f77' },
	'bold-primary': { comment: '#9d9d9d', string: '#8be675', keyword: '#ff9c9c', number: '#ffdf72', type: '#80e5ff', function: '#a6b9ff', variable: '#ffffff', operator: '#f5b5ff', constant: '#ffb16b', tag: '#ff9c9c', attribute: '#80e5ff' },
	'moss': { comment: '#869184', string: '#9db78a', keyword: '#b0b689', number: '#c2a77f', type: '#82ada0', function: '#9cafb8', variable: '#c4c9b3', operator: '#b39ca6', constant: '#bfa18a', tag: '#b0b689', attribute: '#82ada0' },
	'driftwood': { comment: '#948b83', string: '#bbb393', keyword: '#c3a38f', number: '#c6b191', type: '#8fa7a6', function: '#b5a2b7', variable: '#c9beb1', operator: '#a49cae', constant: '#c2a096', tag: '#c3a38f', attribute: '#8fa7a6' },
	'dusk': { comment: '#858697', string: '#a7b6aa', keyword: '#b1a0cc', number: '#c7aa91', type: '#96b1bc', function: '#9ca9c9', variable: '#c6c0cf', operator: '#b19fae', constant: '#c09da0', tag: '#b1a0cc', attribute: '#96b1bc' },
	'slate': { comment: '#82919d', string: '#9ebcb9', keyword: '#9aafd0', number: '#b9ad91', type: '#8fb4c2', function: '#a9a9c7', variable: '#c1cbd2', operator: '#a0a3b0', constant: '#b8a4aa', tag: '#9aafd0', attribute: '#8fb4c2' },
	'sage': { comment: '#8c988e', string: '#b0c1a1', keyword: '#a5b5a9', number: '#c8b59a', type: '#91b9b6', function: '#b0acc7', variable: '#c4cec2', operator: '#aeb6a3', constant: '#c2a6a0', tag: '#a5b5a9', attribute: '#91b9b6' },
} satisfies Record<ForgeSyntaxConfig['preset'], Record<ForgeSyntaxRole, string>>;

export const forgeSyntaxPresetGroups = [
	{ label: 'Pastel', presets: [{ id: 'aurora', label: 'Aurora' }, { id: 'lavender', label: 'Lavender' }, { id: 'rosewater', label: 'Rosewater' }, { id: 'peach', label: 'Peach' }, { id: 'glacier', label: 'Glacier' }] },
	{ label: 'Neon', presets: [{ id: 'cyberpunk', label: 'Cyberpunk' }, { id: 'laser', label: 'Laser' }, { id: 'synthwave', label: 'Synthwave' }, { id: 'acid', label: 'Acid' }, { id: 'electric', label: 'Electric' }] },
	{ label: 'Monochrome', presets: [{ id: 'graphite', label: 'Graphite' }, { id: 'silver', label: 'Silver' }, { id: 'sepia', label: 'Sepia' }, { id: 'blueprint', label: 'Blueprint' }, { id: 'jade-mono', label: 'Jade Mono' }] },
	{ label: 'Vibrant', presets: [{ id: 'ember', label: 'Ember' }, { id: 'oceanic', label: 'Oceanic' }, { id: 'tropical', label: 'Tropical' }, { id: 'prism', label: 'Prism' }, { id: 'sunset', label: 'Sunset' }] },
	{ label: 'High contrast', presets: [{ id: 'clarity', label: 'Clarity' }, { id: 'signal', label: 'Signal' }, { id: 'midnight-signal', label: 'Midnight Signal' }, { id: 'paper-ink', label: 'Paper & Ink' }, { id: 'bold-primary', label: 'Bold Primary' }] },
	{ label: 'Muted', presets: [{ id: 'moss', label: 'Moss' }, { id: 'driftwood', label: 'Driftwood' }, { id: 'dusk', label: 'Dusk' }, { id: 'slate', label: 'Slate' }, { id: 'sage', label: 'Sage' }] },
] as const satisfies readonly { label: string; presets: readonly { id: ForgeSyntaxConfig['preset']; label: string }[] }[];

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
	for (const role of forgeSyntaxRoles) {
		const override = config.tokens[role];
		let seed: Color | undefined;
		if (config.mode === 'custom' || (override?.locked && override.foreground)) {
			seed = override?.foreground ? Color.fromHex(override.foreground) : undefined;
		} else if (config.mode === 'preset') {
			seed = Color.fromHex(presets[config.preset][role]);
		} else {
			seed = automaticSyntaxSeed(role, accent, editorBackground);
		}

		const { bold, italic, underline } = override ?? {};
		if (seed || bold !== undefined || italic !== undefined || underline !== undefined) {
			palette[role] = {
				foreground: seed && readableColor(seed, [editorBackground],
					config.mode === 'automatic' && !(override?.locked && override.foreground)
						? automaticSyntaxContrast(role, editorBackground)
						: undefined),
				bold,
				italic,
				underline,
			};
		}
	}
	return palette;
}
