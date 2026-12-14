/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { readableColor } from '../common/forge/forgePalette.js';
import { ForgeThemeState } from '../common/forge/forgeThemeState.js';
import { IColorMap } from '../common/workbenchThemeService.js';
import { COMMAND_CENTER_ACTIVEBACKGROUND, COMMAND_CENTER_ACTIVEBORDER, COMMAND_CENTER_ACTIVEFOREGROUND, COMMAND_CENTER_BACKGROUND, COMMAND_CENTER_BORDER, COMMAND_CENTER_FOREGROUND, COMMAND_CENTER_INACTIVEBORDER, COMMAND_CENTER_INACTIVEFOREGROUND, MENUBAR_SELECTION_BACKGROUND, MENUBAR_SELECTION_FOREGROUND, STATUS_BAR_BACKGROUND, STATUS_BAR_BORDER, STATUS_BAR_FOREGROUND, STATUS_BAR_INACTIVE_BACKGROUND, STATUS_BAR_ITEM_HOVER_BACKGROUND, STATUS_BAR_ITEM_HOVER_FOREGROUND, STATUS_BAR_NO_FOLDER_BACKGROUND, STATUS_BAR_NO_FOLDER_BORDER, STATUS_BAR_NO_FOLDER_FOREGROUND, TITLE_BAR_ACTIVE_BACKGROUND, TITLE_BAR_ACTIVE_FOREGROUND, TITLE_BAR_BORDER, TITLE_BAR_INACTIVE_BACKGROUND, TITLE_BAR_INACTIVE_FOREGROUND } from '../../../common/theme.js';

type ForgeChrome = NonNullable<ReturnType<ForgeThemeState['getChrome']>>;

export const forgeWindowChromeClass = 'forge-window-chrome';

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

const geometry = {
	glass: { radius: 'var(--vscode-cornerRadius-xLarge)', shadow: '0 2px 5px #08061640', edge: '0px' },
	minimal: { radius: 'var(--vscode-cornerRadius-xSmall)', shadow: 'none', edge: '0px' },
	oled: { radius: 'var(--vscode-cornerRadius-small)', shadow: 'none', edge: 'var(--vscode-strokeThickness)' },
};

const workbench = '.monaco-workbench:not(.hc-black, .hc-light)';
const title = '.part.titlebar';
const commandCenter = '> .titlebar-container > .titlebar-center > .window-title > .command-center .action-item.command-center-center';
const command = `${workbench} ${title} ${commandCenter}`;

/** Emits the opt-in surface layer alongside the existing workbench theme stylesheet. */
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
