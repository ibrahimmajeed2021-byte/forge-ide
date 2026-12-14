/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { generateKeyPairSync, sign } from 'crypto';
import { mkdtemp, readFile, rm, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from '../../../../base/common/path.js';
import { zip } from '../../../../base/node/zip.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { NullLogService } from '../../../log/common/log.js';
import { NullTelemetryService } from '../../../telemetry/common/telemetryUtils.js';
import { ExtensionSignatureVerificationCode } from '../../common/extensionManagement.js';
import { ExtensionSignatureVerificationService } from '../../node/extensionSignatureVerificationService.js';

suite('Open VSX signature verification', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const { privateKey, publicKey } = generateKeyPairSync('ed25519');
	const trustedKey = publicKey.export({ type: 'spki', format: 'pem' }).toString();
	const verifier = new ExtensionSignatureVerificationService(new NullLogService(), NullTelemetryService);
	let directory: string;
	let packagePath: string;
	let signaturePath: string;

	setup(async () => {
		directory = await mkdtemp(join(tmpdir(), 'forge-ovsx-'));
		packagePath = join(directory, 'extension.vsix');
		signaturePath = join(directory, 'extension.sigzip');
		await zip(packagePath, [{ path: 'extension/package.json', contents: '{}' }]);
		await zip(signaturePath, [
			{ path: '.signature.sig', contents: sign(null, await readFile(packagePath), privateKey) },
			{ path: '.signature.manifest', contents: '{}' },
			{ path: '.signature.p7s', contents: Buffer.alloc(0) },
		]);
	});

	teardown(async () => {
		await rm(directory, { recursive: true, force: true });
	});

	async function verify(key = trustedKey) {
		return (await verifier.verify('forge.fixture', '1.0.0', packagePath, signaturePath, undefined, key))?.code;
	}

	test('accepts the signature over the exact VSIX bytes', async () => {
		assert.strictEqual(await verify(), ExtensionSignatureVerificationCode.Success);
	});

	test('rejects an altered VSIX even with the same manifest', async () => {
		await zip(packagePath, [
			{ path: 'extension/package.json', contents: '{}' },
			{ path: 'extension/readme.md', contents: 'Changed file' },
		]);
		assert.strictEqual(await verify(), ExtensionSignatureVerificationCode.SignatureIsInvalid);
	});

	test('rejects the signature when the pinned public key differs', async () => {
		const { publicKey } = generateKeyPairSync('ed25519');
		assert.strictEqual(await verify(publicKey.export({ type: 'spki', format: 'pem' }).toString()), ExtensionSignatureVerificationCode.SignatureIsInvalid);
	});

	test('rejects missing, malformed and unreadable signature archives', async () => {
		await zip(signaturePath, [{ path: '.signature.p7s', contents: Buffer.alloc(0) }]);
		assert.strictEqual(await verify(), ExtensionSignatureVerificationCode.SignatureArchiveIsUnreadable);
		await zip(signaturePath, [{ path: '.signature.sig', contents: Buffer.alloc(63) }]);
		assert.strictEqual(await verify(), ExtensionSignatureVerificationCode.SignatureIsInvalid);
		await writeFile(signaturePath, 'invalid archive');
		assert.strictEqual(await verify(), ExtensionSignatureVerificationCode.SignatureArchiveIsUnreadable);
	});
});
