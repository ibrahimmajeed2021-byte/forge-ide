/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { Color, HSLA } from '../../../../../base/common/color.js';
import { ForgeThemeConfig } from './forgeThemeConfig.js';

export const textContrast = 4.5;
const controlContrast = 3;

interface ForgeSurface {
	readonly background: Color;
	readonly foreground: Color;
	readonly border: Color;
}

/** Minimum contrast across a solid surface or a linearly interpolated luminance range. */
export function minimumContrast(foreground: Color, backgrounds: readonly Color[]): number {
	const luminances = backgrounds.map(background => background.getRelativeLuminance());
	const low = Math.min(...luminances);
	const high = Math.max(...luminances);
	const ink = foreground.getRelativeLuminance();
	if (ink >= low && ink <= high) {
		return 1;
	}
	return ink < low ? (low + 0.05) / (ink + 0.05) : (ink + 0.05) / (high + 0.05);
}

/** Moves a colour just far enough toward a passing endpoint, retaining its hue where possible. */
function adjustColor(color: Color, endpoint: Color, passes: (candidate: Color) => boolean): Color {
	if (passes(color)) {
		return color;
	}

	let low = 0;
	let high = 1;
	let result = endpoint;
	for (let step = 0; step < 10; step++) {
		const midpoint = (low + high) / 2;
		const candidate = color.mix(endpoint, midpoint);
		if (passes(candidate)) {
			high = midpoint;
			result = candidate;
		} else {
			low = midpoint;
		}
	}
	return result;
}

/** Returns a protected foreground for a solid or compatible set of gradient stops. */
export function readableColor(preferred: Color, backgrounds: readonly Color[], ratio = textContrast): Color {
	const endpoint = minimumContrast(Color.white, backgrounds) > minimumContrast(Color.black, backgrounds) ? Color.white : Color.black;
	return adjustColor(preferred, endpoint, candidate => minimumContrast(candidate, backgrounds) >= ratio);
}

export function forgeAccent(config: ForgeThemeConfig): Color {
	if (config.accent) {
		return Color.fromHex(config.accent);
	}

	const solid = config.components.titleBar?.background ?? (config.background?.kind === 'solid' ? config.background.color : undefined);
	const stops = solid ? [{ color: solid, offset: 50 }] : config.background?.kind === 'gradient' ? config.background.stops : [];
	let x = 0;
	let y = 0;
	let dominantHue = 0;
	let strongestWeight = 0;
	for (let index = 0; index < stops.length; index++) {
		const stop = stops[index];
		const { h, s, l } = Color.fromHex(stop.color).hsla;
		// Integrate each stop's share of the gradient, including the flat regions
		// outside its first and last stops. Chromatic stops contribute more hue.
		const previous = stops[index - 1]?.offset ?? 0;
		const next = stops[index + 1]?.offset ?? 100;
		const start = index === 0 ? previous : (previous + stop.offset) / 2;
		const end = index === stops.length - 1 ? next : (stop.offset + next) / 2;
		const weight = (end - start) * s * (1 - Math.abs(2 * l - 1));
		const angle = h * Math.PI / 180;
		x += Math.cos(angle) * weight;
		y += Math.sin(angle) * weight;
		if (weight > strongestWeight) {
			strongestWeight = weight;
			dominantHue = h;
		}
	}

	if (strongestWeight === 0) {
		return Color.fromHex('#a37aff');
	}
	const hue = Math.hypot(x, y) < 0.01 ? dominantHue : (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
	return new Color(new HSLA(hue, 0.76, 0.65, 1));
}

export function generateForgePalette(config: ForgeThemeConfig, baseIsLight: boolean, accent = forgeAccent(config)) {
	const light = config.appearance === 'light' || (config.appearance === 'auto' && baseIsLight);
	const ink = Color.fromHex(light ? '#251a36' : '#f2eaff');
	const canvas = Color.fromHex(light ? '#f3eefb' : config.appearance === 'oled' ? '#000000' : '#191528');

	function surface(id: 'commandCenter' | 'statusBar', defaultBackground: Color): ForgeSurface {
		const override = config.components[id];
		const background = override?.background ? Color.fromHex(override.background) : defaultBackground;
		const foreground = readableColor(override?.foreground ? Color.fromHex(override.foreground) : ink, [background]);
		const border = override?.border ? Color.fromHex(override.border) : background.mix(accent, 0.35);
		return { background, foreground, border };
	}

	const titleOverride = config.components.titleBar;
	const background = config.background;
	const gradient = !titleOverride?.background && background?.kind === 'gradient' ? background : undefined;
	const titleSeed = titleOverride?.background ?? (background?.kind === 'solid' ? background.color : undefined);
	let stops = gradient ? gradient.stops.map(stop => Color.fromHex(stop.color)) : [titleSeed ? Color.fromHex(titleSeed) : canvas.mix(accent, light ? 0.13 : 0.15)];
	const titleInk = titleOverride?.foreground ? Color.fromHex(titleOverride.foreground) : ink;
	// A gradient spanning both polarities can have no single passing foreground.
	// Bring the stops to the same side of the luminance range in that case.
	if (Math.max(minimumContrast(Color.white, stops), minimumContrast(Color.black, stops)) < textContrast) {
		const foreground = light ? Color.black : Color.white;
		const endpoint = light ? Color.white : Color.black;
		stops = stops.map(color => adjustColor(color, endpoint, candidate => foreground.getContrastRatio(candidate) >= textContrast));
	}
	const titleBar: ForgeSurface = {
		background: stops[0],
		foreground: readableColor(titleInk, stops),
		border: titleOverride?.border ? Color.fromHex(titleOverride.border) : canvas.mix(accent, 0.35),
	};
	const gradientCss = gradient && `linear-gradient(${gradient.angle}deg in srgb-linear, ${gradient.stops.map((stop, index) => `${stops[index]} ${stop.offset}%`).join(', ')})`;
	const frame = canvas.mix(accent, 0.48);
	const frameImage = gradient && `linear-gradient(${gradient.angle}deg in srgb-linear, ${gradient.stops.map((stop, index) => `${stops[index].mix(accent, 0.55)} ${stop.offset}%`).join(', ')})`;

	const commandCenter = surface('commandCenter', canvas.mix(accent, 0.08));
	const hover = commandCenter.background.mix(accent, 0.17);
	const selected = commandCenter.background.mix(accent, 0.26);
	const commandHoverForeground = readableColor(commandCenter.foreground, [hover]);
	const commandSelectedForeground = readableColor(commandCenter.foreground, [selected]);
	const focus = readableColor(accent, [commandCenter.background], controlContrast);
	const glass = commandCenter.background.transparent(0.88);
	// Bound translucency over any backdrop, including an interpolated title gradient.
	const translucentBackgrounds = [glass.makeOpaque(Color.black), glass.makeOpaque(Color.white), commandCenter.background];

	return {
		titleBar,
		titleStops: stops,
		gradientCss,
		frame,
		frameImage,
		commandCenter,
		commandHover: { background: hover, foreground: commandHoverForeground },
		commandSelected: { background: selected, foreground: commandSelectedForeground },
		focus,
		glassFill: minimumContrast(commandCenter.foreground, translucentBackgrounds) >= textContrast ? glass : commandCenter.background,
		statusBar: surface('statusBar', canvas),
	};
}
