/*---------------------------------------------------------------------------------------------
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/
// Forge Accessibility Studio V2
import './media/forgeAccessibility.css';
import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { Extensions, IConfigurationRegistry, IConfigurationPropertySchema, ConfigurationScope } from '../../../../platform/configuration/common/configurationRegistry.js';
import { Registry } from '../../../../platform/registry/common/platform.js';

const areas = [
	{ id: 'file', label: 'Project filenames', max: 18 },
	{ id: 'folder', label: 'Project folders', max: 18 },
	{ id: 'tabs', label: 'Document tabs', max: 18 },
	{ id: 'toolbar', label: 'Toolbar labels', max: 18 },
	{ id: 'console', label: 'Console navigation', max: 18 },
	{ id: 'status', label: 'Status bar', max: 16 },
	{ id: 'command', label: 'Command Centre', max: 18 },
	{ id: 'settings', label: 'Settings text', max: 22 }
] as const;
const weights = ['default', '400', '500', '600', '700'];
const properties: Record<string, IConfigurationPropertySchema> = {};
for (const area of areas) {
 const sizes = ['default', ...Array.from({ length: area.max - 10 + 1 }, (_, i) => String(i + 10))];
 properties[`forge.accessibility.${area.id}Size`] = {
  type: 'string', enum: sizes, default: 'default', scope: ConfigurationScope.APPLICATION,
  description: `${area.label} font size in pixels. Default preserves the selected interface style.`
 };
 properties[`forge.accessibility.${area.id}Weight`] = {
  type: 'string', enum: weights, default: 'default', scope: ConfigurationScope.APPLICATION,
  description: `${area.label} font weight. Default preserves the selected interface style.`
 };
}
Registry.as<IConfigurationRegistry>(Extensions.Configuration).registerConfiguration({
 id: 'forgeAccessibility', title: 'Forge Accessibility', type: 'object', properties
});

export function forgeTypographySize(value: unknown, maximum: number): string | undefined {
 if (typeof value !== 'string' || !/^\d+$/.test(value)) { return undefined; }
 const size = Number(value);
 return size >= 10 && size <= maximum ? `${size}px` : undefined;
}

export function forgeTypographyWeight(value: unknown): string | undefined {
 return typeof value === 'string' && weights.includes(value) && value !== 'default' ? value : undefined;
}

function setValue(container: HTMLElement, area: string, kind: string, value: string | undefined): void {
 const name = `forge-type-${area}-${kind}`;
 container.classList.toggle(name, value !== undefined);
 if (value === undefined) { container.style.removeProperty(`--${name}`); }
 else { container.style.setProperty(`--${name}`, value); }
}

export function applyForgeTypography(container: HTMLElement, configuration: IConfigurationService): void {
 for (const area of areas) {
  setValue(container, area.id, 'size', forgeTypographySize(configuration.getValue(`forge.accessibility.${area.id}Size`), area.max));
  setValue(container, area.id, 'weight', forgeTypographyWeight(configuration.getValue(`forge.accessibility.${area.id}Weight`)));
 }
}

export function clearForgeTypography(container: HTMLElement): void {
 for (const area of areas) {
  setValue(container, area.id, 'size', undefined);
  setValue(container, area.id, 'weight', undefined);
 }
}
