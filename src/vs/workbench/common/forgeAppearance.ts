/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

export const forgeWindowChromeClass = 'forge-window-chrome';
export const forgeSolidChromeClass = 'forge-solid-chrome';
export const forgeOriginalIconsClass = 'forge-original-icons';

export const forgeNavigationRowHeight = 28;
export const forgeNavigationHeadingHeight = 24;

/** The short workspace list leaves room for the current sidebar view, even in a short window. */
export function getForgeNavigationHeight(availableHeight: number, visibleViews: number): number {
	const rows = Math.min(6, Math.max(5, visibleViews), Math.max(2, Math.floor((availableHeight - 150) / forgeNavigationRowHeight)));
	return Math.min(availableHeight, forgeNavigationHeadingHeight + rows * forgeNavigationRowHeight);
}


// Forge Editor and Density V2: shared, read-only density resolver.
export function getForgeCompactLayout(configuration: { getValue<T>(key: string): T }): boolean | undefined {
	if (configuration.getValue<string>('forge.appearance.interfaceStyle') === 'off') {
		return undefined;
	}
	return configuration.getValue<{ density?: string } | undefined>('forge.appearance.theme')?.density === 'compact';
}
