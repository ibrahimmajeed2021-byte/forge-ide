/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { basename, dirname, join, resolve } from '../../../../base/common/path.js';
import { toDisposable } from '../../../../base/common/lifecycle.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { OPTIONS, parseArgs } from '../../node/argv.js';
import { NativeEnvironmentService } from '../../node/environmentService.js';
import { getUserDataPath } from '../../node/userDataPath.js';
import product from '../../../product/common/product.js';

suite('User data path', () => {

	const store = ensureNoDisposablesAreLeakedInTestSuite();

	test('getUserDataPath - default', () => {
		const path = getUserDataPath(parseArgs(process.argv, OPTIONS), product.nameShort);
		assert.ok(path.length > 0);
	});

	test('getUserDataPath - product-specific development folder', () => {
		const originalDev = process.env['VSCODE_DEV'];
		store.add(toDisposable(() => {
			if (originalDev === undefined) {
				delete process.env['VSCODE_DEV'];
			} else {
				process.env['VSCODE_DEV'] = originalDev;
			}
		}));
		process.env['VSCODE_DEV'] = '1';
		assert.strictEqual(basename(getUserDataPath({ _: [] }, 'Forge IDE', 'Forge IDE Dev')), 'Forge IDE Dev');
	});

	test('getUserDataPath - portable mode', () => {
		const origPortable = process.env['VSCODE_PORTABLE'];
		store.add(toDisposable(() => {
			if (typeof origPortable === 'string') {
				process.env['VSCODE_PORTABLE'] = origPortable;
			} else {
				delete process.env['VSCODE_PORTABLE'];
			}
		}));
		const portableDir = 'portable-dir';
		process.env['VSCODE_PORTABLE'] = portableDir;

		const path = getUserDataPath(parseArgs(process.argv, OPTIONS), product.nameShort);
		assert.ok(path.includes(portableDir));
	});

	test('getUserDataPath - --user-data-dir', () => {
		const cliUserDataDir = 'cli-data-dir';
		const args = parseArgs(process.argv, OPTIONS);
		args['user-data-dir'] = cliUserDataDir;

		const path = getUserDataPath(args, product.nameShort);
		assert.ok(path.includes(cliUserDataDir));
	});

	test('getUserDataPath - VSCODE_APPDATA', () => {
		const origAppData = process.env['VSCODE_APPDATA'];
		store.add(toDisposable(() => {
			if (typeof origAppData === 'string') {
				process.env['VSCODE_APPDATA'] = origAppData;
			} else {
				delete process.env['VSCODE_APPDATA'];
			}
		}));
		const appDataDir = 'appdata-dir';
		process.env['VSCODE_APPDATA'] = appDataDir;

		const path = getUserDataPath(parseArgs(process.argv, OPTIONS), product.nameShort);
		assert.ok(path.includes(appDataDir));
	});

	suite('profile-owned desktop storage', () => {
		const productService = {
			...product,
			_serviceBrand: undefined,
			nameShort: 'Forge IDE',
			devUserDataFolderName: 'Forge IDE Dev',
			useProfileDataRoot: true
		};

		setup(() => {
			for (const key of ['VSCODE_DEV', 'VSCODE_PORTABLE', 'VSCODE_APPDATA', 'VSCODE_EXTENSIONS']) {
				const original = process.env[key];
				store.add(toDisposable(() => {
					if (original === undefined) {
						delete process.env[key];
					} else {
						process.env[key] = original;
					}
				}));
				delete process.env[key];
			}
		});

		function locations(environment: NativeEnvironmentService) {
			return [
				environment.userDataPath,
				environment.extensionsPath,
				environment.appSharedDataHome.fsPath,
				environment.argvResource.fsPath,
				environment.workspaceStorageHome.fsPath,
				environment.localHistoryHome.fsPath,
				environment.cacheHome.fsPath,
				dirname(environment.logsHome.fsPath)
			];
		}

		test('development and production own separate storage roots', () => {
			const appData = resolve('fixture-appdata');
			process.env['VSCODE_APPDATA'] = appData;
			const production = new NativeEnvironmentService({ _: [] }, productService);
			process.env['VSCODE_DEV'] = '1';
			const development = new NativeEnvironmentService({ _: [] }, productService);

			const relativePaths = ['', 'extensions', 'shared-data', 'argv.json', join('User', 'workspaceStorage'), join('User', 'History'), '', 'logs'];
			assert.deepStrictEqual(
				[locations(production), locations(development)],
				['Forge IDE', 'Forge IDE Dev'].map(name => relativePaths.map(relative => join(appData, name, relative)))
			);
		});

		test('explicit user data roots own sibling state and specific directory overrides still win', () => {
			const userData = resolve('fixture-user-data');
			const profile = new NativeEnvironmentService({ _: [], 'user-data-dir': userData }, productService);
			const overridden = new NativeEnvironmentService({
				_: [], 'user-data-dir': userData, 'extensions-dir': 'fixture-extensions', 'shared-data-dir': 'fixture-shared'
			}, productService);
			assert.deepStrictEqual(
				[profile.extensionsPath, profile.appSharedDataHome.fsPath, profile.argvResource.fsPath, overridden.extensionsPath, overridden.appSharedDataHome.fsPath],
				[join(userData, 'extensions'), join(userData, 'shared-data'), join(userData, 'argv.json'), resolve('fixture-extensions'), resolve('fixture-shared')]
			);
		});

		test('portable layout and explicit extension and shared-data overrides retain precedence', () => {
			const portableRoot = resolve('fixture-portable');
			process.env['VSCODE_PORTABLE'] = portableRoot;
			process.env['VSCODE_APPDATA'] = resolve('fixture-appdata');
			const args = { _: [], 'user-data-dir': 'fixture-ignored-user-data' };
			const portable = new NativeEnvironmentService(args, productService);
			const overridden = new NativeEnvironmentService({ ...args, 'extensions-dir': 'fixture-extensions', 'shared-data-dir': 'fixture-shared' }, productService);
			assert.deepStrictEqual(
				[portable.userDataPath, portable.extensionsPath, portable.appSharedDataHome.fsPath, portable.argvResource.fsPath, overridden.extensionsPath, overridden.appSharedDataHome.fsPath],
				[join(portableRoot, 'user-data'), join(portableRoot, 'extensions'), join(portableRoot, 'shared-data'), join(portableRoot, 'argv.json'), resolve('fixture-extensions'), resolve('fixture-shared')]
			);
		});
	});
});
