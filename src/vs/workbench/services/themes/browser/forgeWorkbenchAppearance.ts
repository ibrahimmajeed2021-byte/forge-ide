/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { editorBackground, editorForeground, buttonBackground, buttonForeground, buttonHoverBackground } from '../../../../platform/theme/common/colorRegistry.js';
import { ColorThemeData } from '../common/colorThemeData.js';
import { generateForgeControlGroups, readableColor, textContrast } from '../common/forge/forgePalette.js';
import { ForgeThemeState } from '../common/forge/forgeThemeState.js';
import { IColorMap } from '../common/workbenchThemeService.js';
import * as workbenchColors from '../../../common/theme.js';
import { COMMAND_CENTER_ACTIVEBACKGROUND, COMMAND_CENTER_ACTIVEBORDER, COMMAND_CENTER_ACTIVEFOREGROUND, COMMAND_CENTER_BACKGROUND, COMMAND_CENTER_BORDER, COMMAND_CENTER_FOREGROUND, COMMAND_CENTER_INACTIVEBORDER, COMMAND_CENTER_INACTIVEFOREGROUND, MENUBAR_SELECTION_BACKGROUND, MENUBAR_SELECTION_FOREGROUND, STATUS_BAR_BACKGROUND, STATUS_BAR_BORDER, STATUS_BAR_FOREGROUND, STATUS_BAR_INACTIVE_BACKGROUND, STATUS_BAR_ITEM_HOVER_BACKGROUND, STATUS_BAR_ITEM_HOVER_FOREGROUND, STATUS_BAR_NO_FOLDER_BACKGROUND, STATUS_BAR_NO_FOLDER_BORDER, STATUS_BAR_NO_FOLDER_FOREGROUND, TITLE_BAR_ACTIVE_BACKGROUND, TITLE_BAR_ACTIVE_FOREGROUND, TITLE_BAR_BORDER, TITLE_BAR_INACTIVE_BACKGROUND, TITLE_BAR_INACTIVE_FOREGROUND } from '../../../common/theme.js';

type ForgeChrome = NonNullable<ReturnType<ForgeThemeState['getChrome']>>;

const terminalBackground = 'terminal.background';
const terminalForeground = 'terminal.foreground';

/** Only the solid fallbacks participate in the registered workbench colour API. */
export function getForgeWorkbenchColors({ palette }: ForgeChrome): IColorMap {
	const { titleBar, commandCenter, commandHover, statusBar } = palette;
	const statusHover = statusBar.background.mix(statusBar.foreground, 0.12);
	return {
		[TITLE_BAR_ACTIVE_BACKGROUND]: titleBar.background,
		[TITLE_BAR_INACTIVE_BACKGROUND]: titleBar.background,
		[TITLE_BAR_ACTIVE_FOREGROUND]: titleBar.foreground,
		[TITLE_BAR_INACTIVE_FOREGROUND]: titleBar.foreground,
		[TITLE_BAR_BORDER]: titleBar.border,
		[MENUBAR_SELECTION_BACKGROUND]: commandHover.background,
		[MENUBAR_SELECTION_FOREGROUND]: commandHover.foreground,
		[COMMAND_CENTER_BACKGROUND]: commandCenter.background,
		[COMMAND_CENTER_FOREGROUND]: commandCenter.foreground,
		[COMMAND_CENTER_BORDER]: commandCenter.border,
		[COMMAND_CENTER_ACTIVEBACKGROUND]: commandHover.background,
		[COMMAND_CENTER_ACTIVEFOREGROUND]: commandHover.foreground,
		[COMMAND_CENTER_ACTIVEBORDER]: commandCenter.border,
		[COMMAND_CENTER_INACTIVEBORDER]: commandCenter.border,
		[COMMAND_CENTER_INACTIVEFOREGROUND]: commandCenter.foreground,
		[STATUS_BAR_BACKGROUND]: statusBar.background,
		[STATUS_BAR_INACTIVE_BACKGROUND]: statusBar.background,
		[STATUS_BAR_NO_FOLDER_BACKGROUND]: statusBar.background,
		[STATUS_BAR_FOREGROUND]: statusBar.foreground,
		[STATUS_BAR_NO_FOLDER_FOREGROUND]: statusBar.foreground,
		[STATUS_BAR_BORDER]: statusBar.border,
		[STATUS_BAR_NO_FOLDER_BORDER]: statusBar.border,
		[STATUS_BAR_ITEM_HOVER_BACKGROUND]: statusHover,
		[STATUS_BAR_ITEM_HOVER_FOREGROUND]: readableColor(statusBar.foreground, [statusHover]),
	};
}

/** Preserve explicit workbench colour customizations on the newly styled surfaces. */
export function getForgeWorkspaceColors({ palette }: ForgeChrome, theme: ColorThemeData): IColorMap {
	const { background, consoleBackground, header, foreground, border, blackContent } = palette.workspace;
	// Forge visual consistency v0.4.7: coordinated primary actions.
	const actionBackground = palette.commandSelected.background;
	const preferredActionForeground = palette.commandSelected.foreground;
	const actionHover = actionBackground.mix(preferredActionForeground, 0.08);
	const actionForeground = readableColor(preferredActionForeground, [actionBackground, actionHover]);
	const colors: IColorMap = {
		...(palette.matchControls ? { foreground, descriptionForeground: readableColor(foreground.mix(background, 0.24), [background]) } : {}),
		[buttonBackground]: actionBackground,
		[buttonForeground]: actionForeground,
		[buttonHoverBackground]: actionHover,
		[workbenchColors.MODERN_TAB_ACTIVE_BACKGROUND]: palette.commandSelected.background,
		[workbenchColors.MODERN_TAB_ACTIVE_FOREGROUND]: palette.commandSelected.foreground,
		[workbenchColors.MODERN_EDITOR_TAB_INACTIVE_BACKGROUND]: header.mix(foreground, 0.06),

		[workbenchColors.MODERN_UI_SHELL_BACKGROUND]: palette.workspace.blackContent ? background : background.mix(palette.titleBar.background, 0.22),
		[workbenchColors.MODERN_UI_INACTIVE_SHELL_BACKGROUND]: palette.workspace.blackContent ? background : background.mix(palette.titleBar.background, 0.22),
		[workbenchColors.MODERN_SIDE_BAR_BACKGROUND]: background,
		[workbenchColors.MODERN_SIDE_BAR_FOREGROUND]: foreground,
		[workbenchColors.SIDE_BAR_BACKGROUND]: background,
		[workbenchColors.SIDE_BAR_FOREGROUND]: foreground,
		[workbenchColors.SIDE_BAR_BORDER]: border,
		[workbenchColors.SIDE_BAR_TITLE_BACKGROUND]: header,
		[workbenchColors.SIDE_BAR_TITLE_FOREGROUND]: foreground,
		[workbenchColors.SIDE_BAR_SECTION_HEADER_BACKGROUND]: header,
		[workbenchColors.SIDE_BAR_SECTION_HEADER_FOREGROUND]: foreground,
		[workbenchColors.SIDE_BAR_SECTION_HEADER_BORDER]: border,
		[workbenchColors.PANEL_BACKGROUND]: consoleBackground,
		[workbenchColors.PANEL_BORDER]: border,
		[workbenchColors.PANEL_ACTIVE_TITLE_FOREGROUND]: foreground,
		[workbenchColors.PANEL_INACTIVE_TITLE_FOREGROUND]: readableColor(foreground.mix(consoleBackground, 0.25), [consoleBackground]),
		[workbenchColors.PANEL_ACTIVE_TITLE_BORDER]: readableColor(palette.focus, [consoleBackground], 3),
		[workbenchColors.EDITOR_GROUP_HEADER_TABS_BACKGROUND]: header,
		[workbenchColors.EDITOR_GROUP_HEADER_CONNECTED_TABS_BACKGROUND]: header,
		[workbenchColors.EDITOR_GROUP_HEADER_TABS_BORDER]: border,
		[workbenchColors.EDITOR_GROUP_BORDER]: border,
		[workbenchColors.SURFACE_BORDER]: border,
	};
	if (blackContent) {
		const editorInk = theme.getColor(editorForeground);
		if (editorInk && editorInk.getContrastRatio(background) >= textContrast) {
			colors[editorBackground] = background;
		}
		const terminalInk = theme.getColor(terminalForeground);
		if (terminalInk && terminalInk.getContrastRatio(background) >= textContrast) {
			colors[terminalBackground] = background;
		}
	}
	if ([buttonBackground, buttonForeground, buttonHoverBackground].some(id => theme.hasColorCustomization(id))) {
		delete colors[buttonBackground];
		delete colors[buttonForeground];
		delete colors[buttonHoverBackground];
	}
	// Keep a manually customized group intact instead of replacing just one half of its foreground/background pair.
	if (palette.matchContent) {
		const tintBackground = (id: string, foregrounds: string[]) => {
			if (theme.hasColorCustomization(id)) { return; }
			const original = theme.getColor(id);
			if (!original || !original.isOpaque()) { return; }
			const inks = foregrounds.map(key => theme.getColor(key)).filter((ink): ink is NonNullable<typeof ink> => !!ink && ink.isOpaque());
			if (!inks.length) { return; }
			const target = palette.workspace.editorBackground;
			for (const amount of [1, 0.85, 0.65, 0.4, 0.2]) {
				const candidate = original.mix(target, amount);
				if (inks.every(ink => ink.getContrastRatio(candidate) >= Math.min(textContrast, ink.getContrastRatio(original)) - 0.001)) {
					colors[id] = candidate;
					break;
				}
			}
		};
		tintBackground(editorBackground, [editorForeground]);
		// Keep editor chrome coherent with the resolved content background rather than the original theme's black gutter.
		const editorSurface = colors[editorBackground];
		if (editorSurface) {
			const editorInk = theme.getColor(editorForeground);
			const line = editorSurface.mix(palette.accent, 0.08);
			const safeLine = editorInk && editorInk.getContrastRatio(line) >= Math.min(textContrast, editorInk.getContrastRatio(editorSurface)) ? line : editorSurface;
			Object.assign(colors, {
				'editorGutter.background': editorSurface,
				'editorStickyScroll.background': editorSurface,
				'editorStickyScrollHover.background': safeLine,
				'breadcrumb.background': editorSurface,
				'minimap.background': editorSurface,
				'editor.lineHighlightBackground': safeLine,
				'editor.lineHighlightBorder': safeLine,
			});
			// Match editor affordances without replacing token colours or diagnostic decorations.
			const ink = (editorInk ?? foreground).makeOpaque(editorSurface);
			const cursor = readableColor(palette.accent, [editorSurface, safeLine], 3);
			const selectionInk = readableColor(palette.accent, [editorSurface], 3);
			const selection = selectionInk.transparent(0.18);
			if (!['editor.selectionForeground', 'editor.selectionBackground', 'editor.inactiveSelectionBackground'].some(id => theme.hasColorCustomization(id)) && ink.getContrastRatio(selection.makeOpaque(editorSurface)) >= Math.min(textContrast, ink.getContrastRatio(editorSurface))) {
				colors['editor.selectionBackground'] = selection;
				colors['editor.inactiveSelectionBackground'] = selectionInk.transparent(0.10);
			}
			colors['editorCursor.foreground'] = cursor;
			colors['editorIndentGuide.background1'] = ink.transparent(0.17);
			colors['editorIndentGuide.activeBackground1'] = cursor.transparent(0.65);
			colors['editor.inactiveLineHighlightBackground'] = safeLine;
			for (const id of ['editorLineNumber.foreground', 'editorLineNumber.activeForeground', 'breadcrumb.foreground', 'breadcrumb.focusForeground', 'breadcrumb.activeSelectionForeground']) {
				const ink = theme.getColor(id);
				if (ink) { colors[id] = readableColor(ink.makeOpaque(editorSurface), [editorSurface, safeLine]); }
			}
		}
		// Forge terminal matching: preserve ANSI semantics and let xterm's existing
		// per-cell minimumContrastRatio handle ANSI text. Missing terminal.background
		// is normal; it inherits a panel/editor background in the terminal service.
		if (!theme.hasColorCustomization(terminalBackground)) {
			const target = consoleBackground;
			const ink = theme.getColor(terminalForeground) ?? foreground;
			if (theme.hasColorCustomization(terminalForeground)) {
				// Never change an explicit foreground or put it on an unreadable surface.
				if (ink.makeOpaque(target).getContrastRatio(target) >= textContrast) {
					colors[terminalBackground] = target;
				}
			} else {
				colors[terminalBackground] = target;
				colors[terminalForeground] = readableColor(ink.makeOpaque(target), [target]);
			}
		}
	}
	// Keep each widget colour group intact if the user has overridden any member.
	if (palette.matchControls) {
		const popup = header.mix(background, 0.35);
		const popupInk = readableColor(foreground, [popup]);
		const selected = popup.mix(palette.accent, 0.22);
		const widgetGroups: IColorMap[] = [
			{ 'editorWidget.background': popup, 'editorWidget.foreground': popupInk, 'editorWidget.border': border },
			{ 'editorHoverWidget.background': popup, 'editorHoverWidget.foreground': popupInk, 'editorHoverWidget.border': border },
			{ 'editorSuggestWidget.background': popup, 'editorSuggestWidget.foreground': popupInk, 'editorSuggestWidget.border': border,
				'editorSuggestWidget.selectedBackground': selected, 'editorSuggestWidget.selectedForeground': readableColor(popupInk, [selected]),
				'editorSuggestWidget.highlightForeground': readableColor(palette.accent, [popup, selected]) },
		];
		for (const group of widgetGroups) {
			if (!Object.keys(group).some(id => theme.hasColorCustomization(id))) { Object.assign(colors, group); }
		}
	}
	for (const group of generateForgeControlGroups(palette)) {
		if (!Object.keys(group).some(id => theme.hasColorCustomization(id))) {
			Object.assign(colors, group);
		}
	}
	const panelSurface = theme.getColorCustomization(workbenchColors.PANEL_BACKGROUND) ?? consoleBackground;
	const terminalSurface = (colors[terminalBackground] ?? theme.getColor(terminalBackground) ?? panelSurface).makeOpaque(panelSurface);
	const terminalInk = (colors[terminalForeground] ?? theme.getColor(terminalForeground) ?? foreground).makeOpaque(terminalSurface);
	const hint = theme.getColor('terminal.initialHintForeground')?.makeOpaque(terminalSurface) ?? terminalInk.mix(terminalSurface, 0.25);
	colors['terminal.initialHintForeground'] = readableColor(hint, [terminalSurface]);
	if (theme.hasColorCustomization(workbenchColors.SIDE_BAR_BACKGROUND)) { delete colors[workbenchColors.MODERN_SIDE_BAR_BACKGROUND]; }
	if (theme.hasColorCustomization(workbenchColors.SIDE_BAR_FOREGROUND)) { delete colors[workbenchColors.MODERN_SIDE_BAR_FOREGROUND]; }
	for (const id of Object.keys(colors)) {
		if (theme.hasColorCustomization(id)) {
			delete colors[id];
		}
	}
	return colors;
}

const geometry = {
	glass: { radius: 'var(--vscode-cornerRadius-xLarge)', shadow: '0 2px 5px #08061640', edge: '0px' },
	minimal: { radius: 'var(--vscode-cornerRadius-xSmall)', shadow: 'none', edge: '0px' },
	oled: { radius: 'var(--vscode-cornerRadius-small)', shadow: 'none', edge: 'var(--vscode-strokeThickness)' },
};

const workbench = '.monaco-workbench.forge-window-chrome:not(.hc-black, .hc-light)';
const title = '.part.titlebar';
const commandCenter = '> .titlebar-container > .titlebar-center > .window-title > .command-center .action-item.command-center-center';
const command = `${workbench} ${title} ${commandCenter}`;

/** Emits the surface layer alongside the existing workbench theme stylesheet. */
export function getForgeWorkbenchCss({ style, density, reduceTransparency, palette, photo }: ForgeChrome): string {
	const { radius, shadow, edge } = geometry[style];
	const spacing = density === 'compact' ? 'var(--vscode-spacing-size40)' : 'var(--vscode-spacing-size80)';
	const photoLayer = photo && photo.opacity > 0 ? `linear-gradient(${photo.tint}${Math.round(photo.tintStrength * 2.55).toString(16).padStart(2, '0')}, ${photo.tint}${Math.round(photo.tintStrength * 2.55).toString(16).padStart(2, '0')}), url("${photo.data}")` : undefined;
	const photoRules = photo && photoLayer ? `
	${workbench} {
		--forge-photo-image: ${photoLayer};
		--forge-window-edge-image: linear-gradient(${palette.frame.transparent(1 - photo.opacity / 100)}, ${palette.frame.transparent(1 - photo.opacity / 100)}), var(--forge-photo-image);
	}
	${workbench} .forge-welcome-dashboard .forge-welcome-hero {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		background: #000;
		color: #fff;
	}
	${workbench} .forge-welcome-dashboard .forge-welcome-hero::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		pointer-events: none;
		background-image: var(--forge-photo-image);
		background-size: ${photo.fit};
		background-position: ${photo.x}% ${photo.y}%;
		background-repeat: no-repeat;
		opacity: ${photo.opacity * 0.004};
		filter: brightness(${photo.brightness}%) blur(${reduceTransparency ? 0 : photo.blur}px);
	}
	@media (prefers-reduced-transparency: reduce) {
		${workbench} .forge-welcome-dashboard .forge-welcome-hero::before { filter: brightness(${photo.brightness}%); }
	}
	` : '';
	return `
@media (forced-colors: none) {
	${workbench} {
		--forge-title-image: ${palette.gradientCss ?? 'none'};
		--forge-shell-image: ${style === 'glass' ? (palette.workspace.gradientCss ?? `linear-gradient(135deg, ${palette.workspace.background.mix(palette.titleBar.background, 0.22)}, ${palette.workspace.background.mix(palette.accent, 0.09)})`) : 'none'};
		--forge-shell-shadow: ${style === 'glass' && !reduceTransparency ? '0 2px 8px #00000026' : 'none'};
		--forge-component-radius: ${style === 'glass' ? '10px' : style === 'oled' ? '8px' : '6px'};
		--forge-pill-radius: ${style === 'glass' ? '999px' : 'var(--forge-component-radius)'};
		--forge-toolbar-height: ${density === 'compact' ? '30px' : '36px'};
		--forge-window-edge: ${palette.frame};
		--forge-window-edge-image: ${palette.frameImage ?? `linear-gradient(${palette.frame}, ${palette.frame})`};
		--forge-control-radius: ${radius};
		--forge-control-shadow: ${shadow};
		--forge-control-edge: ${edge};
		--forge-control-inset: ${spacing};
		--forge-control-focus: ${palette.focus};
		--forge-control-selected: ${palette.commandSelected.background};
		--forge-control-selected-ink: ${palette.commandSelected.foreground};
		--forge-control-glass: ${palette.glassFill};
		--forge-control-blur: 4px;
		--forge-control-disabled-opacity: 0.55;
		--forge-label-size: var(--vscode-fontSize-label1);
		--forge-label-weight: var(--vscode-fontWeight-semiBold);
	}
	${workbench} ${title} { background-image: var(--forge-title-image); }
	${workbench} ${title}.inactive > * { opacity: 1; }
	${command} {
		border-radius: var(--forge-control-radius);
		box-shadow: var(--forge-control-shadow);
		border-block-end-width: calc(var(--vscode-strokeThickness) + var(--forge-control-edge));
		margin-inline: var(--forge-control-inset);
	}
	${command} .search-label {
		font-size: var(--forge-label-size);
		font-weight: var(--forge-label-weight);
	}
	${command} .search-icon { color: inherit; opacity: 1; }
	${command} :is(.disabled > .action-label, .action-label[aria-disabled="true"]) { opacity: var(--forge-control-disabled-opacity); }
	${workbench} ${title}.inactive ${commandCenter}:not(:hover, :active, .multiple.active) { color: var(--vscode-commandCenter-inactiveForeground); }
	${command}:is(:active, .multiple.active) {
		background-color: var(--forge-control-selected);
		color: var(--forge-control-selected-ink);
	}
	${command}:has(:focus-visible) {
		outline: var(--vscode-strokeThickness) solid var(--forge-control-focus);
		outline-offset: calc(-1 * var(--vscode-strokeThickness));
	}
	${command}:is(:hover, :active, .multiple.active):has(:focus-visible) { outline-color: currentColor; }
	${workbench} .part.panel .integrated-terminal .monaco-icon-label .label-description { opacity: 1; }

    /* Forge workspace refinement v0.4.4 */

    ${workbench}.modern-ui-tabs:not(.modern-ui-connected-editor-tabs) {
        --modern-ui-editor-tab-active-background: var(--forge-control-selected);
        --modern-ui-editor-tab-active-foreground: var(--forge-control-selected-ink);
        --modern-ui-editor-tab-unfocused-active-background: var(--forge-control-selected);
        --modern-ui-editor-tab-unfocused-active-foreground: var(--forge-control-selected-ink);
        --modern-ui-editor-tab-active-hover-background: var(--forge-control-selected);
    }

    ${workbench}.modern-ui-tabs:not(.modern-ui-connected-editor-tabs)
    .part.editor .tabs-container > .tab > .tab-fill {
        border-radius: var(--forge-control-radius);
    }

    ${workbench}.modern-ui-tabs:not(.modern-ui-connected-editor-tabs)
    .part.editor .tabs-container > .tab.active > .tab-fill {
        border-color: var(--forge-window-edge);
    }

    ${workbench} .part.editor .tabs-container > .tab.active .tab-label {
        font-weight: var(--vscode-fontWeight-semiBold);
    }

    ${workbench} .part.editor .breadcrumbs-control .monaco-breadcrumb-item {
        border-radius: var(--forge-control-radius);
    }

    ${workbench} .part.editor .breadcrumbs-control .monaco-breadcrumb-item:hover {
        background-color: var(--vscode-toolbar-hoverBackground);
    }

    ${workbench} .part.panel > .title
    > .composite-bar-container .action-item.checked > .action-label {
        background-color: var(--forge-control-selected);
        border-radius: var(--forge-control-radius);
        color: var(--forge-control-selected-ink);
    }

    ${workbench} .part:is(.editor, .panel, .sidebar)
    :is(.editor-actions, .title-actions, .global-actions) .action-label {
        border-radius: var(--forge-control-radius);
    }

    ${workbench} .part:is(.panel, .sidebar) .monaco-inputbox {
        border-radius: var(--forge-control-radius);
    }

    ${workbench} .part.statusbar :is(.items-container, .forge-status-group)
    > .statusbar-item:not(.compact-left, .compact-right)
    > .statusbar-item-label {
        border-radius: var(--forge-control-radius);
    }

    ${workbench} .part.statusbar :is(.items-container, .forge-status-group)
    > .statusbar-item > a.statusbar-item-label:focus-visible {
        outline: var(--vscode-strokeThickness) solid currentColor;
        outline-offset: calc(-1 * var(--vscode-strokeThickness));
    }


    /* Forge control refinement */

    ${workbench} .part.panel > .title
    .action-item > .active-item-indicator {
        border-radius: var(--forge-control-radius);
    }

    ${workbench} .part:is(.sidebar, .panel)
    .monaco-button {
        border-radius: var(--forge-control-radius);
    }

    ${workbench} .part:is(.sidebar, .panel)
    .monaco-select-box {
        border-radius: var(--forge-control-radius);
    }

    ${workbench} .part:is(.sidebar, .panel)
    .monaco-button:focus-visible {
        outline: 1px solid var(--forge-control-focus);
        outline-offset: -2px;
    }

	${style === 'glass' ? `
	${workbench} .part:is(.sidebar, .auxiliarybar, .panel) {
		box-shadow: inset 0 0 0 var(--vscode-strokeThickness) ${palette.workspace.border};
	}
	${workbench} .part:is(.sidebar, .auxiliarybar) > .composite.title,
	${workbench} .part.editor .editor-group-container > .title {
		background-image: ${palette.workspace.gradientCss ?? 'none'};
	}
	${workbench} .part.sidebar > .header-or-footer {
		box-shadow: inset 0 calc(-1 * var(--vscode-strokeThickness)) ${palette.workspace.border};
		border-start-start-radius: var(--vscode-primarySideBar-cornerRadius, var(--vscode-cornerRadius-large));
		border-start-end-radius: var(--vscode-primarySideBar-cornerRadius, var(--vscode-cornerRadius-large));
	}
	${workbench} .part.sidebar > .header-or-footer > .composite-bar-container {
		border-radius: var(--vscode-cornerRadius-large);
		box-shadow: inset 0 0 0 var(--vscode-strokeThickness) ${palette.workspace.border};
	}` : ''}
	${photoRules}
	${style === 'glass' && !reduceTransparency ? `
	@media (prefers-reduced-transparency: no-preference) {
		${workbench}:not(.monaco-reduce-transparency) ${title} ${commandCenter}:not(:hover, :active, .multiple.active) {
			background-color: var(--forge-control-glass);
			backdrop-filter: blur(var(--forge-control-blur));
		}
	}` : ''}
}
`;
}
