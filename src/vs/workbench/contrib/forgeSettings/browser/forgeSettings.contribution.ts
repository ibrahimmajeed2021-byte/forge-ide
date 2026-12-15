/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import './media/forgeSettings.css';
import { Dimension, triggerDownload } from '../../../../base/browser/dom.js';
import { Color } from '../../../../base/common/color.js';
import { forgeAccent, generateForgePalette, recommendedForgeLight } from '../../../services/themes/common/forge/forgePalette.js';
import { forgeBackgroundPresets } from '../../../services/themes/common/forge/forgeBackgroundPresets.js';
import { forgeSyntaxPresetGroups, generateForgeSyntaxPalette } from '../../../services/themes/common/forge/forgeSyntaxPalette.js';
import { localize, localize2 } from '../../../../nls.js';
import { Action2, MenuId, registerAction2 } from '../../../../platform/actions/common/actions.js';
import { ICommandService } from '../../../../platform/commands/common/commands.js';
import { Extensions as ConfigurationExtensions, IConfigurationRegistry } from '../../../../platform/configuration/common/configurationRegistry.js';
import { ConfigurationTarget, IConfigurationService, isConfigured } from '../../../../platform/configuration/common/configuration.js';
import { SyncDescriptor } from '../../../../platform/instantiation/common/descriptors.js';
import { ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { INotificationService } from '../../../../platform/notification/common/notification.js';
import { Registry } from '../../../../platform/registry/common/platform.js';
import { IStorageService, StorageScope, StorageTarget } from '../../../../platform/storage/common/storage.js';
import { SavedForgeTheme, captureSavedTheme, readSavedThemes, serializeSavedThemes, validateSavedTheme, savedThemeName, savedThemeLimit, savedThemeFileLimit, savedThemeStorageKey } from './forgeSavedThemes.js';
import { ITelemetryService } from '../../../../platform/telemetry/common/telemetry.js';
import { IThemeService } from '../../../../platform/theme/common/themeService.js';
import { EditorPaneDescriptor, IEditorPaneRegistry } from '../../../browser/editor.js';
import { EditorPane } from '../../../browser/parts/editor/editorPane.js';
import { EditorExtensions, IEditorFactoryRegistry, IEditorSerializer, IUntypedEditorInput } from '../../../common/editor.js';
import { EditorInput } from '../../../common/editor/editorInput.js';
import { IEditorGroup } from '../../../services/editor/common/editorGroupsService.js';
import { IEditorService } from '../../../services/editor/common/editorService.js';
import { IWorkbenchLayoutService, Parts } from '../../../services/layout/browser/layoutService.js';
import { IPreferencesService } from '../../../services/preferences/common/preferences.js';
import { ForgeSettings } from '../../../services/themes/common/forge/forgeThemeConfiguration.js';
import { ColorThemeData } from '../../../services/themes/common/colorThemeData.js';
import { ThemeSettingDefaults } from '../../../services/themes/common/workbenchThemeService.js';
import { ForgeBackground, ForgeSyntaxRole, forgeSyntaxRoles, forgeSyntaxModes, parseForgeInterfaceStyle, parseForgeSyntax, maxGradientStops, parseForgeTheme } from '../../../services/themes/common/forge/forgeThemeConfig.js';
import { ForgePhoto, maxForgePhotoLength, parseForgePhoto } from '../../../services/themes/common/forge/forgePhotoConfig.js';

type Option = readonly [string, string];
type Category = { id: string; label: string; description: string; query: string };
const categories: readonly Category[] = [
	{ id: 'general', label: 'General', description: 'Startup and everyday workspace preferences.', query: 'workbench.startupEditor' },
	{ id: 'appearance', label: 'Appearance', description: 'Make Forge feel like your own editor.', query: '@id:forge.appearance.interfaceStyle' },
	{ id: 'theme', label: 'Theme Studio', description: 'Interface palette, gradients and density.', query: '@id:forge.appearance.theme' },
	{ id: 'syntax', label: 'Syntax Studio', description: 'Choose how code colours are generated.', query: '@id:forge.appearance.syntax' },
	{ id: 'accessibility', label: 'Accessibility Studio', description: 'Make the workspace easier to see and navigate.', query: 'accessibility' },
	{ id: 'editor', label: 'Editor', description: 'Text, tabs and editing behaviour.', query: '@id:editor.fontSize' },
	{ id: 'terminal', label: 'Terminal', description: 'Integrated shell and terminal readability.', query: 'terminal.integrated' },
	{ id: 'git', label: 'Git & GitHub', description: 'Source control and repository preferences.', query: 'git' },
	{ id: 'extensions', label: 'Extensions', description: 'Extension management and preferences.', query: 'extensions' },
	{ id: 'performance', label: 'Performance', description: 'Reduce decorative effects and keep the workspace responsive.', query: 'workbench.reduceTransparency' },
	{ id: 'privacy', label: 'Privacy & Security', description: 'Review privacy and workspace trust settings.', query: 'security.workspace.trust' },
	{ id: 'advanced', label: 'Advanced', description: 'Access every setting, keybinding and JSON configuration.', query: '' },
];

class ForgeSettingsInput extends EditorInput {
	static readonly ID = 'forge.settings.input';
	override get typeId(): string { return ForgeSettingsInput.ID; }
	override get resource(): undefined { return undefined; }
	override getName(): string { return localize('forgeSettings.name', 'Forge Settings'); }
	override matches(other: EditorInput | IUntypedEditorInput): boolean {
		return other instanceof ForgeSettingsInput || super.matches(other);
	}
}

class ForgeSettingsSerializer implements IEditorSerializer {
	canSerialize(): boolean { return true; }
	serialize(): string { return '{}'; }
	deserialize(): ForgeSettingsInput { return new ForgeSettingsInput(); }
}

class ForgeSettingsEditor extends EditorPane {
	static readonly ID = 'forge.settings.editor';
	private root!: HTMLElement;
	private navigation!: HTMLElement;
	private content!: HTMLElement;
	private search!: HTMLInputElement;
	private categorySelect!: HTMLSelectElement;
	private selected = 'appearance';
	private refreshers: (() => void)[] = [];
	private writing = false;
	private restoreSidebar = false;
	private focusButton!: HTMLButtonElement;

	constructor(
		group: IEditorGroup,
		@ITelemetryService telemetry: ITelemetryService,
		@IThemeService private readonly studioTheme: IThemeService,
		@IStorageService private readonly themeLibraryStorage: IStorageService,
		@IConfigurationService private readonly config: IConfigurationService,
		@IPreferencesService private readonly preferences: IPreferencesService,
		@INotificationService private readonly notifications: INotificationService,
		@IWorkbenchLayoutService private readonly layoutService: IWorkbenchLayoutService,
		@ICommandService private readonly commands: ICommandService,
	) {
		super(ForgeSettingsEditor.ID, group, telemetry, studioTheme, themeLibraryStorage);
		this._register(config.onDidChangeConfiguration(() => this.refresh()));
		this._register(studioTheme.onDidColorThemeChange(() => this.refresh()));
		this._register(layoutService.onDidChangePartVisibility(() => {
			if (this.restoreSidebar && this.layoutService.isVisible(Parts.SIDEBAR_PART)) { this.restoreSidebar = false; }
			this.updateFocusButton();
		}));
	}

	protected createEditor(parent: HTMLElement): void {
		this.root = parent.ownerDocument.createElement('div');
		this.root.className = 'forge-settings-centre forge-settings-v2';
		parent.appendChild(this.root);
		const side = this.element('aside', 'forge-settings-sidebar', this.root);
		const masthead = this.element('div', 'forge-settings-masthead', side);
		this.element('span', 'forge-settings-brand', masthead, 'F').setAttribute('aria-hidden', 'true');
		const heading = this.element('div', '', masthead);
		this.element('h1', '', heading, 'Settings');
		this.element('p', 'forge-settings-muted', heading, 'Your Forge workspace');
		this.focusButton = this.button(side, 'Focus settings', () => this.toggleFocus(), 'forge-settings-focus');
		this.updateFocusButton();
		this.search = this.element('input', 'forge-settings-search', side) as HTMLInputElement;
		this.search.type = 'search';
		this.search.placeholder = 'Search settings';
		this.search.setAttribute('aria-label', 'Search Forge settings');
		this.search.addEventListener('input', () => this.renderContent());
		this.categorySelect = this.element('select', 'forge-settings-control forge-settings-category-select', side) as HTMLSelectElement;
		this.categorySelect.setAttribute('aria-label', 'Settings category');
		this.categorySelect.addEventListener('change', () => this.selectCategory(this.categorySelect.value));
		this.navigation = this.element('nav', 'forge-settings-nav', side);
		this.navigation.setAttribute('aria-label', 'Settings categories');
		this.content = this.element('main', 'forge-settings-content', this.root);
		this.renderNavigation();
		this.renderContent();
	}

	private updateFocusButton(): void {
		if (!this.focusButton) { return; }
		this.focusButton.textContent = this.restoreSidebar ? 'Restore workspace' : 'Focus settings';
		this.focusButton.setAttribute('aria-pressed', String(this.restoreSidebar));
		this.focusButton.disabled = !this.restoreSidebar && !this.layoutService.isVisible(Parts.SIDEBAR_PART);
	}

	private toggleFocus(): void {
		if (this.restoreSidebar) { this.restoreWorkspace(); }
		else if (this.layoutService.isVisible(Parts.SIDEBAR_PART)) {
			this.restoreSidebar = true;
			this.layoutService.setPartHidden(true, Parts.SIDEBAR_PART);
		}
		this.updateFocusButton();
	}

	private restoreWorkspace(): void {
		if (!this.restoreSidebar) { return; }
		this.restoreSidebar = false;
		this.layoutService.setPartHidden(false, Parts.SIDEBAR_PART);
		this.updateFocusButton();
	}

	protected override setEditorVisible(visible: boolean): void {
		super.setEditorVisible(visible);
		if (!visible) { this.restoreWorkspace(); }
	}

	private element(tag: string, className: string, parent: HTMLElement, text?: string): HTMLElement {
		const node = parent.ownerDocument.createElement(tag);
		node.className = className;
		if (text !== undefined) { node.textContent = text; }
		parent.appendChild(node);
		return node;
	}

	private button(parent: HTMLElement, title: string, action: () => void, className = 'forge-settings-button'): HTMLButtonElement {
		const button = this.element('button', className, parent, title) as HTMLButtonElement;
		button.type = 'button';
		button.addEventListener('click', action);
		return button;
	}

	private selectCategory(id: string): void {
		this.selected = id;
		this.search.value = '';
		this.categorySelect.value = id;
		for (const item of Array.from(this.navigation.querySelectorAll<HTMLButtonElement>('button[data-category]'))) {
			item.setAttribute('aria-current', item.dataset.category === id ? 'page' : 'false');
		}
		this.renderContent();
	}

	private renderNavigation(): void {
		this.navigation.replaceChildren();
		this.categorySelect.replaceChildren();
		const groups = [
			{ label: 'Workspace', ids: ['general', 'appearance', 'accessibility'] },
			{ label: 'Personalisation', ids: ['theme', 'syntax'] },
			{ label: 'Development', ids: ['editor', 'terminal', 'git', 'extensions'] },
			{ label: 'System', ids: ['performance', 'privacy', 'advanced'] },
		];
		const icons: Record<string, string> = {
			general: 'settings-gear', appearance: 'color-mode', theme: 'symbol-color', syntax: 'code',
			accessibility: 'eye', editor: 'file-code', terminal: 'terminal', git: 'source-control',
			extensions: 'extensions', performance: 'dashboard', privacy: 'shield', advanced: 'gear',
		};
		for (const group of groups) {
			const section = this.element('div', 'forge-settings-nav-group', this.navigation);
			this.element('div', 'forge-settings-nav-caption', section, group.label);
			const options = this.element('optgroup', '', this.categorySelect) as HTMLOptGroupElement;
			options.label = group.label;
			for (const id of group.ids) {
				const category = categories.find(item => item.id === id);
				if (!category) { continue; }
				const option = this.element('option', '', options, category.label) as HTMLOptionElement;
				option.value = id;
				const button = this.button(section, '', () => this.selectCategory(id), 'forge-settings-nav-item');
				button.dataset.category = id;
				button.setAttribute('aria-current', id === this.selected ? 'page' : 'false');
				const icon = this.element('span', `codicon codicon-${icons[id] ?? 'settings-gear'} forge-settings-category-icon`, button);
				icon.setAttribute('aria-hidden', 'true');
				this.element('span', 'forge-settings-category-name', button, category.label);
			}
		}
		this.categorySelect.value = this.selected;
	}

	private refresh(): void {
		for (const update of this.refreshers) { update(); }
	}

	private settingStatus(key: string): string {
		if (!Registry.as<IConfigurationRegistry>(ConfigurationExtensions.Configuration).getConfigurationProperties()[key]) {
			return 'Not available in this configuration.';
		}
		const inspected = this.config.inspect(key);
		if (inspected.policyValue !== undefined) { return 'Managed by policy.'; }
		if (inspected.memoryValue !== undefined || inspected.workspaceValue !== undefined || inspected.workspaceFolderValue !== undefined || inspected.userRemoteValue !== undefined) {
			return 'Overridden by the current workspace, remote or session. Use Advanced options to change its scope.';
		}
		return '';
	}

	private applyControlState(control: HTMLButtonElement | HTMLInputElement | HTMLSelectElement, key: string, status?: HTMLElement): void {
		const reason = this.settingStatus(key);
		control.disabled = this.writing || !!reason;
		control.title = reason;
		if (status) { status.textContent = reason; status.hidden = !reason; }
	}

	private settingNote(row: HTMLElement): HTMLElement {
		const note = this.element('p', 'forge-settings-status', row.firstElementChild as HTMLElement);
		note.hidden = true;
		return note;
	}

	private resetSetting(parent: HTMLElement, key: string, target: ConfigurationTarget): void {
		const reset = this.button(parent, 'Reset', () => { void this.write(key, undefined, target); }, 'forge-settings-reset');
		reset.setAttribute('aria-label', `Reset ${key}`);
		this.refreshers.push(() => {
			const inspected = this.config.inspect(key);
			const stored = target === ConfigurationTarget.APPLICATION ? inspected.applicationValue ?? inspected.userLocalValue : inspected.userLocalValue;
			this.applyControlState(reset, key);
			reset.disabled ||= stored === undefined;
		});
	}

	private commandButton(parent: HTMLElement, label: string, command: string): void {
		this.button(parent, label, () => {
			void this.commands.executeCommand(command).catch(error => this.notifications.error(error instanceof Error ? error.message : String(error)));
		});
	}

	private recommendedContentLight(): boolean | undefined {
		const style = parseForgeInterfaceStyle(this.config.getValue(ForgeSettings.InterfaceStyle));
		const active = this.studioTheme.getColorTheme();
		if (style === 'off' || (active.type !== 'light' && active.type !== 'dark')) { return undefined; }
		const theme = parseForgeTheme(this.config.getValue(ForgeSettings.Theme));
		if (theme.matchContent === false) { return undefined; }
		const photo = parseForgePhoto(this.config.getValue(ForgeSettings.LocalPhoto));
		const sample = photo?.enabled ? Color.fromHex(photo.sample).mix(Color.fromHex(photo.tint), photo.tintStrength / 100).toString() : undefined;
		return recommendedForgeLight(sample ? { ...theme, background: { kind: 'solid', color: sample } } : theme, style);
	}

	private async alignEditorBase(): Promise<void> {
		const light = this.recommendedContentLight();
		if (light === undefined || (this.studioTheme.getColorTheme().type === 'light') === light) { return; }
		if (this.settingStatus('workbench.colorTheme') || this.config.getValue<boolean>('window.autoDetectColorScheme')) {
			this.notifications.warn('The editor colour scheme is controlled by system or workspace preferences. Choose the corresponding light or dark editor theme in Advanced options to match Forge.');
			return;
		}
		// Use the real light/dark base, so built-in and extension views, Original
		// syntax and terminal ANSI colours follow the same colour scheme.
		const next = light ? ThemeSettingDefaults.COLOR_THEME_LIGHT : ThemeSettingDefaults.COLOR_THEME_DARK;
		await this.config.updateValue('workbench.colorTheme', next, ConfigurationTarget.USER_LOCAL);
	}

	private async write(key: string, value: unknown, target: ConfigurationTarget): Promise<void> {
		if (this.writing || this.settingStatus(key)) { return; }
		this.writing = true;
		this.refresh();
		try {
			await this.config.updateValue(key, value, target);
			if (key === ForgeSettings.Theme || key === ForgeSettings.LocalPhoto || key === ForgeSettings.InterfaceStyle) { await this.alignEditorBase(); }
		} catch (error) {
			this.notifications.error(error instanceof Error ? error.message : String(error));
		} finally {
			this.writing = false;
			this.refresh();
		}
	}

	private appObject(field: string, key: string, value: unknown): void {
		const inspected = this.config.inspect<Record<string, unknown>>(key);
		const stored = inspected.applicationValue ?? inspected.userLocalValue ?? inspected.userValue ?? {};
		const next: Record<string, unknown> = { ...stored, version: 1 };
		if (value === undefined) { delete next[field]; } else { next[field] = value; }
		void this.write(key, next, ConfigurationTarget.APPLICATION);
	}

	private row(parent: HTMLElement, title: string, description: string): HTMLElement {
		const row = this.element('div', 'forge-settings-row', parent);
		const label = this.element('div', 'forge-settings-row-label', row);
		this.element('h3', '', label, title);
		this.element('p', 'forge-settings-muted', label, description);
		return row;
	}

	private select(parent: HTMLElement, title: string, description: string, options: readonly Option[], read: () => string, change: (value: string) => void, key: string): void {
		const row = this.row(parent, title, description);
		const control = this.element('select', 'forge-settings-control', row) as HTMLSelectElement;
		control.setAttribute('aria-label', title);
		for (const [value, label] of options) {
			const option = this.element('option', '', control, label) as HTMLOptionElement;
			option.value = value;
		}
		const note = this.settingNote(row);
		control.addEventListener('change', () => change(control.value));
		this.refreshers.push(() => {
			const value = read();
			for (const item of Array.from(control.options)) { if (item.dataset.custom) { item.remove(); } }
			if (!Array.from(control.options).some(item => item.value === value)) {
				const option = this.element('option', '', control, value === undefined ? 'Unavailable' : `Current: ${value}`) as HTMLOptionElement;
				option.value = value ?? '';
				option.dataset.custom = 'true';
				option.disabled = true;
			}
			control.value = value ?? '';
			this.applyControlState(control, key, note);
		});
	}

	private segments(parent: HTMLElement, title: string, description: string, options: readonly Option[], read: () => string, change: (value: string) => void, key: string): void {
		const row = this.row(parent, title, description);
		const group = this.element('div', 'forge-settings-segments', row);
		group.setAttribute('role', 'group');
		group.setAttribute('aria-label', title);
		for (const [value, label] of options) {
			const button = this.button(group, label, () => change(value), 'forge-settings-segment');
			this.refreshers.push(() => {
				button.setAttribute('aria-pressed', String(read() === value));
				this.applyControlState(button, key);
			});
		}
	}

	private settingSelect(parent: HTMLElement, title: string, description: string, key: string, options: readonly Option[], target = ConfigurationTarget.USER_LOCAL): void {
		this.select(parent, title, description, options, () => this.config.getValue<string>(key), value => { void this.write(key, value, target); }, key);
		this.resetSetting(parent.lastElementChild as HTMLElement, key, target);
	}

	private toggle(parent: HTMLElement, title: string, description: string, key: string, target = ConfigurationTarget.USER_LOCAL): void {
		const row = this.row(parent, title, description);
		const control = this.element('input', 'forge-settings-toggle', row) as HTMLInputElement;
		control.type = 'checkbox';
		control.setAttribute('aria-label', title);
		const note = this.settingNote(row);
		control.addEventListener('change', () => { void this.write(key, control.checked, target); });
		this.refreshers.push(() => {
			control.checked = this.config.getValue<boolean>(key) === true;
			this.applyControlState(control, key, note);
		});
		this.resetSetting(row, key, target);
	}

	private number(parent: HTMLElement, title: string, description: string, key: string, min = 8, max = 100, step = 1): void {
		const row = this.row(parent, title, description);
		const control = this.element('input', 'forge-settings-control forge-settings-number', row) as HTMLInputElement;
		control.type = 'number';
		control.min = String(min);
		control.max = String(max);
		control.step = String(step);
		control.required = true;
		const note = this.settingNote(row);
		control.setAttribute('aria-label', title);
		control.addEventListener('change', () => {
			if (control.validity.valid && Number.isFinite(control.valueAsNumber)) {
				void this.write(key, control.valueAsNumber, ConfigurationTarget.USER_LOCAL);
			} else { const value = this.config.getValue<number>(key); control.value = typeof value === 'number' ? String(value) : ''; }
		});
		this.refreshers.push(() => {
			if (control !== control.ownerDocument.activeElement || this.writing) {
				const value = this.config.getValue<number>(key);
				control.value = typeof value === 'number' ? String(value) : '';
			}
			this.applyControlState(control, key, note);
		});
		this.resetSetting(row, key, ConfigurationTarget.USER_LOCAL);
	}

	private appearance(parent: HTMLElement): void {
		this.element('h3', '', parent, 'Interface style');
		this.element('p', 'forge-settings-muted', parent, 'Choose the overall design. Preview tiles illustrate the recommended appearance.');
		const grid = this.element('div', 'forge-settings-style-grid', parent);
		grid.setAttribute('role', 'group');
		grid.setAttribute('aria-label', 'Interface style');
		for (const [id, name, description] of [
			['glass', 'Glass', 'Layered, colourful surfaces'], ['minimal', 'Minimal', 'Neutral and understated'],
			['oled', 'OLED', 'True-black surfaces'], ['off', 'Classic', 'Original workbench'],
		]) {
			const button = this.button(grid, '', () => { void this.write(ForgeSettings.InterfaceStyle, id, ConfigurationTarget.APPLICATION); }, 'forge-settings-style-card');
			const preview = this.element('div', `forge-settings-preview forge-settings-preview-${id}`, button);
			preview.setAttribute('aria-hidden', 'true');
			this.element('div', 'forge-settings-preview-top', preview);
			this.element('div', 'forge-settings-preview-sidebar', preview);
			const editor = this.element('div', 'forge-settings-preview-editor', preview);
			for (let i = 0; i < 4; i++) { this.element('i', '', editor); }
			this.element('strong', '', button, name);
			this.element('span', 'forge-settings-muted', button, description);
			this.refreshers.push(() => {
				button.setAttribute('aria-pressed', String(this.config.getValue(ForgeSettings.InterfaceStyle) === id));
				this.applyControlState(button, ForgeSettings.InterfaceStyle);
			});
		}
		this.segments(parent, 'Layout density', 'Compact removes workspace gaps and uses shorter document tabs. Your code and terminal text sizes stay unchanged. Classic uses its own layout settings.', [['default', 'Comfortable'], ['compact', 'Compact']],
			() => this.config.getValue<{ density?: string }>(ForgeSettings.Theme)?.density ?? 'default',
			value => this.appObject('density', ForgeSettings.Theme, value), ForgeSettings.Theme);
		this.segments(parent, 'Workspace palette', 'Follow the selected style or active editor theme, or choose a light or dark interface palette.',
			[['recommended', 'Match background'], ['auto', 'Follow editor theme'], ['light', 'Light'], ['dark', 'Dark'], ['oled', 'OLED']],
			() => this.config.getValue<{ appearance?: string }>(ForgeSettings.Theme)?.appearance ?? 'recommended',
			value => this.appObject('appearance', ForgeSettings.Theme, value === 'recommended' ? undefined : value), ForgeSettings.Theme);
		this.element('p', 'forge-settings-muted', parent, 'The palette changes Forge workspace colours. The active code editor theme is independent.');
		this.button(parent, 'Reset palette preference', () => this.appObject('appearance', ForgeSettings.Theme, undefined));
		this.button(parent, 'Reset density', () => this.appObject('density', ForgeSettings.Theme, undefined));
	}

	// Forge Studio 2.0
	// Forge Saved Themes V1
	private savedThemeLibrary(parent: HTMLElement): void {
		const panel = this.element('section', 'forge-saved-themes', parent);
		this.element('h3', '', panel, 'My themes');
		this.element('p', 'forge-settings-muted', panel, 'Save the currently applied background, interface style, syntax and photo artwork. Apply unfinished Studio drafts before saving. Other editor settings and installed colour themes are not included.');
		const fields = this.element('div', 'forge-saved-theme-fields', panel);
		const nameLabel = this.element('label', '', fields, 'Theme name');
		const name = this.element('input', 'forge-settings-control', nameLabel) as HTMLInputElement;
		name.type = 'text'; name.maxLength = 64; name.placeholder = 'My custom theme';
		const selectLabel = this.element('label', '', fields, 'Saved themes');
		const select = this.element('select', 'forge-settings-control', selectLabel) as HTMLSelectElement;
		const swatch = this.element('div', 'forge-saved-theme-preview', panel);
		swatch.setAttribute('aria-hidden', 'true');
		const status = this.element('p', 'forge-settings-muted forge-saved-theme-status', panel);
		status.setAttribute('role', 'status');
		const actions = this.element('div', 'forge-saved-theme-actions', panel);
		const picker = this.element('input', '', panel) as HTMLInputElement;
		picker.type = 'file'; picker.accept = '.json,application/json'; picker.hidden = true;
		let themes: SavedForgeTheme[] = [];
		let importing = false;
		let valid = true;
		let confirmDelete = '';
		const selected = () => themes.find(t => t.name === select.value);
		const report = (error: unknown) => { status.textContent = error instanceof Error ? error.message : String(error); };
		const read = () => readSavedThemes(this.themeLibraryStorage.get(savedThemeStorageKey, StorageScope.APPLICATION, '[]'));
		const capture = (label: string) => captureSavedTheme(label, this.config.getValue(ForgeSettings.InterfaceStyle), this.config.getValue(ForgeSettings.Theme), this.config.getValue(ForgeSettings.Syntax), this.config.getValue(ForgeSettings.LocalPhoto));
		const refresh = (preferred = select.value) => {
			try { themes = read(); valid = true; } catch (error) { themes = []; valid = false; report(error); }
			select.replaceChildren();
			const empty = this.element('option', '', select, themes.length ? 'Choose a saved theme' : 'No saved themes yet') as HTMLOptionElement;
			empty.value = '';
			for (const theme of themes) { const option = this.element('option', '', select, theme.name) as HTMLOptionElement; option.value = theme.name; }
			select.value = themes.some(t => t.name === preferred) ? preferred : '';
			update();
		};
		const store = (next: SavedForgeTheme[], preferred: string, message: string) => {
			this.themeLibraryStorage.store(savedThemeStorageKey, serializeSavedThemes(next), StorageScope.APPLICATION, StorageTarget.MACHINE);
			confirmDelete = ''; refresh(preferred); status.textContent = message;
		};
		const unique = (items: SavedForgeTheme[], label: string, except?: string) => {
			const result = savedThemeName(label);
			if (items.some(t => t.name !== except && t.name.toLowerCase() === result.toLowerCase())) { throw new Error('A theme with that name already exists. Choose a different name.'); }
			return result;
		};
		const mutate = (fn: (items: SavedForgeTheme[], current: SavedForgeTheme | undefined) => void) => {
			if (this.writing || importing || !valid) { return; }
			try { const items = read(); fn(items, items.find(t => t.name === select.value)); } catch (error) { report(error); }
		};
		const save = this.button(actions, 'Save current theme', () => mutate(items => {
			const label = unique(items, name.value); store([...items, capture(label)], label, 'Theme saved.');
		}));
		const apply = this.button(actions, 'Apply selected', () => mutate((_items, current) => {
			if (!current) { return; }
			void this.applySavedTheme(current).then(() => { status.textContent = `Applied ${current.name}.`; }, report);
		}));
		const replace = this.button(actions, 'Update selected from current', () => mutate((items, current) => {
			if (current) { store(items.map(t => t.name === current.name ? capture(current.name) : t), current.name, 'Saved theme updated.'); }
		}));
		const rename = this.button(actions, 'Rename selected', () => mutate((items, current) => {
			if (!current) { return; } const label = unique(items, name.value, current.name);
			store(items.map(t => t.name === current.name ? { ...t, name: label } : t), label, 'Theme renamed.');
		}));
		const duplicate = this.button(actions, 'Duplicate selected', () => mutate((items, current) => {
			if (!current) { return; } const label = unique(items, name.value);
			store([...items, { ...current, name: label }], label, 'Theme duplicated.');
		}));
		const remove = this.button(actions, 'Delete selected', () => mutate((items, current) => {
			if (!current) { return; }
			if (confirmDelete !== current.name) { confirmDelete = current.name; status.textContent = `Press Confirm delete to remove ${current.name} from your library. The active workspace will not change.`; update(); return; }
			store(items.filter(t => t.name !== current.name), '', 'Theme deleted.');
		}));
		const exportButton = this.button(actions, 'Export JSON', () => mutate((_items, current) => {
			if (!current) { return; }
			const filename = current.name.replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 60) || 'forge-theme';
			triggerDownload(new TextEncoder().encode(JSON.stringify(current, null, 2)), `${filename}.forge-theme.json`);
			status.textContent = 'Theme export requested. Photo artwork, if present, is embedded in the file.';
		}));
		const importButton = this.button(actions, 'Import JSON', () => picker.click());
		this.button(actions, 'Refresh library', () => { confirmDelete = ''; refresh(); });
		picker.addEventListener('change', () => {
			const file = picker.files?.[0]; picker.value = '';
			if (!file || importing || this.writing || !valid) { return; }
			if (file.size > savedThemeFileLimit) { report('Theme file exceeds the 500 KB import limit.'); return; }
			importing = true; update();
			void file.text().then(raw => {
				const theme = validateSavedTheme(JSON.parse(raw));
				const items = read(); const label = unique(items, theme.name);
				store([...items, theme], label, 'Imported. Choose Apply selected to use this theme.');
			}).catch(report).finally(() => { importing = false; update(); });
		});
		const update = () => {
			const current = selected(); const busy = this.writing || importing || !valid;
			const blocked = [ForgeSettings.InterfaceStyle, ForgeSettings.Theme, ForgeSettings.Syntax, ForgeSettings.LocalPhoto].map(key => this.settingStatus(key)).find(Boolean);
			for (const button of [replace, rename, duplicate, remove, exportButton]) { button.disabled = busy || !current; }
			apply.disabled = busy || !current || !!blocked; apply.title = blocked ?? '';
			save.disabled = busy || themes.length >= savedThemeLimit; importButton.disabled = save.disabled;
			remove.textContent = current && confirmDelete === current.name ? 'Confirm delete' : 'Delete selected';
			const background = current?.theme.background;
			swatch.style.background = background?.kind === 'gradient' ? `linear-gradient(${background.angle}deg, ${background.stops.map(stop => `${stop.color} ${stop.offset}%`).join(', ')})` : background?.kind === 'solid' ? background.color : 'var(--vscode-editor-background)';
			swatch.title = current ? `${current.name} · ${current.style} · ${current.syntax.mode}${current.photo?.enabled ? ' · photo artwork' : ''}` : 'No theme selected';
		};
		select.addEventListener('change', () => { confirmDelete = ''; name.value = select.value; update(); });
		this.refreshers.push(update);
		refresh();
		if (valid) { status.textContent = `${themes.length} of ${savedThemeLimit} themes saved locally. Photos count towards an 8 MB library limit.`; }
	}

	private async applySavedTheme(theme: SavedForgeTheme): Promise<void> {
		if (this.writing) { throw new Error('Another settings change is in progress.'); }
		const changes: [string, unknown][] = [[ForgeSettings.InterfaceStyle, theme.style], [ForgeSettings.Theme, theme.theme], [ForgeSettings.Syntax, theme.syntax], [ForgeSettings.LocalPhoto, theme.photo ?? undefined]];
		for (const [key] of changes) { const reason = this.settingStatus(key); if (reason) { throw new Error(`${key}: ${reason}`); } }
		const previous = changes.map(([key]) => { const inspected = this.config.inspect(key); return inspected.applicationValue ?? inspected.userLocalValue; });
		this.writing = true; this.refresh();
		let attempted = 0;
		try {
			for (const [key, value] of changes) { attempted++; await this.config.updateValue(key, value, ConfigurationTarget.APPLICATION); }
			await this.alignEditorBase();
		} catch (error) {
			let rollbackFailed = false;
			for (let i = attempted - 1; i >= 0; i--) {
				try { await this.config.updateValue(changes[i][0], previous[i], ConfigurationTarget.APPLICATION); } catch { rollbackFailed = true; }
			}
			throw new Error(`${error instanceof Error ? error.message : String(error)}${rollbackFailed ? ' Some settings could not be restored; review Appearance settings.' : ' Previous Forge settings restored.'}`);
		} finally { this.writing = false; this.refresh(); }
	}

	private backgroundStudio(parent: HTMLElement): void {
		const controls = this.element('div', 'forge-settings-segments forge-background-tabs', parent);
		controls.setAttribute('role', 'group'); controls.setAttribute('aria-label', 'Background editor');
		const colourPanel = this.element('div', 'forge-background-panel', parent);
		const photoPanel = this.element('div', 'forge-background-panel', parent);
		const notice = this.element('p', 'forge-settings-muted', parent);
		const show = (photo: boolean) => {
			colourPanel.hidden = photo; photoPanel.hidden = !photo;
			colourButton.setAttribute('aria-pressed', String(!photo)); photoButton.setAttribute('aria-pressed', String(photo));
		};
		const colourButton = this.button(controls, 'Solid & gradient', () => show(false), 'forge-settings-segment');
		const photoButton = this.button(controls, 'Photo artwork', () => show(true), 'forge-settings-segment');
		this.themeStudio(colourPanel); this.photoStudio(photoPanel);
		this.refreshers.push(() => { notice.textContent = parseForgePhoto(this.config.getValue(ForgeSettings.LocalPhoto))?.enabled ? 'Photo is active. Disable it in Photo artwork to use your saved solid colour or gradient.' : 'Solid colour or gradient is active. Choose Photo artwork to import and apply a picture.'; });
		show(!!parseForgePhoto(this.config.getValue(ForgeSettings.LocalPhoto))?.enabled);
	}

	private syntaxStudio(parent: HTMLElement): void {
		const key = ForgeSettings.Syntax;
		const read = () => {
			const inspected = this.config.inspect(key);
			const classic = parseForgeInterfaceStyle(this.config.getValue(ForgeSettings.InterfaceStyle)) === 'off';
			if (!isConfigured(inspected) && inspected.policyValue === undefined && inspected.memoryValue === undefined) {
				return parseForgeSyntax(classic ? undefined : { version: 1, mode: 'automatic' });
			}
			return parseForgeSyntax(inspected.value);
		};
		let draft = read();
		let baseline = JSON.stringify(draft);
		let dirty = false;
		const labelFor = (role: ForgeSyntaxRole) => role === 'tag' ? 'HTML / JSX tags' : role === 'attribute' ? 'HTML / JSX attributes' : role[0].toUpperCase() + role.slice(1);
		this.element('p', 'forge-settings-muted', parent, 'Match with Theme follows your Forge background. Presets are independent. Custom lets you edit each token. Lock colours to retain them when matching or switching presets. Contrast protection may adjust colours.');
		const panel = this.element('div', 'forge-syntax-panel', parent);
		const preview = this.element('pre', 'forge-syntax-preview', panel); preview.setAttribute('aria-label', 'Sample syntax colours');
		const form = this.element('div', 'forge-theme-form', panel);
		const status = this.element('p', 'forge-settings-muted', panel); status.setAttribute('role', 'status');
		const actions = this.element('div', 'forge-theme-actions', panel);
		const currentPalette = (selection = draft) => {
			const original = parseForgeTheme(this.config.getValue(ForgeSettings.Theme));
			const photo = parseForgePhoto(this.config.getValue(ForgeSettings.LocalPhoto));
			const style = parseForgeInterfaceStyle(this.config.getValue(ForgeSettings.InterfaceStyle));
			const effective = photo?.enabled && style !== 'off' ? { ...original, background: { kind: 'solid' as const, color: Color.fromHex(photo.sample).mix(Color.fromHex(photo.tint), photo.tintStrength / 100).toString() } } : original;
			const background = this.studioTheme.getColorTheme().getColor('editor.background') ?? Color.black;
			return generateForgeSyntaxPalette(selection, forgeAccent(effective, style === 'off' ? 'glass' : style), background);
		};
		const originalPalette = () => {
			const active = this.studioTheme.getColorTheme();
			const base = active instanceof ColorThemeData ? active.getBaseTheme() : undefined;
			const probes: Record<ForgeSyntaxRole, string[][]> = {
				comment: [['source.js', 'comment.line.double-slash.js']],
				string: [['source.js', 'string.quoted.double.js']],
				keyword: [['source.js', 'storage.type.js'], ['source.js', 'keyword.control.js']],
				number: [['source.js', 'constant.numeric.decimal.js']],
				type: [['source.ts', 'entity.name.type.ts']],
				function: [['source.js', 'meta.function.js', 'entity.name.function.js']],
				variable: [['source.js', 'variable.other.readwrite.js']],
				operator: [['source.js', 'keyword.operator.assignment.js']],
				constant: [['source.js', 'constant.language.boolean.js']],
				tag: [['text.html.basic', 'meta.tag.structure.section.html', 'entity.name.tag.html']],
				attribute: [['text.html.basic', 'meta.tag.structure.section.html', 'entity.other.attribute-name.html']],
			};
			return Object.fromEntries(forgeSyntaxRoles.map(role => [role, base?.resolveScopes(probes[role])])) as Partial<Record<ForgeSyntaxRole, ReturnType<ColorThemeData['resolveScopes']>>>;
		};
		const renderPreview = () => {
			preview.replaceChildren();
			const colours = currentPalette();
			const original = originalPalette();
			const parts: [string, ForgeSyntaxRole | undefined][] = [['// Forge preview\n', 'comment'], ['const ', 'keyword'], ['name', 'variable'], [' = ', 'operator'], ['"Forge"', 'string'], [';\n', undefined], ['function ', 'keyword'], ['start', 'function'], ['() {\n  return ', 'keyword'], ['42', 'number'], [';\n}\n', undefined], ['<section ', 'tag'], ['class', 'attribute'], ['="hero"', 'string'], ['>Hello</section>', 'tag']];
			for (const [value, role] of parts) {
				const token = this.element('span', '', preview, value);
				const colour = role ? colours[role] ?? original[role] : undefined;
				if (colour?.foreground) { token.style.color = colour.foreground.toString(); }
				if (colour?.bold) { token.style.fontWeight = 'bold'; }
				if (colour?.italic) { token.style.fontStyle = 'italic'; }
				if (colour?.underline) { token.style.textDecoration = 'underline'; }
			}
		};
		const problem = () => this.settingStatus(key) || (dirty && JSON.stringify(read()) !== baseline ? 'Saved syntax changed elsewhere. Reload before applying.' : '');
		const update = () => {
			renderPreview();
			const reason = problem();
			form.inert = this.writing;
			apply.disabled = !dirty || this.writing || !!reason;
			reload.disabled = this.writing;
			status.textContent = reason || (dirty ? 'Unsaved syntax changes. Apply to use them in the editor.' : 'Using saved syntax settings.');
		};
		const change = () => { dirty = true; update(); };
		const apply = this.button(actions, 'Apply syntax', () => {
			if (this.writing || !dirty || problem()) { return; }
			const raw = this.config.inspect<Record<string, unknown>>(key);
			const next = { ...(raw.applicationValue ?? raw.userLocalValue ?? raw.userValue ?? {}), ...draft };
			const desired = JSON.stringify(parseForgeSyntax(next));
			void this.write(key, next, ConfigurationTarget.APPLICATION).then(() => {
				if (JSON.stringify(read()) === desired) { draft = read(); baseline = JSON.stringify(draft); dirty = false; render(); }
				update();
			});
		}, 'forge-settings-button forge-theme-apply');
		const reload = this.button(actions, 'Reload saved syntax', () => { draft = read(); baseline = JSON.stringify(draft); dirty = false; render(); update(); });
		panel.insertBefore(actions, form);
		panel.insertBefore(status, form);
		const render = () => {
			form.replaceChildren();
			const modes = this.element('div', 'forge-studio-mode-grid', form);
			modes.setAttribute('role', 'group'); modes.setAttribute('aria-label', 'Syntax mode');
			const choices: Record<typeof draft.mode, readonly [string, string, string]> = {
				automatic: ['Match with Theme', 'Readable colours inspired by your background.', 'symbol-color'],
				preset: ['Syntax presets', 'Choose an independent colour palette.', 'color-mode'],
				custom: ['Custom syntax', 'Fine-tune colours, locks and text styles.', 'settings-gear'],
				theme: ['Original syntax', 'Keep the active editor theme colours.', 'code'],
			};
			for (const mode of forgeSyntaxModes) {
				const [title, description, icon] = choices[mode];
				const button = this.button(modes, '', () => { draft = { ...draft, mode }; render(); change(); }, 'forge-studio-mode');
				button.setAttribute('aria-pressed', String(draft.mode === mode));
				this.element('span', `codicon codicon-${icon}`, button).setAttribute('aria-hidden', 'true');
				this.element('strong', '', button, title);
				this.element('span', 'forge-settings-muted', button, description);
			}
			if (draft.mode === 'theme') { this.element('p', 'forge-settings-muted', form, 'Original syntax uses your active editor theme, including existing token customisations. The preview shows representative TextMate scope colours; language-specific semantic highlighting can differ.'); return; }
			if (draft.mode === 'preset') {
				this.element('h3', '', form, 'Choose a syntax preset');
				this.element('p', 'forge-settings-muted', form, '30 independent palettes. Swatches show contrast-adjusted sample colours before applying. Locked colours remain in effect in the main preview.');
				for (const group of forgeSyntaxPresetGroups) {
					this.element('h4', '', form, group.label);
					const grid = this.element('div', 'forge-syntax-preset-grid', form);
					for (const preset of group.presets) {
						const button = this.button(grid, preset.label, () => { draft = { ...draft, preset: preset.id }; render(); change(); }, 'forge-syntax-preset');
						button.setAttribute('aria-pressed', String(draft.preset === preset.id));
						const swatches = this.element('span', 'forge-syntax-swatches', button);
						swatches.setAttribute('aria-hidden', 'true');
						const sample = currentPalette({ ...draft, preset: preset.id, tokens: {} });
						const code = this.element('pre', 'forge-studio-preset-code', button);
						for (const [value, role] of [['const ', 'keyword'], ['name', 'variable'], [' = ', 'operator'], ['"Forge"', 'string'], [';\n', 'operator'], ['start', 'function'], ['(42)', 'number']] as const) {
							const token = this.element('span', '', code, value);
							token.style.color = sample[role]?.foreground?.toString() ?? 'currentColor';
						}
						for (const role of ['keyword', 'string', 'function', 'number', 'tag'] as const) {
							const chip = this.element('span', '', swatches);
							chip.style.backgroundColor = sample[role]?.foreground?.toString() ?? 'currentColor';
						}
					}
				}
			}
			const details = this.element('details', 'forge-studio-token-details', form) as HTMLDetailsElement;
			details.open = draft.mode === 'custom';
			this.element('summary', '', details, 'Token colours and text styles');
			const tokenGrid = this.element('div', 'forge-studio-token-grid', details);
			for (const role of forgeSyntaxRoles) {
				const row = this.element('div', 'forge-syntax-role', tokenGrid);
				this.element('strong', '', row, labelFor(role));
				const entry = draft.tokens[role] ?? {};
				const set = (value: typeof entry) => { draft = { ...draft, tokens: { ...draft.tokens, [role]: value } }; change(); };
				const controls = this.element('div', 'forge-syntax-controls', row);
				const colour = this.element('input', 'forge-theme-color', controls) as HTMLInputElement; colour.type = 'color'; colour.setAttribute('aria-label', labelFor(role) + ' colour');
				const seed = entry.foreground ?? currentPalette()[role]?.foreground?.toString() ?? originalPalette()[role]?.foreground?.toString() ?? '#a37aff'; colour.value = /^#[0-9a-f]{6}$/i.test(seed) ? seed : '#a37aff';
				const sample = this.element('span', 'forge-theme-hex', controls, entry.foreground ?? 'Default');
				colour.addEventListener('input', () => { set({ ...draft.tokens[role], foreground: colour.value, locked: true }); sample.textContent = colour.value; locked.checked = true; });
				const check = (name: string, checked: boolean, onChange: (value: boolean) => void) => {
					const holder = this.element('label', 'forge-syntax-toggle', controls);
					const box = this.element('input', '', holder) as HTMLInputElement; box.type = 'checkbox'; box.checked = checked;
					box.setAttribute('aria-label', labelFor(role) + ' ' + name); this.element('span', '', holder, name);
					box.addEventListener('change', () => onChange(box.checked)); return box;
				};
				const locked = check('Lock', !!entry.locked, value => { set({ ...draft.tokens[role], locked: value, ...(value ? { foreground: colour.value } : {}) }); sample.textContent = draft.tokens[role]?.foreground ?? 'Default'; });
				for (const [field, name] of [['bold', 'Bold'], ['italic', 'Italic'], ['underline', 'Underline']] as const) { check(name, !!entry[field], value => set({ ...draft.tokens[role], [field]: value })); }
				this.button(controls, 'Reset', () => { const tokens = { ...draft.tokens }; delete tokens[role]; draft = { ...draft, tokens }; render(); change(); });
			}
		};
		this.refreshers.push(() => { if (!dirty && JSON.stringify(read()) !== baseline) { draft = read(); baseline = JSON.stringify(draft); render(); } update(); });
		render(); update();
	}

	private photoStudio(parent: HTMLElement): void {
		const key = ForgeSettings.LocalPhoto;
		const read = () => parseForgePhoto(this.config.getValue(key));
		let draft = read();
		let baseline = JSON.stringify(draft);
		let busy = false;
		let dirty = false;
		let error = '';
		this.element('h3', '', parent, 'Photo Studio');
		this.element('p', 'forge-settings-muted', parent, 'Import local artwork for the Forge frame and welcome banner. Colours match the photo automatically unless you have chosen a custom accent. The title, editor and terminal stay opaque for readability. Photo preferences are excluded from Settings Sync.');
		const panel = this.element('div', 'forge-theme-studio forge-photo-studio', parent);
		const preview = this.element('div', 'forge-photo-preview', panel);
		const art = this.element('div', 'forge-photo-art', preview);
		const copy = this.element('div', 'forge-photo-copy', preview, 'Your next project starts here.');
		copy.setAttribute('aria-hidden', 'true');
		const picker = this.element('input', 'forge-photo-picker', panel) as HTMLInputElement;
		picker.type = 'file'; picker.accept = 'image/jpeg,image/png,image/webp';
		picker.setAttribute('aria-label', 'Choose JPEG, PNG or WebP artwork');
		const form = this.element('div', 'forge-theme-form', panel);
		const status = this.element('p', 'forge-settings-muted', panel);
		status.setAttribute('role', 'status');
		const actions = this.element('div', 'forge-theme-actions', panel);
		const fingerprint = () => JSON.stringify(read());
		const problem = () => this.settingStatus(key) || (dirty && fingerprint() !== baseline ? 'Saved artwork changed elsewhere. Reload before applying.' : '');
		const update = () => {
			const d = draft;
			preview.hidden = !d;
			if (d) {
				art.style.backgroundImage = `linear-gradient(${d.tint}${Math.round(d.tintStrength * 2.55).toString(16).padStart(2, '0')}, ${d.tint}${Math.round(d.tintStrength * 2.55).toString(16).padStart(2, '0')}), url("${d.data}")`;
				art.style.backgroundSize = d.fit;
				art.style.backgroundPosition = `${d.x}% ${d.y}%`;
				art.style.opacity = String(d.opacity * 0.004);
				art.style.filter = `brightness(${d.brightness}%) blur(${this.config.getValue('workbench.reduceTransparency') === 'on' ? 0 : d.blur}px)`;
			} else { art.style.backgroundImage = 'none'; }
			const reason = problem();
			picker.disabled = busy || this.writing || !!reason;
			form.inert = busy || this.writing || !!reason;
			apply.disabled = busy || this.writing || !dirty || !!reason || !draft;
			reload.disabled = busy || this.writing;
			remove.disabled = busy || this.writing || !!reason || !read();
			status.textContent = reason || error || (busy ? 'Preparing artwork locally…' : dirty ? 'Unsaved photo draft. Apply to save and activate your choices.' : d?.enabled ? 'Photo active. Existing solid and gradient settings are kept as a fallback.' : d ? 'Photo saved but disabled.' : 'Choose an image to begin.');
		};
		const change = (partial: Partial<ForgePhoto>) => { if (draft) { draft = { ...draft, ...partial }; dirty = true; error = ''; update(); } };
		const render = () => {
			form.replaceChildren();
			const d = draft;
			if (!d) { return; }
			const toggle = this.element('label', 'forge-theme-field', form, 'Use photo theme');
			const enabled = this.element('input', '', toggle) as HTMLInputElement;
			enabled.type = 'checkbox'; enabled.checked = d.enabled;
			enabled.addEventListener('change', () => change({ enabled: enabled.checked }));
			const range = (label: string, value: number, min: number, max: number, callback: (n: number) => void) => {
				const row = this.element('label', 'forge-theme-field', form, label);
				const control = this.element('input', 'forge-theme-range', row) as HTMLInputElement;
				control.type = 'range'; control.min = String(min); control.max = String(max); control.step = '1'; control.value = String(value);
				const output = this.element('span', 'forge-theme-hex', row, String(value));
				control.addEventListener('input', () => { output.textContent = control.value; callback(control.valueAsNumber); });
			};
			range('Artwork visibility (%)', d.opacity, 0, 100, opacity => change({ opacity }));
			range('Banner blur (px)', d.blur, 0, 20, blur => change({ blur }));
			range('Banner brightness (%)', d.brightness, 30, 150, brightness => change({ brightness }));
			range('Horizontal position (%)', d.x, 0, 100, x => change({ x }));
			range('Vertical position (%)', d.y, 0, 100, y => change({ y }));
			const fitRow = this.element('label', 'forge-theme-field', form, 'Banner scaling');
			const fit = this.element('select', 'forge-settings-control', fitRow) as HTMLSelectElement;
			for (const [value, label] of [['cover', 'Fill'], ['contain', 'Fit']]) { const option = this.element('option', '', fit, label) as HTMLOptionElement; option.value = value; }
			fit.value = d.fit; fit.addEventListener('change', () => change({ fit: fit.value === 'contain' ? 'contain' : 'cover' }));
			const tintRow = this.element('label', 'forge-theme-field', form, 'Tint colour');
			const tint = this.element('input', 'forge-theme-color', tintRow) as HTMLInputElement;
			tint.type = 'color'; tint.value = d.tint; tint.addEventListener('input', () => change({ tint: tint.value }));
			range('Tint strength (%)', d.tintStrength, 0, 100, tintStrength => change({ tintStrength }));
			this.element('p', 'forge-settings-muted', form, `Extracted colour: ${d.sample.toUpperCase()}. The banner limits artwork visibility to protect text contrast.`);
		};
		const prepare = async (file: File) => {
			if (busy || this.writing || problem()) { return; }
			busy = true; error = ''; update();
			try {
				if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 20 * 1024 * 1024) { throw new Error('Choose a JPEG, PNG or WebP image smaller than 20 MB.'); }
				const bitmap = await createImageBitmap(file);
				try {
					if (!bitmap.width || !bitmap.height || bitmap.width * bitmap.height > 50000000) { throw new Error('Image dimensions are too large. Resize the image first.'); }
					const canvas = panel.ownerDocument.createElement('canvas');
					const factor = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
					canvas.width = Math.max(1, Math.round(bitmap.width * factor)); canvas.height = Math.max(1, Math.round(bitmap.height * factor));
					const ctx = canvas.getContext('2d');
					if (!ctx) { throw new Error('Image processing is unavailable.'); }
					ctx.fillStyle = '#181818'; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
					const sampleCanvas = panel.ownerDocument.createElement('canvas'); sampleCanvas.width = 32; sampleCanvas.height = 32;
					const sampleCtx = sampleCanvas.getContext('2d');
					if (!sampleCtx) { throw new Error('Colour extraction is unavailable.'); }
					sampleCtx.drawImage(canvas, 0, 0, 32, 32);
					const pixels = sampleCtx.getImageData(0, 0, 32, 32).data;
					let red = 0, green = 0, blue = 0, weights = 0;
					for (let i = 0; i < pixels.length; i += 4) {
						const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
						const weight = 1 + Math.max(r, g, b) - Math.min(r, g, b);
						red += r * weight; green += g * weight; blue += b * weight; weights += weight;
					}
					const sample = '#' + [red, green, blue].map(n => Math.round(n / weights).toString(16).padStart(2, '0')).join('');
					let data = canvas.toDataURL('image/jpeg', 0.8);
					for (const quality of [0.65, 0.5, 0.35, 0.2]) { if (data.length <= maxForgePhotoLength) { break; } data = canvas.toDataURL('image/jpeg', quality); }
					const next = parseForgePhoto({ version: 1, enabled: true, data, sample, opacity: 90 });
					if (!next) { throw new Error('Artwork is too large after compression. Try a smaller image.'); }
					if (!panel.isConnected) { return; }
					draft = next; dirty = true; render();
				} finally { bitmap.close(); }
			} catch (e) { error = e instanceof Error ? e.message : String(e); }
			finally { busy = false; picker.value = ''; update(); }
		};
		picker.addEventListener('change', () => { const file = picker.files?.[0]; if (file) { void prepare(file); } });
		const load = () => { draft = read(); baseline = fingerprint(); dirty = false; error = ''; render(); update(); };
		const apply = this.button(actions, 'Apply photo', () => {
			if (!draft || !dirty || busy || this.writing || problem()) { return; }
			const desired = JSON.stringify(draft);
			void this.write(key, draft, ConfigurationTarget.APPLICATION).then(() => { if (fingerprint() === desired) { load(); } else { error = 'Photo was not saved.'; update(); } });
		});
		const reload = this.button(actions, 'Reload saved photo', load);
		const remove = this.button(actions, 'Remove saved photo', () => {
			if (busy || this.writing || problem()) { return; }
			void this.write(key, undefined, ConfigurationTarget.APPLICATION).then(() => { if (!read()) { load(); } else { error = 'Photo was not removed.'; update(); } });
		});
		this.refreshers.push(() => { if (!dirty && !busy && fingerprint() !== baseline) { load(); } else { update(); } });
		render(); update();
	}

	private themeStudio(parent: HTMLElement): void {
		const key = ForgeSettings.Theme;
		type Stop = { color: string; offset: number };
		const read = () => parseForgeTheme(this.config.getValue(key));
		const fingerprint = () => JSON.stringify([this.config.getValue<{ background?: unknown; accent?: unknown }>(key)?.background, this.config.getValue<{ background?: unknown; accent?: unknown }>(key)?.accent, this.config.getValue<{ components?: unknown }>(key)?.components]);
		const hex = (value: string | undefined, fallback: string) => {
			const v = value ?? fallback;
			return /^#[0-9a-f]{6}$/i.test(v) ? v : /^#[0-9a-f]{3}$/i.test(v) ? '#' + [...v.slice(1)].map(ch => ch + ch).join('') : fallback;
		};
		let baseline = fingerprint();
		let dirty = false;
		let components: ReturnType<typeof parseForgeTheme>['components'] = {};
		let mode = 'recommended';
		let solid = '#241d36';
		let angle = 115;
		let stops: Stop[] = [];
		let autoAccent = true;
		let accent = '#a37aff';
		const load = () => {
			const theme = read();
			mode = theme.background?.kind ?? 'recommended';
			solid = hex(theme.background?.kind === 'solid' ? theme.background.color : undefined, '#241d36');
			angle = theme.background?.kind === 'gradient' ? theme.background.angle : 115;
			stops = theme.background?.kind === 'gradient' ? theme.background.stops.map(stop => ({ color: hex(stop.color, '#241d36'), offset: stop.offset })) : [{ color: '#181425', offset: 0 }, { color: '#392650', offset: 52 }, { color: '#171e38', offset: 100 }];
			autoAccent = !theme.accent;
			accent = hex(theme.accent, '#a37aff');
			components = theme.components;
			baseline = fingerprint();
			dirty = false;
		};
		load();
		this.element('h3', '', parent, 'Background designer');
		this.element('p', 'forge-settings-muted', parent, 'Choose a preset or build your own background. Preview your draft, then apply it. Disable active photo artwork to use a solid or gradient.');
		const studio = this.element('div', 'forge-theme-studio', parent);
		const preview = this.element('div', 'forge-theme-preview', studio);
		preview.setAttribute('role', 'img');
		preview.setAttribute('aria-label', 'Draft background preview');
		const chrome = this.element('div', 'forge-theme-preview-chrome', preview);
		this.element('span', '', chrome, '● ● ●');
		this.element('strong', '', chrome, 'Forge');
		const mock = this.element('div', 'forge-theme-preview-body', preview);
		const mockSide = this.element('div', 'forge-theme-preview-pane', mock);
		this.element('strong', '', mockSide, 'Workspace');
		this.element('p', '', mockSide, 'src');
		this.element('p', '', mockSide, '  App.ts');
		const mockEditor = this.element('div', 'forge-theme-preview-pane', mock);
		this.element('strong', '', mockEditor, 'App.ts');
		const sampleCode = this.element('pre', '', mockEditor);
		const mockTerminal = this.element('div', 'forge-studio-preview-terminal', preview, 'Terminal  ·  $ pnpm run dev');
		const mockStatus = this.element('div', 'forge-studio-preview-status', preview, 'main  ·  JavaScript  ·  UTF-8');
		const form = this.element('div', 'forge-theme-form', studio);
		const status = this.element('p', 'forge-settings-muted', studio);
		status.setAttribute('role', 'status');
		const actions = this.element('div', 'forge-theme-actions', studio);
		const readBackground = (): ForgeBackground | undefined => mode === 'solid' ? { kind: 'solid', color: solid } : mode === 'gradient' ? { kind: 'gradient', angle, stops: stops.map(stop => ({ ...stop })).sort((a, b) => a.offset - b.offset) } : undefined;
		const previewDraft = () => {
			const background = readBackground();
			preview.style.background = background?.kind === 'solid' ? background.color : background?.kind === 'gradient' ? `linear-gradient(${background.angle}deg, ${background.stops.map(stop => `${stop.color} ${stop.offset}%`).join(', ')})` : 'var(--vscode-sideBar-background)';
			const draft = parseForgeTheme({ ...read(), background, accent: autoAccent ? undefined : accent, components });
			const style = parseForgeInterfaceStyle(this.config.getValue(ForgeSettings.InterfaceStyle));
			const active = this.studioTheme.getColorTheme();
			const effectiveStyle = style === 'off' ? 'glass' : style;
			const desiredLight = draft.matchContent === false ? undefined : recommendedForgeLight(draft, effectiveStyle);
			const derived = generateForgePalette(draft, desiredLight ?? (active.type === 'light'), effectiveStyle);
			preview.style.setProperty('--forge-draft-accent', derived.focus.toString());
			chrome.style.background = derived.gradientCss ?? derived.titleBar.background.toString();
			chrome.style.color = derived.titleBar.foreground.toString();
			mockSide.style.background = derived.workspace.background.toString();
			mockSide.style.color = derived.workspace.foreground.toString();
			mockEditor.style.background = derived.matchContent ? derived.workspace.editorBackground.toString() : 'var(--vscode-editor-background)';
			mockEditor.style.color = derived.matchContent ? derived.workspace.foreground.toString() : 'var(--vscode-editor-foreground)';
			mockTerminal.style.background = derived.matchContent ? derived.workspace.consoleBackground.toString() : 'var(--vscode-terminal-background, var(--vscode-editor-background))';
			mockTerminal.style.color = derived.matchContent ? derived.workspace.foreground.toString() : 'var(--vscode-terminal-foreground, var(--vscode-editor-foreground))';
			mockStatus.style.background = derived.statusBar.background.toString();
			mockStatus.style.color = derived.statusBar.foreground.toString();
			const syntax = parseForgeSyntax(this.config.getValue(ForgeSettings.Syntax) ?? { version: 1, mode: 'automatic' });
			const palette = generateForgeSyntaxPalette(syntax, forgeAccent(draft, effectiveStyle), derived.matchContent ? derived.workspace.editorBackground : active.getColor('editor.background') ?? Color.black);
			sampleCode.replaceChildren();
			const parts: [string, ForgeSyntaxRole | undefined][] = [['// Your code\n', 'comment'], ['const ', 'keyword'], ['name', 'variable'], [' = ', 'operator'], ['"Forge"', 'string'], [';\n', undefined], ['function ', 'keyword'], ['start', 'function'], ['() {\n  ', undefined], ['return ', 'keyword'], ['42', 'number'], [';\n}', undefined]];
			for (const [text, role] of parts) {
				const token = this.element('span', '', sampleCode, text);
				const colour = role ? palette[role] : undefined;
				if (colour?.foreground) { token.style.color = colour.foreground.toString(); }
				if (colour?.bold) { token.style.fontWeight = 'bold'; }
				if (colour?.italic) { token.style.fontStyle = 'italic'; }
				if (colour?.underline) { token.style.textDecoration = 'underline'; }
			}
			const track = form.querySelector<HTMLElement>('.forge-studio-gradient-track');
			if (track && background?.kind === 'gradient') {
				track.style.background = `linear-gradient(90deg, ${background.stops.map(stop => `${stop.color} ${stop.offset}%`).join(', ')})`;
				track.replaceChildren();
				for (const stop of background.stops) {
					const marker = this.element('span', 'forge-studio-gradient-marker', track);
					marker.style.left = `${stop.offset}%`;
					marker.style.backgroundColor = stop.color;
				}
			}
		};
		const problem = () => {
			const reason = this.settingStatus(key);
			const raw = this.config.getValue<{ version?: number }>(key);
			return reason || (raw?.version !== undefined && raw.version !== 1 ? 'This theme version is not supported.' : '') || (dirty && fingerprint() !== baseline ? 'The saved theme changed elsewhere. Reload the draft before applying.' : '');
		};
		const update = () => {
			previewDraft();
			const reason = problem();
			form.inert = this.writing;
			apply.disabled = this.writing || !dirty || !!reason;
			reload.disabled = this.writing;
			status.textContent = reason || (this.writing ? 'Saving theme…' : dirty ? 'Unsaved draft. Apply to use it in Forge.' : 'Using saved theme.');
		};
		const changed = () => { dirty = true; update(); };
		const select = (holder: HTMLElement, label: string, options: readonly Option[], value: string, onChange: (value: string) => void) => {
			const row = this.element('label', 'forge-theme-field', holder, label);
			const control = this.element('select', 'forge-settings-control', row) as HTMLSelectElement;
			for (const [id, name] of options) {
				const option = this.element('option', '', control, name) as HTMLOptionElement;
				option.value = id;
			}
			control.value = value;
			control.addEventListener('change', () => onChange(control.value));
		};
		const color = (holder: HTMLElement, label: string, value: string, onChange: (value: string) => void) => {
			const row = this.element('label', 'forge-theme-field', holder, label);
			const input = this.element('input', 'forge-theme-color', row) as HTMLInputElement;
			input.type = 'color'; input.value = value;
			const text = this.element('span', 'forge-theme-hex', row, value.toUpperCase());
			input.addEventListener('input', () => { text.textContent = input.value.toUpperCase(); onChange(input.value); changed(); });
		};
		const range = (holder: HTMLElement, label: string, value: number, max: number, onChange: (value: number) => void) => {
			const row = this.element('label', 'forge-theme-field', holder, label);
			const input = this.element('input', 'forge-theme-range', row) as HTMLInputElement;
			input.type = 'range'; input.min = '0'; input.max = String(max); input.step = '1'; input.value = String(Math.round(value));
			const output = this.element('span', 'forge-theme-hex', row, String(value));
			input.addEventListener('input', () => { output.textContent = input.value; onChange(input.valueAsNumber); changed(); });
		};
		const renderForm = () => {
			form.replaceChildren();
			select(form, 'Background', [['recommended', 'Style recommendation'], ['solid', 'Solid colour'], ['gradient', 'Gradient']], mode, value => { mode = value; renderForm(); changed(); });
			if (mode === 'solid') { color(form, 'Background colour', solid, value => { solid = value; }); }
			if (mode === 'gradient') {
				range(form, 'Angle (degrees)', angle, 360, value => { angle = value; });
				this.element('div', 'forge-studio-gradient-track', form).setAttribute('aria-hidden', 'true');
				this.element('p', 'forge-settings-muted', form, 'Adjust the colour and position of each stop using the controls below. The strip shows their order.');
				const list = this.element('div', 'forge-theme-stops', form);
				for (const [i, stop] of stops.entries()) {
					const row = this.element('div', 'forge-theme-stop', list);
					color(row, `Stop ${i + 1}`, stop.color, value => { stop.color = value; });
					range(row, 'Position (%)', stop.offset, 100, value => { stop.offset = value; });
					const remove = this.button(row, 'Remove', () => { stops.splice(i, 1); renderForm(); changed(); });
					remove.setAttribute('aria-label', `Remove stop ${i + 1}`);
					remove.disabled = stops.length <= 2;
				}
				const add = this.button(form, 'Add colour stop', () => {
					const ordered = [...stops].sort((a, b) => a.offset - b.offset);
					let best = 0;
					for (let i = 1; i < ordered.length - 1; i++) { if (ordered[i + 1].offset - ordered[i].offset > ordered[best + 1].offset - ordered[best].offset) { best = i; } }
					stops.push({ color: ordered[best].color, offset: Math.round((ordered[best].offset + ordered[best + 1].offset) / 2) });
					renderForm(); changed();
				});
				add.disabled = stops.length >= maxGradientStops;
			}
			select(form, 'Accent colour', [['auto', 'Automatic from theme'], ['manual', 'Custom colour']], autoAccent ? 'auto' : 'manual', value => { autoAccent = value === 'auto'; renderForm(); changed(); });
			if (!autoAccent) { color(form, 'Custom accent', accent, value => { accent = value; }); }
			const overrides = this.element('details', 'forge-studio-overrides', form) as HTMLDetailsElement;
			this.element('summary', '', overrides, 'Advanced component colours');
			this.element('p', 'forge-settings-muted', overrides, 'Optional overrides for supported surfaces. Contrast protection remains active. A title-bar background override replaces its gradient.');
			for (const [id, title] of [['titleBar', 'Title bar'], ['commandCenter', 'Command controls'], ['statusBar', 'Status bar']] as const) {
				const section = this.element('div', 'forge-theme-stop', overrides);
				this.element('h4', '', section, title);
				for (const field of ['background', 'foreground', 'border'] as const) {
					const entry = components[id]?.[field];
					const label = field[0].toUpperCase() + field.slice(1);
					const row = this.element('div', 'forge-theme-field', section);
					const updateOverride = (value: string | undefined) => {
						const next = { ...components[id] };
						if (value === undefined) { delete next[field]; } else { next[field] = value; }
						components = { ...components, [id]: next };
						changed();
					};
					const picker = this.element('input', 'forge-theme-color', row) as HTMLInputElement;
					picker.type = 'color'; picker.value = hex(entry, accent); picker.setAttribute('aria-label', `${title} ${label}`);
					const caption = this.element('span', '', row, `${label}: ${entry ?? 'Automatic'}`);
					const reset = this.button(row, 'Auto', () => { updateOverride(undefined); caption.textContent = `${label}: Automatic`; reset.disabled = true; });
					reset.setAttribute('aria-label', `Reset ${title} ${label} to automatic`);
					reset.disabled = entry === undefined;
					picker.addEventListener('input', () => { updateOverride(picker.value); caption.textContent = `${label}: ${picker.value.toUpperCase()}`; reset.disabled = false; });
				}
			}
		};
		const apply = this.button(actions, 'Apply theme', () => {
			if (this.writing || !dirty || problem()) { return; }
			const inspected = this.config.inspect<Record<string, unknown>>(key);
			const next: Record<string, unknown> = { ...(inspected.applicationValue ?? inspected.userLocalValue ?? inspected.userValue ?? {}), version: 1 };
			const background = readBackground();
			if (background) { next.background = background; } else { delete next.background; }
			if (autoAccent) { delete next.accent; } else { next.accent = accent; }
			next.components = components;
			// Compare the parsed desired state with the saved state, since the engine normalises colours.
			const desired = parseForgeTheme(next);
			void this.write(key, next, ConfigurationTarget.APPLICATION).then(() => {
				const saved = read();
				if (JSON.stringify([saved.background, saved.accent, saved.components]) === JSON.stringify([desired.background, desired.accent, desired.components])) { load(); renderForm(); }
				update();
			});
		}, 'forge-settings-button forge-theme-apply');
		const reload = this.button(actions, 'Reload saved theme', () => { if (!this.writing) { load(); renderForm(); update(); } });
		const align = this.button(actions, 'Match saved workspace', () => {
			if (!this.writing) { void this.alignEditorBase().catch(error => this.notifications.error(String(error))); }
		});
		this.refreshers.push(() => { align.disabled = this.writing || this.recommendedContentLight() === undefined; });
		const library = this.element('details', 'forge-background-library', studio) as HTMLDetailsElement;
		library.open = true;
		this.element('summary', '', library, 'Background presets (30)');
		this.element('p', 'forge-settings-muted', library, 'Choose a preset, preview it, then Apply theme. Your syntax mode and manual accent are preserved. Match background selects a light or dark editor base when needed. Follow editor theme keeps the existing polarity. Disable active photo artwork to use these backgrounds.');
		const filters = this.element('div', 'forge-settings-segments', library);
		filters.setAttribute('role', 'group'); filters.setAttribute('aria-label', 'Background preset type');
		const gallerySearch = this.element('input', 'forge-settings-control forge-studio-filter', library) as HTMLInputElement;
		gallerySearch.type = 'search'; gallerySearch.placeholder = 'Find a background preset'; gallerySearch.setAttribute('aria-label', 'Filter background presets');
		const cards = this.element('div', 'forge-background-cards', library);
		let filter: 'solid' | 'gradient' = mode === 'solid' ? 'solid' : 'gradient';
		const cardButtons: { preset: typeof forgeBackgroundPresets[number]; button: HTMLButtonElement }[] = [];
		const syncCards = () => {
			const current = readBackground();
			for (const { preset, button } of cardButtons) {
				button.setAttribute('aria-pressed', String(JSON.stringify(current) === JSON.stringify(preset.background)));
			}
		};
		const renderCards = () => {
			cards.replaceChildren(); cardButtons.length = 0;
			solidFilter.setAttribute('aria-pressed', String(filter === 'solid'));
			gradientFilter.setAttribute('aria-pressed', String(filter === 'gradient'));
			for (const preset of forgeBackgroundPresets.filter(p => p.background.kind === filter && p.name.toLowerCase().includes(gallerySearch.value.trim().toLowerCase()))) {
				const b = preset.background;
				const card = this.button(cards, '', () => {
					mode = b.kind;
					if (b.kind === 'solid') { solid = b.color; }
					else { angle = b.angle; stops = b.stops.map(stop => ({ ...stop })); }
					renderForm(); changed(); syncCards();
				}, 'forge-background-card');
				card.setAttribute('aria-label', `Preview ${preset.name} background`);
				const swatch = this.element('span', 'forge-background-swatch', card);
				swatch.setAttribute('aria-hidden', 'true');
				swatch.style.background = b.kind === 'solid' ? b.color : `linear-gradient(${b.angle}deg, ${b.stops.map(stop => `${stop.color} ${stop.offset}%`).join(', ')})`;
				this.element('span', '', card, preset.name);
				cardButtons.push({ preset, button: card });
			}
			syncCards();
		};
		gallerySearch.addEventListener('input', () => renderCards());
		const solidFilter = this.button(filters, 'Solid (15)', () => { filter = 'solid'; renderCards(); }, 'forge-settings-segment');
		const gradientFilter = this.button(filters, 'Gradient (15)', () => { filter = 'gradient'; renderCards(); }, 'forge-settings-segment');
		studio.insertBefore(actions, form);
		studio.insertBefore(status, form);
		studio.insertBefore(library, form);
		renderCards();
		this.refreshers.push(syncCards);
		form.addEventListener('input', syncCards);
		form.addEventListener('change', syncCards);
		reload.addEventListener('click', syncCards);
		this.element('p', 'forge-settings-muted', studio, 'The preview shows the proposed matching surfaces; explicit colour overrides may differ. Applying uses Forge’s existing colour and syntax engine. Leaving this category discards unapplied edits.');
		this.refreshers.push(() => {
			if (!dirty && fingerprint() !== baseline) { load(); renderForm(); }
			update();
		});
		renderForm(); update();
	}

	private more(parent: HTMLElement, category: Category): void {
		this.button(parent, category.id === 'advanced' ? 'Open all settings (original editor)' : 'Advanced options', () => {
			if (['appearance', 'theme', 'syntax'].includes(category.id)) {
				void this.preferences.openApplicationSettings({ query: category.query, jsonEditor: false });
			} else {
				void this.preferences.openUserSettings({ query: category.query, jsonEditor: false });
			}
		});
	}

	private renderCategory(category: Category, parent: HTMLElement): void {
		const page = this.element('section', 'forge-settings-section', parent);
		const header = this.element('header', 'forge-settings-page-header', page);
		this.element('div', 'forge-settings-page-eyebrow', header, 'Forge preferences');
		this.element('h2', '', header, category.label);
		this.element('p', 'forge-settings-muted', header, category.description);
		const section = this.element('div', 'forge-settings-body', page);
		switch (category.id) {
			case 'general':
				this.settingSelect(section, 'On startup', 'Choose what opens when there is no restored editor.', 'workbench.startupEditor', [['welcomePage', 'Welcome'], ['welcomePageInEmptyWorkbench', 'Welcome in empty windows'], ['none', 'Empty workspace'], ['readme', 'Project README'], ['newUntitledFile', 'New file'], ['terminal', 'Terminal']]);
				this.settingSelect(section, 'Auto save', 'Choose when changed files are saved automatically.', 'files.autoSave', [['off', 'Off'], ['afterDelay', 'After a delay'], ['onFocusChange', 'When leaving a file'], ['onWindowChange', 'When leaving the window']]);
				this.number(section, 'Auto save delay', 'Milliseconds before auto save when After a delay is selected.', 'files.autoSaveDelay', 0, 60000);
				this.toggle(section, 'Preview files', 'Single-clicking a file can reuse the preview tab.', 'workbench.editor.enablePreview');
				this.commandButton(section, 'Keyboard shortcuts', 'workbench.action.openGlobalKeybindings');
				break;
			case 'appearance':
				this.appearance(section);
				this.settingSelect(section, 'Visible editor tabs', 'Choose how many open file tabs appear.', 'workbench.editor.showTabs', [['multiple', 'All tabs'], ['single', 'Active tab'], ['none', 'Hide tabs']]);
				this.toggle(section, 'Navigation arrows', 'Show back and forward controls in the title bar.', 'workbench.navigationControl.enabled');
				this.toggle(section, localize('forgeSettings.navigationLabels', "Workspace navigation labels"), localize('forgeSettings.navigationLabelsDescription', "Use the workspace list with symbols and labels, or a compact row of symbols."), ForgeSettings.WorkspaceNavigationLabels, ConfigurationTarget.APPLICATION);
				break;
			case 'theme':
				this.savedThemeLibrary(section);
				this.backgroundStudio(section);
				this.select(section, 'Palette appearance', 'Match the background brightness, follow the editor theme, or force a light, dark or OLED palette. Switching polarity selects a matching built-in editor colour theme.', [['recommended', 'Match background'], ['auto', 'Follow editor theme'], ['light', 'Light'], ['dark', 'Dark'], ['oled', 'OLED']],
					() => this.config.getValue<{ appearance?: string }>(ForgeSettings.Theme)?.appearance ?? 'recommended', value => this.appObject('appearance', ForgeSettings.Theme, value === 'recommended' ? undefined : value), ForgeSettings.Theme);
				this.segments(section, 'Control colours', 'Coordinate inputs, menus, lists, badges and extension buttons with the theme. Explicit colour customizations are preserved.', [['match', 'Match theme'], ['original', 'Original']],
					() => this.config.getValue<{ matchControls?: boolean }>(ForgeSettings.Theme)?.matchControls === false ? 'original' : 'match',
					value => this.appObject('matchControls', ForgeSettings.Theme, value === 'original' ? false : undefined), ForgeSettings.Theme);
				this.segments(section, 'Editor and terminal colours', 'Use a matching, opaque content background or keep the original editor theme. Contrast and manual colour overrides take priority.', [['match', 'Match theme'], ['original', 'Original']],
					() => this.config.getValue<{ matchContent?: boolean }>(ForgeSettings.Theme)?.matchContent === false ? 'original' : 'match',
					value => this.appObject('matchContent', ForgeSettings.Theme, value === 'original' ? false : undefined), ForgeSettings.Theme);
				break;
			case 'syntax': this.syntaxStudio(section); break;
			case 'accessibility':
				this.settingSelect(section, 'Reduce motion', 'Follow your system preference or reduce animations.', 'workbench.reduceMotion', [['auto', 'System'], ['on', 'On'], ['off', 'Off']]);
				this.number(section, 'Editor font size', 'Size of code text in pixels.', 'editor.fontSize');
				this.number(section, 'Terminal font size', 'Size of terminal text in pixels.', 'terminal.integrated.fontSize');
				this.number(section, 'Project tree indentation', 'Horizontal spacing per nested folder.', 'workbench.tree.indent', 4, 40);
				// Forge Accessibility Studio V2
				this.element('h3', '', section, 'Interface typography');
				this.element('p', 'forge-settings-muted', section, 'Change each area independently. Default restores the theme typography. Sizes are limited to protect compact rows. Use window zoom for larger controls, or resize the sidebar for long names.');
				this.settingSelect(section, 'Project filenames size', 'Independent text size in Forge interface modes.', 'forge.accessibility.fileSize', [['default', 'Default'], ['10', '10 px'], ['11', '11 px'], ['12', '12 px'], ['13', '13 px'], ['14', '14 px'], ['15', '15 px'], ['16', '16 px'], ['17', '17 px'], ['18', '18 px']], ConfigurationTarget.APPLICATION);
				this.settingSelect(section, 'Project filenames weight', 'Independent text weight.', 'forge.accessibility.fileWeight', [['default', 'Default'], ['400', 'Regular'], ['500', 'Medium'], ['600', 'Semibold'], ['700', 'Bold']], ConfigurationTarget.APPLICATION);
				this.settingSelect(section, 'Project folders size', 'Independent text size in Forge interface modes.', 'forge.accessibility.folderSize', [['default', 'Default'], ['10', '10 px'], ['11', '11 px'], ['12', '12 px'], ['13', '13 px'], ['14', '14 px'], ['15', '15 px'], ['16', '16 px'], ['17', '17 px'], ['18', '18 px']], ConfigurationTarget.APPLICATION);
				this.settingSelect(section, 'Project folders weight', 'Independent text weight.', 'forge.accessibility.folderWeight', [['default', 'Default'], ['400', 'Regular'], ['500', 'Medium'], ['600', 'Semibold'], ['700', 'Bold']], ConfigurationTarget.APPLICATION);
				this.settingSelect(section, 'Document tabs size', 'Independent text size in Forge interface modes.', 'forge.accessibility.tabsSize', [['default', 'Default'], ['10', '10 px'], ['11', '11 px'], ['12', '12 px'], ['13', '13 px'], ['14', '14 px'], ['15', '15 px'], ['16', '16 px'], ['17', '17 px'], ['18', '18 px']], ConfigurationTarget.APPLICATION);
				this.settingSelect(section, 'Document tabs weight', 'Independent text weight.', 'forge.accessibility.tabsWeight', [['default', 'Default'], ['400', 'Regular'], ['500', 'Medium'], ['600', 'Semibold'], ['700', 'Bold']], ConfigurationTarget.APPLICATION);
				this.settingSelect(section, 'Toolbar labels size', 'Independent text size in Forge interface modes.', 'forge.accessibility.toolbarSize', [['default', 'Default'], ['10', '10 px'], ['11', '11 px'], ['12', '12 px'], ['13', '13 px'], ['14', '14 px'], ['15', '15 px'], ['16', '16 px'], ['17', '17 px'], ['18', '18 px']], ConfigurationTarget.APPLICATION);
				this.settingSelect(section, 'Toolbar labels weight', 'Independent text weight.', 'forge.accessibility.toolbarWeight', [['default', 'Default'], ['400', 'Regular'], ['500', 'Medium'], ['600', 'Semibold'], ['700', 'Bold']], ConfigurationTarget.APPLICATION);
				this.settingSelect(section, 'Console navigation size', 'Independent text size in Forge interface modes.', 'forge.accessibility.consoleSize', [['default', 'Default'], ['10', '10 px'], ['11', '11 px'], ['12', '12 px'], ['13', '13 px'], ['14', '14 px'], ['15', '15 px'], ['16', '16 px'], ['17', '17 px'], ['18', '18 px']], ConfigurationTarget.APPLICATION);
				this.settingSelect(section, 'Console navigation weight', 'Independent text weight.', 'forge.accessibility.consoleWeight', [['default', 'Default'], ['400', 'Regular'], ['500', 'Medium'], ['600', 'Semibold'], ['700', 'Bold']], ConfigurationTarget.APPLICATION);
				this.settingSelect(section, 'Status bar size', 'Independent text size in Forge interface modes.', 'forge.accessibility.statusSize', [['default', 'Default'], ['10', '10 px'], ['11', '11 px'], ['12', '12 px'], ['13', '13 px'], ['14', '14 px'], ['15', '15 px'], ['16', '16 px']], ConfigurationTarget.APPLICATION);
				this.settingSelect(section, 'Status bar weight', 'Independent text weight.', 'forge.accessibility.statusWeight', [['default', 'Default'], ['400', 'Regular'], ['500', 'Medium'], ['600', 'Semibold'], ['700', 'Bold']], ConfigurationTarget.APPLICATION);
				this.settingSelect(section, 'Command Centre size', 'Independent text size in Forge interface modes.', 'forge.accessibility.commandSize', [['default', 'Default'], ['10', '10 px'], ['11', '11 px'], ['12', '12 px'], ['13', '13 px'], ['14', '14 px'], ['15', '15 px'], ['16', '16 px'], ['17', '17 px'], ['18', '18 px']], ConfigurationTarget.APPLICATION);
				this.settingSelect(section, 'Command Centre weight', 'Independent text weight.', 'forge.accessibility.commandWeight', [['default', 'Default'], ['400', 'Regular'], ['500', 'Medium'], ['600', 'Semibold'], ['700', 'Bold']], ConfigurationTarget.APPLICATION);
				this.settingSelect(section, 'Settings text size', 'Independent text size in Forge interface modes.', 'forge.accessibility.settingsSize', [['default', 'Default'], ['10', '10 px'], ['11', '11 px'], ['12', '12 px'], ['13', '13 px'], ['14', '14 px'], ['15', '15 px'], ['16', '16 px'], ['17', '17 px'], ['18', '18 px'], ['19', '19 px'], ['20', '20 px'], ['21', '21 px'], ['22', '22 px']], ConfigurationTarget.APPLICATION);
				this.settingSelect(section, 'Settings text weight', 'Independent text weight.', 'forge.accessibility.settingsWeight', [['default', 'Default'], ['400', 'Regular'], ['500', 'Medium'], ['600', 'Semibold'], ['700', 'Bold']], ConfigurationTarget.APPLICATION);
				this.element('h3', '', section, 'Reading and navigation');
				this.settingSelect(section, 'Screen reader support', 'Use automatic detection or explicitly enable screen reader optimisations.', 'editor.accessibilitySupport', [['auto', 'Automatic'], ['on', 'On'], ['off', 'Off']]);
				this.settingSelect(section, 'Reduce transparency', 'Keep surfaces opaque when transparency makes text harder to read.', 'workbench.reduceTransparency', [['auto', 'System'], ['on', 'On'], ['off', 'Off']]);
				break;
			case 'editor':
				this.number(section, 'Editor font size', 'Size of code text in pixels.', 'editor.fontSize');
				this.settingSelect(section, 'Code font', 'Select an installed monospaced font. Reset to restore the platform default.', 'editor.fontFamily', [['Menlo, Monaco, monospace', 'Menlo'], ['Monaco, monospace', 'Monaco'], ['SF Mono, Menlo, monospace', 'SF Mono (if installed)'], ['JetBrains Mono, Menlo, monospace', 'JetBrains Mono (if installed)'], ['Fira Code, Menlo, monospace', 'Fira Code (if installed)'], ['monospace', 'System monospace']]);
				this.settingSelect(section, 'Font weight', 'Set the weight of code text independently of the interface.', 'editor.fontWeight', [['normal', 'Regular'], ['500', 'Medium'], ['600', 'Semibold'], ['bold', 'Bold']]);
				this.number(section, 'Line height', '0 uses automatic spacing; otherwise set the line height in pixels.', 'editor.lineHeight', 0, 150);
				this.number(section, 'Letter spacing', 'Adjust the space between characters in pixels.', 'editor.letterSpacing', -2, 10, 0.1);
				this.settingSelect(section, 'Cursor shape', 'Choose a visible caret for editing.', 'editor.cursorStyle', [['line', 'Line'], ['line-thin', 'Thin line'], ['block', 'Block'], ['block-outline', 'Outlined block'], ['underline', 'Underline'], ['underline-thin', 'Thin underline']]);
				this.settingSelect(section, 'Cursor animation', 'Choose a blinking caret or a steady caret.', 'editor.cursorBlinking', [['blink', 'Blink'], ['solid', 'Steady'], ['smooth', 'Smooth'], ['phase', 'Phase'], ['expand', 'Expand']]);
				this.number(section, 'Cursor width', 'Width in pixels for the line cursor. 0 uses the default.', 'editor.cursorWidth', 0, 12);
				this.toggle(section, 'Indentation guides', 'Show the nesting structure of your code.', 'editor.guides.indentation');
				this.toggle(section, 'Highlight active indentation', 'Emphasise the current indentation level.', 'editor.guides.highlightActiveIndentation');
				this.toggle(section, 'Sticky code header', 'Keep the surrounding function or class visible while scrolling.', 'editor.stickyScroll.enabled');
				this.settingSelect(section, 'Current line highlight', 'Choose where the current line is highlighted.', 'editor.renderLineHighlight', [['none', 'Off'], ['gutter', 'Line numbers'], ['line', 'Code'], ['all', 'Both']]);
				this.settingSelect(section, 'Vertical scrollbar', 'Show the scrollbar automatically or keep it visible.', 'editor.scrollbar.vertical', [['auto', 'Automatic'], ['visible', 'Always visible'], ['hidden', 'Hidden']]);
				this.element('h3', '', section, 'Code overview');
				this.toggle(section, 'Minimap', 'Show a miniature overview of the current file.', 'editor.minimap.enabled');
				this.settingSelect(section, 'Minimap size', 'Fit the overview to the editor or keep a fixed-scale view.', 'editor.minimap.size', [['proportional', 'Proportional'], ['fill', 'Fill'], ['fit', 'Fit']]);
				this.settingSelect(section, 'Minimap slider', 'Choose when the overview position indicator appears.', 'editor.minimap.showSlider', [['mouseover', 'On hover'], ['always', 'Always']]);
				this.number(section, 'Minimap scale', 'Scale of the miniature overview, independent of code font size.', 'editor.minimap.scale', 1, 3);
				this.toggle(section, 'Minimap characters', 'Show miniature characters instead of colour blocks.', 'editor.minimap.renderCharacters');
				this.element('h3', '', section, 'Code assistance');
				this.number(section, 'Suggestion font size', '0 follows the code font. Set a separate size for autocomplete results.', 'editor.suggestFontSize', 0, 100);
				this.number(section, 'Suggestion line height', '0 uses the editor default. Larger values increase suggestion row spacing.', 'editor.suggestLineHeight', 0, 150);
				this.toggle(section, 'Suggestion status bar', 'Show the available keyboard actions in autocomplete.', 'editor.suggest.showStatusBar');
				this.toggle(section, 'Selection matches', 'Highlight other occurrences of selected text.', 'editor.selectionHighlight');
				this.settingSelect(section, 'Whitespace markers', 'Choose when spaces and tabs are visible.', 'editor.renderWhitespace', [['none', 'Never'], ['boundary', 'Boundary'], ['selection', 'Selection'], ['trailing', 'Trailing'], ['all', 'Always']]);
				this.toggle(section, 'Find panel extra space', 'Reserve room above code when the Find panel is open.', 'editor.find.addExtraSpaceOnTop');
				this.element('h3', '', section, 'Editing behaviour');
				this.toggle(section, 'Breadcrumbs', 'Show the file and symbol path.', 'breadcrumbs.enabled');
				this.settingSelect(section, 'Word wrap', 'Wrap long lines instead of scrolling horizontally.', 'editor.wordWrap', [['off', 'Off'], ['on', 'On'], ['wordWrapColumn', 'At column'], ['bounded', 'Bounded']]);
				this.number(section, 'Tab size', 'Number of spaces represented by one tab.', 'editor.tabSize', 1, 16);
				this.toggle(section, 'Insert spaces', 'Insert spaces when pressing Tab.', 'editor.insertSpaces');
				this.toggle(section, 'Detect indentation', 'Follow indentation already used in the file.', 'editor.detectIndentation');
				this.toggle(section, 'Format on save', 'Run the configured formatter when saving.', 'editor.formatOnSave');
				this.settingSelect(section, 'Line numbers', 'Choose how line numbers appear in the gutter.', 'editor.lineNumbers', [['on', 'On'], ['off', 'Off'], ['relative', 'Relative'], ['interval', 'Intervals']]);
				break;
			case 'terminal':
				this.number(section, 'Terminal font size', 'Size of terminal text in pixels.', 'terminal.integrated.fontSize');
				this.settingSelect(section, 'Terminal font', 'Choose an installed monospaced font independently of the editor.', 'terminal.integrated.fontFamily', [['Menlo, Monaco, monospace', 'Menlo'], ['Monaco, monospace', 'Monaco'], ['SF Mono, Menlo, monospace', 'SF Mono (if installed)'], ['JetBrains Mono, Menlo, monospace', 'JetBrains Mono (if installed)'], ['monospace', 'System monospace']]);
				this.settingSelect(section, 'Terminal font weight', 'Weight of ordinary terminal text.', 'terminal.integrated.fontWeight', [['normal', 'Regular'], ['500', 'Medium'], ['600', 'Semibold'], ['bold', 'Bold']]);
				this.number(section, 'Line spacing', 'Line height as a multiple of the font size.', 'terminal.integrated.lineHeight', 1, 2, 0.1);
				this.number(section, 'Letter spacing', 'Extra pixels between terminal characters.', 'terminal.integrated.letterSpacing', 0, 5, 1);
				this.number(section, 'Minimum text contrast', 'Keep terminal text readable using the existing terminal contrast engine.', 'terminal.integrated.minimumContrastRatio', 1, 21, 0.5);
				this.settingSelect(section, 'Cursor shape', 'Choose the shape of the terminal cursor.', 'terminal.integrated.cursorStyle', [['block', 'Block'], ['line', 'Line'], ['underline', 'Underline']]);
				this.toggle(section, 'Blinking cursor', 'Animate the terminal cursor.', 'terminal.integrated.cursorBlinking');
				this.number(section, 'Scrollback', 'Lines of terminal history to keep. Larger values use more memory.', 'terminal.integrated.scrollback', 0, 100000);
				this.commandButton(section, 'Choose default shell', 'workbench.action.terminal.selectDefaultShell');
				break;
			case 'git':
				this.select(section, 'Automatic fetch', 'Retrieve remote changes without merging them into your working branch.', [['false', 'Off'], ['true', 'Current remote'], ['all', 'All remotes']],
					() => String(this.config.getValue('git.autofetch')), value => { void this.write('git.autofetch', value === 'all' ? 'all' : value === 'true', ConfigurationTarget.USER_LOCAL); }, 'git.autofetch');
				this.resetSetting(section.lastElementChild as HTMLElement, 'git.autofetch', ConfigurationTarget.USER_LOCAL);
				this.toggle(section, 'Confirm synchronisation', 'Ask before synchronising with a remote repository.', 'git.confirmSync');
				this.toggle(section, 'Prune on fetch', 'Remove remote-tracking references that no longer exist on the remote.', 'git.pruneOnFetch');
				this.toggle(section, 'Git decorations', 'Show modified and untracked files in the Explorer.', 'git.decorations.enabled');
				this.commandButton(section, 'Open Source Control', 'workbench.view.scm');
				break;
			case 'extensions':
				this.commandButton(section, 'Browse and manage extensions', 'workbench.view.extensions');
				this.element('p', 'forge-settings-muted', section, 'The existing extension manager remains available. Forge marketplace visual redesign is a separate step.');
				this.toggle(section, 'Ignore recommendations', 'Suppress extension recommendation notifications.', 'extensions.ignoreRecommendations');
				break;
			case 'privacy':
				this.settingSelect(section, 'Diagnostics and telemetry', 'Choose product telemetry. Some third-party extensions may have their own rules. Restart for crash reporting changes.', 'telemetry.telemetryLevel', [['off', 'Off'], ['crash', 'Crash reports'], ['error', 'Errors and crashes'], ['all', 'Usage and diagnostics']], ConfigurationTarget.APPLICATION);
				this.commandButton(section, 'Manage workspace trust', 'workbench.trust.manage');
				this.element('p', 'forge-settings-muted', section, 'Keep workspace trust enabled. Review unfamiliar projects before allowing their code or tasks to run.');
				break;
			case 'performance':
				this.settingSelect(section, 'Reduce transparency', 'Use solid surfaces to reduce visual effects.', 'workbench.reduceTransparency', [['auto', 'System'], ['on', 'On'], ['off', 'Off']]);
				this.toggle(section, 'Minimap', 'Disable the miniature file overview if you prefer.', 'editor.minimap.enabled');
				this.settingSelect(section, 'Reduce motion', 'Reduce decorative animations.', 'workbench.reduceMotion', [['auto', 'System'], ['on', 'On'], ['off', 'Off']]);
				this.toggle(section, 'Panel shadows', 'Show decorative shadows around workspace panels.', 'workbench.shadows');
				this.element('p', 'forge-settings-muted', section, 'These are existing visual preferences, not measured battery or memory improvements.');
				break;
			case 'advanced':
				this.button(section, 'Open User Settings JSON', () => { void this.preferences.openUserSettings({ jsonEditor: true }); });
				this.button(section, 'Keyboard shortcuts', () => { void this.preferences.openGlobalKeybindingSettings(false); });
				break;
		}
		this.more(section, category);
	}

	private renderContent(): void {
		this.refreshers = [];
		this.content.replaceChildren();
		const query = this.search.value.trim().toLowerCase();
		const searchable: Record<string, string> = {
			general: 'startup welcome auto save delay preview files keyboard shortcuts', git: 'git github fetch prune confirm sync source control repository decorations', extensions: 'extensions marketplace recommendations installed', privacy: 'privacy security telemetry diagnostics crash reports trust',
			appearance: 'glass minimal oled classic style density compact pills tabs palette light dark follow theme navigation arrows', theme: 'palette colour color gradient photo dark light saved themes library import export rename duplicate', syntax: 'code automatic preset aurora ember custom',
			accessibility: 'font size weight typography sidebar project folder files tabs toolbar console status command centre settings screen reader text terminal editor reduce motion animations', editor: 'font family font size weight line height letter spacing cursor animation caret guides sticky scroll scrollbar current line highlight minimap breadcrumbs tabs word wrap indentation spaces format save line numbers', terminal: 'font size shell cursor blinking scrollback history', performance: 'transparency minimap effects motion shadows', advanced: 'json keyboard shortcuts all settings',
		};
		const matching = query ? categories.filter(c => query.split(/\s+/).every(word => `${c.label} ${c.description} ${searchable[c.id] ?? ''}`.toLowerCase().includes(word))) : categories.filter(c => c.id === this.selected);
		if (query) { this.element('h1', '', this.content, 'Search results'); }
		if (matching.length === 0) { this.element('p', 'forge-settings-muted', this.content, 'No matching curated settings.'); }
		for (const category of matching) { this.renderCategory(category, this.content); }
		if (query) { this.button(this.content, 'Search all settings', () => { void this.preferences.openUserSettings({ query: this.search.value, jsonEditor: false }); }); }
		this.content.scrollTop = 0;
		this.refresh();
	}

	override layout(dimension: Dimension): void {
		if (this.root) {
			this.root.style.width = `${dimension.width}px`;
			this.root.style.height = `${dimension.height}px`;
			this.root.classList.toggle('forge-settings-narrow', dimension.width < 640);
		}
	}

	override focus(): void { super.focus(); this.search?.focus(); }
}

Registry.as<IEditorFactoryRegistry>(EditorExtensions.EditorFactory).registerEditorSerializer(ForgeSettingsInput.ID, ForgeSettingsSerializer);
Registry.as<IEditorPaneRegistry>(EditorExtensions.EditorPane).registerEditorPane(
	EditorPaneDescriptor.create(ForgeSettingsEditor, ForgeSettingsEditor.ID, localize('forgeSettings.editor', 'Forge Settings')),
	[new SyncDescriptor(ForgeSettingsInput)]
);

registerAction2(class extends Action2 {
	constructor() {
		super({ id: 'forge.action.openSettings', title: localize2('forgeSettings.open', 'Forge Settings'), f1: true,
			menu: { id: MenuId.GlobalActivity, group: '2_configuration', order: 0 } });
	}
	override async run(accessor: ServicesAccessor): Promise<void> {
		await accessor.get(IEditorService).openEditor(new ForgeSettingsInput(), { pinned: true });
	}
});

// Forge Editor and Density V2
