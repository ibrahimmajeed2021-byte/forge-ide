/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { addDisposableListener } from '../../../../base/browser/dom.js';
import { Disposable, toDisposable } from '../../../../base/common/lifecycle.js';
import { localize } from '../../../../nls.js';
import { IAction } from '../../../../base/common/actions.js';
import { ActionViewItem, IActionViewItemOptions } from '../../../../base/browser/ui/actionbar/actionViewItems.js';

// Forge presentation only: the editor group, resource labels and action runner remain authoritative.
const documentSymbols = {
	newFile: 'M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10l-7-7ZM13 3v7h7M8 15h8m-4-4v8',
	documents: 'M5 6h14M5 12h14M5 18h14',
	split: 'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM12 4v16',
	file: 'M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10l-7-7ZM13 3v7h7',
	close: 'M7 7l10 10M17 7 7 17',
	pin: 'M8 4h8l-1 5 4 4v2H5v-2l4-4-1-5ZM12 15v6',
	others: 'M9 4h11v11M4 9h11v11H4ZM7 12l5 5m0-5-5 5',
} as const;
type DocumentSymbol = keyof typeof documentSymbols;

function makeSymbol(doc: Document, symbol: DocumentSymbol): SVGSVGElement {
	const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
	svg.setAttribute('viewBox', '0 0 24 24');
	svg.setAttribute('fill', 'none');
	svg.setAttribute('stroke', 'currentColor');
	svg.setAttribute('stroke-width', '1.9');
	svg.setAttribute('stroke-linecap', 'round');
	svg.setAttribute('stroke-linejoin', 'round');
	svg.setAttribute('aria-hidden', 'true');
	svg.setAttribute('focusable', 'false');
	const path = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
	path.setAttribute('d', documentSymbols[symbol]);
	svg.append(path);
	return svg;
}

/** Owns the document face without participating in tab measurement or drag/drop. */
export function createForgeDocumentFace(doc: Document): HTMLElement {
	const host = doc.createElement('div');
	host.className = 'tab-fill';
	host.setAttribute('aria-hidden', 'true');
	const face = doc.createElement('span');
	face.className = 'forge-document-face';
	const ridge = doc.createElement('span');
	ridge.className = 'forge-document-ridge';
	face.append(ridge);
	host.append(face);
	return host;
}

/** Keep the ActionBar's actual action, keybinding, tooltip, focus and command context. */
export class ForgeDocumentActionViewItem extends ActionViewItem {
	constructor(action: IAction, options: IActionViewItemOptions, private readonly symbol: DocumentSymbol) {
		super(undefined, action, options);
	}

	override render(container: HTMLElement): void {
		super.render(container);
		const label = this.label;
		if (!label) { return; }
		const face = label.ownerDocument.createElement('span');
		face.className = 'forge-document-action-face';
		face.setAttribute('aria-hidden', 'true');
		const dot = label.ownerDocument.createElement('span');
		dot.className = 'forge-document-dirty-dot';
		face.append(makeSymbol(label.ownerDocument, this.symbol), dot);
		label.append(face);
		label.classList.add('forge-document-action');
	}
}

export function createForgeDocumentAction(action: IAction, options: IActionViewItemOptions): ForgeDocumentActionViewItem | undefined {
	switch (action.id) {
		case 'workbench.action.splitEditor':
		case 'workbench.action.splitEditorRight':
			return new ForgeDocumentActionViewItem(action, options, 'split');
		case 'workbench.action.closeActiveEditor': return new ForgeDocumentActionViewItem(action, options, 'close');
		case 'workbench.action.unpinActiveEditor': return new ForgeDocumentActionViewItem(action, options, 'pin');
		case 'workbench.action.closeOtherEditorTabInGroup': return new ForgeDocumentActionViewItem(action, options, 'others');
		default: return undefined;
	}
}


/** Forge-owned file identity, rendered beside the real resource label and its decorations. */
export function createForgeDocumentIdentity(doc: Document): HTMLElement {
	const identity = doc.createElement('span');
	identity.className = 'forge-document-identity';
	identity.setAttribute('aria-hidden', 'true');
	const mark = doc.createElement('span');
	mark.className = 'forge-document-type';
	identity.append(makeSymbol(doc, 'file'), mark);
	return identity;
}

export function updateForgeDocumentIdentity(tab: HTMLElement, filename: string | undefined): void {
	const identity = tab.querySelector<HTMLElement>('.forge-document-identity');
	const mark = identity?.querySelector<HTMLElement>('.forge-document-type');
	if (!identity || !mark) { return; }
	const ext = filename?.split('.').pop()?.toLowerCase();
	const types: Record<string, string> = {
		js: 'JS', mjs: 'JS', cjs: 'JS', jsx: 'JSX', ts: 'TS', tsx: 'TSX',
		css: 'CSS', scss: 'SCSS', html: 'HTML', json: 'JSON', md: 'MD',
		py: 'PY', java: 'JAVA', swift: 'SW', rs: 'RS', go: 'GO', sh: 'SH',
	};
	const kind = ext && Object.prototype.hasOwnProperty.call(types, ext) ? types[ext] : '';
	identity.classList.toggle('has-type', !!kind);
	mark.textContent = kind;
}

/** The document strip's own native-feeling controls. Group and command services own all state. */
export class ForgeDocumentStripTools extends Disposable {
	readonly element: HTMLElement;
	constructor(host: HTMLElement, newFile: () => void, showDocuments: () => void) {
		super();
		const doc = host.ownerDocument;
		this.element = doc.createElement('div');
		this.element.className = 'forge-document-strip-tools';
		this.element.setAttribute('role', 'group');
		this.element.setAttribute('aria-label', localize('forge.document.tools', "Document controls"));
		host.prepend(this.element);
		this._register(toDisposable(() => this.element.remove()));
		const add = (symbol: DocumentSymbol, title: string, text: string | undefined, invoke: () => void) => {
			const button = doc.createElement('button');
			button.type = 'button';
			button.title = button.ariaLabel = title;
			button.append(makeSymbol(doc, symbol));
			if (text) {
				const label = doc.createElement('span');
				label.textContent = text;
				button.append(label);
			}
			this.element.append(button);
			this._register(addDisposableListener(button, 'click', event => {
				event.stopPropagation();
				invoke();
			}));
		};
		add('newFile', localize('forge.document.newFile', "New untitled file in this group"), localize('forge.document.new', "New"), newFile);
		add('documents', localize('forge.document.switch', "Switch between open documents"), undefined, showDocuments);
	}
}
