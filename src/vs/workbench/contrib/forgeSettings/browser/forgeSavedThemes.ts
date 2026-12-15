/*---------------------------------------------------------------------------------------------
 * Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/
import './media/forgeSavedThemes.css';
import { parseForgeInterfaceStyle, parseForgeTheme, parseForgeSyntax } from '../../../services/themes/common/forge/forgeThemeConfig.js';
import { parseForgePhoto } from '../../../services/themes/common/forge/forgePhotoConfig.js';

export const savedThemeLimit = 100;
export const savedThemeLibraryLimit = 8_000_000;
export const savedThemeFileLimit = 500_000;
export const savedThemeStorageKey = 'forge.savedThemes.v1';
export type SavedForgeTheme = {
 readonly format: 'forge-theme';
 readonly version: 1;
 readonly name: string;
 readonly style: ReturnType<typeof parseForgeInterfaceStyle>;
 readonly theme: ReturnType<typeof parseForgeTheme>;
 readonly syntax: ReturnType<typeof parseForgeSyntax>;
 readonly photo: ReturnType<typeof parseForgePhoto> | null;
};

export function savedThemeName(value: unknown): string {
 if (typeof value !== 'string' || !value.trim() || value.trim().length > 64 || /[\u0000-\u001f\u007f]/.test(value)) {
  throw new Error('Enter a theme name of 1–64 characters, without control characters.');
 }
 return value.trim();
}
export function captureSavedTheme(name: string, style: unknown, theme: unknown, syntax: unknown, photo: unknown): SavedForgeTheme {
 return { format: 'forge-theme', version: 1, name: savedThemeName(name), style: parseForgeInterfaceStyle(style), theme: parseForgeTheme(theme), syntax: parseForgeSyntax(syntax), photo: parseForgePhoto(photo) ?? null };
}
// Only accept data that round-trips through the existing theme validators.
// Order of object keys is immaterial; unknown properties and invalid values are rejected.
function equivalent(a: unknown, b: unknown): boolean {
 if (a === b) { return true; }
 if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) { return false; }
 const left = a as Record<string, unknown>, right = b as Record<string, unknown>;
 const keys = Object.keys(left).sort(), other = Object.keys(right).sort();
 return keys.length === other.length && keys.every((key, i) => key === other[i] && equivalent(left[key], right[key]));
}
export function validateSavedTheme(raw: unknown): SavedForgeTheme {
 if (!raw || typeof raw !== 'object' || Array.isArray(raw)) { throw new Error('Not a Forge theme file.'); }
 const v = raw as Record<string, unknown>;
 if (v.format !== 'forge-theme' || v.version !== 1) { throw new Error('Unsupported Forge theme format or version.'); }
 const normalized = captureSavedTheme(savedThemeName(v.name), v.style, v.theme, v.syntax, v.photo);
 // Strip optional undefined properties before comparing to serialized input.
 if (!equivalent(raw, JSON.parse(JSON.stringify(normalized)))) { throw new Error('Theme contains invalid or unsupported values. Import an unmodified Forge theme export.'); }
 return normalized;
}
export function readSavedThemes(raw: string): SavedForgeTheme[] {
 if (raw.length > savedThemeLibraryLimit) { throw new Error('Theme library exceeds its storage limit.'); }
 const parsed: unknown = JSON.parse(raw);
 if (!Array.isArray(parsed) || parsed.length > savedThemeLimit) { throw new Error('Invalid saved theme library.'); }
 const themes = parsed.map(validateSavedTheme);
 if (new Set(themes.map(t => t.name.toLowerCase())).size !== themes.length) { throw new Error('Duplicate theme names in library.'); }
 return themes;
}
export function serializeSavedThemes(themes: readonly SavedForgeTheme[]): string {
 const raw = JSON.stringify(themes);
 readSavedThemes(raw);
 return raw;
}
