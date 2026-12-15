/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IJSONSchema } from '../../../../../base/common/jsonSchema.js';
import { localize } from '../../../../../nls.js';
import { ConfigurationScope, Extensions, IConfigurationRegistry } from '../../../../../platform/configuration/common/configurationRegistry.js';
import { Registry } from '../../../../../platform/registry/common/platform.js';
import { forgeAppearances, forgeComponents, forgeDensities, forgeHexPattern, forgeInterfaceStyles, forgeSyntaxModes, forgeSyntaxPresets, forgeSyntaxRoles, maxGradientStops } from './forgeThemeConfig.js';

export const enum ForgeSettings {
	InterfaceStyle = 'forge.appearance.interfaceStyle',
	WorkspaceNavigationLabels = 'forge.appearance.workspaceNavigationLabels',
	Theme = 'forge.appearance.theme',
	Syntax = 'forge.appearance.syntax',
	LocalPhoto = 'forge.appearance.localPhoto',
}

const hex: IJSONSchema = { type: 'string', pattern: forgeHexPattern, description: localize('forge.theme.hex', "An opaque hex colour, such as #a37aff.") };
const component: IJSONSchema = {
	type: 'object',
	additionalProperties: false,
	properties: { background: hex, foreground: hex, border: hex },
};
const token: IJSONSchema = {
	type: 'object',
	additionalProperties: false,
	properties: {
		foreground: hex,
		bold: { type: 'boolean' },
		italic: { type: 'boolean' },
		underline: { type: 'boolean' },
		locked: { type: 'boolean', description: localize('forge.syntax.locked', "Use this token's colour in Automatic or Preset mode. Contrast protection still applies.") },
	},
};

Registry.as<IConfigurationRegistry>(Extensions.Configuration).registerConfiguration({
	id: 'forge',
	title: localize('forge.appearance', "Forge Appearance"),
	scope: ConfigurationScope.APPLICATION,
	properties: {
		[ForgeSettings.WorkspaceNavigationLabels]: {
			type: 'boolean',
			default: false,
			description: localize('forge.workspace.navigationLabels', "Use a labelled workspace list above the project browser. Turn off to use a compact row of icons."),
		},
		[ForgeSettings.InterfaceStyle]: {
			type: 'string',
			enum: [...forgeInterfaceStyles],
			enumItemLabels: [
				localize('forge.style.off', "Classic"),
				localize('forge.style.glass', "Forge Glass"),
				localize('forge.style.minimal', "Forge Minimal"),
				localize('forge.style.oled', "Forge OLED"),
			],
			default: 'glass',
			description: localize('forge.style.description', "Controls the Forge workbench surfaces and recommended palette. Classic restores the original interface and uses the editor theme's syntax unless a Forge syntax mode is explicitly selected."),
		},
		[ForgeSettings.Theme]: {
			type: 'object',
			default: { version: 1 },
			additionalProperties: false,
			required: ['version'],
			description: localize('forge.theme.description', "Overrides the recommended Forge interface palette and window background. Leave Appearance unset to match the background brightness (or the style recommendation when no background is set). Auto follows the active editor colour theme."),
			properties: {
				version: { type: 'integer', enum: [1] },
				appearance: { type: 'string', enum: [...forgeAppearances] },
				density: { type: 'string', enum: [...forgeDensities] },
				accent: { ...hex, description: localize('forge.theme.accent', "Overrides the accent derived from the title bar background.") },
				matchContent: { type: 'boolean', default: true, description: localize('forge.theme.matchContent', "Tint workspace and content surfaces for custom backgrounds and accents. Explicit editor and terminal colour overrides are preserved.") },
				matchControls: { type: 'boolean', default: true, description: localize('forge.theme.matchControls', "Match additional workbench control colours to the Forge accent. Explicit colour customizations take precedence.") },
				background: {
					description: localize('forge.theme.background', "Sets a solid colour or a linear gradient for the title bar."),
					oneOf: [
						{
							type: 'object',
							required: ['kind', 'color'],
							additionalProperties: false,
							properties: { kind: { const: 'solid' }, color: hex },
						},
						{
							type: 'object',
							required: ['kind', 'stops'],
							additionalProperties: false,
							properties: {
								kind: { const: 'gradient' },
								angle: { type: 'number', minimum: 0, maximum: 360, default: 115 },
								stops: {
									type: 'array',
									minItems: 2,
									maxItems: maxGradientStops,
									description: localize('forge.theme.stops', "Gradient stops in ascending order. Offsets are percentages."),
									items: {
										type: 'object',
										required: ['color', 'offset'],
										additionalProperties: false,
										properties: { color: hex, offset: { type: 'number', minimum: 0, maximum: 100 } },
									},
								},
							},
						},
					],
				},
				components: {
					type: 'object',
					additionalProperties: false,
					properties: Object.fromEntries(forgeComponents.map(id => [id, component])),
				},
			},
		},
		[ForgeSettings.LocalPhoto]: {
			type: 'object',
			default: {},
			scope: ConfigurationScope.APPLICATION_MACHINE,
			ignoreSync: true,
			disallowSyncIgnore: true,
			description: localize('forge.photo.description', "Local raster artwork and photo preferences. Use Forge Theme Studio to manage this machine-specific setting."),
		},
		[ForgeSettings.Syntax]: {
			type: 'object',
			default: { version: 1, mode: 'automatic' },
			required: ['version'],
			additionalProperties: false,
			description: localize('forge.syntax.description', "Controls Forge syntax colours independently of the interface style. Theme uses the active colour theme's syntax rules."),
			properties: {
				version: { type: 'integer', enum: [1] },
				mode: { type: 'string', enum: [...forgeSyntaxModes] },
				preset: { type: 'string', enum: [...forgeSyntaxPresets] },
				tokens: {
					type: 'object',
					additionalProperties: false,
					properties: Object.fromEntries(forgeSyntaxRoles.map(role => [role, token])),
				},
			},
		},
	},
});
