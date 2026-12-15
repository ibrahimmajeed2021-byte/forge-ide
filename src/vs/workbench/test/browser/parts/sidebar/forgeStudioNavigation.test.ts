/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { mainWindow } from '../../../../../base/browser/window.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { renderForgeNavigationLabel } from '../../../../browser/parts/forgeStudioNavigation.js';

suite('Forge Studio navigation', () => {
	ensureNoDisposablesAreLeakedInTestSuite();
	test('renders original symbols and optional names without duplicating nodes', () => {
		const label = mainWindow.document.createElement('a');
		for (const id of ['workbench.view.explorer', 'workbench.view.search', 'workbench.view.scm', 'workbench.view.debug', 'workbench.view.extensions']) {
			assert.ok(renderForgeNavigationLabel(label, id, 'View', true));
			assert.strictEqual(label.querySelectorAll('svg').length, 1);
			assert.strictEqual(label.textContent, '');
			assert.ok(renderForgeNavigationLabel(label, id, 'View', false));
			assert.strictEqual(label.querySelectorAll('svg').length, 1);
			assert.strictEqual(label.textContent, 'View');
		}
	});
	test('leaves extension navigation presentation untouched', () => {
		const label = mainWindow.document.createElement('a');
		label.textContent = 'Extension View';
		assert.strictEqual(renderForgeNavigationLabel(label, 'extension.example', 'Extension View', false), false);
		assert.strictEqual(label.textContent, 'Extension View');
	});
});
