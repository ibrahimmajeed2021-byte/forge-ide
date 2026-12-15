/*---------------------------------------------------------------------------------------------
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import './media/forgeSettings.css';
import { Dimension } from '../../../../base/browser/dom.js';
import { localize, localize2 } from '../../../../nls.js';
import { Action2, MenuId, registerAction2 } from '../../../../platform/actions/common/actions.js';
import { ICommandService } from '../../../../platform/commands/common/commands.js';
import { Extensions as ConfigurationExtensions, IConfigurationRegistry } from '../../../../platform/configuration/common/configurationRegistry.js';
import { ConfigurationTarget, IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { SyncDescriptor } from '../../../../platform/instantiation/common/descriptors.js';
import { ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { INotificationService } from '../../../../platform/notification/common/notification.js';
import { Registry } from '../../../../platform/registry/common/platform.js';
import { IStorageService } from '../../../../platform/storage/common/storage.js';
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

type Option = readonly [string, string];
type Category = { id: string; label: string; description: string; query: string };
const categories: readonly Category[] = [
	{ id: 'general', label: 'General', description: 'Startup and everyday workspace preferences.', query: 'workbench.startupEditor' },
	{ id: 'appearance', label: 'Appearance', description: 'Make Forge feel like your own editor.', query: '@id:forge.appearance.interfaceStyle' },
	{ id: 'theme', label: 'Theme Studio', description: 'Interface palette, gradients and density.', query: '@id:forge.appearance.theme' },
	{ id: 'syntax', label: 'Syntax Studio', description: 'Choose how code colours are generated.', query: '@id:forge.appearance.syntax' },
	{ id: 'accessibility', label: 'Accessibility', description: 'Make the workspace easier to see and navigate.', query: 'accessibility' },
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
	private selected = 'appearance';
	private refreshers: (() => void)[] = [];
	private writing = false;
	private restoreSidebar = false;
	private focusButton!: HTMLButtonElement;

	constructor(
		group: IEditorGroup,
		@ITelemetryService telemetry: ITelemetryService,
		@IThemeService theme: IThemeService,
		@IStorageService storage: IStorageService,
		@IConfigurationService private readonly config: IConfigurationService,
		@IPreferencesService private readonly preferences: IPreferencesService,
		@INotificationService private readonly notifications: INotificationService,
		@IWorkbenchLayoutService private readonly layoutService: IWorkbenchLayoutService,
		@ICommandService private readonly commands: ICommandService,
	) {
		super(ForgeSettingsEditor.ID, group, telemetry, theme, storage);
		this._register(config.onDidChangeConfiguration(() => this.refresh()));
		this._register(layoutService.onDidChangePartVisibility(() => {
			if (this.restoreSidebar && this.layoutService.isVisible(Parts.SIDEBAR_PART)) { this.restoreSidebar = false; }
			this.updateFocusButton();
		}));
	}

	protected createEditor(parent: HTMLElement): void {
		this.root = parent.ownerDocument.createElement('div');
		this.root.className = 'forge-settings-centre';
		parent.appendChild(this.root);
		const side = this.element('aside', 'forge-settings-sidebar', this.root);
		this.element('h1', '', side, 'Forge Settings');
		this.element('p', 'forge-settings-muted', side, 'Personalise your workspace');
		this.focusButton = this.button(side, 'Focus settings', () => this.toggleFocus(), 'forge-settings-focus');
		this.updateFocusButton();
		this.search = this.element('input', 'forge-settings-search', side) as HTMLInputElement;
		this.search.type = 'search';
		this.search.placeholder = 'Search settings';
		this.search.setAttribute('aria-label', 'Search Forge settings');
		this.search.addEventListener('input', () => this.renderContent());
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

	private renderNavigation(): void {
		this.navigation.replaceChildren();
		for (const category of categories) {
			const button = this.button(this.navigation, category.label, () => {
				this.selected = category.id;
				this.search.value = '';
				for (const item of this.navigation.querySelectorAll('button')) {
					item.setAttribute('aria-current', item === button ? 'page' : 'false');
				}
				this.renderContent();
			}, 'forge-settings-nav-item');
			const icons: Record<string, string> = {
				general: 'settings-gear', appearance: 'color-mode', theme: 'symbol-color', syntax: 'code',
				accessibility: 'eye', editor: 'file-code', terminal: 'terminal', git: 'source-control',
				extensions: 'extensions', performance: 'dashboard', privacy: 'shield', advanced: 'gear',
			};
			const icon = button.ownerDocument.createElement('span');
			icon.className = `codicon codicon-${icons[category.id] ?? 'settings-gear'} forge-settings-category-icon`;
			icon.setAttribute('aria-hidden', 'true');
			button.prepend(icon);
			button.setAttribute('aria-current', category.id === this.selected ? 'page' : 'false');
		}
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
		const note = this.element('p', 'forge-settings-status', row.querySelector('.forge-settings-row-label') as HTMLElement);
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

	private async write(key: string, value: unknown, target: ConfigurationTarget): Promise<void> {
		if (this.writing || this.settingStatus(key)) { return; }
		this.writing = true;
		this.refresh();
		try {
			await this.config.updateValue(key, value, target);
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

	private toggle(parent: HTMLElement, title: string, description: string, key: string): void {
		const row = this.row(parent, title, description);
		const control = this.element('input', 'forge-settings-toggle', row) as HTMLInputElement;
		control.type = 'checkbox';
		control.setAttribute('aria-label', title);
		const note = this.settingNote(row);
		control.addEventListener('change', () => { void this.write(key, control.checked, ConfigurationTarget.USER_LOCAL); });
		this.refreshers.push(() => {
			control.checked = this.config.getValue<boolean>(key) === true;
			this.applyControlState(control, key, note);
		});
		this.resetSetting(row, key, ConfigurationTarget.USER_LOCAL);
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
		this.segments(parent, 'Layout density', 'Keep controls compact or use the standard layout.', [['default', 'Comfortable'], ['compact', 'Compact']],
			() => this.config.getValue<{ density?: string }>(ForgeSettings.Theme)?.density ?? 'default',
			value => this.appObject('density', ForgeSettings.Theme, value), ForgeSettings.Theme);
		this.segments(parent, 'Workspace palette', 'Follow the selected style or active editor theme, or choose a light or dark interface palette.',
			[['recommended', 'Recommended'], ['auto', 'Follow theme'], ['light', 'Light'], ['dark', 'Dark'], ['oled', 'OLED']],
			() => this.config.getValue<{ appearance?: string }>(ForgeSettings.Theme)?.appearance ?? 'recommended',
			value => this.appObject('appearance', ForgeSettings.Theme, value === 'recommended' ? undefined : value), ForgeSettings.Theme);
		this.element('p', 'forge-settings-muted', parent, 'The palette changes Forge workspace colours. The active code editor theme is independent.');
		this.button(parent, 'Reset palette preference', () => this.appObject('appearance', ForgeSettings.Theme, undefined));
		this.button(parent, 'Reset density', () => this.appObject('density', ForgeSettings.Theme, undefined));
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
		const section = this.element('section', 'forge-settings-section', parent);
		this.element('h2', '', section, category.label);
		this.element('p', 'forge-settings-muted', section, category.description);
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
				break;
			case 'theme':
				this.select(section, 'Palette appearance', 'Follow the active colour theme or choose a base palette.', [['recommended', 'Style recommendation'], ['auto', 'Follow theme'], ['light', 'Light'], ['dark', 'Dark'], ['oled', 'OLED']],
					() => this.config.getValue<{ appearance?: string }>(ForgeSettings.Theme)?.appearance ?? 'recommended', value => this.appObject('appearance', ForgeSettings.Theme, value === 'recommended' ? undefined : value), ForgeSettings.Theme);
				this.element('p', 'forge-settings-muted', section, 'Full gradient, photo and colour editing arrives in Theme Studio v0.5.');
				break;
			case 'syntax':
				this.select(section, 'Syntax colour mode', 'Automatically match the interface, use a preset, or keep the editor theme.', [['automatic', 'Automatic'], ['theme', 'Editor theme'], ['preset', 'Preset'], ['custom', 'Custom']],
					() => this.config.getValue<{ mode?: string }>(ForgeSettings.Syntax)?.mode ?? 'automatic', value => this.appObject('mode', ForgeSettings.Syntax, value), ForgeSettings.Syntax);
				this.select(section, 'Syntax preset', 'Used when Preset mode is selected.', [['aurora', 'Aurora'], ['ember', 'Ember']],
					() => this.config.getValue<{ preset?: string }>(ForgeSettings.Syntax)?.preset ?? 'aurora', value => this.appObject('preset', ForgeSettings.Syntax, value), ForgeSettings.Syntax);
				break;
			case 'accessibility':
				this.settingSelect(section, 'Reduce motion', 'Follow your system preference or reduce animations.', 'workbench.reduceMotion', [['auto', 'System'], ['on', 'On'], ['off', 'Off']]);
				this.number(section, 'Editor font size', 'Size of code text in pixels.', 'editor.fontSize');
				this.number(section, 'Terminal font size', 'Size of terminal text in pixels.', 'terminal.integrated.fontSize');
				break;
			case 'editor':
				this.number(section, 'Editor font size', 'Size of code text in pixels.', 'editor.fontSize');
				this.toggle(section, 'Minimap', 'Show a miniature overview of the current file.', 'editor.minimap.enabled');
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
			appearance: 'glass minimal oled classic style density compact pills tabs palette light dark follow theme navigation arrows', theme: 'palette colour color gradient photo dark light', syntax: 'code automatic preset aurora ember custom',
			accessibility: 'font size text terminal editor reduce motion animations', editor: 'font size minimap breadcrumbs tabs word wrap indentation spaces format save line numbers', terminal: 'font size shell cursor blinking scrollback history', performance: 'transparency minimap effects motion shadows', advanced: 'json keyboard shortcuts all settings',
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
