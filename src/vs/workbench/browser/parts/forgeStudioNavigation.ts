/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/** Forge-owned navigation presentation. Composite actions still own commands, badges,
 * focus, pinning, drag/drop and extension-contributed view state. */
const symbols = {
	files: 'M3 7V5h6l2 3h10v12H3Z M3 10h18',
	search: 'M16 16l5 5 M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z',
	changes: 'M7 7v10 M7 13h5a5 5 0 0 0 5-5 M9 5a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z M9 19a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z M19 5a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
	run: 'M7 4l14 8-14 8Z',
	packages: 'M12 3 21 8v9l-9 5-9-5V8Z M3 8l9 5 9-5 M12 13v9',
	sort: 'M4 6h16 M4 12h11 M4 18h6',
	chevron: 'm9 6 6 6-6 6',
	terminal: 'M3 5h18v14H3ZM6 9l3 3-3 3m6 0h5',
	output: 'M4 5h16v14H4ZM7 9h10M7 12h10M7 15h6',
	problems: 'M12 3 22 20H2ZM12 9v5m0 3h.01',
	debugConsole: 'M4 5h16v14H4ZM7 9l3 3-3 3m6 0h4',
	ports: 'M7 7h10v10H7ZM9 3v4m6-4v4M9 17v4m6-4v4M3 9h4m-4 6h4m10-6h4m-4 6h4',
} as const;
export type ForgeNavigationSymbol = keyof typeof symbols;

export function createForgeNavigationSymbol(doc: Document, symbol: ForgeNavigationSymbol): SVGSVGElement {
	const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
	svg.setAttribute('viewBox', '0 0 24 24');
	svg.setAttribute('fill', 'none');
	svg.setAttribute('stroke', 'currentColor');
	svg.setAttribute('stroke-width', '1.7');
	svg.setAttribute('stroke-linecap', 'round');
	svg.setAttribute('stroke-linejoin', 'round');
	svg.setAttribute('aria-hidden', 'true');
	svg.setAttribute('focusable', 'false');
	const path = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
	path.setAttribute('d', symbols[symbol]);
	svg.append(path);
	return svg;
}

export function renderForgeNavigationLabel(label: HTMLElement, id: string, name: string, iconOnly: boolean): boolean {
	const views: Record<string, ForgeNavigationSymbol> = {
		'workbench.view.explorer': 'files',
		'workbench.view.search': 'search',
		'workbench.view.scm': 'changes',
		'workbench.view.debug': 'run',
		'workbench.view.extensions': 'packages',
		'workbench.panel.terminal': 'terminal',
		'workbench.panel.output': 'output',
		'workbench.panel.markers': 'problems',
		'workbench.panel.repl': 'debugConsole',
		'workbench.panel.ports': 'ports',
	};
	if (!Object.prototype.hasOwnProperty.call(views, id)) { return false; }
	const doc = label.ownerDocument;
	const face = doc.createElement('span');
	face.className = 'forge-studio-navigation-face';
	face.append(createForgeNavigationSymbol(doc, views[id]));
	if (!iconOnly) {
		const text = doc.createElement('span');
		text.className = 'forge-studio-navigation-name';
		text.textContent = name;
		face.append(text);
	}
	label.replaceChildren(face);
	label.classList.add('forge-studio-navigation-label');
	return true;
}
