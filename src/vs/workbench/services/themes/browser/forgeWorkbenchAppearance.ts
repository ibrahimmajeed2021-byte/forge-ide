/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { editorBackground, editorForeground, buttonBackground, buttonForeground, buttonHoverBackground } from '../../../../platform/theme/common/colorRegistry.js';
import { ColorThemeData } from '../common/colorThemeData.js';
import { readableColor, textContrast } from '../common/forge/forgePalette.js';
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
	const { background, header, foreground, border, blackContent } = palette.workspace;
	// Forge visual consistency v0.4.7: coordinated primary actions.
	const actionBackground = palette.commandSelected.background;
	const preferredActionForeground = palette.commandSelected.foreground;
	const actionHover = actionBackground.mix(preferredActionForeground, 0.08);
	const actionForeground = readableColor(preferredActionForeground, [actionBackground, actionHover]);
	const colors: IColorMap = {
		[buttonBackground]: actionBackground,
		[buttonForeground]: actionForeground,
		[buttonHoverBackground]: actionHover,
        [workbenchColors.MODERN_TAB_ACTIVE_BACKGROUND]: palette.commandSelected.background,
        [workbenchColors.MODERN_TAB_ACTIVE_FOREGROUND]: palette.commandSelected.foreground,

		[workbenchColors.SIDE_BAR_BACKGROUND]: background,
		[workbenchColors.SIDE_BAR_FOREGROUND]: foreground,
		[workbenchColors.SIDE_BAR_BORDER]: border,
		[workbenchColors.SIDE_BAR_TITLE_BACKGROUND]: header,
		[workbenchColors.SIDE_BAR_TITLE_FOREGROUND]: foreground,
		[workbenchColors.SIDE_BAR_SECTION_HEADER_BACKGROUND]: header,
		[workbenchColors.SIDE_BAR_SECTION_HEADER_FOREGROUND]: foreground,
		[workbenchColors.SIDE_BAR_SECTION_HEADER_BORDER]: border,
		[workbenchColors.PANEL_BACKGROUND]: background,
		[workbenchColors.PANEL_BORDER]: border,
		[workbenchColors.PANEL_ACTIVE_TITLE_FOREGROUND]: foreground,
		[workbenchColors.PANEL_ACTIVE_TITLE_BORDER]: readableColor(palette.focus, [background], 3),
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
export function getForgeWorkbenchCss({ style, density, reduceTransparency, palette }: ForgeChrome): string {
	const { radius, shadow, edge } = geometry[style];
	const spacing = density === 'compact' ? 'var(--vscode-spacing-size40)' : 'var(--vscode-spacing-size80)';
	return `
@media (forced-colors: none) {
	${workbench} {
		--forge-title-image: ${palette.gradientCss ?? 'none'};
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

    ${workbench} .part.statusbar > .items-container
    > .statusbar-item:not(.compact-left, .compact-right)
    > .statusbar-item-label {
        border-radius: var(--forge-control-radius);
    }

    ${workbench} .part.statusbar > .items-container
    > .statusbar-item > a.statusbar-item-label:focus-visible {
        outline: 1px solid currentColor;
        outline-offset: -2px;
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
