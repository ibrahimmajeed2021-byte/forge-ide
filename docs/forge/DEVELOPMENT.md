# Forge IDE development

## Apple Silicon launch

Use Node.js **24.22.3** and pnpm **12.16.0** from the repository pins. Run these commands from the repository root. Install the locked dependencies when setting up a new checkout, then build the development output and prepare the branded Electron bundle.

```sh
df -h .
node --version
pnpm --version
pnpm install --frozen-lockfile
pnpm run build-fast
pnpm run electron
```

With built-in extensions already compiled, `pnpm run build-fast --client-only` refreshes the editor client. The Forge launcher delegates to the upstream source launcher. Run it from the repository root.

```sh
./scripts/forge-dev.sh
./scripts/forge-dev.sh --disposable
```

The first command reuses the development profile across restarts. Pass a workspace or normal CLI options directly to it. The second command creates a fresh private directory under the OS temporary directory and prints its path. It uses that directory as a portable root, uses memory-only extension secrets, and rejects conflicting directory flags. The directory is available after exit for inspecting test artifacts. The legacy authenticated Code - OSS profile-copy launcher is for upstream checkouts. Use the Forge launcher to test Forge with an empty profile.

Once the client, Electron, and bundled extensions are prepared, set `VSCODE_SKIP_PRELAUNCH=1` for repeat launches. Use `VSCODE_SKIP_PRELAUNCH=1 ./scripts/code-cli.sh --help` to see the development CLI. About displays Forge v0.2.1 alongside upstream version 1.149.1.

The development bundle at `.build/electron/Forge IDE.app` uses `io.github.ibrahimmajeed2021-byte.forge-ide-dev` and `forge-dev://`. After updating from v0.1.6, quit Forge IDE Dev and run `pnpm run electron` to refresh the generated development bundle. This applies the new LaunchServices identity while retaining the existing development profile. If you need a separate bootstrap for testing, pass an existing empty output directory with `pnpm run electron arm64 /path/to/empty-directory`.

The canonical artwork is [code-icon.svg](../../src/vs/workbench/browser/media/code-icon.svg). On macOS, run `swift scripts/generate-forge-icons.swift` to regenerate the ICNS, ICO, and PNG assets with AppKit, ImageIO, and `iconutil`. Re-run `pnpm run electron` to apply the new icon to the development bundle.

## Standalone Apple Silicon app

Run the packaging script with the pinned toolchain and prepared workspace dependencies on Apple Silicon. It checks available space on the worktree and temporary volumes, runs the upstream `vscode-darwin-arm64-min` task, sets the Finder bundle version from `product.json`, and signs and verifies the result. Each full build writes to a fresh `.build/forge-macos/arm64.XXXXXXXX/` directory. Run one package build per checkout at a time because upstream tasks share intermediate directories. The upstream tasks can fetch missing build artifacts.

```sh
./scripts/forge-macos.sh build
./scripts/forge-macos.sh install '/path/printed/by/build/Forge IDE.app'
```

The installer checks the architecture, bundle identifier, signature and destination space. It verifies a staged copy before moving it into `~/Applications`. Use `--destination DIRECTORY` for a different writable Applications folder. The installed app includes Electron, native modules and the built-in extensions. Open **Forge IDE** in Finder and use **Keep in Dock** if desired. Finder and About show the Forge version from `product.json`. The extension API and `forge --version` retain 1.149.1. The production bundle uses `io.github.ibrahimmajeed2021-byte.forge-ide` and `forge://`.

To replace an installation, quit Forge first and use `--replace` with the same destination. The installer moves the previous app into a hidden `.forge-previous.*` directory beside the installed app, prints the backup path and leaves profile data in Application Support. To roll back, quit Forge and run the installer with the printed backup bundle path and `--replace`. Keep a copy of the previous bundle until the new app opens your projects and settings successfully.

Use the bundled CLI directly to avoid a name collision with tools such as Foundry. The installer leaves shell configuration and PATH alone. The optional **Shell Command: Install 'forge' command in PATH** action checks `/usr/local/bin/forge` and the resolved shell PATH before asking for privileges. Shell aliases and functions are managed by the shell, so use `type -a forge` before adding a shortcut of your own.

```sh
"$HOME/Applications/Forge IDE.app/Contents/Resources/app/bin/forge" --help
"$HOME/Applications/Forge IDE.app/Contents/Resources/app/bin/forge" /path/to/project
```

### Local signing and distribution

The build script uses an ad hoc signature for testing on the build Mac. A transferred app may be rejected by Gatekeeper. Public distribution needs a Developer ID Application identity, signing of nested code and the outer app with appropriate Electron entitlements, hardened runtime, a secure timestamp, Apple notarisation and a stapled ticket. Verify that a downloaded, quarantined copy opens on a second Mac and that signed updates retain Keychain access before publishing. [Apple notarisation guide](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution) · [Electron signing guide](https://www.electronjs.org/docs/latest/tutorial/code-signing)

## Open VSX extension discovery

Open **Extensions** with `⌘⇧X` on macOS. Browse the default results, search by name, or use `@category:Themes` and `@id:esbenp.prettier-vscode`. Open a result to see its publisher, version, description and available assets. Discovery uses the public Open VSX adapter through the existing gallery and request services. It requires no Open VSX account. [Open VSX integration guide](https://github.com/eclipse-openvsx/openvsx/wiki/Using-Open-VSX-in-VS-Code)

Forge uses the existing proxy and network configuration. If a marketplace request fails, the Extensions view reports the error. Offline, use `@installed` or `@builtin` to browse local extensions, and retry marketplace searches after reconnecting. Manual installation remains available through **Extensions: Install from VSIX…** for trusted, licensed packages. Extension compatibility, publisher trust, signature checks, link warnings and Workspace Trust still apply.

Availability and publication versions depend on what publishers release on Open VSX. The Microsoft Marketplace is outside Forge’s marketplace configuration. [Marketplace validation report](V0.2.1.md)

## Open VSX extension lifecycle

Use **Install** or **Update** in the Extensions view. In the extension’s gear menu, use **Install Another Version** to select a compatible release and **Uninstall** to remove it from the current profile. The CLI also supports `forge --install-extension publisher.name`, `forge --update-extensions`, `forge --list-extensions --show-versions`, and `forge --uninstall-extension publisher.name`.

Forge checks the registry signature before extracting an Open VSX package, including during an update or reinstall. A missing or failed signature stops the operation. Verification is required even when a caller or the general signature setting requests otherwise. A failed verification leaves the installed version in place. Publisher trust and Workspace Trust continue to govern whether the user trusts the publisher and which extensions can run in the workspace.

Open VSX gallery installs need a native extension management service that can verify the VSIX. Desktop Forge can install compatible browser-capable extensions through that service. Browser-only gallery installs are blocked because the web scanner loads individual resources and cannot authenticate them with the VSIX signature. [Signing details and validation](V0.2.2.md)

## Extension authentication

Extensions that register URI handlers should build callback URIs from `vscode.env.uriScheme` and use the supported `vscode.env.asExternalUri` flow where needed. Forge advertises `forge` in production and `forge-dev` during macOS source development. A callback hard-coded to `vscode://`, `vscode-insiders://`, or `code-oss://` targets a different application. Providers may also require registered redirect URLs and signed application identity. [Extension URI handler API](https://code.visualstudio.com/api/references/vscode-api#window.registerUriHandler) · [GitHub OAuth redirect URLs](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps#redirect-urls)

The upstream GitHub and Microsoft authentication extensions evaluate desktop callback schemes against allowlists. Forge takes the existing unsupported-client path, where an upstream loopback or device-code flow can be available depending on the provider, host, and app registration. macOS Microsoft broker authentication has separate signing and redirect URI requirements. These paths require end-to-end verification in v0.2. [GitHub authentication scheme check](../../extensions/github-authentication/src/common/env.ts) · [Microsoft authentication scheme check](../../extensions/microsoft-authentication/src/common/env.ts) · [Microsoft broker configuration](../../extensions/microsoft-authentication/src/common/config.ts)

Copilot, Codex, and other licensed extensions remain subject to their providers’ licences, access policies, sign-in, and entitlements. Later compatibility milestones will validate supported distribution and authentication for those services. Local Git repositories, the built-in Git extension, and terminal Git remain separate from editor-hosted OAuth.

## Desktop profile storage

| macOS profile | Workbench and Electron data | Extensions | Shared database |
| --- | --- | --- | --- |
| Development | `~/Library/Application Support/Forge IDE Dev` | `extensions/` under the development root | `shared-data/sharedStorage/state.vscdb` under the development root |
| Packaged | `~/Library/Application Support/Forge IDE` | `extensions/` under the packaged root | `shared-data/sharedStorage/state.vscdb` under the packaged root |
| Disposable | `user-data/` under the printed temporary root | `extensions/` under the temporary root | `shared-data/sharedStorage/state.vscdb` under the temporary root |

Workbench settings, font sizes, keybindings, snippets, theme selections, profile databases, local history and workspace storage live under each profile’s `User/`. The workbench root also owns caches, logs, cached extension packages, untitled workspaces and `Backups/` for hot-exit recovery. Non-portable roots contain `argv.json` and `agent-plugins/`. The Agents window profiles use the same instance’s profile and shared-process roots.

The v0.1.5 workbench roots keep their settings. Any existing `~/.forge-ide`, `~/.forge-ide-dev`, and `~/.forge-ide-shared` directories stay in place. Forge makes no automatic import from those directories or VS Code. Reinstall extensions and reapply runtime arguments in the new profile as needed. Workspace settings stored inside projects, external tool homes, and remote services follow their own storage rules. Filesystem permissions and Keychain access controls determine who can access local profile data.

### Portable mode and overrides

Portable mode keeps workbench data in `user-data/` and keeps extensions, shared data, agent plugins and `argv.json` alongside it. Portable mode and `VSCODE_APPDATA` retain their priority over `--user-data-dir`. Outside portable mode, an explicit workbench directory becomes the root for other profile state by default. `--extensions-dir`, `--shared-data-dir`, and `--agent-plugins-dir` continue to override their individual locations. `VSCODE_EXTENSIONS` and `VSCODE_AGENT_PLUGINS` remain available for intentional overrides. Use Forge-owned directories when specifying overrides.

### macOS credential storage

Forge uses Electron Safe Storage for persistent extension secrets, with ciphertext stored in the profile database. Electron 43 derives its macOS Safe Storage service and account from the application name. Forge sets that name before Electron is ready, using **Forge IDE Dev Safe Storage** for the development key and **Forge IDE Safe Storage** for the packaged key. Existing development credentials may require a fresh sign-in after the identity change. Forge leaves existing Keychain entries in place. [Electron 43 implementation](https://github.com/electron/electron/blob/v43.8.13/shell/browser/electron_browser_main_parts.cc#L610-L635)

Disposable launches keep extension secrets in memory. Persistent launches fall back to memory if Electron cannot provide encryption. The v0.1.6 fixture verified the native encryption path with a mock Keychain. See the [packaging report](V0.1.7.md) for local verification and remaining Keychain checks. Developer ID updates, access-control prompts across signing identities and live provider sign-in are separate acceptance checks. [Electron Safe Storage documentation](https://www.electronjs.org/docs/latest/api/safe-storage)

## Manual acceptance checklist

- [ ] Install on Apple Silicon and launch from Finder, the Dock and Spotlight. Confirm the Forge icon and the Forge IDE application menu.
- [ ] Open **Help: Welcome** and verify the product name, tagline, walkthrough links, and startup checkbox. Repeat with a narrow window and a high-contrast theme.
- [ ] Open **Help: About** and verify the current Forge version, Code - OSS attribution, upstream version 1.149.1, and copied diagnostics.
- [ ] Run the development CLI help and verify `Usage: forge`. In a packaged build, verify its bundled `forge` command and opening a test file via `forge://`.
- [ ] Open a disposable TypeScript project. Verify syntax highlighting, language suggestions, keyboard navigation, file save and reopen, Git status and diff, and an integrated terminal command.
- [ ] Check VoiceOver and keyboard focus on Welcome and About. Verify the Command Palette and existing keyboard shortcuts.
- [ ] Restart the development launcher and confirm settings, font sizes, installed extensions, theme selection and keybindings persist. Open a disposable profile and confirm it starts fresh.
- [ ] In a signed packaged build, verify that its Keychain service and shared database are independent of the development build.
