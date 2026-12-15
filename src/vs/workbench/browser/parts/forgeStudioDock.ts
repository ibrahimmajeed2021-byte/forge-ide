/*---------------------------------------------------------------------------------------------
	*  Copyright (c) Microsoft Corporation. All rights reserved.
	*  Licensed under the MIT License. See License.txt in the project root for license information.
	*--------------------------------------------------------------------------------------------*/

const dockSymbols = {
	console: 'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM6 9l3 3-3 3m6 0h5',
	chevron: 'm8 10 4 4 4-4',
	plus: 'M12 5v14M5 12h14',
	terminal: 'M3 5h18v14H3ZM6 9l3 3-3 3m6 0h5',
	output: 'M4 5h16v14H4ZM7 9h10M7 12h10M7 15h6',
	problems: 'M12 3 22 20H2ZM12 9v5m0 3h.01',
	debug: 'M4 5h16v14H4ZM7 9l3 3-3 3m6 0h4',
	ports: 'M7 7h10v10H7ZM9 3v4m6-4v4M9 17v4m6-4v4M3 9h4m-4 6h4m10-6h4m-4 6h4',
} as const;

export function createForgeDockIcon(doc: Document, name: keyof typeof dockSymbols): SVGSVGElement {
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
	path.setAttribute('d', dockSymbols[name]);
	svg.append(path);
	return svg;
}

/** A real button; its caller supplies the workbench command or menu. */
export function createForgeDockButton(doc: Document, label: string, title: string): HTMLButtonElement {
	const button = doc.createElement('button');
	button.type = 'button';
	button.className = 'forge-dock-switch';
	button.title = title;
	button.setAttribute('aria-label', title);
	button.setAttribute('aria-haspopup', 'menu');
	const text = doc.createElement('span');
	text.className = 'forge-dock-caption';
	text.textContent = label;
	button.append(createForgeDockIcon(doc, 'console'), text, createForgeDockIcon(doc, 'chevron'));
	return button;
}

/** The actual status entry nodes are inserted into these clusters by StatusbarPart. */
export function createForgeStatusCluster(doc: Document, name: string, kind: string): HTMLElement {
	const group = doc.createElement('div');
	group.className = 'forge-status-group forge-studio-status-cluster';
	group.dataset.forgeStatusKind = kind;
	group.setAttribute('role', 'group');
	group.setAttribute('aria-label', name);
	return group;
}

/** Independent console faces. PanelPart remains the source of availability and selection. */
export const forgeDockViews = [
 { id: 'workbench.panel.terminal', symbol: 'terminal', label: 'Terminal' },
 { id: 'workbench.panel.output', symbol: 'output', label: 'Output' },
 { id: 'workbench.panel.markers', symbol: 'problems', label: 'Problems' },
 { id: 'workbench.panel.repl', symbol: 'debug', label: 'Debug' },
 { id: 'workbench.panel.ports', symbol: 'ports', label: 'Ports' },
] as const;

export function createForgeDockSegment(doc: Document, view: typeof forgeDockViews[number]): HTMLButtonElement {
 const button = doc.createElement('button');
 button.type = 'button';
 button.className = 'forge-dock-segment';
 button.dataset.viewId = view.id;
 button.title = view.label;
 button.setAttribute('aria-label', view.label);
 button.setAttribute('aria-pressed', 'false');
 const text = doc.createElement('span');
 text.textContent = view.label;
 button.append(createForgeDockIcon(doc, view.symbol), text);
 return button;
}
