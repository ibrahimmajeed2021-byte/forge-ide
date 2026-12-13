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

With built-in extensions already compiled, `pnpm run build-fast --client-only` is enough for changes confined to the editor client. The upstream source launcher is `./scripts/code.sh`. For a disposable launch, use a fresh portable root so that `argv.json` and shared storage also stay in the temporary tree.

```sh
forge_profile=$(mktemp -d "${TMPDIR:-/tmp}/forge-ide.XXXXXX")
mkdir -p "$forge_profile/user-data" "$forge_profile/extensions"
VSCODE_PORTABLE="$forge_profile" ./scripts/code.sh --new-window \
  --user-data-dir "$forge_profile/user-data" \
  --extensions-dir "$forge_profile/extensions" \
  --shared-data-dir "$forge_profile/shared-data" \
  --use-inmemory-secretstorage
```

Once the client, Electron, and bundled extensions are prepared, set `VSCODE_SKIP_PRELAUNCH=1` for repeat launches. Use `VSCODE_SKIP_PRELAUNCH=1 ./scripts/code-cli.sh --help` to see the development CLI. The packaged macOS command is `Forge IDE.app/Contents/Resources/app/bin/forge`. The source launcher retains its upstream filename. The CLI’s machine-readable version output and native packaging metadata use upstream version 1.149.1. About displays Forge v0.1.5 alongside that version.

The app bundle is `.build/electron/Forge IDE.app`. Its macOS bundle ID is `io.github.ibrahimmajeed2021-byte.forge-ide`. The canonical artwork is [code-icon.svg](../../src/vs/workbench/browser/media/code-icon.svg). On macOS, run `swift scripts/generate-forge-icons.swift` to regenerate the ICNS, ICO, and PNG assets with AppKit, ImageIO, and `iconutil`. Re-run `pnpm run electron` to put an updated icon into the development bundle.

## Extension authentication

Extensions that register URI handlers should build callback URIs from `vscode.env.uriScheme` and use the supported `vscode.env.asExternalUri` flow where needed. Forge advertises `forge`, so a callback hard-coded to `vscode://`, `vscode-insiders://`, or `code-oss://` targets a different application. Providers may also require registered redirect URLs and signed application identity. [Extension URI handler API](https://code.visualstudio.com/api/references/vscode-api#window.registerUriHandler) · [GitHub OAuth redirect URLs](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps#redirect-urls)

The upstream GitHub and Microsoft authentication extensions evaluate desktop callback schemes against allowlists. Forge takes the existing unsupported-client path, where an upstream loopback or device-code flow can be available depending on the provider, host, and app registration. macOS Microsoft broker authentication has separate signing and redirect URI requirements. These paths require end-to-end verification in v0.2. [GitHub authentication scheme check](../../extensions/github-authentication/src/common/env.ts) · [Microsoft authentication scheme check](../../extensions/microsoft-authentication/src/common/env.ts) · [Microsoft broker configuration](../../extensions/microsoft-authentication/src/common/config.ts)

Copilot, Codex, and other licensed extensions remain subject to their providers’ licences, access policies, sign-in, and entitlements. v0.2 will validate supported distribution and authentication for each service, including Open VSX. Local Git repositories, the built-in Git extension, and terminal Git remain separate from editor-hosted OAuth.

## v0.1.6 application data isolation proposal

v0.1.5 gives Forge a fresh identity and separate default namespaces. On macOS, the workbench resolves under `~/Library/Application Support/Forge IDE` for packaged builds and `~/Library/Application Support/Forge IDE Dev` for source builds. Extensions and runtime arguments use `~/.forge-ide` or `~/.forge-ide-dev`. Shared storage currently resolves to `~/.forge-ide-shared` in either mode. Existing VS Code, Code - OSS, and project files stay in place.

| Area | Proposed v0.1.6 behaviour |
| --- | --- |
| Workbench state | Keep settings, keybindings, snippets, profile databases, cache, logs, backups, and recovery data in the Forge workbench directory. Use separate source and packaged directories. |
| Extensions and shared state | Keep extension installs and setup data in Forge-owned folders. Separate source and packaged shared state after verifying the shared process, Agents window, and extension update paths. |
| Credentials | Verify OS secret storage and each provider’s credential scope for Forge. Start with a fresh store and require users to sign in through each provider. |
| Server and portable mode | Verify the Forge server namespace, macOS portable directory, explicit launch overrides, and precedence without opening any upstream data folders. Platform-wide isolation guarantees follow platform validation. |
| Optional import | If implemented, show and confirm the exact settings, keybindings, snippets, or extension list to copy. Leave the source read-only, exclude tokens and caches, and reinstall eligible extensions through supported sources. |

Verify the design by opening Forge and VS Code side by side in test profiles, editing each profile independently, and checking that file hashes, extensions, shared state, and credentials stay separate across restart. Workspace settings in an opened project remain project files and are shared when both editors open that project.

## Manual acceptance checklist

- [ ] Launch with the isolated command on Apple Silicon. Confirm Finder and the Dock show the dark Forge icon and the application menu shows Forge IDE.
- [ ] Open **Help: Welcome** and verify the product name, tagline, walkthrough links, and startup checkbox. Repeat with a narrow window and a high-contrast theme.
- [ ] Open **Help: About** and verify Forge v0.1.5, Code - OSS attribution, upstream version 1.149.1, and copied diagnostics.
- [ ] Run the development CLI help and verify `Usage: forge`. In a packaged build, verify its bundled `forge` command and opening a test file via `forge://`.
- [ ] Open a disposable TypeScript project. Verify syntax highlighting, language suggestions, keyboard navigation, file save and reopen, Git status and diff, and an integrated terminal command.
- [ ] Check VoiceOver and keyboard focus on Welcome and About. Verify the Command Palette and existing keyboard shortcuts.
- [ ] Restart with the same isolated profile and confirm settings persist. Open a second empty profile and confirm settings and extensions are independent.
