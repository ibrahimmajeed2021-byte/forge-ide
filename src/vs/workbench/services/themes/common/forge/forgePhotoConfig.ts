/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

export const maxForgePhotoLength = 400000;
export interface ForgePhoto {
	readonly version: 1;
	readonly enabled: boolean;
	readonly data: string;
	readonly sample: string;
	readonly opacity: number;
	readonly blur: number;
	readonly brightness: number;
	readonly x: number;
	readonly y: number;
	readonly fit: 'cover' | 'contain';
	readonly tint: string;
	readonly tintStrength: number;
}

export function parseForgePhoto(raw: unknown): ForgePhoto | undefined {
	if (!raw || typeof raw !== 'object') { return undefined; }
	const v = raw as Record<string, unknown>;
	const isHex = (s: unknown): s is string => typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s);
	if (v.version !== 1 || typeof v.data !== 'string' || v.data.length > maxForgePhotoLength || !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(v.data) || !isHex(v.sample)) { return undefined; }
	const number = (value: unknown, min: number, max: number, fallback: number) => typeof value === 'number' && Number.isFinite(value) ? Math.max(min, Math.min(max, Math.round(value))) : fallback;
	return { version: 1, enabled: v.enabled === true, data: v.data, sample: v.sample,
		opacity: number(v.opacity, 0, 100, 90), blur: number(v.blur, 0, 20, 0), brightness: number(v.brightness, 30, 150, 100),
		x: number(v.x, 0, 100, 50), y: number(v.y, 0, 100, 50), fit: v.fit === 'contain' ? 'contain' : 'cover',
		tint: isHex(v.tint) ? v.tint : v.sample, tintStrength: number(v.tintStrength, 0, 100, 0) };
}
