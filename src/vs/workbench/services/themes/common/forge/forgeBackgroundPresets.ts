/*---------------------------------------------------------------------------------------------
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import type { ForgeBackground } from './forgeThemeConfig.js';

export interface ForgeBackgroundPreset {
	readonly name: string;
	readonly background: ForgeBackground;
}

const solid = (name: string, color: string): ForgeBackgroundPreset => ({ name, background: { kind: 'solid', color } });
const gradient = (name: string, colors: readonly string[], angle = 115): ForgeBackgroundPreset => ({
	name, background: { kind: 'gradient', angle, stops: colors.map((color, i) => ({ color, offset: i * 100 / (colors.length - 1) })) },
});

/** Independent of syntax presets: selecting a background never sets a syntax mode. */
export const forgeBackgroundPresets: readonly ForgeBackgroundPreset[] = [
	solid('Obsidian', '#17191d'),
	solid('Midnight', '#15263d'),
	solid('Deep Ocean', '#123d4d'),
	solid('Amethyst', '#392650'),
	solid('Rosewood', '#532b3e'),
	solid('Copper', '#543727'),
	solid('Pine', '#234536'),
	solid('Slate', '#354657'),
	solid('Plum', '#492d49'),
	solid('Crimson', '#53242c'),
	solid('Cloud', '#dce5ed'),
	solid('Porcelain', '#f3f1ed'),
	solid('Lilac Mist', '#d9c9ef'),
	solid('Sea Glass', '#b9ddd4'),
	solid('Warm Sand', '#e6ceb0'),
	gradient('Nebula', ['#181425', '#392650', '#171e38']),
	gradient('Ocean', ['#082334', '#164f60', '#10273c']),
	gradient('Ember', ['#331b20', '#753c2c', '#282032']),
	gradient('Forest', ['#132b25', '#315748', '#162723']),
	gradient('Aurora Sky', ['#122a43', '#23675f', '#453365']),
	gradient('Black Cherry', ['#201321', '#642b49', '#30203e']),
	gradient('Twilight', ['#202846', '#4c376b', '#653d59']),
	gradient('Glacier', ['#172c45', '#345b75', '#223d50']),
	gradient('Golden Hour', ['#432c2a', '#9a6541', '#564052']),
	gradient('Cyber City', ['#242041', '#65316c', '#154d59']),
	gradient('Sapphire', ['#101e3f', '#2c437b', '#1b315c']),
	gradient('Eucalyptus', ['#163a34', '#476856', '#234754']),
	gradient('Lavender Dawn', ['#d2c4ed', '#ead8e4', '#c8d8ed']),
	gradient('Coastal Morning', ['#c3e1e6', '#d2e8d9', '#d8e1ee']),
	gradient('Peach Cloud', ['#ead0bd', '#efddd0', '#ddc7e1']),
];
