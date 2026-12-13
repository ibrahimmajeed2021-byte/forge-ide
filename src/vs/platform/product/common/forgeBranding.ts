/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IProductConfiguration } from '../../../base/common/product.js';
import { localize } from '../../../nls.js';

export function getForgeTagline(): string {
	return localize('forge.tagline', "Your code. Your vision. Your editor.");
}

export function getForgeAboutDetails(product: IProductConfiguration): string {
	if (!product.forgeVersion) {
		return '';
	}

	return localize('forge.about', "{0} {1}\n{2}\nBased on Code - OSS", product.nameLong, product.forgeVersion, getForgeTagline()) + '\n\n';
}
