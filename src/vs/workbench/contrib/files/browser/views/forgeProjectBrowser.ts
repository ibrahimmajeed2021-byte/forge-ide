/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { $, addDisposableListener, append, reset } from '../../../../../base/browser/dom.js';
import { toAction } from '../../../../../base/common/actions.js';
import { Disposable, DisposableStore } from '../../../../../base/common/lifecycle.js';
import { localize } from '../../../../../nls.js';
import { IConfigurationService } from '../../../../../platform/configuration/common/configuration.js';
import { IContextMenuService } from '../../../../../platform/contextview/browser/contextView.js';
import { ExplorerItem } from '../../common/explorerModel.js';
import { createForgeNavigationSymbol, ForgeNavigationSymbol } from '../../../../browser/parts/forgeStudioNavigation.js';

export const forgeProjectHeaderHeight = 36;
export const forgeProjectPathHeight = 28;

/** Finder-style path and list controls for the workbench's existing Explorer tree. */
export class ForgeProjectBrowser extends Disposable {
	private readonly header: HTMLElement;
	private readonly path: HTMLElement;
	private readonly pathDisposables = this._register(new DisposableStore());
	private folders: readonly { item: ExplorerItem; name: string }[] | undefined;

	constructor(
		container: HTMLElement,
		find: () => void,
		private readonly revealFolder: (folder: ExplorerItem) => void,
		@IConfigurationService configurationService: IConfigurationService,
		@IContextMenuService contextMenuService: IContextMenuService,
	) {
		super();
		this.header = append(container, $('.forge-project-column-header'));
		this.header.style.height = `${forgeProjectHeaderHeight}px`;
		this.header.classList.add('forge-studio-project-header');
		const heading = append(this.header, $('span.forge-studio-project-heading', undefined, localize('forge.project.files', "Files")));
		heading.setAttribute('aria-hidden', 'true');
		const controls = append(this.header, $('div.forge-studio-project-actions', { role: 'group', 'aria-label': localize('forge.project.actions', "Project file controls") }));
		const button = (symbol: ForgeNavigationSymbol, name: string, label: string) => {
			const control = append(controls, $('button.forge-studio-project-button', { type: 'button', title: label, 'aria-label': label }));
			control.append(createForgeNavigationSymbol(control.ownerDocument, symbol), $('span', undefined, name));
			return control;
		};
		const order = button('sort', localize('forge.project.sort', "Sort"), localize('forge.project.sortTitle', "Sort Project Files"));
		order.setAttribute('aria-haspopup', 'menu');
		const findButton = button('search', localize('forge.project.filter', "Filter"), localize('forge.project.filterTitle', "Find or Filter Project Files"));
		this._register(addDisposableListener(findButton, 'click', find));
		const sortSetting = 'explorer.sortOrder';
		const sortOrders = [
			{ id: 'default', label: localize('forge.project.sortFolders', "Folders First") },
			{ id: 'mixed', label: localize('forge.project.sortName', "Name") },
			{ id: 'type', label: localize('forge.project.sortType', "Type") },
			{ id: 'modified', label: localize('forge.project.sortModified', "Date Modified") },
			{ id: 'filesFirst', label: localize('forge.project.sortFiles', "Files First") },
		];
		this._register(addDisposableListener(order, 'click', () => contextMenuService.showContextMenu({
			getAnchor: () => order,
			getActions: () => sortOrders.map(({ id, label }) => toAction({
				id, label, checked: configurationService.getValue(sortSetting) === id,
				run: () => configurationService.updateValue(sortSetting, id),
			})),
		})));
		this.path = $('nav.forge-project-path', { 'aria-label': localize('forge.project.path', "Project Folder Path") });
		this.path.style.height = `${forgeProjectPathHeight}px`;
		this.path.classList.add('forge-studio-project-path');
	}

	appendPath(container: HTMLElement): void {
		append(container, this.path);
	}

	layout(visible: boolean, availableHeight: number): number {
		this.header.hidden = !visible || availableHeight < 60;
		this.path.hidden = !visible || availableHeight < 112;
		return (this.header.hidden ? 0 : forgeProjectHeaderHeight) + (this.path.hidden ? 0 : forgeProjectPathHeight);
	}

	setLocation(item: ExplorerItem | undefined, roots: readonly ExplorerItem[]): void {
		const folders: ExplorerItem[] = [];
		let folder = item ? item.isDirectory ? item : item.parent : roots.length === 1 ? roots[0] : undefined;
		while (folder) {
			folders.unshift(folder);
			folder = folder.parent;
		}
		const previous = this.folders;
		if (previous && folders.length === previous.length && folders.every((item, index) => item === previous[index].item && item.name === previous[index].name)) {
			return;
		}
		this.folders = folders.map(item => ({ item, name: item.name }));
		this.pathDisposables.clear();
		reset(this.path);
		if (!folders.length) {
			append(this.path, $('span', undefined, localize('forge.project.roots', "Workspace Folders")));
		}
		for (const [index, value] of folders.entries()) {
			const button = append(this.path, $('button', { type: 'button', title: value.name }, $('span', undefined, value.name)));
			if (index === 0) { button.prepend(createForgeNavigationSymbol(button.ownerDocument, 'files')); }
			else { button.prepend(createForgeNavigationSymbol(button.ownerDocument, 'chevron')); }
			button.setAttribute('aria-current', index === folders.length - 1 ? 'location' : 'false');
			this.pathDisposables.add(addDisposableListener(button, 'click', () => this.revealFolder(value)));
		}
	}
}
