/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { generateKeyPairSync, sign } from 'crypto';
import { mkdtemp, readFile, rm } from 'fs/promises';
import { tmpdir } from 'os';
import { Event } from '../../../../base/common/event.js';
import { Disposable, DisposableStore } from '../../../../base/common/lifecycle.js';
import { join } from '../../../../base/common/path.js';
import { VSBuffer } from '../../../../base/common/buffer.js';
import { joinPath } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { zip } from '../../../../base/node/zip.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IConfigurationService } from '../../../configuration/common/configuration.js';
import { TestConfigurationService } from '../../../configuration/test/common/testConfigurationService.js';
import { IDownloadService } from '../../../download/common/download.js';
import { INativeEnvironmentService } from '../../../environment/common/environment.js';
import { ExtensionType, IExtensionManifest, TargetPlatform } from '../../../extensions/common/extensions.js';
import { FileService } from '../../../files/common/fileService.js';
import { IFileService } from '../../../files/common/files.js';
import { DiskFileSystemProvider } from '../../../files/node/diskFileSystemProvider.js';
import { TestInstantiationService } from '../../../instantiation/test/common/instantiationServiceMock.js';
import { ILogService, NullLogService } from '../../../log/common/log.js';
import { IProductService } from '../../../product/common/productService.js';
import { ITelemetryService } from '../../../telemetry/common/telemetry.js';
import { NullTelemetryService } from '../../../telemetry/common/telemetryUtils.js';
import { IUriIdentityService } from '../../../uriIdentity/common/uriIdentity.js';
import { UriIdentityService } from '../../../uriIdentity/common/uriIdentityService.js';
import { InMemoryUserDataProfilesService, IUserDataProfilesService } from '../../../userDataProfile/common/userDataProfile.js';
import { IExtensionGalleryManifestService } from '../../common/extensionGalleryManifest.js';
import { ExtensionGalleryManifestService } from '../../common/extensionGalleryManifestService.js';
import { ExtensionManagementErrorCode, IAllowedExtensionsService, IExtensionGalleryService, IGalleryExtension, VerifyExtensionSignatureConfigKey } from '../../common/extensionManagement.js';
import { IExtensionsProfileScannerService } from '../../common/extensionsProfileScannerService.js';
import { IExtensionsScannerService } from '../../common/extensionsScannerService.js';
import { ExtensionManagementService } from '../../node/extensionManagementService.js';
import { ExtensionSignatureVerificationService, IExtensionSignatureVerificationService } from '../../node/extensionSignatureVerificationService.js';
import { ExtensionsProfileScannerService } from '../../node/extensionsProfileScannerService.js';
import { ExtensionsScannerService } from '../../node/extensionsScannerService.js';

class TestDiskFileSystemProvider extends DiskFileSystemProvider {
	override watch() {
		return Disposable.None;
	}
}

suite('Open VSX native extension lifecycle', () => {
	teardown(async () => {
		await service?.cleanUp();
	});
	const disposables = ensureNoDisposablesAreLeakedInTestSuite();
	const { privateKey, publicKey } = generateKeyPairSync('ed25519');
	const trustedKey = publicKey.export({ type: 'spki', format: 'pem' }).toString();
	const unsignedOptions = { donotVerifySignature: true };
	const verificationFailure = { name: ExtensionManagementErrorCode.OpenVSXSignatureVerificationFailed };
	let directory: string;
	let services: TestInstantiationService;
	let service: ExtensionManagementService;
	let fileService: FileService;
	let downloadLocation: URI;
	let profiles: IUserDataProfilesService;
	let manifests: Map<string, IExtensionManifest>;
	let tamperedPackage: string | undefined;
	let interruptedDownload: boolean;

	function packageName({ name, version }: { name: string; version: string }): string {
		return `${name}-${version}`;
	}

	async function createPackage(version: string, properties: Partial<IExtensionManifest> = {}): Promise<string> {
		const manifest = { name: 'fixture', publisher: 'forge', version, engines: { vscode: '^1.0.0' }, ...properties };
		const name = packageName(manifest);
		const path = join(directory, `${name}.vsix`);
		manifests.set(name, manifest);
		await zip(path, [{ path: 'extension/package.json', contents: JSON.stringify(manifest) }]);
		await zip(join(directory, `${name}.sigzip`), [{ path: '.signature.sig', contents: sign(null, await readFile(path), privateKey) }]);
		return path;
	}

	function galleryExtension(version: string, name = 'fixture'): IGalleryExtension {
		const asset = `https://open-vsx.org/vscode/asset/forge/${name}/${version}/Microsoft.VisualStudio.Services.VSIXPackage`;
		return {
			identifier: { id: `forge.${name}`, uuid: `test-${name}` },
			name,
			publisher: 'forge',
			version,
			isSigned: true,
			allTargetPlatforms: [TargetPlatform.UNIVERSAL],
			properties: { targetPlatform: TargetPlatform.UNIVERSAL },
			assets: { download: { uri: asset, fallbackUri: asset } },
		} as IGalleryExtension;
	}

	setup(async () => {
		directory = await mkdtemp(join(tmpdir(), 'forge-lifecycle-'));
		const root = URI.file(directory);
		const extensions = joinPath(root, 'extensions');
		downloadLocation = joinPath(root, 'downloads');
		manifests = new Map();
		tamperedPackage = undefined;
		interruptedDownload = false;
		const logService = new NullLogService();
		fileService = disposables.add(new FileService(logService));
		const fileProvider = disposables.add(new TestDiskFileSystemProvider(logService));
		disposables.add(fileService.registerProvider(root.scheme, fileProvider));
		await fileService.createFolder(extensions);

		services = disposables.add(new TestInstantiationService());
		const environment = services.stub(INativeEnvironmentService, {
			isBuilt: false,
			userHome: root,
			userRoamingDataHome: root,
			cacheHome: joinPath(root, 'cache'),
			builtinExtensionsPath: joinPath(root, 'built-in').fsPath,
			extensionsPath: extensions.fsPath,
			extensionsDownloadLocation: downloadLocation,
		});
		await fileService.createFolder(URI.file(environment.builtinExtensionsPath));
		const product = services.stub(IProductService, {
			version: '1.149.1',
			builtInExtensionsEnabledWithAutoUpdates: [],
			extensionsGallery: { serviceUrl: 'https://open-vsx.org/vscode/gallery', openVSXSigningPublicKey: trustedKey },
		});
		const uriIdentity = disposables.add(new UriIdentityService(fileService));
		profiles = disposables.add(new InMemoryUserDataProfilesService(environment, fileService, uriIdentity, logService));
		services.stub(ILogService, logService);
		services.stub(IFileService, fileService);
		services.stub(ITelemetryService, NullTelemetryService);
		services.stub(IUriIdentityService, uriIdentity);
		services.stub(IUserDataProfilesService, profiles);
		services.stub(IExtensionsProfileScannerService, disposables.add(new ExtensionsProfileScannerService(environment, fileService, profiles, uriIdentity, logService)));
		services.stub(IConfigurationService, new TestConfigurationService({ [VerifyExtensionSignatureConfigKey]: false }));
		services.stub(IAllowedExtensionsService, { isAllowed: () => true });
		services.stub(IDownloadService, {});
		services.stub(IExtensionGalleryManifestService, disposables.add(new ExtensionGalleryManifestService(product)));
		services.stub(IExtensionSignatureVerificationService, new ExtensionSignatureVerificationService(logService, NullTelemetryService));
		services.stub(IExtensionsScannerService, disposables.add(services.createInstance(ExtensionsScannerService)));
		services.stub(IExtensionGalleryService, {
			isEnabled: () => true,
			isExtensionCompatible: async extension => manifests.has(packageName(extension)),
			getExtensionsControlManifest: async () => ({ malicious: [], deprecated: {}, search: [] }),
			getManifest: async extension => manifests.get(packageName(extension)) ?? null,
			getExtensions: async extensions => [...manifests.values()]
				.filter(manifest => extensions.some(extension => extension.id === `forge.${manifest.name}` && (!extension.version || manifest.version === extension.version)))
				.map(manifest => galleryExtension(manifest.version, manifest.name)),
			reportStatistic: async () => { },
			download: async (extension, target) => {
				const data = await readFile(join(directory, `${packageName(extension)}.vsix`));
				if (interruptedDownload) {
					await fileService.writeFile(target, VSBuffer.wrap(data.subarray(0, 10)));
					throw new Error('Connection interrupted while downloading');
				}
				await fileService.writeFile(target, VSBuffer.wrap(tamperedPackage === extension.name ? Buffer.concat([data, Buffer.from('changed')]) : data));
			},
			downloadSignatureArchive: async (extension, target) => {
				await fileService.copy(URI.file(join(directory, `${packageName(extension)}.sigzip`)), target);
			},
		});
		service = disposables.add(services.createInstance(ExtensionManagementService));

		for (const version of ['1.0.0', '1.1.0']) {
			await createPackage(version);
		}
	});

	teardown(async () => {
		await rm(directory, { recursive: true, force: true });
	});

	async function installedVersions(): Promise<string[]> {
		return (await service.getInstalled(ExtensionType.User)).map(extension => extension.manifest.version);
	}

	async function installedExtensions(): Promise<string[]> {
		return (await service.getInstalled(ExtensionType.User)).map(extension => `${extension.identifier.id}@${extension.manifest.version}`).sort();
	}

	async function prepareSharedDependencyUpdates(companionDependencies = ['forge.helper']) {
		await createPackage('1.0.0', { name: 'companion' });
		await createPackage('1.0.0', { name: 'helper' });
		await createPackage('2.0.0', { extensionDependencies: ['forge.helper'] });
		await createPackage('2.0.0', { name: 'companion', extensionDependencies: companionDependencies });
		await service.installFromGallery(galleryExtension('1.0.0'));
		await service.installFromGallery(galleryExtension('1.0.0', 'companion'));
		return [galleryExtension('2.0.0'), galleryExtension('2.0.0', 'companion')].map(extension => ({ extension, options: unsignedOptions }));
	}

	test('installs, updates, uninstalls and verifies a reinstall', async () => {
		const previous = galleryExtension('1.0.0');
		const next = galleryExtension('1.1.0');
		await service.installFromGallery(previous, unsignedOptions);
		tamperedPackage = 'fixture';
		await assert.rejects(service.installFromGallery(next, unsignedOptions), verificationFailure);
		await assert.rejects(service.installFromGallery(previous, unsignedOptions), verificationFailure);
		assert.deepStrictEqual(await installedVersions(), ['1.0.0']);
		assert.deepStrictEqual((await fileService.resolve(downloadLocation)).children, []);

		tamperedPackage = undefined;
		const updated = await service.installFromGallery(next, unsignedOptions);
		assert.deepStrictEqual(await installedVersions(), ['1.1.0']);
		await service.uninstall(updated, { donotIncludePack: true });
		tamperedPackage = 'fixture';
		await assert.rejects(service.installFromGallery(next, unsignedOptions), verificationFailure);
		assert.deepStrictEqual(await installedVersions(), []);

		tamperedPackage = undefined;
		await service.installFromGallery(next, unsignedOptions);
		assert.deepStrictEqual(await installedVersions(), ['1.1.0']);

		const downgraded = await service.installFromGallery(previous, { installGivenVersion: true });
		assert.strictEqual(downgraded.pinned, true);
		assert.deepStrictEqual(await installedVersions(), ['1.0.0']);
	});

	test('verifies required dependencies and pack members before updating the parent', async () => {
		await createPackage('2.0.0', { extensionDependencies: ['forge.helper'], extensionPack: ['forge.pack-item'] });
		await createPackage('1.0.0', { name: 'helper' });
		await createPackage('1.0.0', { name: 'pack-item' });
		await service.installFromGallery(galleryExtension('1.0.0'));

		tamperedPackage = 'helper';
		await assert.rejects(service.installFromGallery(galleryExtension('2.0.0')), verificationFailure);
		assert.deepStrictEqual(await installedVersions(), ['1.0.0']);

		tamperedPackage = undefined;
		await service.installFromGallery(galleryExtension('2.0.0'));
		assert.deepStrictEqual(await installedExtensions(), ['forge.fixture@2.0.0', 'forge.helper@1.0.0', 'forge.pack-item@1.0.0']);
	});

	test('preserves both installed versions when their shared dependency fails verification', async () => {
		const updates = await prepareSharedDependencyUpdates();
		tamperedPackage = 'helper';
		const results = await service.installGalleryExtensions(updates);
		assert.deepStrictEqual(results.map(result => [result.identifier.id, result.error?.name]).sort(), [
			['forge.companion', verificationFailure.name],
			['forge.fixture', verificationFailure.name],
			['forge.helper', verificationFailure.name],
		]);
		assert.deepStrictEqual(await installedExtensions(), ['forge.companion@1.0.0', 'forge.fixture@1.0.0']);

		tamperedPackage = undefined;
		const retry = await service.installGalleryExtensions(updates);
		assert.deepStrictEqual(retry.map(result => [result.identifier.id, result.local?.manifest.version]).sort(), [
			['forge.companion', '2.0.0'],
			['forge.fixture', '2.0.0'],
			['forge.helper', '1.0.0'],
		]);
		assert.deepStrictEqual(await installedExtensions(), ['forge.companion@2.0.0', 'forge.fixture@2.0.0', 'forge.helper@1.0.0']);
	});

	test('retains a verified shared dependency when its first requesting update fails', async () => {
		const updates = await prepareSharedDependencyUpdates(['forge.helper', 'forge.extra']);
		await createPackage('1.0.0', { name: 'extra' });
		const helperRequested = Event.toPromise(Event.filter(service.onInstallExtension, event => event.identifier.id === 'forge.helper'), disposables.add(new DisposableStore()));
		const gallery = services.get(IExtensionGalleryService);
		const getManifest = gallery.getManifest;
		gallery.getManifest = async (extension, ...args) => {
			// Let the fixture schedule the helper before the companion discovers it.
			if (extension.identifier.id === 'forge.extra') {
				await helperRequested;
			}
			return getManifest(extension, ...args);
		};

		tamperedPackage = 'fixture';
		const results = await service.installGalleryExtensions(updates);
		assert.deepStrictEqual(results.map(result => [result.identifier.id, result.error?.name ?? result.local?.manifest.version]).sort(), [
			['forge.companion', '2.0.0'],
			['forge.extra', '1.0.0'],
			['forge.fixture', verificationFailure.name],
			['forge.helper', '1.0.0'],
		]);
		assert.deepStrictEqual(await installedExtensions(), ['forge.companion@2.0.0', 'forge.extra@1.0.0', 'forge.fixture@1.0.0', 'forge.helper@1.0.0']);
	});

	test('preserves the installed version when a dependency is missing or the update download is interrupted', async () => {
		await createPackage('2.0.0', { extensionDependencies: ['forge.missing'] });
		await service.installFromGallery(galleryExtension('1.0.0'));
		await assert.rejects(service.installFromGallery(galleryExtension('9.0.0'), { installGivenVersion: true }), { name: ExtensionManagementErrorCode.Incompatible });
		await assert.rejects(service.installFromGallery(galleryExtension('2.0.0')), {
			name: ExtensionManagementErrorCode.Incompatible,
			message: /forge\.missing/,
		});

		interruptedDownload = true;
		await assert.rejects(service.installFromGallery(galleryExtension('1.1.0')), { name: ExtensionManagementErrorCode.Download });
		assert.deepStrictEqual(await installedVersions(), ['1.0.0']);
		assert.deepStrictEqual((await fileService.resolve(downloadLocation)).children, []);
	});

	test('installs a manual VSIX in the selected profile and rejects an incompatible VSIX', async () => {
		const profile = await profiles.createNamedProfile('Extension lifecycle');
		const manualPackage = await createPackage('1.0.0', { name: 'manual' });
		const incompatiblePackage = await createPackage('2.0.0', { name: 'manual', engines: { vscode: '^99.0.0' } });
		await service.install(URI.file(manualPackage), { profileLocation: profile.extensionsResource });
		await assert.rejects(service.install(URI.file(incompatiblePackage), { profileLocation: profile.extensionsResource }), /not compatible/);
		assert.deepStrictEqual(await installedVersions(), []);
		const reopenedScanner = disposables.add(services.createInstance(ExtensionsScannerService));
		const installed = await reopenedScanner.scanUserExtensions({ profileLocation: profile.extensionsResource });
		assert.deepStrictEqual(installed.map(extension => extension.manifest.version), ['1.0.0']);
	});
});
