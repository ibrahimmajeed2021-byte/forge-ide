/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { Color } from '../../../../../base/common/color.js';

export const forgeInterfaceStyles = ['off', 'glass', 'minimal', 'oled'] as const;
export type ForgeInterfaceStyle = typeof forgeInterfaceStyles[number];
export const forgeAppearances = ['auto', 'light', 'dark', 'oled'] as const;
export const forgeDensities = ['default', 'compact'] as const;
export const forgeComponents = ['titleBar', 'commandCenter', 'statusBar'] as const;
export const forgeSyntaxModes = ['theme', 'automatic', 'preset', 'custom'] as const;
export const forgeSyntaxPresets = ['aurora', 'lavender', 'rosewater', 'peach', 'glacier', 'cyberpunk', 'laser', 'synthwave', 'acid', 'electric', 'graphite', 'silver', 'sepia', 'blueprint', 'jade-mono', 'ember', 'oceanic', 'tropical', 'prism', 'sunset', 'clarity', 'signal', 'midnight-signal', 'paper-ink', 'bold-primary', 'moss', 'driftwood', 'dusk', 'slate', 'sage'] as const;
export const forgeSyntaxRoles = ['comment', 'string', 'keyword', 'number', 'type', 'function', 'variable', 'operator', 'constant', 'tag', 'attribute'] as const;

export type ForgeSyntaxRole = typeof forgeSyntaxRoles[number];

export const forgeHexPattern = '^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$';
const hexPattern = new RegExp(forgeHexPattern);
export const maxGradientStops = 16;

interface ForgeGradientStop {
	readonly color: string;
	readonly offset: number;
}

/** A future local-photo source can extend this discriminated union with its own renderer. */
export type ForgeBackground =
	| { readonly kind: 'solid'; readonly color: string }
	| { readonly kind: 'gradient'; readonly angle: number; readonly stops: readonly ForgeGradientStop[] };

interface ForgeComponentColors {
	readonly background?: string;
	readonly foreground?: string;
	readonly border?: string;
}

interface ForgeSyntaxStyle {
	readonly foreground?: string;
	readonly bold?: boolean;
	readonly italic?: boolean;
	readonly underline?: boolean;
	readonly locked?: boolean;
}

interface ForgeVersionedConfiguration {
	readonly version: 1;
}

export interface ForgeThemeConfig extends ForgeVersionedConfiguration {
	readonly appearance?: typeof forgeAppearances[number];
	readonly density: typeof forgeDensities[number];
	readonly accent?: string;
	readonly matchControls?: boolean;
	readonly matchContent?: boolean;
	readonly background?: ForgeBackground;
	readonly components: Readonly<Partial<Record<typeof forgeComponents[number], ForgeComponentColors>>>;
}

export interface ForgeSyntaxConfig extends ForgeVersionedConfiguration {
	readonly mode: typeof forgeSyntaxModes[number];
	readonly preset: typeof forgeSyntaxPresets[number];
	readonly tokens: Readonly<Partial<Record<ForgeSyntaxRole, ForgeSyntaxStyle>>>;
}

function record(value: unknown): Record<string, unknown> {
	return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function choice<T extends string>(value: unknown, options: readonly T[], fallback: T): T {
	return options.find(option => option === value) ?? fallback;
}

function hex(value: unknown): string | undefined {
	return typeof value === 'string' && hexPattern.test(value) ? Color.fromHex(value).toString() : undefined;
}

function numberInRange(value: unknown, min: number, max: number): value is number {
	return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

function boolean(value: unknown): boolean | undefined {
	return typeof value === 'boolean' ? value : undefined;
}

function parseBackground(value: unknown): ForgeBackground | undefined {
	const input = record(value);
	if (input.kind === 'solid') {
		const color = hex(input.color);
		return color ? { kind: 'solid', color } : undefined;
	}
	if (input.kind !== 'gradient' || !Array.isArray(input.stops) || input.stops.length < 2 || input.stops.length > maxGradientStops) {
		return undefined;
	}
	const angle = input.angle ?? 115;
	if (!numberInRange(angle, 0, 360)) {
		return undefined;
	}

	const stops: ForgeGradientStop[] = [];
	for (const value of input.stops) {
		const { color, offset } = record(value);
		const parsedColor = hex(color);
		if (!parsedColor || !numberInRange(offset, 0, 100) || offset < (stops.at(-1)?.offset ?? 0)) {
			return undefined;
		}
		stops.push({ color: parsedColor, offset });
	}
	return { kind: 'gradient', angle: angle % 360, stops };
}

export function parseForgeInterfaceStyle(value: unknown): ForgeInterfaceStyle {
	return choice(value, forgeInterfaceStyles, 'off');
}

/** Validates raw settings at runtime. Unsupported versions fall back as a unit. */
export function parseForgeTheme(value: unknown): ForgeThemeConfig {
	const input = record(value);
	const config = input.version === 1 ? input : {};
	const components: Partial<Record<typeof forgeComponents[number], ForgeComponentColors>> = {};
	const overrides = record(config.components);
	for (const component of forgeComponents) {
		const entry = record(overrides[component]);
		const background = hex(entry.background);
		const foreground = hex(entry.foreground);
		const border = hex(entry.border);
		if (background || foreground || border) {
			components[component] = { background, foreground, border };
		}
	}
	return {
		version: 1,
		appearance: forgeAppearances.find(appearance => appearance === config.appearance),
		density: choice(config.density, forgeDensities, 'default'),
		accent: hex(config.accent),
		...(config.matchControls === false ? { matchControls: false } : {}),
		...(config.matchContent === false ? { matchContent: false } : {}),
		background: parseBackground(config.background),
		components,
	};
}

export function parseForgeSyntax(value: unknown): ForgeSyntaxConfig {
	const input = record(value);
	const config = input.version === 1 ? input : {};
	const tokens: Partial<Record<ForgeSyntaxRole, ForgeSyntaxStyle>> = {};
	const overrides = record(config.tokens);
	for (const role of forgeSyntaxRoles) {
		const entry = record(overrides[role]);
		const foreground = hex(entry.foreground);
		const bold = boolean(entry.bold);
		const italic = boolean(entry.italic);
		const underline = boolean(entry.underline);
		const locked = boolean(entry.locked);
		if (foreground || bold !== undefined || italic !== undefined || underline !== undefined) {
			tokens[role] = { foreground, bold, italic, underline, locked };
		}
	}
	return {
		version: 1,
		mode: choice(config.mode, forgeSyntaxModes, 'theme'),
		preset: choice(config.preset, forgeSyntaxPresets, 'aurora'),
		tokens,
	};
}
