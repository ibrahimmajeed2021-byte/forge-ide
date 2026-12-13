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

Once the client, Electron, and bundled extensions are prepared, set `VSCODE_SKIP_PRELAUNCH=1` for repeat launches. Use `VSCODE_SKIP_PRELAUNCH=1 ./scripts/code-cli.sh --help` to see the development CLI. The packaged macOS command is `Forge IDE.app/Contents/Resources/app/bin/forge`. The CLI’s machine-readable version output and native packaging metadata use upstream version 1.149.1. About displays Forge v0.1.6 alongside that version.

The app bundle is `.build/electron/Forge IDE.app`. Its macOS bundle ID is `io.github.ibrahimmajeed2021-byte.forge-ide`. The canonical artwork is [code-icon.svg](../../src/vs/workbench/browser/media/code-icon.svg). On macOS, run `swift scripts/generate-forge-icons.swift` to regenerate the ICNS, ICO, and PNG assets with AppKit, ImageIO, and `iconutil`. Re-run `pnpm run electron` to put an updated icon into the development bundle.

## Extension authentication

Extensions that register URI handlers should build callback URIs from `vscode.env.uriScheme` and use the supported `vscode.env.asExternalUri` flow where needed. Forge advertises `forge`, so a callback hard-coded to `vscode://`, `vscode-insiders://`, or `code-oss://` targets a different application. Providers may also require registered redirect URLs and signed application identity. [Extension URI handler API](https://code.visualstudio.com/api/references/vscode-api#window.registerUriHandler) · [GitHub OAuth redirect URLs](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps#redirect-urls)

The upstream GitHub and Microsoft authentication extensions evaluate desktop callback schemes against allowlists. Forge takes the existing unsupported-client path, where an upstream loopback or device-code flow can be available depending on the provider, host, and app registration. macOS Microsoft broker authentication has separate signing and redirect URI requirements. These paths require end-to-end verification in v0.2. [GitHub authentication scheme check](../../extensions/github-authentication/src/common/env.ts) · [Microsoft authentication scheme check](../../extensions/microsoft-authentication/src/common/env.ts) · [Microsoft broker configuration](../../extensions/microsoft-authentication/src/common/config.ts)

Copilot, Codex, and other licensed extensions remain subject to their providers’ licences, access policies, sign-in, and entitlements. v0.2 will validate supported distribution and authentication for each service, including Open VSX. Local Git repositories, the built-in Git extension, and terminal Git remain separate from editor-hosted OAuth.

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

Disposable launches keep extension secrets in memory. Persistent launches fall back to memory if Electron cannot provide encryption. The macOS fixture verifies the native encryption path with a mock Keychain. Signed bundle ACLs, first-launch prompts, updates, and live provider sign-in require a signed packaged build and OS-level verification. [Electron Safe Storage documentation](https://www.electronjs.org/docs/latest/api/safe-storage)

## Manual acceptance checklist

- [ ] Launch with the isolated command on Apple Silicon. Confirm Finder and the Dock show the dark Forge icon and the application menu shows Forge IDE.
- [ ] Open **Help: Welcome** and verify the product name, tagline, walkthrough links, and startup checkbox. Repeat with a narrow window and a high-contrast theme.
- [ ] Open **Help: About** and verify Forge v0.1.6, Code - OSS attribution, upstream version 1.149.1, and copied diagnostics.
- [ ] Run the development CLI help and verify `Usage: forge`. In a packaged build, verify its bundled `forge` command and opening a test file via `forge://`.
- [ ] Open a disposable TypeScript project. Verify syntax highlighting, language suggestions, keyboard navigation, file save and reopen, Git status and diff, and an integrated terminal command.
- [ ] Check VoiceOver and keyboard focus on Welcome and About. Verify the Command Palette and existing keyboard shortcuts.
- [ ] Restart the development launcher and confirm settings, font sizes, installed extensions, theme selection and keybindings persist. Open a disposable profile and confirm it starts fresh.
- [ ] In a signed packaged build, verify that its Keychain service and shared database are independent of the development build.
