/* Forge-owned file badges. The existing tree owns selection, keyboard, drag and drop and decorations. */
import './media/forgeFileBadge.css';

export class ForgeFileBadge {
	readonly element: HTMLSpanElement;
	constructor(parent: HTMLElement) {
		this.element = parent.ownerDocument.createElement('span');
		this.element.className = 'forge-file-badge';
		this.element.setAttribute('aria-hidden', 'true');
		this.element.hidden = true;
		parent.appendChild(this.element);
	}

	update(name: string, directory: boolean, root: boolean): void {
		const element = this.element;
		element.replaceChildren();
		element.hidden = false;
		const doc = element.ownerDocument;
		if (directory || root) {
			element.dataset.kind = root ? 'root' : 'folder';
			const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
			svg.setAttribute('viewBox', '0 0 24 24');
			const path = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
			path.setAttribute('d', 'M3 6.5a2 2 0 0 1 2-2h4.3l2 2.5H19a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z');
			path.setAttribute('fill', 'currentColor');
			svg.appendChild(path);
			element.appendChild(svg);
			return;
		}
		const lower = name.toLowerCase();
		const ext = lower.includes('.') ? lower.split('.').pop() ?? '' : '';
		const types: Record<string, readonly [string, string]> = {
			js: ['JS', 'script'], mjs: ['JS', 'script'], cjs: ['JS', 'script'], jsx: ['RX', 'react'], ts: ['TS', 'typed'], tsx: ['TX', 'react'],
			json: ['{}', 'data'], html: ['<>', 'markup'], css: ['#', 'style'], scss: ['SC', 'style'], sass: ['SC', 'style'],
			py: ['PY', 'python'], java: ['JV', 'java'], swift: ['SW', 'java'], md: ['MD', 'document'], txt: ['TXT', 'document'],
			png: ['IMG', 'image'], jpg: ['IMG', 'image'], jpeg: ['IMG', 'image'], svg: ['SVG', 'image'], webp: ['IMG', 'image'],
			yaml: ['YML', 'data'], yml: ['YML', 'data'], sh: ['SH', 'script'], gitignore: ['GIT', 'document'],
		};
		const [text, kind] = Object.prototype.hasOwnProperty.call(types, ext) ? types[ext] : ['FILE', 'document'];
		element.dataset.kind = kind;
		element.textContent = text;
	}
}
